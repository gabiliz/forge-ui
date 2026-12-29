import { describe, expect, it } from 'vitest';
import {
  checkContrast,
  checkDocument,
  colorDistance,
  colorName,
  type GenerateOptions,
  generatePalette,
  PALETTE_MOODS,
  PALETTES,
  paletteToText,
  paletteValues,
  parseColor,
  parsePalette,
  setTokenValues,
  toOklch,
} from '../src/index.ts';
import { defaults, randomNumbers } from './documents.ts';

const oklch = (hex: string) => {
  const color = parseColor(hex);
  if (!color) throw new Error(`Not a color: ${hex}`);
  return toOklch(color);
};
const seeds = (count: number) => Array.from({ length: count }, (_, i) => i);

const LOCKS: Record<string, (string | null)[]> = {
  nothing: [],
  pastels: ['#f3e0ec', null, '#ead5e6', null, '#f2befc'],
  'four pastels': ['#fde2e4', '#fad2e1', '#e2ece9', null, '#dfe7fd'],
  grays: [null, '#777777', '#7a7a7a', null, null],
  'four grays': ['#222222', '#777777', '#7a7a7a', '#cccccc', null],
  'black and white': ['#000000', null, null, null, '#ffffff'],
  'four strong colors': ['#ff0000', '#00ff00', null, '#0000ff', '#ffff00'],
  'the same color twice': [null, '#7c3aed', '#7c3aed', null, null],
  'one color': [null, null, null, '#15803d', null],
};

/** Checks what every result promises, whatever is locked. */
function expectGood(seed: number, options: GenerateOptions, label: string) {
  const palette = generatePalette(seed, options);
  const locked = options.locked ?? [];
  const { colors, roles, name } = palette;
  expect(generatePalette(seed, options), label).toEqual(palette);
  expect(colors, label).toHaveLength(5);
  expect(name, label).toMatch(/^[A-Z][a-z ]+$/);
  colors.forEach((color, i) => {
    if (locked[i]) expect(color, label).toBe(locked[i]);
    // A new color is never close to another one. Two locked colors can be.
    else
      colors.forEach((other, j) => {
        if (i !== j) expect(colorDistance(color, other), label).toBeGreaterThanOrEqual(0.09);
      });
  });
  expect(colors, label).toContain(roles.main);
  return palette;
}

describe('generatePalette', () => {
  it.each(Object.entries(LOCKS))('is readable in every theme with %s locked', (label, locked) => {
    for (const seed of seeds(12)) {
      const { colors, roles } = expectGood(seed, { locked }, `${label}, seed ${seed}`);
      expect(oklch(roles.main).c).toBeGreaterThan(0.05);
      if (locked.filter(Boolean).length <= 3) {
        expect(roles.tint).not.toBeNull();
        const lightness = colors.map((color) => oklch(color).l);
        expect(Math.max(...lightness) - Math.min(...lightness)).toBeGreaterThan(0.45);
      }
      const document = setTokenValues(defaults, paletteValues(defaults, defaults, roles));
      expect(checkDocument(document)).toEqual([]);
      expect(checkContrast(document).filter(({ pass }) => !pass)).toEqual([]);
    }
  });

  it('keeps its promises for random locks, seeds and moods', () => {
    const random = randomNumbers(5);
    const channel = () =>
      Math.floor(random() * 256)
        .toString(16)
        .padStart(2, '0');
    for (const run of seeds(300)) {
      const locked = seeds(5).map(() =>
        random() < 0.4 ? `#${channel()}${channel()}${channel()}` : null,
      );
      const mood = PALETTE_MOODS[run % PALETTE_MOODS.length] ?? 'any';
      const seed = Math.floor(random() * 2 ** 32);
      expectGood(seed, { locked, mood }, JSON.stringify({ seed, locked, mood }));
    }
  });

  it('returns the same colors when all are locked', () => {
    const locked = ['#ffffff', '#ffffff', '#777777', '#000000', '#7c3aed'];
    expect(generatePalette(1, { locked })).toMatchObject({
      colors: locked,
      roles: { main: '#7c3aed', tint: null },
    });
  });

  it('refuses a locked value that is not a solid color', () => {
    expect(() => generatePalette(1, { locked: ['red'] })).toThrow();
  });

  it('does not feel alike after 20 presses', () => {
    const palettes = seeds(20).map((seed) => generatePalette(seed));
    const mainHues = palettes.map(({ roles }) => colorName(roles.main).split(' ').at(-1));
    expect(new Set(mainHues).size).toBeGreaterThanOrEqual(6);
    expect(new Set(palettes.map(({ name }) => name)).size).toBeGreaterThanOrEqual(12);
    expect(new Set(palettes.map(({ mood }) => mood)).size).toBeGreaterThanOrEqual(8);
  });

  it('follows the mood', () => {
    const degrees = (hex: string) => ((oklch(hex).h * 180) / Math.PI + 360) % 360;
    for (const seed of seeds(40)) {
      const colors = (mood: GenerateOptions['mood']) =>
        generatePalette(seed, { mood: mood ?? 'any' }).colors;
      const chroma = (mood: GenerateOptions['mood']) =>
        Math.max(...colors(mood).map((color) => oklch(color).c));
      expect(chroma('soft')).toBeLessThan(0.14);
      expect(chroma('vivid')).toBeGreaterThan(0.11);
      expect(colors('dark').filter((color) => oklch(color).l < 0.56).length).toBeGreaterThan(1);
      // Pale colors move a few degrees when they are rounded to a hex code.
      for (const color of colors('warm')) {
        expect(degrees(color)).toBeGreaterThan(0);
        expect(degrees(color)).toBeLessThan(105);
      }
      for (const color of colors('cool')) {
        expect(degrees(color)).toBeGreaterThan(158);
        expect(degrees(color)).toBeLessThan(302);
      }
    }
  });
});

describe('names', () => {
  it.each([
    ['#ffffff', 'white'],
    ['#000000', 'black'],
    ['#777777', 'gray'],
    ['#dddddd', 'light gray'],
    ['#dc2626', 'vivid red'],
    ['#ea580c', 'vivid orange'],
    ['#ffd400', 'vivid yellow'],
    ['#6b4423', 'brown'],
    ['#84cc16', 'vivid lime'],
    ['#15803d', 'green'],
    ['#0f766e', 'teal'],
    ['#0ea5e9', 'sky blue'],
    ['#2557d6', 'vivid blue'],
    ['#2e1065', 'dark violet'],
    ['#f2befc', 'soft purple'],
    ['#f9a8d4', 'soft pink'],
    ['#fdf2f8', 'pale pink'],
  ])('%s is %s', (hex, name) => {
    expect(colorName(hex)).toBe(name);
  });
});

describe('paletteToText', () => {
  it('writes a hex list and a Coolors link', () => {
    expect(paletteToText(['#F3E0EC', '#ca9ce1'])).toEqual({
      hex: '#f3e0ec, #ca9ce1',
      link: 'https://coolors.co/f3e0ec-ca9ce1',
    });
  });

  it('is read back by parsePalette', () => {
    for (const { colors } of [...PALETTES, ...seeds(20).map((seed) => generatePalette(seed))]) {
      const { hex, link } = paletteToText(colors);
      expect(parsePalette(hex).value).toEqual(colors);
      expect(parsePalette(link).value).toEqual(colors);
    }
  });
});
