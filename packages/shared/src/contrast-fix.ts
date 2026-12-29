import { contrastRatio, parseColor, toOklch } from './color.ts';
import {
  CONTRAST_PAIRS,
  type ContrastResult,
  checkContrast,
  requiredRatio,
  resolveTheme,
} from './contrast.ts';
import {
  type ColorRole,
  type ContrastProblem,
  changeText,
  noFixText,
  PAIR_PLACES,
  paletteColorText,
  problemText,
  ROLE_NAMES,
  ROLE_REASONS,
} from './contrast-text.ts';
import {
  listFileTokens,
  referencePath,
  THEME_NAMES,
  type ThemeName,
  type TokenDocument,
} from './document.ts';

export interface ContrastExplanation {
  problem: ContrastProblem;
  /** What is wrong, with the numbers. */
  message: string;
  /** Where people see this pair. */
  where: string;
  /** Who it affects. */
  why: string;
  foregroundName: string;
  backgroundName: string;
}

export interface ColorChange {
  /** Token id, for example `themes/light.json#color.fg.muted`. */
  id: string;
  theme: ThemeName;
  role: ColorRole;
  /** The change in words. */
  message: string;
  /** Palette path such as `color.gray.600`. Undefined when the token did not point to the palette. */
  before: { path: string | undefined; color: string | null };
  after: { path: string; color: string };
}

export interface ContrastFix {
  /** `token id -> value`, for all changes together. */
  values: Record<string, string>;
  changes: ColorChange[];
}

export type FixResult = { fix: ContrastFix; reason: null } | { fix: null; reason: string };

type Pair = (typeof CONTRAST_PAIRS)[number];
type PairRef = Pick<ContrastResult, 'theme' | 'foreground' | 'background'>;

function findPair({ foreground, background }: PairRef): Pair {
  const pair = CONTRAST_PAIRS.find(([f, b]) => f === foreground && b === background);
  if (!pair) throw new Error(`Unknown contrast pair "${foreground}" on "${background}"`);
  return pair;
}

/** Under this ratio the two colors look like one, so "too light" or "too dark" says little. */
const ALMOST_EQUAL = 1.2;

function findProblem({
  foregroundColor,
  backgroundColor,
  ratio,
  required,
}: ContrastResult): ContrastProblem {
  if (ratio === null || !foregroundColor || !backgroundColor) return 'unknown';
  const reach = (color: string) => (contrastRatio(color, backgroundColor) ?? 0) >= required;
  const [white, black] = [reach('#ffffff'), reach('#000000')];
  if (ratio < ALMOST_EQUAL || (!white && !black)) return 'too-close';
  // White text on orange is lighter than its background, but only darker text can fix it.
  if (white !== black) return black ? 'too-light' : 'too-dark';
  const lightness = (color: string) => contrastRatio(color, '#000000') ?? 0;
  return lightness(foregroundColor) < lightness(backgroundColor) ? 'too-light' : 'too-dark';
}

/** Says in plain words why a result of `checkContrast` fails. */
export function explainContrast(result: ContrastResult): ContrastExplanation {
  const [foreground, background] = findPair(result);
  const problem = findProblem(result);
  return {
    problem,
    message: problemText(problem, foreground, background, result.ratio, result.required),
    where: PAIR_PLACES[`${foreground}/${background}` as keyof typeof PAIR_PLACES],
    why: ROLE_REASONS[foreground],
    foregroundName: ROLE_NAMES[foreground].name,
    backgroundName: ROLE_NAMES[background].name,
  };
}

/** One palette color a role could use. `path` is undefined for a value that is not in the palette. */
interface Option {
  path: string | undefined;
  color: string | null;
  cost: number;
}

/** What makes one change bigger than another. Each one outweighs those after it. */
const COST = {
  /** Error text should stay red, so this is worse than changing one more token. */
  otherFamily: 15,
  change: 10,
  /** A background repaints more of the screen than the text on it. */
  backgroundDistance: 2,
  foregroundDistance: 1,
};

/** `color.gray.600` -> `gray`. The see-through blacks count as gray. */
const familyOf = (path: string | undefined) => path?.split('.')[1]?.replace('alpha', 'gray');

/** How different two colors look, from 0 to about 1. */
function distance(a: string | null, b: string): number {
  const [from, to] = [parseColor(a ?? ''), parseColor(b)];
  if (!from || !to) return 1;
  const [x, y] = [toOklch(from), toOklch(to)];
  return Math.hypot(
    x.l - y.l,
    x.c * Math.cos(x.h) - y.c * Math.cos(y.h),
    x.c * Math.sin(x.h) - y.c * Math.sin(y.h),
  );
}

/** The current value of every role in a theme, and the palette colors that could replace it. */
function themeOptions(document: TokenDocument, theme: ThemeName) {
  const palette = listFileTokens('core/color.json', document['core/color.json']).flatMap(
    ({ path, value }) =>
      typeof value === 'string' && parseColor(value)?.a === 1 ? [{ path, color: value }] : [],
  );
  const file = `themes/${theme}.json` as const;
  const colors = resolveTheme(document, theme);
  const tokens = new Map(
    listFileTokens(file, document[file]).map((token) => [
      token.path.replace(/^color\./, ''),
      token,
    ]),
  );
  /** From the smallest change to the biggest. The first one is the current value. */
  const optionsFor = (role: ColorRole, isBackground: boolean): Option[] => {
    const path = referencePath(tokens.get(role)?.value);
    const color = colors.get(role) ?? null;
    const weight = isBackground ? COST.backgroundDistance : COST.foregroundDistance;
    const others = palette
      .filter((option) => option.path !== path)
      .map((option) => ({
        ...option,
        cost:
          COST.change +
          (familyOf(option.path) === familyOf(path) ? 0 : COST.otherFamily) +
          weight * distance(color, option.color),
      }))
      .sort((a, b) => a.cost - b.cost);
    // Two palettes can hold the same color, as `brand` and `blue` do. Only the closest one matters.
    const seen = new Set<string | null>([color]);
    return [
      { path, color, cost: 0 },
      ...others.filter((option) => !seen.has(option.color) && seen.add(option.color)),
    ];
  };
  return { optionsFor, tokenId: (role: ColorRole) => tokens.get(role)?.id };
}

/** Splits the pairs into groups that share no color, which can be solved one at a time. */
function groupPairs(pairs: readonly Pair[]): Pair[][] {
  const groups: Pair[][] = [];
  for (const pair of pairs) {
    const linked = groups.filter((group) =>
      group.some(([foreground, background]) => foreground === pair[0] || background === pair[1]),
    );
    for (const group of linked) groups.splice(groups.indexOf(group), 1);
    groups.push([...linked.flat(), pair]);
  }
  return groups;
}

/**
 * The cheapest colors that make every pair pass, or null when no combination does.
 *
 * Every pair joins a foreground and a background. Once the backgrounds are chosen the foregrounds do
 * not depend on each other, so this tries backgrounds from the smallest change up, and drops a branch
 * when the cheapest foregrounds that still fit already cost more than the best answer.
 */
function solve(
  document: TokenDocument,
  theme: ThemeName,
  pairs: readonly Pair[],
): Map<ColorRole, Option> | null {
  const { optionsFor } = themeOptions(document, theme);
  const ratios = new Map<string, number>();
  const ratio = (a: string | null, b: string | null) => {
    if (!a || !b) return 0;
    const key = `${a} ${b}`;
    let value = ratios.get(key);
    if (value === undefined) {
      value = contrastRatio(a, b) ?? 0;
      ratios.set(key, value);
    }
    return value;
  };

  const solution = new Map<ColorRole, Option>();
  for (const group of groupPairs(pairs)) {
    const backgrounds = [...new Set(group.map(([, background]) => background))]
      .map((role) => ({ role, pairs: group.filter(([, background]) => background === role) }))
      // The background with the most text on it rules out the most, so it goes first.
      .sort((a, b) => b.pairs.length - a.pairs.length)
      .map((background) => ({ ...background, options: optionsFor(background.role, true) }));
    const start = new Map<ColorRole, Option[]>(
      group.map(([foreground]) => [foreground, optionsFor(foreground, false)]),
    );

    let best: Map<ColorRole, Option> | null = null;
    let bestCost = Number.POSITIVE_INFINITY;
    const search = (
      index: number,
      cost: number,
      chosen: [ColorRole, Option][],
      foregrounds: Map<ColorRole, Option[]>,
    ) => {
      let textCost = 0;
      for (const [cheapest] of foregrounds.values()) {
        if (!cheapest) return;
        textCost += cheapest.cost;
      }
      if (cost + textCost >= bestCost) return;
      const background = backgrounds[index];
      if (!background) {
        bestCost = cost + textCost;
        best = new Map(chosen);
        for (const [role, [option]] of foregrounds) if (option) best.set(role, option);
        return;
      }
      for (const option of background.options) {
        if (cost + option.cost + textCost >= bestCost) break;
        const left = new Map(foregrounds);
        for (const [role, , kind] of background.pairs) {
          const required = requiredRatio(theme, kind);
          left.set(
            role,
            (left.get(role) ?? []).filter(({ color }) => ratio(color, option.color) >= required),
          );
        }
        search(index + 1, cost + option.cost, [...chosen, [background.role, option]], left);
      }
    };
    search(0, 0, [], start);
    if (!best) return null;
    for (const [role, option] of best as Map<ColorRole, Option>) solution.set(role, option);
  }
  return solution;
}

function describeFix(
  document: TokenDocument,
  theme: ThemeName,
  solution: Map<ColorRole, Option>,
): ContrastFix {
  const { optionsFor, tokenId } = themeOptions(document, theme);
  const changes = [...solution].flatMap(([role, { path, color, cost }]): ColorChange[] => {
    const id = tokenId(role);
    const before = optionsFor(role, false)[0];
    if (cost === 0 || !id || !path || !color || !before) return [];
    return [
      {
        id,
        theme,
        role,
        message: changeText(
          role,
          paletteColorText(before.path, before.color),
          paletteColorText(path, color),
        ),
        before: { path: before.path, color: before.color },
        after: { path, color },
      },
    ];
  });
  return {
    changes,
    values: Object.fromEntries(changes.map(({ id, after }) => [id, `{${after.path}}`])),
  };
}

/**
 * The smallest change that makes one pair pass and keeps every pair of that theme that passes now.
 * Pairs that already fail can still fail after it: `fixContrast` handles all of them together.
 */
export function suggestFix(document: TokenDocument, pair: PairRef): FixResult {
  const target = findPair(pair);
  const passing = checkContrast(document)
    .filter((result) => result.theme === pair.theme && result.pass)
    .map(findPair);
  const solution = solve(document, pair.theme, [...new Set([...passing, target])]);
  if (solution) return { fix: describeFix(document, pair.theme, solution), reason: null };
  const alone = solve(document, pair.theme, [target]);
  return { fix: null, reason: noFixText[alone ? 'conflict' : 'palette'](target[0], target[1]) };
}

/** The smallest set of changes that makes every pair pass in every theme. */
export function fixContrast(document: TokenDocument): FixResult {
  const results = THEME_NAMES.map((theme) => {
    const solution = solve(document, theme, CONTRAST_PAIRS);
    return { theme, fix: solution && describeFix(document, theme, solution) };
  });
  const unsolved = results.filter(({ fix }) => !fix).map(({ theme }) => theme);
  if (unsolved.length > 0) return { fix: null, reason: noFixText.all(unsolved) };
  const fixes = results.flatMap(({ fix }) => fix ?? []);
  return {
    fix: {
      changes: fixes.flatMap(({ changes }) => changes),
      values: Object.assign({}, ...fixes.map(({ values }) => values)),
    },
    reason: null,
  };
}
