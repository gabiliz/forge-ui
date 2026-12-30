import { contrastRatio, fromOklch, parseColor, toHex, toOklch } from './color.ts';
import { resolveTheme } from './contrast.ts';
import { listFileTokens, THEME_NAMES, type ThemeName, type TokenDocument } from './document.ts';

/** Lightness and chroma of each step, measured from the default blue. */
const STEPS = [
  { name: '50', l: 0.966, c: 0.016 },
  { name: '100', l: 0.926, c: 0.035 },
  { name: '200', l: 0.854, c: 0.072 },
  { name: '300', l: 0.759, c: 0.123 },
  { name: '400', l: 0.655, c: 0.169 },
  { name: '500', l: 0.58, c: 0.203 },
  { name: '600', l: 0.505, c: 0.203 },
  { name: '700', l: 0.428, c: 0.171 },
  { name: '800', l: 0.364, c: 0.134 },
  { name: '900', l: 0.31, c: 0.102 },
] as const;

/** Steps to try first. `null` is the step that holds the exact brand color. */
const PREFERRED: Record<ThemeName, { solid: number | null; text: number; focus: number | null }> = {
  light: { solid: null, text: 7, focus: 6 },
  dark: { solid: null, text: 3, focus: 4 },
  // Focus stays amber in high contrast, so it never blends with the accent.
  'high-contrast': { solid: 2, text: 2, focus: null },
};

/** Text on the accent: white if it is readable, else a soft black, else black. */
const onAccentColors = (theme: ThemeName) =>
  (theme === 'high-contrast' ? ['1000', '0'] : ['0', '950', '1000']).map(
    (step) => `color.gray.${step}`,
  );

/** Below this, a solid button has no visible shape on the page. */
const VISIBLE = 1.25;

const paletteId = (step: string) => `core/color.json#color.brand.${step}`;
const themeId = (theme: ThemeName, path: string) => `themes/${theme}.json#color.${path}`;

const paletteOf = (document: TokenDocument) =>
  new Map(
    listFileTokens('core/color.json', document['core/color.json']).map((t) => [
      t.path,
      String(t.value),
    ]),
  );

/** Ten steps from light to dark. The one closest in lightness is the brand color itself. */
export function brandScale(hex: string): { colors: string[]; exact: number } {
  const color = parseColor(hex);
  if (!color || color.a < 1) throw new Error(`Not an opaque color: "${hex}"`);
  const brand = toOklch(color);
  const distance = (index: number) => Math.abs((STEPS[index]?.l ?? 0) - brand.l);
  const exact = STEPS.reduce((best, _, i) => (distance(i) < distance(best) ? i : best), 0);
  const strength = brand.c / (STEPS[exact]?.c ?? 1);
  return {
    exact,
    colors: STEPS.map(({ l, c }, i) =>
      i === exact
        ? toHex(color)
        : toHex(fromOklch({ l, c: Math.min(c * strength, 0.3), h: brand.h })),
    ),
  };
}

const brandColors = (document: TokenDocument): string[] => {
  const palette = paletteOf(document);
  return STEPS.flatMap(({ name }) => palette.get(`color.brand.${name}`) ?? []);
};

/** False for sets created before the brand palette existed. */
export const hasBrandPalette = (document: TokenDocument): boolean =>
  brandColors(document).length === STEPS.length;

/**
 * The brand color in use, which is always opaque. Null when the set has no brand palette, and while
 * the accent is half-typed, see-through or a reference to nothing.
 */
export function currentBrand(document: TokenDocument): string | null {
  if (!hasBrandPalette(document)) return null;
  const colors = brandColors(document);
  const accent = resolveTheme(document, 'light').get('accent.default') ?? '';
  // The accent can be another step, when the brand color itself does not show on a light page.
  // The brand color is the one that generates this same palette.
  const isOpaque = (color: string) => parseColor(color)?.a === 1;
  const source = [accent, ...colors].find(
    (color) => isOpaque(color) && brandScale(color).colors.join() === colors.join(),
  );
  return source ?? (isOpaque(accent) ? accent : null);
}

/**
 * The token values that make `hex` the brand color, as `token id -> value`: the palette, and the
 * steps each theme can use and still meet its contrast targets.
 */
export function brandValues(document: TokenDocument, hex: string): Record<string, string> {
  const { colors, exact } = brandScale(hex);
  const values: Record<string, string> = Object.fromEntries(
    STEPS.map(({ name }, i) => [paletteId(name), colors[i] ?? hex]),
  );
  const palette = paletteOf(document);

  for (const theme of THEME_NAMES) {
    const background = resolveTheme(document, theme);
    const canvas = background.get('bg.canvas') ?? '';
    const surface = background.get('bg.surface') ?? '';
    const text = theme === 'high-contrast' ? 7 : 4.5;
    const ratio = (step: number, other: string) => contrastRatio(colors[step] ?? '', other) ?? 0;
    /** The passing step closest to the wanted one. On a tie, the one further from the background. */
    const closest = (wanted: number, passes: (step: number) => boolean) =>
      STEPS.map((_, step) => step)
        .filter(passes)
        .sort(
          (a, b) =>
            Math.abs(a - wanted) - Math.abs(b - wanted) || ratio(b, canvas) - ratio(a, canvas),
        )[0];
    const set = (path: string, step: number | undefined) => {
      const name = step === undefined ? undefined : STEPS[step]?.name;
      if (name) values[themeId(theme, path)] = `{color.brand.${name}}`;
    };

    const preferred = PREFERRED[theme];
    const solid =
      closest(preferred.solid ?? exact, (step) => ratio(step, canvas) >= VISIBLE) ?? exact;
    for (const onAccent of onAccentColors(theme)) {
      const color = palette.get(onAccent) ?? '';
      if (ratio(solid, color) < text) continue;
      // Hover moves away from the text color, so the text only gets easier to read.
      const hover = STEPS.map((_, step) => step)
        .filter((step) => step !== solid && ratio(step, color) >= text)
        .sort(
          (a, b) => Math.abs(a - solid) - Math.abs(b - solid) || ratio(b, color) - ratio(a, color),
        )[0];
      set('accent.default', solid);
      set('accent.hover', hover);
      values[themeId(theme, 'fg.on-accent')] = `{${onAccent}}`;
      break;
    }
    set(
      'accent.fg',
      closest(preferred.text, (step) => ratio(step, canvas) >= text),
    );
    if (preferred.focus !== null)
      set(
        'border.focus',
        closest(
          preferred.focus,
          (step) => Math.min(ratio(step, canvas), ratio(step, surface)) >= 3,
        ),
      );
  }
  return values;
}
