import type { CONTRAST_PAIRS } from './contrast.ts';
import type { ThemeName } from './document.ts';

/** Every sentence about contrast that people read, so the wording stays consistent. */

type Pair = (typeof CONTRAST_PAIRS)[number];
type PairKey<P extends Pair = Pair> = P extends Pair ? `${P[0]}/${P[1]}` : never;
export type ColorRole = Pair[0] | Pair[1];

/** What each color is called. A pair with a new color does not compile until it has a name here. */
export const ROLE_NAMES: Record<ColorRole, { name: string; plural?: true }> = {
  'fg.default': { name: 'main text' },
  'fg.muted': { name: 'muted text' },
  'fg.on-accent': { name: 'button text' },
  'accent.fg': { name: 'colored text' },
  'danger.fg': { name: 'error text' },
  'success.fg': { name: 'success text' },
  'warning.fg': { name: 'warning text' },
  'border.strong': { name: 'field borders', plural: true },
  'border.focus': { name: 'the focus ring' },
  'bg.canvas': { name: 'the page background' },
  'bg.surface': { name: 'the card background' },
  'bg.subtle': { name: 'the highlight background' },
  'accent.default': { name: 'the button background' },
  'accent.hover': { name: 'the button background on hover' },
  'danger.bg': { name: 'the error background' },
  'success.bg': { name: 'the success background' },
  'warning.bg': { name: 'the warning background' },
};

/** Where people see each pair. A new entry in `CONTRAST_PAIRS` does not compile until it is here. */
export const PAIR_PLACES: Record<PairKey, string> = {
  'fg.default/bg.canvas': 'Titles and paragraphs on the page.',
  'fg.default/bg.surface': 'Text in dialogs, menus and other panels.',
  'fg.default/bg.subtle': 'Text in table headers, selected rows and the option under the pointer.',
  'fg.muted/bg.canvas': 'Hints, captions and placeholders on the page.',
  'fg.muted/bg.surface': 'Descriptions in dialogs, menus and other panels.',
  'fg.muted/bg.subtle': 'Secondary text in table headers and highlighted rows.',
  'fg.on-accent/accent.default': 'The label of main buttons, and the mark in checkboxes.',
  'fg.on-accent/accent.hover': 'The label of a main button while the pointer is over it.',
  'accent.fg/bg.canvas': 'Selected tabs, links and other colored text on the page.',
  'accent.fg/bg.surface': 'Selected options and colored text in menus and panels.',
  'accent.fg/bg.subtle': 'Colored text in highlighted rows and options.',
  'danger.fg/bg.canvas': 'Error messages under form fields.',
  'danger.fg/bg.surface': 'Errors and delete actions in menus, dialogs and notifications.',
  'danger.fg/bg.subtle': 'A delete action in a menu while it is highlighted.',
  'danger.fg/danger.bg': 'Error messages on their own background.',
  'success.fg/success.bg': 'Success messages on their own background.',
  'warning.fg/warning.bg': 'Warnings on their own background.',
  'border.strong/bg.canvas': 'The outline of text fields, checkboxes and switches on the page.',
  'border.strong/bg.surface': 'The outline of fields and checkboxes in dialogs and panels.',
  'border.focus/bg.canvas': 'The ring around the selected element when using the keyboard.',
  'border.focus/bg.surface': 'The keyboard focus ring in dialogs, menus and panels.',
};

const READING =
  'People with low vision, or with the sun on their screen, may not be able to read it.';

export const ROLE_REASONS: Record<Pair[0], string> = {
  'fg.default': READING,
  'fg.muted': READING,
  'fg.on-accent': `${READING} Buttons are how people get things done.`,
  'accent.fg': READING,
  'danger.fg': `${READING} They would not know what went wrong.`,
  'success.fg': READING,
  'warning.fg': `${READING} They would miss the warning.`,
  'border.strong': 'People may not see where a field starts and ends.',
  'border.focus': 'People who use a keyboard would lose track of where they are on the page.',
};

export const THEME_LABELS: Record<ThemeName, string> = {
  light: 'light theme',
  dark: 'dark theme',
  'high-contrast': 'high contrast theme',
};

/** `unknown` is a color that is see-through or not valid, so its contrast cannot be measured. */
export type ContrastProblem = 'too-light' | 'too-dark' | 'too-close' | 'unknown';

/** Rounds down to one decimal, so 4.49 never reads as a passing 4.5. */
export const ratioText = (ratio: number) => (Math.floor(ratio * 10 + 1e-9) / 10).toFixed(1);

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

export function problemText(
  problem: ContrastProblem,
  foreground: ColorRole,
  background: ColorRole,
  ratio: number | null,
  required: number,
): string {
  const { name, plural } = ROLE_NAMES[foreground];
  const other = ROLE_NAMES[background].name;
  if (problem === 'unknown' || ratio === null)
    return `The contrast between ${name} and ${other} cannot be measured, because one of the colors is see-through or not valid. It needs ${required}.`;
  const verdict = {
    'too-light': 'too light for',
    'too-dark': 'too dark for',
    'too-close': 'too close in lightness to',
  }[problem];
  return `${capitalize(name)} ${plural ? 'are' : 'is'} ${verdict} ${other}. ${plural ? 'They have' : 'It has'} ${ratioText(ratio)} and ${plural ? 'need' : 'needs'} ${required}.`;
}

export const changeText = (role: ColorRole, before: string, after: string) =>
  `Change ${ROLE_NAMES[role].name} from ${before} to ${after}.`;

/** `color.gray.600` and its value, as `gray 600 (#525b69)`. */
export const paletteColorText = (path: string | undefined, color: string | null) => {
  const name = path?.replace(/^color\./, '').replaceAll('.', ' ');
  return name && color ? `${name} (${color})` : (name ?? color ?? 'an unknown color');
};

export const noFixText = {
  palette: (foreground: ColorRole, background: ColorRole) =>
    `No two colors in the palette are far enough apart for ${ROLE_NAMES[foreground].name} on ${ROLE_NAMES[background].name}. Make a light palette color lighter or a dark one darker, or undo the last palette change.`,
  conflict: (foreground: ColorRole, background: ColorRole) =>
    `Every palette color that fixes ${ROLE_NAMES[foreground].name} on ${ROLE_NAMES[background].name} breaks something else that works now. Change the palette colors, or undo the last palette change.`,
  all: (themes: ThemeName[]) =>
    `The palette has no combination of colors that fixes everything in the ${themes.map((theme) => THEME_LABELS[theme]).join(' and the ')}. Change the palette colors, or undo the last palette change.`,
};
