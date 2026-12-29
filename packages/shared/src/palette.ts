import { brandValues } from './brand.ts';
import {
  colorDistance,
  contrastRatio,
  fromOklch,
  type Oklch,
  parseColor,
  type Rgba,
  toHex,
  toOklch,
} from './color.ts';
import { paletteName } from './color-name.ts';
import { listFileTokens, listTokens, setTokenValues, type TokenDocument } from './document.ts';
import { failed, type Parsed, parsed } from './parsed.ts';

/** What a palette sets. Its other colors are only offered as alternatives (ADR 0011). */
export interface PaletteRoles {
  /** Buttons, links and focus rings. */
  main: string;
  /** Gives the grays a hint of this color. Null keeps the default grays. */
  tint: string | null;
}

export interface Palette {
  name: string;
  /** A few words on how it feels. */
  mood: string;
  colors: string[];
  roles: PaletteRoles;
}

const DEGREE = Math.PI / 180;
const GRAY = 'core/color.json#color.gray.';

function solidColor(hex: string): Rgba {
  const color = parseColor(hex);
  if (!color || color.a < 1) throw new Error(`Not an opaque color: "${hex}"`);
  return color;
}

const oklchOf = (hex: string): Oklch => toOklch(solidColor(hex));

const MIN_COLORS = 2;
const MAX_COLORS = 10;
const EXAMPLE = 'Paste a Coolors link, or hex colors such as #f3e0ec, #ca9ce1.';

/**
 * Reads the colors of a Coolors link or of any text with hex colors: a list, CSS or JSON. The link
 * itself holds the colors, so nothing is downloaded.
 */
export function parsePalette(text: string): Parsed<string[]> {
  const link = text.match(
    /(?<![\w./@-])(?:https?:\/\/)?(?:www\.)?coolors\.co(?![\w.-])(?:\/(\S*))?/i,
  );
  let found: string[];
  if (link) {
    const colors = link[1]?.match(/^(?:palette\/)?([0-9a-f]{6}(?:-[0-9a-f]{6})*)\/?(?:[?#].*)?$/i);
    if (!colors?.[1])
      return failed(
        'This Coolors link has no colors in it. Open one palette there and copy its link.',
      );
    found = colors[1].split('-');
  } else {
    if (/:\/\/|\bwww\./i.test(text)) return failed(`Only Coolors links can be read. ${EXAMPLE}`);
    const marked = [...text.matchAll(/#(\w+)/g)].map(([, color]) => color ?? '');
    // Without `#`, a name such as "Decade" also looks like a color. Marked colors settle it.
    found =
      marked.length > 0
        ? marked
        : (text.match(/\w+/g) ?? []).filter(
            (word) =>
              /^[0-9a-f]{6}$/i.test(word) ||
              // Most likely a color with a missing or extra digit, so it should not vanish quietly.
              /^(?=.*\d)(?=.*[a-f])[0-9a-f]{4,8}$/i.test(word),
          );
  }

  const colors = new Set<string>();
  for (const color of found) {
    const digits = color.length === 3 ? color.replace(/./g, '$&$&') : color;
    if (!/^([0-9a-f]{6}|[0-9a-f]{8})$/i.test(digits))
      return failed(`"${color.slice(0, 20)}" is not a hex color. Use six digits, such as #f3e0ec.`);
    if (digits.length === 8 && !/ff$/i.test(digits))
      return failed(
        `"#${digits}" is see-through. Use solid colors, such as #${digits.slice(0, 6)}.`,
      );
    colors.add(`#${digits.slice(0, 6).toLowerCase()}`);
  }
  if (colors.size === 0) return failed(`No colors found. ${EXAMPLE}`);
  if (colors.size < MIN_COLORS)
    return failed(`Only one color found. A palette needs at least ${MIN_COLORS} different colors.`);
  if (colors.size > MAX_COLORS)
    return failed(`Found ${colors.size} colors. Use ${MAX_COLORS} or fewer.`);
  return parsed([...colors]);
}

/** Below this, a color looks gray and its hue means nothing. */
const GRAY_CHROMA = 0.01;

/**
 * Good roles for any colors. The main color is the strongest one that is not too light or too dark
 * for a button. The tint is the softest of the others, or null when they are all strong or gray.
 */
export function suggestRoles(colors: readonly string[]): PaletteRoles {
  const measured = colors.map((color) => ({ color, ...oklchOf(color) }));
  const strength = ({ l, c }: Oklch) => c - 0.3 * Math.max(0, Math.abs(l - 0.58) - 0.15);
  const [main] = [...measured].sort((a, b) => strength(b) - strength(a));
  if (!main) throw new Error('A palette needs at least one color.');
  const [tint] = measured
    .filter(({ color, c }) => color !== main.color && c >= GRAY_CHROMA && c < 0.07)
    .sort((a, b) => a.c - b.c);
  return { main: main.color, tint: tint?.color ?? null };
}

/** Hues are rounded to this many degrees, so `currentTint` can recognize the grays later. */
const HUE_STEP = 5;

/** The hue a tint gives to the grays, in degrees. Null for a gray, which makes them neutral. */
function tintHue(hex: string): number | null {
  const { c, h } = oklchOf(hex);
  if (c < GRAY_CHROMA) return null;
  return (Math.round(h / DEGREE / HUE_STEP) * HUE_STEP + 360) % 360;
}

const hueColor = (hue: number | null) =>
  toHex(fromOklch({ l: 0.7, c: hue === null ? 0 : 0.1, h: (hue ?? 0) * DEGREE }));

/**
 * The color that stands for a tint. Only the hue matters, so colors with nearly the same hue give the
 * same grays: compare `tintColor(color)` with `currentTint(…)` to know if `color` is in use.
 */
export const tintColor = (hex: string): string => hueColor(tintHue(hex));

/**
 * The gray palette with a hint of a color, as `token id -> value`. Null gives the default grays.
 *
 * Each step keeps the WCAG luminance of the default gray and not only its OKLCH lightness, because
 * contrast is measured with luminance. Every pair then has the contrast it has with the default grays.
 */
export function tintValues(defaults: TokenDocument, hex: string | null): Record<string, string> {
  const hue = hex === null ? null : tintHue(hex);
  return Object.fromEntries(
    grayTokens(defaults).map(({ id, value }) => {
      const gray = parseColor(value);
      // White and black have no room for a color.
      if (hex === null || !gray || value === '#ffffff' || value === '#000000') return [id, value];
      const { l, c } = toOklch(gray);
      // A little stronger than the default grays, or a tint would be hard to notice.
      const chroma = hue === null ? 0 : c * 1.5 + 0.003;
      const target = contrastRatio(value, '#000000') ?? 0;
      let [low, high] = [l - 0.05, l + 0.05];
      let color = value;
      for (let i = 0; i < 12; i++) {
        const middle = (low + high) / 2;
        color = toHex(fromOklch({ l: middle, c: chroma, h: (hue ?? 0) * DEGREE }));
        if ((contrastRatio(color, '#000000') ?? 0) < target) low = middle;
        else high = middle;
      }
      return [id, color];
    }),
  );
}

const grayTokens = (document: TokenDocument) =>
  listFileTokens('core/color.json', document['core/color.json'])
    .filter(({ id }) => id.startsWith(GRAY))
    .map(({ id, value }) => ({ id, value: String(value) }));

/**
 * The tint in use, as `tintColor` gives it. Null for the default grays, and undefined when the grays
 * were edited by hand.
 */
export function currentTint(
  document: TokenDocument,
  defaults: TokenDocument,
): string | null | undefined {
  const grays = grayTokens(document);
  const matches = (hex: string | null) => {
    const values = tintValues(defaults, hex);
    return grays.every(({ id, value }) => values[id] === value);
  };
  if (matches(null)) return null;
  // The step with the most color shows the hue best. Rounding to 8 bits can move it a few degrees.
  const [strongest] = grays
    .filter(({ value }) => parseColor(value)?.a === 1)
    .map(({ value }) => oklchOf(value))
    .sort((a, b) => b.c - a.c);
  if (!strongest) return undefined;
  if (strongest.c < GRAY_CHROMA) return matches(hueColor(null)) ? hueColor(null) : undefined;
  const near = Math.round(strongest.h / DEGREE / HUE_STEP) * HUE_STEP;
  return [0, 1, -1, 2, -2]
    .map((offset) => hueColor((near + offset * HUE_STEP + 360) % 360))
    .find(matches);
}

/**
 * Everything a palette changes, as `token id -> value`. The tint goes first, because `brandValues`
 * chooses the steps that are readable on the grays. Like `brandValues`, it needs a set with a brand
 * palette (`currentBrand` is not null).
 */
export function paletteValues(
  document: TokenDocument,
  defaults: TokenDocument,
  { main, tint }: PaletteRoles,
): Record<string, string> {
  const grays = tintValues(defaults, tint);
  return { ...grays, ...brandValues(setTokenValues(document, grays), main) };
}

/** The values that undo any palette: the default grays, brand color and what uses them. */
export function defaultPaletteValues(defaults: TokenDocument): Record<string, unknown> {
  const touched = paletteValues(defaults, defaults, { main: '#2557d6', tint: null });
  return Object.fromEntries(
    listTokens(defaults)
      .filter(({ id }) => id in touched)
      .map(({ id, value }) => [id, value]),
  );
}

/** The palette the document uses now. Undefined when it uses none of them, or was edited by hand. */
export function activePalette<T extends Pick<Palette, 'roles'>>(
  document: TokenDocument,
  defaults: TokenDocument,
  palettes: readonly T[],
): T | undefined {
  const current = new Map(listTokens(document).map(({ id, value }) => [id, value]));
  if (![...current.keys()].some((id) => id.startsWith('core/color.json#color.brand.')))
    return undefined;
  return palettes.find(({ roles }) =>
    Object.entries(paletteValues(document, defaults, roles)).every(
      ([id, value]) => current.get(id) === value,
    ),
  );
}

const palette = (name: string, mood: string, colors: string[], main: number, tint?: number) => ({
  name,
  mood,
  colors,
  roles: { main: colors[main] ?? '', tint: tint === undefined ? null : (colors[tint] ?? null) },
});

/** Made for Forge UI. */
export const PALETTES: readonly Palette[] = [
  // Warm
  palette(
    'Clay oven',
    'Warm and earthy',
    ['#b4482b', '#e09a6f', '#f4e3d5', '#7b6a58', '#35241d'],
    0,
    2,
  ),
  palette(
    'Marigold',
    'Sunny and cheerful',
    ['#eda41c', '#f7d58b', '#fbf3df', '#c2571a', '#4c3a1f'],
    0,
    2,
  ),
  palette(
    'Fig jam',
    'Rich and cozy',
    ['#8c2f51', '#c77691', '#f1dfe4', '#6d7a4b', '#33202a'],
    0,
    2,
  ),
  // Cool
  palette(
    'Harbor',
    'Calm and trustworthy',
    ['#1c6487', '#6fa9c0', '#dfeaf0', '#e0a458', '#1a2b38'],
    0,
    2,
  ),
  palette(
    'Rainforest',
    'Fresh and natural',
    ['#1e7352', '#79b596', '#e2efe5', '#c9a64a', '#1d3028'],
    0,
    2,
  ),
  palette(
    'Night train',
    'Deep and focused',
    ['#4b45b8', '#8f8cdb', '#e4e4f4', '#3f9aa8', '#201f3d'],
    0,
    2,
  ),
  // Neutral
  palette(
    'Graphite',
    'Quiet and serious',
    ['#3a3d42', '#7d8188', '#b9bcc1', '#ececed', '#1a1b1e'],
    0,
  ),
  palette(
    'Oat milk',
    'Soft and understated',
    ['#75644e', '#a99a84', '#d8cebf', '#f3eee6', '#3b342b'],
    0,
    3,
  ),
  // Vivid
  palette('Arcade', 'Loud and playful', ['#d61f7f', '#6a35e0', '#13b5c9', '#ffc72e', '#241536'], 0),
  palette(
    'Neon lime',
    'Bold and energetic',
    ['#a3d615', '#17c08a', '#f2f7dc', '#2f3b12', '#ff6b3d'],
    0,
    2,
  ),
  // Soft
  palette(
    'Lilac haze',
    'Dreamy and gentle',
    ['#a77fd0', '#d3bfe8', '#f0e8f6', '#f2c9d6', '#5b4f6b'],
    0,
    2,
  ),
  palette(
    'Sea glass',
    'Light and airy',
    ['#6fb7ad', '#b5dcd3', '#e6f3f0', '#f3d9c4', '#48605f'],
    0,
    2,
  ),
];

/** The hue of the default blue, for colors that have none. */
const DEFAULT_HUE = 264 * DEGREE;

const HARMONIES = [
  { name: 'Analogous', mood: 'Neighboring colors. Calm and close together', turns: [30, -30] },
  { name: 'Complementary', mood: 'Opposite colors. The most contrast', turns: [180, 180] },
  { name: 'Split complementary', mood: 'Lively, but softer than opposites', turns: [150, 210] },
  { name: 'Triadic', mood: 'Three even steps around the wheel. Playful', turns: [120, 240] },
  { name: 'One color', mood: 'Lighter and darker shades of the same color', turns: [0, 0] },
];

/** Palettes built around one color, which stays exactly as given and is the main color. */
export function harmonies(hex: string): Palette[] {
  const brand = oklchOf(hex);
  const isGray = brand.c < GRAY_CHROMA;
  const hue = isGray ? DEFAULT_HUE : brand.h;
  // Pastels stay pastel and strong colors stay strong, but always different enough from gray.
  const chroma = isGray ? 0.08 : Math.min(0.2, Math.max(0.05, brand.c));
  const main = toHex(solidColor(hex));
  return HARMONIES.map(({ name, mood, turns: [first = 0, second = 0] }) => {
    const color = (l: number, c: number, turn: number) =>
      toHex(fromOklch({ l, c, h: hue + turn * DEGREE }));
    const soft = color(0.95, 0.015, first);
    return {
      name,
      mood,
      colors: [
        ...new Set([
          main,
          color(0.62, chroma, first),
          color(0.8, chroma * 0.6, second),
          soft,
          color(0.3, 0.03, first),
        ]),
      ],
      roles: { main, tint: soft },
    };
  });
}

/** The palette as text, to use it somewhere else. `parsePalette` reads both back. */
export function paletteToText(colors: readonly string[]): { hex: string; link: string } {
  const hex = colors.map((color) => toHex(solidColor(color)));
  return {
    hex: hex.join(', '),
    link: `https://coolors.co/${hex.map((color) => color.slice(1)).join('-')}`,
  };
}

export const PALETTE_MOODS = ['any', 'soft', 'vivid', 'dark', 'warm', 'cool'] as const;
export type PaletteMood = (typeof PALETTE_MOODS)[number];

export interface GenerateOptions {
  /** One entry per position. A color stays there exactly as it is, and null gets a new one. */
  locked?: readonly (string | null)[];
  /** Limits the new colors. Locked colors stay even when they do not fit it. */
  mood?: PaletteMood;
}

const SIZE = 5;

/** Colors closer than this look like the same one. */
const NEAR = 0.09;

type Job = 'main' | 'accent' | 'light' | 'soft' | 'dark';

/** What each color is for. The lightness is spread out, so a palette has contrast. */
const JOBS: Record<Job, { l: number; strength: number }> = {
  main: { l: 0.57, strength: 1 },
  accent: { l: 0.7, strength: 0.9 },
  light: { l: 0.84, strength: 0.55 },
  soft: { l: 0.955, strength: 0 },
  dark: { l: 0.3, strength: 0.3 },
};

const DARK_JOBS: typeof JOBS = {
  main: { l: 0.47, strength: 1 },
  accent: { l: 0.36, strength: 0.7 },
  light: { l: 0.62, strength: 0.8 },
  soft: { l: 0.86, strength: 0 },
  dark: { l: 0.22, strength: 0.35 },
};

/** Soft colors need more light: at the usual lightness they look dusty. */
const SOFT_JOBS: typeof JOBS = {
  main: { l: 0.66, strength: 1 },
  accent: { l: 0.77, strength: 0.9 },
  light: { l: 0.87, strength: 0.6 },
  soft: { l: 0.96, strength: 0 },
  dark: { l: 0.38, strength: 0.5 },
};

const LAYOUTS: Job[][] = [
  ['dark', 'main', 'accent', 'light', 'soft'],
  ['soft', 'light', 'accent', 'main', 'dark'],
  ['main', 'light', 'soft', 'accent', 'dark'],
  ['accent', 'light', 'soft', 'main', 'dark'],
  ['dark', 'main', 'soft', 'light', 'accent'],
];

/** How far the second and third colors turn from the main one, in degrees. */
const TURNS = [
  { name: 'neighboring colors', first: 32, second: -28 },
  { name: 'nearby colors', first: 70, second: 35 },
  { name: 'opposite colors', first: 180, second: 12 },
  { name: 'almost opposite colors', first: 150, second: 210 },
  { name: 'three different colors', first: 120, second: 240 },
  { name: 'shades of one color', first: 4, second: -4 },
];

const STRENGTHS = [
  { name: 'Soft', c: 0.085 },
  { name: 'Balanced', c: 0.12 },
  { name: 'Vivid', c: 0.2 },
];

/** Hues in degrees. */
const HUE_RANGES: Partial<Record<PaletteMood, [number, number]>> = {
  warm: [5, 98],
  cool: [165, 295],
};

/** Numbers from 0 to 1 that depend only on the seed (mulberry32). Seeds 1 and 2 have nothing in common. */
function seededRandom(seed: number): () => number {
  let state = Math.imul(Math.trunc(seed) ^ 0x9e3779b9, 0x85ebca6b);
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), state | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 2 ** 32;
  };
}

/** From 0 to 1. Yellow looks like mud at the lightness and strength where blue looks best. */
const yellowness = (hue: number) => Math.exp(-(((hue - 102) / 30) ** 2));

/**
 * Five colors with roles, from a seed. The same input always gives the same palette, so the caller
 * chooses the seeds and can go back to an earlier one.
 *
 * With at least two free positions the result has a main color and a soft one for the grays, whatever
 * is locked. With one, the main color comes first.
 */
export function generatePalette(
  seed: number,
  { locked = [], mood = 'any' }: GenerateOptions = {},
): Palette {
  const random = seededRandom(seed);
  const pick = <T>(items: readonly T[]) => items[Math.floor(random() * items.length)] as T;
  const colors = Array.from({ length: SIZE }, (_, i) => {
    const color = locked[i];
    return color ? toHex(solidColor(color)) : null;
  });
  const kept = colors.filter((color) => color !== null);

  const turn = pick(TURNS);
  const strength = STRENGTHS.find(({ name }) => name.toLowerCase() === mood) ?? pick(STRENGTHS);
  const layout = pick(LAYOUTS);
  const jobs = mood === 'dark' ? DARK_JOBS : strength.name === 'Soft' ? SOFT_JOBS : JOBS;

  const range = HUE_RANGES[mood];
  const inRange = (hue: number) => !range || (hue >= range[0] && hue <= range[1]);
  const [start, end] = range ?? [0, 360];
  const randomHue = start + random() * (end - start);
  // The strongest locked color sets the hue, unless it has none or the mood excludes it.
  const strongest = kept.map(oklchOf).sort((a, b) => b.c - a.c)[0];
  const lockedHue = strongest && (strongest.h / DEGREE + 360) % 360;
  const base =
    strongest && strongest.c >= 0.03 && lockedHue !== undefined && inRange(lockedHue)
      ? lockedHue
      : randomHue;
  /** Turns the main hue. Inside a mood's range the turns shrink, so they stay there. */
  const hueAt = (degrees: number) => {
    if (!range) return (base + degrees + 720) % 360;
    const signed = ((degrees + 540) % 360) - 180;
    const hue = base + signed / 3;
    // Turning the other way keeps the colors apart, where stopping at the edge would not.
    return Math.min(end, Math.max(start, inRange(hue) ? hue : base - signed / 3));
  };
  const hues: Record<Job, number> = {
    main: hueAt(0),
    accent: hueAt(turn.first),
    light: hueAt(turn.second),
    soft: hueAt(pick([0, turn.first, turn.second])),
    dark: hueAt(pick([0, 0, turn.first])),
  };

  const measured = kept.map(oklchOf);
  const isMain = ({ l, c }: Oklch) => c >= 0.06 && l > 0.4 && l < 0.85;
  const isSoft = ({ c }: Oklch) => c >= GRAY_CHROMA && c < 0.05;
  /** Jobs that the locked colors leave open, the most needed first. */
  const open: Job[] = [];
  const need = (job: Job): number => {
    if (job === 'main' && !measured.some(isMain)) return 3;
    if (job === 'soft' && !measured.some(isSoft)) return 2;
    // Otherwise, the lightness that is missing the most.
    const taken = [...measured.map(({ l }) => l), ...open.map((other) => jobs[other].l)];
    return Math.min(1, ...taken.map((l) => Math.abs(l - jobs[job].l)));
  };
  while (open.length < SIZE - kept.length) {
    const left = layout.filter((job) => !open.includes(job));
    open.push(left.reduce((best, job) => (need(job) > need(best) ? job : best)));
  }

  const made = new Map<Job, string>();
  for (const job of open) {
    const { l, strength: share } = jobs[job];
    const hue = hues[job];
    const yellow = job === 'main' || job === 'accent' ? yellowness(hue) : 0;
    const others = [...kept, ...made.values()];
    let best = '';
    let bestGap = -1;
    // Tries again, further and further from the ideal lightness, while the color is too close to another.
    for (let attempt = 0; attempt < 60 && bestGap < NEAR; attempt++) {
      const spread = 0.06 + attempt * 0.015;
      const [low, high] = job === 'main' ? [0.42, 0.84] : [0.2, 0.965];
      const color = toHex(
        fromOklch({
          l: Math.min(high, Math.max(low, l + 0.24 * yellow + (random() - 0.5) * spread)),
          c: job === 'soft' ? 0.018 + random() * 0.012 : strength.c * share * (1 + 0.5 * yellow),
          h: hue * DEGREE,
        }),
      );
      const gap = Math.min(1, ...others.map((other) => colorDistance(color, other) ?? 0));
      if (gap > bestGap) [best, bestGap] = [color, gap];
    }
    made.set(job, best);
  }

  const queue = layout.flatMap((job) => made.get(job) ?? []);
  const result = colors.map((color) => color ?? queue.shift() ?? '');
  const roles = suggestRoles(result);
  const byStrength = result
    .filter((color) => color !== roles.main)
    .sort((a, b) => oklchOf(b).c - oklchOf(a).c);
  return {
    name: paletteName([roles.main, ...byStrength]),
    mood: open.length === 0 ? 'Your own colors' : `${strength.name}, ${turn.name}`,
    colors: result,
    roles,
  };
}
