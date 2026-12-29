import { describe, expect, it } from 'vitest';
import {
  activePalette,
  checkContrast,
  checkDocument,
  contrastRatio,
  currentBrand,
  currentColors,
  currentTint,
  defaultPaletteValues,
  harmonies,
  hasSameShape,
  PALETTES,
  type PaletteRoles,
  paletteValues,
  parsePalette,
  setTokenValue,
  setTokenValues,
  suggestRoles,
  type TokenDocument,
  tintColor,
  tintValues,
} from '../src/index.ts';
import { defaults, randomNumbers } from './documents.ts';

const PASTEL = ['#f3e0ec', '#ead5e6', '#f2befc', '#ca9ce1', '#685f74'];

const apply = (document: TokenDocument, roles: PaletteRoles) =>
  setTokenValues(document, paletteValues(document, defaults, roles));

function expectUsable(document: TokenDocument, label: string) {
  expect(checkDocument(document), label).toEqual([]);
  expect(
    checkContrast(document).filter(({ pass }) => !pass),
    label,
  ).toEqual([]);
}

describe('parsePalette', () => {
  it.each([
    'https://coolors.co/f3e0ec-ead5e6-f2befc-ca9ce1-685f74',
    'https://coolors.co/palette/f3e0ec-ead5e6-f2befc-ca9ce1-685f74',
    'coolors.co/F3E0EC-EAD5E6-F2BEFC-CA9CE1-685F74/',
    'My colors: https://www.coolors.co/f3e0ec-ead5e6-f2befc-ca9ce1-685f74?ref=share#top thanks',
    '#f3e0ec, #ead5e6, #f2befc, #ca9ce1, #685f74',
    'f3e0ec ead5e6\nf2befc;ca9ce1-685f74 F3E0EC',
    '["f3e0ec","ead5e6","f2befc","ca9ce1","685f74"]',
    '--decade: #f3e0ecff; --b: #ead5e6; --c: #f2befc; --d: #ca9ce1; --e: #685f74;',
  ])('reads %s', (text) => {
    expect(parsePalette(text)).toEqual({ value: PASTEL, error: null });
  });

  it('reads short colors marked with #', () => {
    expect(parsePalette('#fff #0a0').value).toEqual(['#ffffff', '#00aa00']);
  });

  it.each([
    ['', 'No colors found'],
    ['blue and green', 'No colors found'],
    ['#ffffff #FFFFFF', 'Only one color found'],
    ['#ffffff #12345', '"12345" is not a hex color'],
    ['f3e0ec ead5e', '"ead5e" is not a hex color'],
    ['#ffffff #00000080', 'see-through'],
    [Array.from({ length: 11 }, (_, i) => `#0000${10 + i}`).join(), 'Found 11 colors'],
    ['https://coolors.co/palettes/trending', 'no colors in it'],
    ['https://coolors.co/f3e0ec-ead5', 'no colors in it'],
    ['https://coolors.co', 'no colors in it'],
    ['https://evil.test/coolors.co/f3e0ec-ead5e6', 'Only Coolors links'],
    ['https://coolors.co.evil.test/f3e0ec-ead5e6', 'Only Coolors links'],
    ['https://notcoolors.co/f3e0ec-ead5e6', 'Only Coolors links'],
  ])('explains what is wrong with %j', (text, error) => {
    expect(parsePalette(text)).toEqual({ value: null, error: expect.stringContaining(error) });
  });
});

describe('suggestRoles', () => {
  it.each([
    ['pastels', PASTEL, { main: '#ca9ce1', tint: '#f3e0ec' }],
    ['grays', ['#ffffff', '#777777', '#111111'], { main: '#777777', tint: null }],
    ['only strong colors', ['#ff0000', '#0000ff'], { main: '#0000ff', tint: null }],
    [
      'a strong color with a soft one',
      ['#f4e3d5', '#b4482b'],
      { main: '#b4482b', tint: '#f4e3d5' },
    ],
  ])('%s', (_, colors, roles) => {
    expect(suggestRoles(colors)).toEqual(roles);
  });
});

describe('tinted neutrals', () => {
  it('keep white, black and the contrast of every gray', () => {
    const values = tintValues(defaults, '#ca9ce1');
    const before = tintValues(defaults, null);
    expect(values).toMatchObject({
      'core/color.json#color.gray.0': '#ffffff',
      'core/color.json#color.gray.1000': '#000000',
    });
    expect(Object.keys(values)).toEqual(Object.keys(before));
    for (const [id, value] of Object.entries(values)) {
      const ratio = (color = '') => contrastRatio(color, '#ffffff') ?? 0;
      expect(ratio(value) / ratio(before[id]), id).toBeCloseTo(1, 1);
    }
  });

  it('are recognized for every hue, and stay readable', () => {
    for (const color of ['#808080', ...hues()]) {
      const document = setTokenValues(defaults, tintValues(defaults, color));
      expectUsable(document, color);
      expect(currentTint(document, defaults), color).toBe(tintColor(color));
    }
  });

  it('tells the default and edited grays apart', () => {
    expect(currentTint(defaults, defaults)).toBeNull();
    const edited = setTokenValue(defaults, 'core/color.json#color.gray.500', '#7a6a6a');
    expect(currentTint(edited, defaults)).toBeUndefined();
  });
});

/** Colors around the wheel, a few degrees apart. */
function* hues() {
  const hex = (value: number) => Math.round(value).toString(16).padStart(2, '0');
  for (let degree = 0; degree < 360; degree += 7) {
    const channel = (offset: number) => 150 + 60 * Math.cos(((degree + offset) * Math.PI) / 180);
    yield `#${hex(channel(0))}${hex(channel(-120))}${hex(channel(120))}`;
  }
}

describe('paletteValues', () => {
  it('passes every check for any main color and tint together, also when applied twice', () => {
    const random = randomNumbers(3);
    const hex = (value: number) => value.toString(16).padStart(2, '0');
    const step = () => hex(Math.floor(random() * 6) * 51);
    const channel = [0, 64, 128, 191, 255].map(hex);
    for (const r of channel)
      for (const g of channel)
        for (const b of channel) {
          const roles = { main: `#${r}${g}${b}`, tint: `#${step()}${step()}${step()}` };
          const label = JSON.stringify(roles);
          const values = paletteValues(defaults, defaults, roles);
          const document = setTokenValues(defaults, values);
          expectUsable(document, label);
          expect(currentBrand(document), label).toBe(roles.main);
          expect(currentTint(document, defaults), label).toBe(tintColor(roles.tint));
          expect(paletteValues(document, defaults, roles), label).toEqual(values);
        }
  });

  it('does not depend on the palette before it, and can go back to the defaults', () => {
    const first = apply(defaults, { main: '#a3d615', tint: '#ca9ce1' });
    const roles = { main: '#8c2f51', tint: null };
    expect(apply(first, roles)).toEqual(apply(defaults, roles));
    expect(hasSameShape(first, defaults)).toBe(true);
    expect(setTokenValues(first, defaultPaletteValues(defaults))).toEqual(defaults);
  });
});

describe('suggested palettes', () => {
  it.each(PALETTES)('$name is valid, readable and recognized', (palette) => {
    const { colors, roles } = palette;
    expect(parsePalette(colors.join()).value).toEqual(colors);
    expect(colors).toContain(roles.main);
    if (roles.tint) expect(colors).toContain(roles.tint);
    const document = apply(defaults, roles);
    expectUsable(document, palette.name);
    expect(activePalette(document, defaults, PALETTES)).toBe(palette);
  });

  it('have different names, and none is in use by default', () => {
    expect(new Set(PALETTES.map(({ name }) => name)).size).toBe(12);
    expect(activePalette(defaults, defaults, PALETTES)).toBeUndefined();
  });
});

describe('harmonies', () => {
  it.each(['#2557d6', '#f3e0ec', '#ffffff', '#000000', '#777777', '#ffff00'])('from %s', (hex) => {
    const palettes = harmonies(hex);
    expect(harmonies(hex)).toEqual(palettes);
    for (const { name, colors, roles } of palettes) {
      expect(parsePalette(colors.join()).value, name).toEqual(colors);
      expect(roles.main).toBe(hex);
      expect(colors).toContain(roles.tint);
      expectUsable(apply(defaults, roles), name);
    }
  });
});

describe('a main color that is not a solid color', () => {
  const ACCENT = 'themes/light.json#color.accent.default';
  const BRAND = 'core/color.json#color.brand.600';
  const harbor = PALETTES.find(({ name }) => name === 'Harbor');

  it.each([
    [BRAND, '#2557d'],
    [BRAND, '#2557d680'],
    [BRAND, ''],
    [BRAND, 12],
    [BRAND, null],
    [ACCENT, '{color.brand.999}'],
    [ACCENT, 'nope'],
    [ACCENT, null],
  ])('is null with %s as %j', (id, value) => {
    const document = setTokenValue(defaults, id, value);
    expect(currentBrand(document)).toBeNull();
    const colors = currentColors(document, defaults, harbor ?? null);
    // The palette stays, to pick a new main color from.
    expect(colors).toEqual({ main: null, tint: null, palette: harbor, inUse: false });
  });

  it.each(['nope', '#11223380', 12])('is not one with a gray that is %j', (value) => {
    const document = setTokenValue(defaults, 'core/color.json#color.gray.600', value);
    expect(currentColors(document, defaults, null)).toMatchObject({
      main: '#2557d6',
      tint: undefined,
    });
  });

  it('can be corrected by any palette', () => {
    const broken = setTokenValues(defaults, { [BRAND]: '#2557d', [ACCENT]: 'nope' });
    expectUsable(apply(broken, { main: '#0b5cad', tint: null }), 'corrected');
  });
});
