import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  checkContrast,
  checkDocument,
  cssVariables,
  THEME_NAMES,
  TOKEN_FILES,
  type TokenDocument,
} from '@gabiliz/forge-shared';
import { describe, expect, it } from 'vitest';

// The rules live in packages/shared, so the Token Studio blocks exactly what fails here.
const root = join(import.meta.dirname, '..');
const document = Object.fromEntries(
  TOKEN_FILES.map((file) => [file, JSON.parse(readFileSync(join(root, 'src', file), 'utf8'))]),
) as TokenDocument;

type TokenTree = { [key: string]: TokenTree | unknown };

/** Dot paths of every token in a file. */
const keys = (tree: unknown, prefix = ''): string[] =>
  Object.entries(tree as TokenTree).flatMap(([key, value]) => {
    if (key.startsWith('$')) return [];
    const path = prefix ? `${prefix}.${key}` : key;
    return value && typeof value === 'object' && '$value' in value ? [path] : keys(value, path);
  });

const motionNames = keys(
  JSON.parse(readFileSync(join(root, 'src/core/motion.json'), 'utf8')) as TokenTree,
).map((path) => `--forge-${path.replaceAll('.', '-')}`);

it('every value is valid', () => {
  expect(checkDocument(document)).toEqual([]);
});

describe.each(THEME_NAMES)('%s theme contrast', (theme) => {
  const results = checkContrast(document).filter((result) => result.theme === theme);

  it.each(results)('$foreground on $background', ({ ratio, required }) => {
    expect(ratio).toBeGreaterThanOrEqual(required);
  });
});

describe('Token Studio preview', () => {
  /** Reads `--name: value` pairs from a built file and follows `var()` references. */
  const parse = (file: string) =>
    Object.fromEntries(
      [...readFileSync(join(root, 'dist/css', file), 'utf8').matchAll(/(--[\w-]+): (.+);/g)].map(
        ([, name, value]) => [name, value],
      ),
    ) as Record<string, string>;

  it.each(THEME_NAMES)('uses the same CSS values as the build (%s)', (theme) => {
    const core = parse('core.css');
    // The Studio does not edit motion (ADR 0009). Remove exactly the tokens of that file, so any
    // other variable the Studio does not know still fails here.
    for (const name of motionNames) {
      expect(core).toHaveProperty([name]);
      delete core[name];
    }
    const semantic = Object.fromEntries(
      Object.entries(parse(`themes/${theme}.css`)).map(([name, value]) => [
        name,
        value.replace(/^var\((.+)\)$/, (_, reference: string) => core[reference] ?? ''),
      ]),
    );
    expect(cssVariables(document, theme)).toEqual({ ...core, ...semantic });
  });
});

describe('theme parity', () => {
  it('every theme defines exactly the same semantic tokens', () => {
    const [first, ...rest] = THEME_NAMES.map((name) =>
      keys(document[`themes/${name}.json`]).sort(),
    );
    for (const other of rest) expect(other).toEqual(first);
  });
});
