import { FONT_NAME, listTokens, MAX_FONT_NAME, type TokenDocument } from './document.ts';
import { failed, type Parsed, parsed } from './parsed.ts';

export const SANS_FONT = 'core/typography.json#font.family.sans';
export const MONO_FONT = 'core/typography.json#font.family.mono';

const SANS_FALLBACK = ['system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'];
const SERIF_FALLBACK = ['Georgia', 'serif'];

export type FontStyle = 'sans' | 'serif' | 'mono' | 'display';

/** What shows while the font loads, or when it cannot load. */
const FALLBACKS: Record<FontStyle, string[]> = {
  sans: SANS_FALLBACK,
  serif: SERIF_FALLBACK,
  mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
  // There is no safe fallback that looks like a display face: `fantasy` differs in every browser.
  display: SANS_FALLBACK,
};

export interface BuiltInFont {
  name: string;
  families: string[];
  /** The lightest and boldest file on Fontsource. Undefined when there is nothing to install. */
  weights?: [number, number];
}

/** Fonts for the whole interface. All but `System` are open source and on Fontsource. */
export const BUILT_IN_FONTS: readonly BuiltInFont[] = [
  { name: 'Inter', families: ['Inter', ...SANS_FALLBACK], weights: [100, 900] },
  { name: 'System', families: SANS_FALLBACK },
  { name: 'DM Sans', families: ['DM Sans', ...SANS_FALLBACK], weights: [100, 1000] },
  { name: 'Manrope', families: ['Manrope', ...SANS_FALLBACK], weights: [200, 800] },
  { name: 'Nunito', families: ['Nunito', ...SANS_FALLBACK], weights: [200, 1000] },
  { name: 'Space Grotesk', families: ['Space Grotesk', ...SANS_FALLBACK], weights: [300, 700] },
  { name: 'Source Serif 4', families: ['Source Serif 4', ...SERIF_FALLBACK], weights: [200, 900] },
];

/** CSS ignores the case of a family name, so `inter` and `Inter` are one font. */
export const isSameFont = (a: string, b: string): boolean => a.toLowerCase() === b.toLowerCase();

export const builtInFont = (family: string): BuiltInFont | undefined =>
  BUILT_IN_FONTS.find(({ name }) => isSameFont(name, family));

/** The font files we accept, and what CSS calls them in `format()`. */
export const FONT_FORMATS = {
  woff2: 'woff2',
  woff: 'woff',
  ttf: 'truetype',
  otf: 'opentype',
} as const;
export type FontFormat = keyof typeof FONT_FORMATS;

/**
 * Where the fonts that are not built in come from: family name -> Google, or the person's own file.
 * A token only holds the name, so whoever adds the font has to remember this. A file is its format,
 * or also whether it is a variable font, when whoever has the file knows.
 */
export type FontSources = Record<
  string,
  'google' | FontFormat | { format: FontFormat; variable: boolean }
>;

export type FontOrigin =
  | { kind: 'system' }
  | { kind: 'fontsource'; package: string; weights: [number, number] }
  | { kind: 'google' }
  /** `variable` is absent when nobody has looked into the file. */
  | { kind: 'file'; format: FontFormat; variable?: boolean }
  /** Typed by hand, or added on another device. */
  | { kind: 'unknown' };

const isFormat = (value: unknown): value is FontFormat =>
  typeof value === 'string' && Object.hasOwn(FONT_FORMATS, value);

export function fontOrigin(family: string, sources: FontSources = {}): FontOrigin {
  // `sources` comes from browser storage, so it can hold anything.
  const source: unknown = Object.hasOwn(sources, family) ? sources[family] : undefined;
  if (source === 'google') return { kind: 'google' };
  if (isFormat(source)) return { kind: 'file', format: source };
  const { format, variable } = (source ?? {}) as { format?: unknown; variable?: unknown };
  if (isFormat(format) && typeof variable === 'boolean') return { kind: 'file', format, variable };
  const builtIn = builtInFont(family);
  if (builtIn?.weights)
    return {
      kind: 'fontsource',
      package: `@fontsource/${family.toLowerCase().replaceAll(' ', '-')}`,
      weights: builtIn.weights,
    };
  return { kind: Object.values(FALLBACKS).flat().includes(family) ? 'system' : 'unknown' };
}

/** Names that mean something else in CSS, so a font cannot use them. */
const RESERVED =
  /^(serif|sans-serif|monospace|cursive|fantasy|system-ui|ui-[a-z-]+|math|emoji|fangsong|inherit|initial|unset|revert|revert-layer|default|none)$/i;

/** What is wrong with a font name, or null when it is fine for a token. */
export function checkFontName(name: string): string | null {
  if (!name) return 'Type a name for the font.';
  if (name.length > MAX_FONT_NAME) return `Use a name with ${MAX_FONT_NAME} characters or fewer.`;
  if (!FONT_NAME.test(name))
    return 'Font names use letters without accents, digits, spaces and hyphens.';
  if (!/[a-z]/i.test(name)) return 'Font names need at least one letter.';
  if (/^ | {2}| $/.test(name)) return 'Remove the extra spaces from the font name.';
  if (RESERVED.test(name)) return `"${name}" means something else in CSS. Use another name.`;
  return null;
}

/** Makes any text usable as a font name. Empty when nothing is left, so the person has to type one. */
export const cleanFontName = (text: string): string =>
  text
    .normalize('NFKD')
    .replace(/\p{Mark}/gu, '')
    .replace(/[^a-z0-9-]+/gi, ' ')
    .slice(0, MAX_FONT_NAME)
    .replace(/^[ -]+|[ -]+$/g, '');

/** A name from a font file: `Brand_Sans-Regular.woff2` -> `Brand Sans`. */
export const fontNameFromFile = (fileName: string): string =>
  cleanFontName(
    fileName
      .replace(/^.*[\\/]/, '')
      .replace(/\.[^.]*$/, '')
      // Variable fonts list their axes: `Inter[opsz,wght]`, `Inter-VariableFont_wght`.
      .replace(/\[.*$|[-_ ]?VariableFont.*$/i, '')
      .replace(/[-_ ](Regular|Variable|VF)$/i, ''),
  );

const SIGNATURES: Record<string, FontFormat> = {
  '774f4632': 'woff2',
  '774f4646': 'woff',
  '00010000': 'ttf',
  '74727565': 'ttf', // "true", in older Mac fonts
  '4f54544f': 'otf',
};

/** The real format, from the first four bytes. Null when it is not a font we accept. */
export function detectFontFormat(bytes: Uint8Array): FontFormat | null {
  const signature = [...bytes.subarray(0, 4)]
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
  return SIGNATURES[signature] ?? null;
}

/**
 * Checks a font file someone picked. `bytes` needs only the start of the file. The format comes from
 * the content, because a renamed file keeps its old extension. `name` can be empty.
 */
export function readFontFile(
  fileName: string,
  bytes: Uint8Array,
): Parsed<{ name: string; format: FontFormat }> {
  const accepted = Object.keys(FONT_FORMATS).join(', ');
  const extension = fileName.match(/\.([^.]+)$/)?.[1]?.toLowerCase();
  if (!isFormat(extension)) return failed(`Use a font file: ${accepted}.`);
  const format = detectFontFormat(bytes);
  if (!format)
    return failed(`This file ends in .${extension}, but it is not a font. Use ${accepted}.`);
  return parsed({ name: fontNameFromFile(fileName), format });
}

const GOOGLE_FONTS = 'Paste a link from fonts.google.com, or type the name of the font.';

/** The families one Google Fonts link names. Null when the link is from somewhere else. */
function familiesInLink(link: string): string[] | null {
  let url: URL;
  try {
    url = new URL(link.replace(/^(https?:)?\/\//i, 'https://').replace(/^(?!https:)/i, 'https://'));
  } catch {
    return null;
  }
  const lists: string[] = [];
  if (url.hostname === 'fonts.google.com') {
    const specimen = url.pathname.match(/^\/(?:noto\/)?specimen\/([^/]+)/)?.[1];
    try {
      if (specimen) lists.push(decodeURIComponent(specimen.replaceAll('+', ' ')));
    } catch {
      return null;
    }
    lists.push(...url.searchParams.getAll('selection.family'));
  } else if (url.hostname === 'fonts.googleapis.com') {
    if (/^\/css2?$/.test(url.pathname)) lists.push(...url.searchParams.getAll('family'));
  } else return null;
  // `Inter:wght@400;700|Roboto` -> Inter, Roboto
  return lists
    .flatMap((list) => list.split('|'))
    .map((family) => family.replace(/:.*$/, '').trim());
}

/**
 * Reads font names from a Google Fonts page, share link, stylesheet URL, `<link>` or `@import`
 * snippet, or from a name. It only reads the text. Whether Google has the font is known when its
 * stylesheet loads.
 */
export function parseGoogleFonts(text: string): Parsed<string[]> {
  const input = text.trim().replaceAll('&amp;', '&');
  if (!input) return failed(GOOGLE_FONTS);

  let families: string[];
  if (/[/<@.]/.test(input)) {
    const links = input.match(/(?:(?:https?:)?\/\/)?[\w@:-]+(?:\.[\w@:-]+)+\/[^\s"'<>()]*/gi) ?? [];
    const found = links.map(familiesInLink);
    if (!found.some((names) => names !== null))
      return failed(`Only links from Google Fonts work here. ${GOOGLE_FONTS}`);
    families = found.flatMap((names) => names ?? []);
    if (families.length === 0)
      return failed('This Google Fonts link has no font in it. Open the page of one font there.');
  } else {
    const name = input.replace(/\s+/g, ' ');
    // Google wants the exact capitals, and no family is all lowercase.
    families = [
      name === name.toLowerCase() ? name.replace(/\b[a-z]/g, (c) => c.toUpperCase()) : name,
    ];
  }

  for (const family of families) {
    const error = checkFontName(family);
    if (error) return failed(error);
  }
  return parsed([...new Set(families)]);
}

/**
 * The Google Fonts stylesheet for a family. Google leaves out the weights a family does not have, but
 * answers 400 when it has none of them. Without `weights` it assumes 400, so that only helps a font
 * that has a regular weight.
 */
export function googleFontUrl(family: string, weights: readonly number[] = []): string {
  const error = checkFontName(family);
  if (error) throw new Error(error);
  const sorted = [...new Set(weights)].sort((a, b) => a - b);
  if (sorted.some((weight) => !Number.isInteger(weight) || weight < 1 || weight > 1000))
    throw new Error('Font weights go from 1 to 1000.');
  const name = encodeURIComponent(family).replaceAll('%20', '+');
  const axis = sorted.length > 0 ? `:wght@${sorted.join(';')}` : '';
  return `https://fonts.googleapis.com/css2?family=${name}${axis}&display=swap`;
}

/** The font weights the tokens use, from light to bold. */
export const fontWeights = (document: TokenDocument): number[] =>
  [
    ...new Set(
      listTokens(document).flatMap(({ type, value }) =>
        type === 'fontWeight' && typeof value === 'number' ? value : [],
      ),
    ),
  ].sort((a, b) => a - b);

/** A guess from the name, to preselect a style. The person can change it. */
export function guessFontStyle(name: string): FontStyle {
  if (/\b(mono|code|courier|console|typewriter)\b/i.test(name)) return 'mono';
  if (/\bsans\b/i.test(name)) return 'sans';
  if (/\b(serif|slab|garamond|baskerville|bodoni|playfair|merriweather|lora|times)\b/i.test(name))
    return 'serif';
  if (/\b(display|script|hand|handwriting|brush)\b/i.test(name)) return 'display';
  return 'sans';
}

/** The token values that use a font, as `token id -> value`: its name, then what replaces it. */
export function fontValues(
  family: string,
  style: FontStyle,
  token: typeof SANS_FONT | typeof MONO_FONT = SANS_FONT,
): Record<string, string[]> {
  const error = checkFontName(family);
  if (error) throw new Error(error);
  return { [token]: [family, ...FALLBACKS[style].filter((name) => name !== family)] };
}
