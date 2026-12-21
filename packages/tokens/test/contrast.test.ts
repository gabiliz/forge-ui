import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const src = join(dirname(fileURLToPath(import.meta.url)), '..', 'src');
const load = (path: string): TokenTree => JSON.parse(readFileSync(join(src, path), 'utf8'));

type TokenTree = { [key: string]: TokenTree | unknown };

function lookup(tree: TokenTree, path: string): string {
  const node = path.split('.').reduce<unknown>((acc, key) => (acc as TokenTree)?.[key], tree);
  const value = (node as { $value?: unknown } | undefined)?.$value;
  if (typeof value !== 'string') throw new Error(`Token "${path}" not found`);
  const ref = value.match(/^\{(.+)\}$/);
  return ref?.[1] ? lookup(tree, ref[1]) : value;
}

function luminance(hex: string): number {
  const channels = hex
    .replace('#', '')
    .match(/../g)
    ?.map((pair) => Number.parseInt(pair, 16) / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  if (channels?.length !== 3) throw new Error(`Unsupported color "${hex}"`);
  const [r, g, b] = channels as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG 2.x contrast ratio. */
function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

const core = load('core/color.json');

/** [foreground, background, kind] — `text` needs 4.5:1 (AA) or 7:1 (AAA); `ui` needs 3:1. */
const PAIRS: [string, string, 'text' | 'ui'][] = [
  ['fg.default', 'bg.canvas', 'text'],
  ['fg.default', 'bg.surface', 'text'],
  ['fg.default', 'bg.subtle', 'text'],
  ['fg.muted', 'bg.canvas', 'text'],
  ['fg.muted', 'bg.surface', 'text'],
  ['fg.on-accent', 'accent.default', 'text'],
  ['fg.on-accent', 'accent.hover', 'text'],
  ['accent.fg', 'bg.canvas', 'text'],
  ['danger.fg', 'danger.bg', 'text'],
  ['success.fg', 'success.bg', 'text'],
  ['warning.fg', 'warning.bg', 'text'],
  ['border.strong', 'bg.canvas', 'ui'],
  ['border.focus', 'bg.canvas', 'ui'],
  ['border.focus', 'bg.surface', 'ui'],
];

const THEMES = [
  { name: 'light', textMin: 4.5 },
  { name: 'dark', textMin: 4.5 },
  { name: 'high-contrast', textMin: 7 },
] as const;

describe.each(THEMES)('$name theme contrast', ({ name, textMin }) => {
  const tree = { ...load(`themes/${name}.json`) } as TokenTree;
  const color = { ...(core.color as TokenTree), ...(tree.color as TokenTree) };
  const resolve = (path: string) => lookup({ color }, `color.${path}`);

  it.each(PAIRS)('%s on %s', (fg, bg, kind) => {
    const ratio = contrast(resolve(fg), resolve(bg));
    expect(ratio).toBeGreaterThanOrEqual(kind === 'text' ? textMin : 3);
  });
});

describe('theme parity', () => {
  const keys = (tree: unknown, prefix = ''): string[] =>
    Object.entries(tree as TokenTree).flatMap(([key, value]) => {
      if (key.startsWith('$')) return [];
      const path = prefix ? `${prefix}.${key}` : key;
      return value && typeof value === 'object' && '$value' in value ? [path] : keys(value, path);
    });

  it('every theme defines exactly the same semantic tokens', () => {
    const [first, ...rest] = THEMES.map(({ name }) => keys(load(`themes/${name}.json`)).sort());
    for (const other of rest) expect(other).toEqual(first);
  });
});
