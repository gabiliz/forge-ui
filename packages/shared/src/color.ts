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

function luminance({ r, g, b }: Rgba): number {
  const [lr, lg, lb] = [r, g, b]
    .map((channel) => channel / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)) as [
    number,
    number,
    number,
  ];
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
