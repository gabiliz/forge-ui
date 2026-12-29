import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  activeOption,
  brandScale,
  brandValues,
  checkContrast,
  checkDocument,
  contrastRatio,
  currentBrand,
  diffDocuments,
  hasSameShape,
  resolveTheme,
  serializeJson,
  setTokenValue,
  styleOptions,
  type ThemeName,
  TOKEN_FILES,
  type TokenDocument,
  themeCss,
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
      'light fg.muted/bg.subtle',
    ]);
  });

  it('fails when a color is translucent, because the result depends on what is behind it', () => {
    const translucent = setTokenValue(document, canvas, '{color.alpha.black-50}');
    const result = checkContrast(translucent).find((r) => r.background === 'bg.canvas');
    expect(result).toMatchObject({ ratio: null, pass: false, level: null });
  });
});

const withValues = (values: Record<string, unknown>) =>
  Object.entries(values).reduce(
    (result, [id, value]) => setTokenValue(result, id, value),
    document,
  );
const withBrand = (hex: string) => withValues(brandValues(document, hex));

describe('brand color', () => {
  const solid = (hex: string, theme: ThemeName) => {
    const colors = resolveTheme(withBrand(hex), theme);
    return [colors.get('accent.default'), colors.get('fg.on-accent')];
  };

  it('gives a valid document that passes every contrast check, for any color', () => {
    const channel = [0, 51, 102, 153, 204, 255];
    const hex = (value: number) => value.toString(16).padStart(2, '0');
    for (const r of channel)
      for (const g of channel)
        for (const b of channel) {
          const color = `#${hex(r)}${hex(g)}${hex(b)}`;
          const branded = withBrand(color);
          expect(checkDocument(branded), color).toEqual([]);
          expect(checkContrast(branded).filter((result) => !result.pass)).toEqual([]);
          expect(currentBrand(branded), color).toBe(color);
        }
  });

  it('puts the exact color on buttons, with text that is readable on it', () => {
    expect(solid('#15803d', 'light')).toEqual(['#15803d', '#ffffff']);
    expect(solid('#e5ae00', 'light')).toEqual(['#e5ae00', '#0f1115']);
    expect(solid('#e5ae00', 'dark')).toEqual(['#e5ae00', '#0f1115']);
  });

  it('uses a nearby shade where the color would disappear into the page', () => {
    expect(solid('#ffffff', 'light')[0]).not.toBe('#ffffff');
    expect(solid('#ffffff', 'dark')[0]).toBe('#ffffff');
  });

  it('keeps the shades of the default blue', () => {
    expect(brandScale('#2557d6').exact).toBe(6);
    expect(resolveTheme(withBrand('#2557d6'), 'dark').get('border.focus')).toBe('#5b8bf7');
  });

  it('reads the default, and knows sets without a brand palette', () => {
    expect(currentBrand(document)).toBe('#2557d6');
    const old = structuredClone(document);
    delete (old['core/color.json'].color as Record<string, unknown>).brand;
    expect(currentBrand(old)).toBeNull();
  });
});

describe('project style', () => {
  const groups = Object.entries(styleOptions(document));

  it.each(groups)('%s: every option is valid, and is recognized once applied', (_, options) => {
    for (const option of options) {
      const styled = withValues(option.values);
      expect(checkDocument(styled), option.name).toEqual([]);
      expect(activeOption(styled, options)).toBe(option);
    }
  });

  it.each(groups)('%s: starts on the default', (_, options) => {
    expect(['Default', 'Inter']).toContain(activeOption(document, options)?.name);
  });

  it('keeps pills round, and scales the rest together', () => {
    const { corners, spacing } = styleOptions(document);
    expect(corners[0]?.values).not.toHaveProperty(['core/dimension.json#radius.full']);
    expect(spacing[0]?.values).toMatchObject({
      'core/dimension.json#space.1': '0.1875rem',
      'core/dimension.json#space.4': '0.75rem',
    });
  });

  it('knows a group that was edited by hand', () => {
    const { corners } = styleOptions(document);
    expect(activeOption(withValues({ 'core/dimension.json#radius.md': '1rem' }), corners)).toBe(
      undefined,
    );
  });
});

describe('themeCss', () => {
  it('is null when nothing changed', () => {
    expect(themeCss(document, document)).toBeNull();
  });

  it('has only what changed', () => {
    const css = themeCss(
      setTokenValue(document, 'core/dimension.json#radius.md', '1rem'),
      document,
    );
    expect(css).toContain(':root {\n  --forge-radius-md: 1rem;\n}');
    expect(css?.match(/--forge/g)).toHaveLength(1);
  });

  it('repeats a color in every theme, so the light one does not leak into the dark theme', () => {
    const css = themeCss(setTokenValue(document, canvas, '{color.gray.50}'), document) ?? '';
    expect(css).toMatch(/:root, \[data-theme="light"\] \{\s+--forge-color-bg-canvas: #f7f8fa;/);
    expect(css).toMatch(/:root:not\(\[data-theme\]\) \{\s+--forge-color-bg-canvas: #0f1115;/);
    expect(css).toMatch(/\n\[data-theme="dark"\] \{\s+--forge-color-bg-canvas: #0f1115;/);
    expect(css).toMatch(/\[data-theme="high-contrast"\] \{\s+--forge-color-bg-canvas: #000000;/);
  });
});
