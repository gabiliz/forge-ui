export interface Rgba {
  r: number;
  g: number;
  b: number;
  a: number;
}

/** Parses the two formats tokens use: `#rrggbb[aa]` and `rgba(r, g, b, a)`. */
export function parseColor(value: string): Rgba | null {
  const hex = value.match(/^#([0-9a-f]{6})([0-9a-f]{2})?$/i);
  if (hex?.[1]) {
    const rgb = Number.parseInt(hex[1], 16);
    return {
      r: (rgb >> 16) & 255,
      g: (rgb >> 8) & 255,
      b: rgb & 255,
      a: hex[2] ? Number.parseInt(hex[2], 16) / 255 : 1,
    };
  }
  const parts = value.match(/^rgba\((\d+), ?(\d+), ?(\d+), ?([\d.]+)\)$/i);
  if (!parts) return null;
  const [r, g, b, a] = parts.slice(1).map(Number) as [number, number, number, number];
  return Math.max(r, g, b) > 255 || a > 1 ? null : { r, g, b, a };
}

/** `#rrggbb`, or `#rrggbbaa` when the color is translucent. */
export function toHex({ r, g, b, a }: Rgba): string {
  const channels = a < 1 ? [r, g, b, a * 255] : [r, g, b];
  return `#${channels.map((channel) => Math.round(channel).toString(16).padStart(2, '0')).join('')}`;
}

type Triple = [number, number, number];

const toLinear = ({ r, g, b }: Rgba) =>
  [r, g, b]
    .map((channel) => channel / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)) as Triple;

/** Lightness 0-1, chroma from 0 (gray) to about 0.32, hue in radians. */
export interface Oklch {
  l: number;
  c: number;
  h: number;
}

/** OKLCH: equal steps of lightness look equal for every hue. https://bottosson.github.io/posts/oklab/ */
export function toOklch(color: Rgba): Oklch {
  const [r, g, b] = toLinear(color);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const y = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const z = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return {
    l: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    c: Math.hypot(y, z),
    h: Math.atan2(z, y),
  };
}

/** How different two colors look, from 0 to about 1. Null when one of them is not valid. */
export function colorDistance(a: string, b: string): number | null {
  const [from, to] = [parseColor(a), parseColor(b)];
  if (!from || !to) return null;
  const [x, y] = [toOklch(from), toOklch(to)];
  return Math.hypot(
    x.l - y.l,
    x.c * Math.cos(x.h) - y.c * Math.cos(y.h),
    x.c * Math.sin(x.h) - y.c * Math.sin(y.h),
  );
}

function oklchToLinear({ l: lightness, c, h }: Oklch): Triple {
  const y = c * Math.cos(h);
  const z = c * Math.sin(h);
  const l = (lightness + 0.3963377774 * y + 0.2158037573 * z) ** 3;
  const m = (lightness - 0.1055613458 * y - 0.0638541728 * z) ** 3;
  const s = (lightness - 0.0894841775 * y - 1.291485548 * z) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
}

/** Screens cannot show every OKLCH color. This lowers the chroma until it fits, and keeps the rest. */
export function fromOklch(color: Oklch): Rgba {
  const fits = (c: number) =>
    oklchToLinear({ ...color, c }).every((channel) => channel >= -0.0005 && channel <= 1.0005);
  let c = color.c;
  if (!fits(c)) {
    let low = 0;
    for (let i = 0; i < 16; i++) {
      const middle = (low + c) / 2;
      if (fits(middle)) low = middle;
      else c = middle;
    }
    c = low;
  }
  const [r, g, b] = oklchToLinear({ ...color, c })
    .map((x) => Math.min(1, Math.max(0, x)))
    .map((x) => 255 * (x <= 0.0031308 ? x * 12.92 : 1.055 * x ** (1 / 2.4) - 0.055)) as Triple;
  return { r, g, b, a: 1 };
}

function luminance(color: Rgba): number {
  const [lr, lg, lb] = toLinear(color);
  return 0.2126 * lr + 0.7152 * lg + 0.0722 * lb;
}

/** WCAG 2.x contrast ratio. Null when it cannot be known: an invalid or translucent color. */
export function contrastRatio(a: string, b: string): number | null {
  const colors = [parseColor(a), parseColor(b)];
  if (colors.some((color) => color === null || color.a < 1)) return null;
  const [hi, lo] = (colors as [Rgba, Rgba]).map(luminance).sort((x, y) => y - x) as [
    number,
    number,
  ];
  return (hi + 0.05) / (lo + 0.05);
}
