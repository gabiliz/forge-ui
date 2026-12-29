import { parseColor, toOklch } from './color.ts';

/** Plain names for colors, so nobody has to listen to a hex code. */

/** Where each hue ends, in OKLCH degrees. Red is near 29, green near 142 and blue near 264. */
const HUES: [end: number, name: string][] = [
  [14, 'pink'],
  [40, 'red'],
  [74, 'orange'],
  [112, 'yellow'],
  [132, 'lime'],
  [164, 'green'],
  [211, 'teal'],
  [242, 'sky blue'],
  [280, 'blue'],
  [305, 'violet'],
  [342, 'purple'],
  [360, 'pink'],
];

/** One or two words: how the color looks, and its family. */
function describe(hex: string): { tone: string; family: string } {
  const color = parseColor(hex);
  if (!color) throw new Error(`Not a color: "${hex}"`);
  const { l, c, h } = toOklch(color);
  if (c < 0.01) {
    if (l > 0.985) return { tone: '', family: 'white' };
    if (l < 0.16) return { tone: '', family: 'black' };
    return { tone: l > 0.75 ? 'light' : l < 0.45 ? 'dark' : '', family: 'gray' };
  }
  const degrees = ((h * 180) / Math.PI + 360) % 360;
  let family = HUES.find(([end]) => degrees < end)?.[1] ?? 'pink';
  // Dark orange and dark yellow have names of their own.
  if (family === 'orange' && l < 0.58) family = 'brown';
  if ((family === 'yellow' || family === 'lime') && l < 0.6)
    family = degrees < 90 ? 'brown' : 'olive';
  const tone =
    l > 0.9 && c < 0.08
      ? 'pale'
      : l < 0.4
        ? 'dark'
        : c < 0.05
          ? 'grayish'
          : l > 0.62 && c < 0.13
            ? 'soft'
            : c > 0.17
              ? 'vivid'
              : '';
  return { tone, family };
}

/** A plain name such as `dark violet` or `soft pink`. Similar colors can share one. */
export function colorName(hex: string): string {
  const { tone, family } = describe(hex);
  return tone ? `${tone} ${family}` : family;
}

/** A name such as `Violet and lime`. The first color is the main one, the rest follow by importance. */
export function paletteName(colors: readonly string[]): string {
  const families = [...new Set(colors.map((color) => describe(color).family))];
  const [main = 'gray', other] = families;
  const name = other ? `${main} and ${other}` : `shades of ${main}`;
  return name.charAt(0).toUpperCase() + name.slice(1);
}
