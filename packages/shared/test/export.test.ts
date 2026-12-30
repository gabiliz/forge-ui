import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  exportProject,
  type FontSources,
  fontValues,
  MONO_FONT,
  PALETTES,
  paletteValues,
  setTokenValue,
  setTokenValues,
  type TokenDocument,
  themeCss,
} from '../src/index.ts';
import { defaults } from './documents.ts';

const react = join(import.meta.dirname, '../../react');
const rounded = setTokenValue(defaults, 'core/dimension.json#radius.md', '1rem');
const withFont = (family: string, document = defaults) =>
  setTokenValues(document, fontValues(family, 'sans'));

function ready(document: TokenDocument, sources?: FontSources) {
  const result = exportProject(document, defaults, sources);
  if (result.state === 'blocked') throw new Error(result.reasons.map((r) => r.message).join('\n'));
  const code = (id: string) => result.parts.filter((p) => p.id === id).map((p) => p.code);
  return { ...result, code };
}

describe('exportProject', () => {
  it('needs no stylesheet for the defaults, but still installs and imports', () => {
    const result = ready(defaults);
    expect(result.state).toBe('default');
    expect(result.code('install')).toEqual(['npm install @gabiliz/forge-react @fontsource/inter']);
    expect(result.code('imports')).toEqual(["import '@gabiliz/forge-react/styles.css';"]);
    expect(result.code('theme')).toEqual([]);
    expect(result.agentInstructions).not.toContain('## Theme file');
    expect(result.agentInstructions).toContain('remove the file and its import');
  });

  it('has the theme after the styles of Forge UI', () => {
    const result = ready(rounded);
    expect(result.state).toBe('customized');
    expect(result.code('theme')).toEqual([themeCss(rounded, defaults)]);
    expect(result.code('imports')).toEqual([
      "import '@gabiliz/forge-react/styles.css';\nimport './forge-theme.css';",
    ]);
  });

  it('says why it is blocked', () => {
    const document = setTokenValues(defaults, {
      'core/dimension.json#space.4': '1em',
      'themes/light.json#color.fg.muted': '{color.gray.500}',
    });
    const result = exportProject(document, defaults);
    expect(result.state === 'blocked' && result.reasons).toEqual([
      {
        kind: 'value',
        tokenId: 'core/dimension.json#space.4',
        message: expect.stringMatching(/^space\.4: Use a number/),
      },
      ...['page', 'card', 'highlight'].map((name) => ({
        kind: 'contrast',
        message: expect.stringMatching(
          `^In the light theme: Muted text is too light for the ${name} background. It has`,
        ),
        result: expect.objectContaining({ foreground: 'fg.muted', pass: false }),
      })),
    ]);
  });
});

describe('font setup', () => {
  it('imports only weights that Fontsource has', () => {
    const document = setTokenValues(withFont('Space Grotesk'), {
      'core/typography.json#font.weight.regular': 250,
      'core/typography.json#font.weight.bold': 900,
    });
    expect(ready(document).code('font')).toEqual([
      [300, 500, 600, 700].map((w) => `import '@fontsource/space-grotesk/${w}.css';`).join('\n'),
    ]);
  });

  it('links Google Fonts', () => {
    const result = ready(withFont('Playfair Display'), { 'Playfair Display': 'google' });
    expect(result.code('install')).toEqual(['npm install @gabiliz/forge-react']);
    expect(result.code('font')[0]).toContain(
      'href="https://fonts.googleapis.com/css2?family=Playfair+Display:wght@400;500;600;700&display=swap"',
    );
    // Without the weights Google assumes 400, so it answers the same.
    expect(result.agentInstructions).toContain('ask which font or weights to use');
    expect(result.agentInstructions).not.toContain('remove `:wght');
  });

  it('declares an own font file, and imports the stylesheet that does it', () => {
    const result = ready(withFont('Brand Sans'), { 'Brand Sans': 'ttf' });
    expect(result.code('font')[0]).toContain(
      "src: url('./fonts/brand-sans.ttf') format('truetype');",
    );
    expect(result.code('imports')[0]?.split('\n')).toEqual([
      "import '@gabiliz/forge-react/styles.css';",
      "import './forge-font.css';",
      "import './forge-theme.css';",
    ]);
  });

  it.each([
    [
      'variable',
      { format: 'woff2', variable: true },
      'font-weight: 1 1000;\n}',
      'is a variable font',
    ],
    ['static', { format: 'woff2', variable: false }, 'font-display: swap;\n}', null],
    [
      'unknown',
      'woff2',
      '/* If this is a variable font, add: font-weight: 1 1000; */\n}',
      'If "Brand',
    ],
  ] as const)('gives a %s own font the weights it needs', (_, source, end, note) => {
    const result = ready(withFont('Brand Sans'), { 'Brand Sans': source });
    const [code = ''] = result.code('font');
    expect(code.trimEnd().endsWith(end)).toBe(true);
    const said = result.parts.find(({ id }) => id === 'font')?.note ?? '';
    // The instructions carry the same CSS and the same words.
    expect(result.agentInstructions).toContain(code.trimEnd());
    expect(result.agentInstructions).toContain(said);
    if (note) expect(said).toContain(note);
    else expect(`${code}${said}`).not.toMatch(/variable|font-weight/);
  });

  it('warns about a font from an unknown place', () => {
    const result = ready(withFont('Comic Neue'));
    expect(result.code('font')).toEqual([]);
    expect(result.warnings).toEqual([expect.stringContaining('"Comic Neue"')]);
    expect(result.agentInstructions).toContain('"Comic Neue" comes from');
  });

  it('loads the mono font only when it changed, and nothing for system fonts', () => {
    const system = setTokenValue(defaults, 'core/typography.json#font.family.sans', [
      'system-ui',
      'sans-serif',
    ]);
    expect(ready(system).code('font')).toEqual([]);
    const mono = setTokenValues(system, fontValues('Fira Code', 'mono', MONO_FONT));
    expect(ready(mono, { 'Fira Code': 'google' }).code('font')[0]).toContain('Fira+Code');
  });
});

describe('agent instructions', () => {
  const themed = setTokenValues(
    defaults,
    paletteValues(defaults, defaults, PALETTES[10]?.roles ?? { main: '#000000', tint: null }),
  );
  const variants = {
    default: ready(defaults),
    fontsource: ready(withFont('Nunito', themed)),
    google: ready(withFont('Lora', themed), { Lora: 'google' }),
    file: ready(withFont('Brand Sans', themed), { 'Brand Sans': 'woff2' }),
    unknown: ready(withFont('Comic Neue', themed)),
  };

  it.each(Object.entries(variants))('%s: has every part, in complete Markdown', (_, result) => {
    const text = result.agentInstructions;
    for (const { id, code } of result.parts)
      if (id !== 'install') expect(text).toContain(code.trimEnd());
    expect(text.match(/^```/gm)?.length).toBe((result.parts.length - 1) * 2);
    expect(text).not.toMatch(/undefined|null|\[object|\bfalse\b/);
    expect(text).not.toMatch(/\n{3}/);
  });

  it('uses only entry points and names that the packages have', () => {
    const { exports } = JSON.parse(readFileSync(join(react, 'package.json'), 'utf8'));
    const theme = readFileSync(join(react, 'src/theme/index.ts'), 'utf8');
    const index = readFileSync(join(react, 'src/index.ts'), 'utf8');
    for (const { agentInstructions } of Object.values(variants)) {
      const paths = [...agentInstructions.matchAll(/@gabiliz\/forge-react(\/[\w.-]+)?/g)];
      expect(paths.length).toBeGreaterThan(5);
      for (const [, path = ''] of paths) expect(exports).toHaveProperty([`.${path}`]);
      expect(agentInstructions).not.toContain('@gabiliz/forge-tokens');
    }
    for (const name of ['ThemeProvider', 'useTheme', 'getThemeScript']) {
      expect(theme).toContain(`  ${name},`);
      expect(variants.default.agentInstructions).toContain(name);
    }
    expect(index).toMatch(/export \{ Button,/);
    expect(index).toMatch(/\bvars \} from '@gabiliz\/forge-tokens'/);
    expect(existsSync(join(react, 'src/styles.css'))).toBe(true);
    expect(readFileSync(join(react, 'src/styles.css'), 'utf8')).toContain('forge.components');
  });
});
