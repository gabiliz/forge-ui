import type { Palette } from '@gabiliz/forge-shared';

/** The palettes of a set, next to its draft. The tokens only hold two of their colors. */
export interface StoredPalettes {
  /** The one chosen last. */
  current: Palette | null;
  /** The one the saved version came from, for going back to it. */
  saved: Palette | null;
}

const NONE: StoredPalettes = { current: null, saved: null };
const MAX_COLORS = 10;
const MAX_TEXT = 100;

const storageKey = (setId: string) => `forge-studio-palette:${setId}`;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
/** The colors end up in styles, so nothing but `#rrggbb` gets through. */
const isHex = (value: unknown): value is string =>
  typeof value === 'string' && /^#[0-9a-f]{6}$/.test(value);
const isShortText = (value: unknown): value is string =>
  typeof value === 'string' && value.length <= MAX_TEXT;

/** A new object with only the known fields, or null when any of them is not as expected. */
function readPalette(value: unknown): Palette | null {
  if (!isRecord(value) || !isRecord(value.roles)) return null;
  const { name, mood, colors } = value;
  const { main, tint } = value.roles;
  if (!isShortText(name) || !isShortText(mood)) return null;
  if (!Array.isArray(colors) || colors.length > MAX_COLORS || !colors.every(isHex)) return null;
  if (!isHex(main) || !(tint === null || isHex(tint))) return null;
  return { name, mood, colors: [...colors], roles: { main, tint } };
}

export function readPalettes(setId: string): StoredPalettes {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(storageKey(setId)) ?? 'null');
    if (!isRecord(value)) return NONE;
    return { current: readPalette(value.current), saved: readPalette(value.saved) };
  } catch {
    return NONE;
  }
}

export function writePalettes(setId: string, palettes: StoredPalettes) {
  try {
    if (palettes.current || palettes.saved)
      localStorage.setItem(storageKey(setId), JSON.stringify(palettes));
    else localStorage.removeItem(storageKey(setId));
  } catch {
    // Best-effort, like the draft. The editor only offers a palette that matches the tokens, so an
    // old one left here is not shown.
  }
}
