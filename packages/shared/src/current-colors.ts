import { brandScale, currentBrand, hasBrandPalette } from './brand.ts';
import { parseColor, toHex } from './color.ts';
import { listTokens, type TokenDocument } from './document.ts';
import { activePalette, currentTint, PALETTES, type Palette, tintColor } from './palette.ts';

/** The two colors a palette sets, as the document has them now. */
export interface ColorRoles {
  /** Always opaque. Null while the document has another value there, such as a half-typed one. */
  main: string | null;
  /** Null for the default grays, undefined for grays edited by hand. */
  tint: string | null | undefined;
}

export interface CurrentColors extends ColorRoles {
  /** The palette to offer other colors from. Null when the main color comes from none we know. */
  palette: Palette | null;
  /**
   * True when both colors are colors of `palette` and no shade was edited by hand, so it can be
   * called the current one.
   */
  inUse: boolean;
}

/** One spelling per color, so colors can be compared. */
export const normalizeColor = (color: string): string => {
  const parsed = parseColor(color);
  return parsed ? toHex(parsed) : color;
};

/**
 * What a person would call the colors of a set. `chosen` is the palette they chose last: the tokens
 * only hold two of its colors, and can change after it, by hand, by Undo or by another version. Null
 * for sets created before the brand palette existed.
 */
export function currentColors(
  document: TokenDocument,
  defaults: TokenDocument,
  chosen: Palette | null,
): CurrentColors | null {
  if (!hasBrandPalette(document)) return null;
  const main = currentBrand(document);
  // Without a main color, the palette chosen last still has colors to pick a new one from.
  const palette =
    main === null || chosen?.roles.main === main
      ? chosen
      : (activePalette(document, defaults, PALETTES) ?? null);
  const hue = currentTint(document, defaults);
  // The grays only keep the hue. The palette knows which color it came from.
  const source =
    hue &&
    [palette?.roles.tint, ...(palette?.colors ?? [])].find(
      (color) => color && tintColor(color) === hue,
    );
  const tint = source || hue;
  const shades = listTokens(document)
    .filter(({ path }) => path.startsWith('color.brand.'))
    .map(({ value }) => String(value));
  const colors = palette?.colors ?? [];
  const inUse =
    main !== null &&
    colors.includes(main) &&
    (tint === null || (tint !== undefined && colors.includes(tint))) &&
    brandScale(main).colors.join() === shades.join();
  return { main, tint, palette, inUse };
}
