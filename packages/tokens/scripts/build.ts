/**
 * Compiles the DTCG token source into:
 *   dist/css/core.css            primitives (palette, space, radius, type, shadow, motion) on :root
 *   dist/css/themes/<name>.css   semantic and series color tokens for one theme
 *   dist/css/tokens.css          everything above in one file (the default `@gabiliz/forge-tokens/css` entry)
 *   dist/js/*                    TS constants: raw core values + `vars` (CSS variable references)
 */
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { THEMES, type ThemeConfig } from '@gabiliz/forge-shared';
import StyleDictionary from 'style-dictionary';
import type { Format, TransformedToken } from 'style-dictionary/types';
import { fileHeader, formattedVariables } from 'style-dictionary/utils';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = (glob: string) => join(root, 'src', glob);
const dist = (path: string) => join(root, 'dist', path);

const PREFIX = 'forge';
const CORE_SOURCE = [src('core/**/*.json')];
/** The series colors are in their own files, because the Token Studio does not edit them (ADR 0010). */
const themeSource = (name: string) => [
  src(`themes/${name}.json`),
  src(`themes/series/${name}.json`),
];
const isSemantic = (token: TransformedToken) => token.filePath.includes('/themes/');
const isInVars = (token: TransformedToken) => !token.filePath.endsWith('/core/data-color.json');

/** A CSS block for one theme: `color-scheme` + semantic variables, optionally inside a media query. */
const cssThemeFormat: Format = {
  name: 'forge/css-theme',
  format: async ({ dictionary, file, options }) => {
    const { selector, colorScheme, media } = options as Pick<
      ThemeConfig,
      'selector' | 'colorScheme' | 'media'
    >;
    const variables = formattedVariables({
      format: 'css',
      dictionary,
      outputReferences: true,
      usesDtcg: true,
    });
    const block = `${selector} {\n  color-scheme: ${colorScheme};\n${variables}\n}`;
    const body = media ? `${media} {\n${block.replace(/^/gm, '  ')}\n}` : block;
    return `${await fileHeader({ file })}${body}\n`;
  },
};

type VarTree = { [key: string]: string | VarTree };

/** `vars.color.bg.canvas === 'var(--forge-color-bg-canvas)'` — theme-agnostic references for TS consumers. */
function buildVarTree(tokens: TransformedToken[]): VarTree {
  const tree: VarTree = {};
  for (const token of tokens) {
    let node = tree;
    token.path.forEach((segment, index) => {
      if (index === token.path.length - 1) {
        node[segment] = `var(--${token.name})`;
      } else {
        node[segment] ??= {};
        node = node[segment] as VarTree;
      }
    });
  }
  return tree;
}

const jsVarsFormat: Format = {
  name: 'forge/js-vars',
  format: ({ dictionary }) =>
    `export const vars = ${JSON.stringify(buildVarTree(dictionary.allTokens), null, 2)};\n`,
};

const dtsVarsFormat: Format = {
  name: 'forge/dts-vars',
  format: ({ dictionary }) =>
    `export declare const vars: ${JSON.stringify(buildVarTree(dictionary.allTokens), null, 2)};\n`,
};

StyleDictionary.registerFormat(cssThemeFormat);
StyleDictionary.registerFormat(jsVarsFormat);
StyleDictionary.registerFormat(dtsVarsFormat);

async function buildCore() {
  const sd = new StyleDictionary({
    source: CORE_SOURCE,
    log: { verbosity: 'default' },
    platforms: {
      css: {
        transformGroup: 'css',
        prefix: PREFIX,
        buildPath: `${dist('css')}/`,
        files: [
          { destination: 'core.css', format: 'css/variables', options: { selector: ':root' } },
        ],
      },
      js: {
        transformGroup: 'js',
        prefix: PREFIX,
        buildPath: `${dist('js')}/`,
        files: [
          { destination: 'core.js', format: 'javascript/es6' },
          { destination: 'core.d.ts', format: 'typescript/es6-declarations' },
        ],
      },
    },
  });
  await sd.buildAllPlatforms();
}

async function buildTheme(theme: ThemeConfig) {
  const sd = new StyleDictionary({
    source: [...CORE_SOURCE, ...themeSource(theme.source)],
    // Theme files intentionally reference primitives that live in core.css, so the
    // "filtered out token references" warning is expected here.
    log: { verbosity: 'default', warnings: 'disabled' },
    platforms: {
      css: {
        transformGroup: 'css',
        prefix: PREFIX,
        buildPath: `${dist('css/themes')}/`,
        files: [
          {
            destination: `${theme.name}.css`,
            format: cssThemeFormat.name,
            filter: isSemantic,
            options: theme,
          },
        ],
      },
    },
  });
  await sd.buildAllPlatforms();
}

/**
 * Every token (core + semantic) has the same name in every theme, so one theme is enough for `vars`.
 * The palette behind the series colors stays out: only `color.series` should use it, and every app
 * that imports `vars` downloads all of it.
 */
async function buildVars() {
  const sd = new StyleDictionary({
    source: [...CORE_SOURCE, ...themeSource('light')],
    log: { verbosity: 'default' },
    platforms: {
      js: {
        transformGroup: 'css',
        prefix: PREFIX,
        buildPath: `${dist('js')}/`,
        files: [
          { destination: 'vars.js', format: jsVarsFormat.name, filter: isInVars },
          { destination: 'vars.d.ts', format: dtsVarsFormat.name, filter: isInVars },
        ],
      },
    },
  });
  await sd.buildAllPlatforms();
}

async function writeBundles() {
  const parts = [dist('css/core.css'), ...THEMES.map((t) => dist(`css/themes/${t.name}.css`))];
  const css = await Promise.all(parts.map((path) => readFile(path, 'utf8')));
  await writeFile(dist('css/tokens.css'), css.join('\n'));

  const themeNames = [...new Set(THEMES.map((t) => t.source))];
  const tuple = `[${themeNames.map((name) => `'${name}'`).join(', ')}]`;
  const reexports = `export * from './core.js';\nexport * from './vars.js';\n\n`;
  await writeFile(dist('js/index.js'), `${reexports}export const themes = ${tuple};\n`);
  await writeFile(
    dist('js/index.d.ts'),
    `${reexports}export declare const themes: readonly ${tuple};\nexport type Theme = (typeof themes)[number];\n`,
  );
}

await rm(dist(''), { recursive: true, force: true });
await mkdir(dist('css/themes'), { recursive: true });
await buildCore();
for (const theme of THEMES) await buildTheme(theme);
await buildVars();
await writeBundles();
