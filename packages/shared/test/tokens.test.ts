import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  checkContrast,
  checkDocument,
  contrastRatio,
  diffDocuments,
  hasSameShape,
  serializeJson,
  setTokenValue,
  TOKEN_FILES,
  type TokenDocument,
  tokenDocumentSchema,
} from '../src/index.ts';

const src = join(import.meta.dirname, '../../tokens/src');
const read = (file: string) => readFileSync(join(src, file), 'utf8');
const document = Object.fromEntries(
  TOKEN_FILES.map((file) => [file, JSON.parse(read(file))]),
) as TokenDocument;

const blue600 = 'core/color.json#color.blue.600';
const canvas = 'themes/light.json#color.bg.canvas';
const issuesFor = (id: string, value: unknown) => checkDocument(setTokenValue(document, id, value));

describe('the tokens in the repository', () => {
  it('are a valid document', () => {
    expect(tokenDocumentSchema.parse(document)).toEqual(document);
    expect(checkDocument(document)).toEqual([]);
  });

  it.each(TOKEN_FILES)('%s is serialized exactly as it is on disk', (file) => {
    expect(serializeJson(document[file])).toBe(read(file));
  });
});

describe('checkDocument', () => {
  it.each([
    [blue600, 'red'],
    [blue600, '#fff'],
    [blue600, '#2557d6; background: url(//evil.test)'],
    [canvas, '#ffffff'],
    [canvas, '{color.gray.51}'],
    [canvas, '{space.4}'],
    ['core/dimension.json#space.4', '1em'],
    ['core/dimension.json#space.4', '-1rem'],
    ['core/typography.json#font.weight.bold', '700'],
    ['core/typography.json#font.weight.bold', 1001],
    ['core/typography.json#font.line-height.tight', 0],
    ['core/typography.json#font.family.sans', []],
    ['core/typography.json#font.family.sans', ["Inter'; }"]],
    ['core/shadow.json#shadow.sm', { color: '#000000' }],
  ])('rejects %s = %j and names the token', (id, value) => {
    expect(issuesFor(id, value)).toEqual([{ id, message: expect.any(String) }]);
  });

  it('accepts valid edits', () => {
    expect(issuesFor(blue600, '#0000ff')).toEqual([]);
    expect(issuesFor(canvas, '{color.gray.50}')).toEqual([]);
  });
});

describe('setTokenValue', () => {
  it('does not change the original document', () => {
    const next = setTokenValue(document, blue600, '#0000ff');
    expect(diffDocuments(document, next)).toEqual([
      {
        id: blue600,
        file: 'core/color.json',
        path: 'color.blue.600',
        type: 'color',
        before: '#2557d6',
        after: '#0000ff',
      },
    ]);
    expect(diffDocuments(document, setTokenValue(next, blue600, '#2557d6'))).toEqual([]);
  });

  it('throws for unknown tokens', () => {
    expect(() => setTokenValue(document, 'core/color.json#color.pink.1', '#000000')).toThrow();
  });
});

describe('hasSameShape', () => {
  it('ignores values', () => {
    expect(hasSameShape(document, setTokenValue(document, blue600, '#0000ff'))).toBe(true);
  });

  it('notices added, removed and retyped tokens', () => {
    const edit = (change: (color: Record<string, Record<string, unknown>>) => void) => {
      const copy = structuredClone(document);
      change(copy['core/color.json'].color as Record<string, Record<string, unknown>>);
      return hasSameShape(document, copy);
    };
    expect(edit((color) => Object.assign(color, { pink: { 1: { $value: '#ff00ff' } } }))).toBe(
      false,
    );
    expect(edit((color) => delete color.blue?.['600'])).toBe(false);
    expect(edit((color) => Object.assign(color, { $type: 'dimension' }))).toBe(false);
  });
});

describe('contrast', () => {
  it('matches the WCAG reference values', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21);
    expect(contrastRatio('#ffffff', '#777777')).toBeCloseTo(4.48, 2);
  });

  it('flags every pair a change breaks, in every theme that uses the color', () => {
    const broken = setTokenValue(document, 'core/color.json#color.gray.600', '#cccccc');
    const failures = checkContrast(broken).filter((result) => !result.pass);
    expect(failures.map((f) => `${f.theme} ${f.foreground}/${f.background}`)).toEqual([
      'light fg.muted/bg.canvas',
      'light fg.muted/bg.surface',
    ]);
  });

  it('fails when a color is translucent, because the result depends on what is behind it', () => {
    const translucent = setTokenValue(document, canvas, '{color.alpha.black-50}');
    const result = checkContrast(translucent).find((r) => r.background === 'bg.canvas');
    expect(result).toMatchObject({ ratio: null, pass: false, level: null });
  });
});
