import { type ContrastResult, checkContrast } from './contrast.ts';
import { explainContrast } from './contrast-fix.ts';
import { THEME_LABELS } from './contrast-text.ts';
import { cssVariables, themeCss } from './css.ts';
import { checkDocument, listTokens, type TokenDocument } from './document.ts';
import {
  FONT_FORMATS,
  type FontFormat,
  type FontOrigin,
  type FontSources,
  fontOrigin,
  fontWeights,
  googleFontUrl,
  MONO_FONT,
  SANS_FONT,
} from './fonts.ts';

export const THEME_FILE = 'forge-theme.css';
export const FONT_FILE = 'forge-font.css';

/** One block to copy. */
export interface ExportPart {
  id: 'install' | 'imports' | 'font' | 'theme';
  title: string;
  language: 'sh' | 'js' | 'html' | 'css';
  code: string;
  /** The file to save it as. Without one, the code goes into a file the project already has. */
  fileName?: string;
  /** Something to do or know that the code does not say. */
  note?: string;
}

export type ExportBlocker =
  | { kind: 'contrast'; message: string; result: ContrastResult }
  | { kind: 'value'; message: string; tokenId: string };

export type ProjectExport =
  | {
      /** `default` looks like Forge UI without a theme, so there is no `theme` part. */
      state: 'customized' | 'default';
      parts: ExportPart[];
      /** Things the export cannot solve, such as a font from an unknown place. */
      warnings: string[];
      /** Markdown to paste into a coding agent. */
      agentInstructions: string;
    }
  | { state: 'blocked'; reasons: ExportBlocker[] };

interface UsedFont {
  family: string;
  origin: FontOrigin;
}

/** The fonts the project has to load. No component uses the mono font, so it counts only if it changed. */
function usedFonts(document: TokenDocument, defaults: TokenDocument, sources: FontSources) {
  const firstFamily = (tokens: TokenDocument, id: string) => {
    const value = listTokens(tokens).find((token) => token.id === id)?.value;
    return Array.isArray(value) ? String(value[0]) : '';
  };
  const mono = firstFamily(document, MONO_FONT);
  const families = new Set([firstFamily(document, SANS_FONT)]);
  if (mono !== firstFamily(defaults, MONO_FONT)) families.add(mono);
  return [...families]
    .filter(Boolean)
    .map((family): UsedFont => ({ family, origin: fontOrigin(family, sources) }))
    .filter(({ origin }) => origin.kind !== 'system');
}

const fontFileName = (family: string, format: FontFormat) =>
  `${family.toLowerCase().replaceAll(' ', '-')}.${format}`;

/** The range a variable font needs, or bold text is faked. The browser keeps to what the font has. */
const WEIGHT_RANGE = 'font-weight: 1 1000;';

/** `variable` undefined means that nobody has looked into the file, so the CSS explains. */
const fontFace = (family: string, format: FontFormat, variable: boolean | undefined) =>
  [
    '@font-face {',
    `  font-family: '${family}';`,
    `  src: url('./fonts/${fontFileName(family, format)}') format('${FONT_FORMATS[format]}');`,
    '  font-display: swap;',
    variable && `  ${WEIGHT_RANGE}`,
    variable === undefined && `  /* If this is a variable font, add: ${WEIGHT_RANGE} */`,
    '}',
  ]
    .filter(Boolean)
    .join('\n');

/** What the CSS does about weights, in words, for one own font. */
function weightNote(family: string, variable: boolean | undefined) {
  if (variable === false) return '';
  return variable
    ? ` "${family}" is a variable font: keep \`${WEIGHT_RANGE}\`, or bold text is faked.`
    : ` If "${family}" is a variable font, add \`${WEIGHT_RANGE}\` to its @font-face, or bold text is faked.`;
}

function fontParts(fonts: UsedFont[], weights: number[]): ExportPart[] {
  const parts: ExportPart[] = [];

  const imports = fonts.flatMap(({ origin }) => {
    if (origin.kind !== 'fontsource') return [];
    const [min, max] = origin.weights;
    // Fontsource has one file per hundred, and a missing file would break the build.
    const files = weights.map((w) => Math.min(max, Math.max(min, Math.round(w / 100) * 100)));
    return [...new Set(files)].map((weight) => `import '${origin.package}/${weight}.css';`);
  });
  if (imports.length > 0)
    parts.push({ id: 'font', title: 'Load the font', language: 'js', code: imports.join('\n') });

  const google = fonts.filter(({ origin }) => origin.kind === 'google');
  if (google.length > 0)
    parts.push({
      id: 'font',
      title: 'Load the font from Google Fonts',
      language: 'html',
      code: [
        '<link rel="preconnect" href="https://fonts.googleapis.com">',
        '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>',
        ...google.map(
          ({ family }) => `<link rel="stylesheet" href="${googleFontUrl(family, weights)}">`,
        ),
      ].join('\n'),
      note: "Put these in the <head> of every page. Each visitor's browser then connects to Google, which sees their IP address.",
    });

  const files = fonts.flatMap(({ family, origin }) =>
    origin.kind === 'file' ? { family, format: origin.format, variable: origin.variable } : [],
  );
  if (files.length > 0)
    parts.push({
      id: 'font',
      title: 'Load your font',
      language: 'css',
      code: `${files
        .map(({ family, format, variable }) => fontFace(family, format, variable))
        .join('\n\n')}\n`,
      fileName: FONT_FILE,
      note: `Copy your font file into a "fonts" folder next to this file, as ${files
        .map(({ family, format }) => fontFileName(family, format))
        .join(' and ')}. Check that its license allows use on a website.${files
        .map(({ family, variable }) => weightNote(family, variable))
        .join('')}`,
    });
  return parts;
}

/**
 * Everything a project needs to use Forge UI with these tokens. `sources` says where the fonts that
 * are not built in come from.
 */
export function exportProject(
  document: TokenDocument,
  defaults: TokenDocument,
  sources: FontSources = {},
): ProjectExport {
  const reasons: ExportBlocker[] = [
    ...checkDocument(document).map(({ id, message }) => ({
      kind: 'value' as const,
      message: `${id.replace(/^.*#/, '')}: ${message}`,
      tokenId: id,
    })),
    ...checkContrast(document)
      .filter(({ pass }) => !pass)
      .map((result) => ({
        kind: 'contrast' as const,
        message: `In the ${THEME_LABELS[result.theme]}: ${explainContrast(result).message}`,
        result,
      })),
  ];
  if (reasons.length > 0) return { state: 'blocked', reasons };

  const css = themeCss(document, defaults);
  const fonts = usedFonts(document, defaults, sources);
  const font = fontParts(fonts, fontWeights(document));
  const packages = fonts.flatMap(({ origin }) =>
    origin.kind === 'fontsource' ? origin.package : [],
  );
  const styles = [
    '@gabiliz/forge-react/styles.css',
    ...font.flatMap(({ fileName }) => (fileName ? `./${fileName}` : [])),
    ...(css ? [`./${THEME_FILE}`] : []),
  ];
  const parts: ExportPart[] = [
    {
      id: 'install',
      title: 'Install',
      language: 'sh',
      code: `npm install ${['@gabiliz/forge-react', ...packages].join(' ')}`,
    },
    {
      id: 'imports',
      title: 'Import once, at the root of the app',
      language: 'js',
      code: styles.map((path) => `import '${path}';`).join('\n'),
      ...(css && { note: `Keep this order: ${THEME_FILE} replaces values of the first file.` }),
    },
    ...font,
    ...(css
      ? [
          {
            id: 'theme' as const,
            title: 'Your theme',
            language: 'css' as const,
            code: css,
            fileName: THEME_FILE,
          },
        ]
      : []),
  ];
  const warnings = fonts
    .filter(({ origin }) => origin.kind === 'unknown')
    .map(
      ({ family }) =>
        `Token Studio does not know where the font "${family}" comes from. The project has to load it, or visitors see a fallback font.`,
    );
  return {
    state: css ? 'customized' : 'default',
    parts,
    warnings,
    agentInstructions: agentInstructions(document, parts, warnings),
  };
}

const block = ({ language, code }: Pick<ExportPart, 'language' | 'code'>) =>
  `\`\`\`${language}\n${code.trimEnd()}\n\`\`\``;

const list = (items: (string | false | undefined)[]) =>
  items
    .filter(Boolean)
    .map((item) => `- ${item}`)
    .join('\n');

const steps = (items: (string | false | undefined)[]) =>
  items
    .filter(Boolean)
    .map((item, index) => `${index + 1}. ${item}`)
    .join('\n');

/** Only names the packages really export. A test compares them with the packages. */
function agentInstructions(
  document: TokenDocument,
  parts: ExportPart[],
  warnings: string[],
): string {
  const theme = parts.find(({ id }) => id === 'theme');
  const install = parts.find(({ id }) => id === 'install');
  const imports = parts.find(({ id }) => id === 'imports');
  const fonts = parts.filter(({ id }) => id === 'font');
  const packages = install?.code.replace('npm install ', '').split(' ') ?? [];
  const accent = (name: 'light' | 'dark') =>
    cssVariables(document, name)['--forge-color-accent-default'];

  const createTheme = `Save the CSS under "Theme file" as \`${THEME_FILE}\`, next to the file that imports the global styles. Copy it exactly.`;
  const loadFont = fonts.length > 0 && 'Load the font as described under "Font".';

  const sections: (string | false | undefined)[] = [
    `# Set up Forge UI${theme ? ' with a custom theme' : ''} in this project`,
    `## Goal

Make this project use Forge UI (\`@gabiliz/forge-react\`), a library of accessible React components, ${
      theme
        ? 'with the theme below. The theme is a stylesheet that replaces some of the CSS variables of the library.'
        : 'with its default look. No theme file is needed.'
    }`,
    `## Look at the project first

${list([
  'Find the framework, the package manager (from the lockfile) and the file that loads the global styles, for example `src/main.tsx` in Vite, `app/layout.tsx` or `pages/_app.tsx` in Next.js, or `app/root.tsx` in React Router. Follow what the project already does. The commands below use npm, so translate them if it uses another package manager.',
  'Forge UI needs React 19 and a bundler that supports ES modules and CSS imports. If the project has an older React or no React, stop and ask before you upgrade or add anything.',
  'Check if `@gabiliz/forge-react` is in `package.json`, then follow one of the next two sections.',
])}`,
    `## If the project already uses Forge UI

${steps([
  theme
    ? `${createTheme} If the project already has that file, replace all of its content.`
    : `If the project has a \`${THEME_FILE}\` from Token Studio, remove the file and its import.`,
  'Find where `@gabiliz/forge-react/styles.css` is imported, and make the imports match "Imports". Do not import it twice.',
  loadFont,
  packages.length > 1 && `Install what is missing: \`npm install ${packages.slice(1).join(' ')}\`.`,
  'Leave the components as they are. They read the CSS variables, so they change by themselves.',
])}`,
    `## If the project does not use Forge UI yet

${steps([
  `Install it: \`${install?.code}\`.`,
  theme && createTheme,
  'Add the lines under "Imports" to the root of the app.',
  loadFont,
  "Import components from `@gabiliz/forge-react`, for example `import { Button } from '@gabiliz/forge-react';`. Interactive components are already marked with `'use client'`.",
  "Do not replace the project's own components unless you are asked to.",
])}`,
    `## Imports

${block({ language: 'js', code: imports?.code ?? '' })}

${list([
  'Import each file once, at the root, and adjust the relative paths.',
  theme &&
    `The order matters. \`${THEME_FILE}\` has to load after \`@gabiliz/forge-react/styles.css\`, because both set the same variables with the same specificity and the last one wins. Check that a formatter or import sorter does not swap them.`,
  'Component styles are in the `forge.components` cascade layer. CSS outside a layer always wins over them, so a global rule such as `button { … }` or `a { … }` also changes Forge UI components. A reset in a layer that is declared after the Forge UI layers does the same. If components look wrong, put the reset in a layer that is declared before them.',
])}`,
    theme &&
      `## Theme file

\`${THEME_FILE}\`:

${block(theme)}`,
    (fonts.length > 0 || warnings.length > 0) &&
      `## Font

${[
  ...fonts.map((part) => {
    const intro = {
      js: 'Add these imports next to the ones above:',
      html: 'Add these tags to the `<head>`, the way the framework does it. In JSX, close the tags and write `crossOrigin`:',
      css: `Save this as \`${FONT_FILE}\`, next to \`${THEME_FILE}\`:`,
      sh: '',
    }[part.language];
    const after = {
      js: '',
      html: 'Keep the family name as it is, because the theme refers to it. If the stylesheet answers 400, Google has no font with that name, or the font has none of those weights: say so and ask which font or weights to use. If the project has a content security policy, allow `fonts.googleapis.com` in `style-src` and `fonts.gstatic.com` in `font-src`.',
      css: `${part.note} You do not have this file, so ask for it. Do not download a font with a similar name.`,
      sh: '',
    }[part.language];
    return [intro, block(part), after].filter(Boolean).join('\n\n');
  }),
  ...warnings.map((warning) => `${warning} Ask where to get it.`),
].join('\n\n')}`,
    `## Light, dark and high contrast

${list([
  'With only the stylesheets, the page follows the light or dark setting of the operating system. This needs no JavaScript.',
  'The `data-theme` attribute on `<html>` fixes a theme: `light`, `dark` or `high-contrast`. If the project supports only one theme, set that attribute and stop here.',
  'To let visitors choose, wrap the app in `ThemeProvider` and use the `useTheme` hook, both from `@gabiliz/forge-react/theme`. `const { theme, resolvedTheme, setTheme } = useTheme()`, and `setTheme` takes `system`, `light`, `dark` or `high-contrast`. It saves the choice and sets `data-theme`.',
  'If pages are rendered on a server, also put `<script dangerouslySetInnerHTML={{ __html: getThemeScript() }} />` in the `<head>` and `suppressHydrationWarning` on `<html>`, so the page does not flash in the wrong theme. `getThemeScript` comes from `@gabiliz/forge-react/theme`.',
  'If the project already has a theme switch, make it set the same attribute. Do not add a second switch.',
])}`,
    `## Do not

${list([
  'Do not edit anything in `node_modules` or copy the package into the project.',
  'Do not write colors by hand in new code. Use the variables, such as `var(--forge-color-bg-surface)`, or `vars` from `@gabiliz/forge-react` in TypeScript. Fixed colors do not follow the theme.',
  `Do not change color values${theme ? ` in \`${THEME_FILE}\`` : ''}, not even to match a brand better. Their contrast was checked in every theme. If a color looks wrong, say so and leave the change to Token Studio.`,
  'Do not use `!important` to change components. CSS outside a layer already wins.',
])}`,
    `## Check your work

${steps([
  "Run the project's own type check, lint, tests and build.",
  `Open the app and run \`getComputedStyle(document.documentElement).getPropertyValue('--forge-color-accent-default')\` in the console. It should be \`${accent('light')}\` in the light theme and \`${accent('dark')}\` in the dark theme.${theme ? ' Another value means that the import order is wrong.' : ''}`,
  'Look at a page with `data-theme` set to `light`, `dark` and `high-contrast`, if the project supports them. Text, buttons and field borders should be easy to see in each one.',
  'Move through a page with the Tab key. The focus ring should always be visible.',
  fonts.length > 0 &&
    'In the network panel, check that the font loads without errors, and that text on the page uses it.',
  'Say what you changed, and list anything you could not check.',
])}`,
  ];
  return `${sections.filter(Boolean).join('\n\n')}\n`;
}
