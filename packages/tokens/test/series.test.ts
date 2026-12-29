import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  contrastRatio,
  parseColor,
  type Rgba,
  THEME_NAMES,
  type ThemeName,
  TOKEN_FILES,
  toOklch,
} from '@gabiliz/forge-shared';
import { describe, expect, it } from 'vitest';
import { vars } from '../dist/js/index.js';

const root = join(import.meta.dirname, '..');
const dist = join(root, 'dist/css');
const COUNT = 6;

/** The values the browser ends up with, from the built CSS. */
function resolve(theme: ThemeName) {
  const read = (file: string) =>
    new Map(
      [...readFileSync(join(dist, file), 'utf8').matchAll(/--forge-([\w-]+): (.+);/g)].map(
        ([, name, value]) => [name, value] as const,
      ),
    );
  const all = new Map([...read('core.css'), ...read(`themes/${theme}.css`)]);
  return (name: string) => {
    const value = all.get(name) ?? '';
    const reference = value.match(/^var\(--forge-([\w-]+)\)$/)?.[1];
    return reference ? (all.get(reference) ?? '') : value;
  };
}

const seriesOf = (theme: ThemeName) =>
  Array.from({ length: COUNT }, (_, i) => resolve(theme)(`color-series-${i + 1}`));

/**
 * What someone who lacks one kind of cone sees, at full severity. The matrices are from Machado,
 * Oliveira and Fernandes (2009), and work on linear RGB.
 */
const DEFICIENCIES = {
  protanopia: [
    [0.152286, 1.052583, -0.204868],
    [0.114503, 0.786281, 0.099216],
    [-0.003882, -0.048116, 1.051998],
  ],
  deuteranopia: [
    [0.367322, 0.860646, -0.227968],
    [0.280085, 0.672501, 0.047413],
    [-0.01182, 0.04294, 0.968881],
  ],
  tritanopia: [
    [1.255528, -0.076749, -0.178779],
    [-0.078411, 0.930809, 0.147602],
    [0.004733, 0.691367, 0.3039],
  ],
} as const;

const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const toGamma = (c: number) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);

function simulate(color: Rgba, matrix: readonly (readonly [number, number, number])[]): Rgba {
  const [r, g, b] = [color.r, color.g, color.b].map((c) => toLinear(c / 255)) as [
    number,
    number,
    number,
  ];
  const [red, green, blue] = matrix.map(
    ([x, y, z]) => 255 * toGamma(Math.min(1, Math.max(0, x * r + y * g + z * b))),
  ) as [number, number, number];
  return { r: red, g: green, b: blue, a: 1 };
}

const parse = (value: string): Rgba => {
  const color = parseColor(value);
  if (!color) throw new Error(`Not a color: "${value}"`);
  return color;
};

/** Distance in OKLab, times 100. About 2 is the smallest difference people notice side by side. */
function distance(a: Rgba, b: Rgba): number {
  const [p, q] = [toOklch(a), toOklch(b)];
  const chroma = p.c ** 2 + q.c ** 2 - 2 * p.c * q.c * Math.cos(p.h - q.h);
  return 100 * Math.sqrt((p.l - q.l) ** 2 + chroma);
}

describe('series colors', () => {
  it('reach `vars`', () => {
    expect(Object.values(vars.color.series)).toEqual(
      Array.from({ length: COUNT }, (_, i) => `var(--forge-color-series-${i + 1})`),
    );
  });

  it('stay out of the Token Studio (ADR 0010)', () => {
    expect(TOKEN_FILES.filter((file) => /series|data-color/.test(file))).toEqual([]);
  });
});

describe.each(THEME_NAMES)('series colors in the %s theme', (theme) => {
  const series = seriesOf(theme);
  const pairs = series.flatMap((a, i) =>
    series.slice(i + 1).map((b, j) => ({ name: `${i + 1} and ${i + j + 2}`, a, b, next: j === 0 })),
  );

  // WCAG 1.4.11
  it.each(['color-bg-canvas', 'color-bg-surface'])('are at least 3:1 against %s', (background) => {
    for (const color of series) {
      expect(contrastRatio(color, resolve(theme)(background)), color).toBeGreaterThanOrEqual(3);
    }
  });

  // Lines cross, so any two can end up side by side, not only neighbors in the legend.
  it.each(pairs)('$name can be told apart', ({ a, b, next }) => {
    expect(distance(parse(a), parse(b))).toBeGreaterThanOrEqual(15);
    for (const [kind, matrix] of Object.entries(DEFICIENCIES)) {
      const seen = distance(simulate(parse(a), matrix), simulate(parse(b), matrix));
      expect(seen, kind).toBeGreaterThanOrEqual(next ? 12 : 8);
    }
  });
});
