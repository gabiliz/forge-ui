import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { themes } from '@gabiliz/forge-tokens';
import { describe, expect, it } from 'vitest';

const srcDir = join(import.meta.dirname, '..');
const tokensDir = join(srcDir, '../node_modules/@gabiliz/forge-tokens/dist/css');
const read = (file: string) => readFileSync(file, 'utf8');

const luminance = (hex: string) => {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((start) => {
    const channel = Number.parseInt(hex.slice(start, start + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [low = 0, high = 0] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
};

// WCAG 1.4.11. The bars of the active category are on this band, and not on the canvas.
describe.each(themes)('the band behind the active bars in the %s theme', (theme) => {
  const values = new Map(
    ['core.css', `themes/${theme}.css`].flatMap((file) =>
      [...read(join(tokensDir, file)).matchAll(/(--forge-[\w-]+): (.+);/g)].map(
        ([, name = '', value = '']) => [name, value] as const,
      ),
    ),
  );
  const resolve = (name: string): string => {
    const value = values.get(name) ?? '';
    const reference = /^var\((.+)\)$/.exec(value)?.[1];
    return reference ? resolve(reference) : value;
  };
  const css = read(join(srcDir, 'parts/bar-marks.module.css'));
  const band = resolve(/\.band \{\s*fill: var\((.+)\);/.exec(css)?.[1] ?? '');

  it.each([1, 2, 3, 4, 5, 6])('has 3:1 with series color %i', (color) => {
    expect(band).toMatch(/^#[\da-f]{6}$/i);
    expect(contrast(resolve(`--forge-color-series-${color}`), band)).toBeGreaterThanOrEqual(3);
  });
});
