import { MAX_MESSAGE_LENGTH } from './api.ts';
import { brandValues, currentBrand } from './brand.ts';
import { ROLE_NAMES, THEME_LABELS } from './contrast-text.ts';
import { currentColors, normalizeColor } from './current-colors.ts';
import {
  diffDocuments,
  referencePath,
  type ThemeName,
  type TokenChange,
  type TokenDocument,
} from './document.ts';
import { BUILT_IN_FONTS, SANS_FONT } from './fonts.ts';
import { currentTint, defaultPaletteValues, type Palette, paletteValues } from './palette.ts';
import { activeOption, type StyleOption, styleOptions } from './style.ts';

/** One line of the list, such as "Main color: #2557d6 to #a77fd0". */
export interface DescribedChange {
  name: string;
  /** Left out when there is nothing useful to say about the value before. */
  before?: string;
  after: string;
  /** For swatches next to the texts. Null where the text is not a color. */
  colors?: { before: string | null; after: string | null };
}

export interface ChangeSummary {
  changes: DescribedChange[];
  /** The same changes as the message of a version, no longer than the API accepts. */
  message: string;
}

export interface ChangesToDescribe {
  before: TokenDocument;
  after: TokenDocument;
  /** Forge UI's own tokens, which the named choices start from. */
  defaults: TokenDocument;
  /** The palette chosen last on each side, if known. */
  palettes?: { before: Palette | null; after: Palette | null };
}

/** With more than this, tokens edited by hand are counted and not named. */
const MAX_NAMED = 3;
/** Longer values stay in the list, and the message only has the name of the token. */
const MAX_VALUE = 40;

/** Not for a token such as `gray.600`, whose name is exactly that. */
const capitalize = (text: string) =>
  /^\S+\.\S/.test(text) ? text : text.charAt(0).toUpperCase() + text.slice(1);

/** What changed, in the words of the editor instead of tokens: a palette is one choice, not 27. */
export function describeChanges({
  before,
  after,
  defaults,
  palettes,
}: ChangesToDescribe): ChangeSummary {
  const left = new Map(diffDocuments(before, after).map((change) => [change.id, change]));
  const changes: DescribedChange[] = [];
  const phrases: string[] = [];
  const add = (change: DescribedChange, phrase: string) => {
    changes.push(change);
    phrases.push(phrase);
  };
  /** Leaves out the tokens that have the values a choice gives them. The rest was edited by hand. */
  const explain = (values: Record<string, unknown>) => {
    for (const [id, value] of Object.entries(values))
      if (JSON.stringify(left.get(id)?.after) === JSON.stringify(value)) left.delete(id);
  };

  const old = currentColors(before, defaults, palettes?.before ?? null);
  const now = currentColors(after, defaults, palettes?.after ?? null);
  if (old?.main && now?.main) {
    const { main: oldMain } = old;
    const { main, tint } = now;
    const newMain = normalizeColor(oldMain) !== normalizeColor(main);
    // Only the hue of a tint counts, and grays edited by hand are not a tint.
    const newTint =
      tint !== undefined && currentTint(before, defaults) !== currentTint(after, defaults);
    if (newMain || newTint)
      explain(
        tint === undefined
          ? brandValues(after, main)
          : paletteValues(after, defaults, { main, tint }),
      );
    // The default colors were made by hand, so they are not quite what the default blue generates.
    if (tint === null && main === currentBrand(defaults)) explain(defaultPaletteValues(defaults));
    const palette = now.inUse && (newMain || newTint) ? now.palette?.name : undefined;
    // A palette is at most two lines, so with a new main color its tint goes next to the name.
    const together = palette && newMain && newTint && tint;
    if (palette)
      add(
        {
          name: 'Palette',
          after: together ? `${palette}, with grays tinted ${tint}` : palette,
        },
        `${palette} palette`,
      );
    if (newMain) {
      const line = {
        name: 'Main color',
        before: oldMain,
        after: main,
        colors: { before: oldMain, after: main },
      };
      if (palette) changes.push(line);
      else add(line, `main color ${main}`);
    }
    if (newTint && !together) {
      const line = {
        name: 'Tint of the grays',
        before: old.tint === undefined ? 'edited by hand' : (old.tint ?? 'none'),
        after: tint ?? 'none',
        colors: { before: old.tint ?? null, after: tint },
      };
      if (palette) changes.push(line);
      else add(line, tint ? `grays tinted ${tint}` : 'no tint in the grays');
    }
  }

  const font = left.get(SANS_FONT);
  if (font) {
    left.delete(SANS_FONT);
    const [oldName, name] = [fontName(font.before), fontName(font.after)];
    if (oldName !== name) add({ name: 'Font', before: oldName, after: name }, `font ${name}`);
    else
      add(
        {
          name: `Fonts that replace ${name}`,
          before: fallback(font.before),
          after: fallback(font.after),
        },
        `fonts that replace ${name}`,
      );
  }

  const styles = styleOptions(defaults);
  const groups: [name: string, noun: string, options: readonly StyleOption[]][] = [
    ['Corners', 'corners', styles.corners],
    ['Spacing', 'spacing', styles.spacing],
    ['Text size', 'text', styles.textSize],
  ];
  for (const [name, noun, options] of groups) {
    const option = activeOption(after, options);
    if (!option || !Object.keys(option.values).some((id) => left.has(id))) continue;
    explain(option.values);
    add(
      {
        name,
        before: activeOption(before, options)?.name ?? 'edited by hand',
        after: option.name,
      },
      `${option.name.toLowerCase()} ${noun}`,
    );
  }

  const byHand = [...left.values()];
  const isColor = ({ type }: TokenChange) => type === 'color';
  const others: [noun: string, tokens: TokenChange[]][] = [
    ['color', byHand.filter(isColor)],
    ['value', byHand.filter((change) => !isColor(change))],
  ];
  const first = changes.length === 0;
  for (const [noun, tokens] of others) {
    if (tokens.length > MAX_NAMED) {
      const label = first ? `${noun}s` : `other ${noun}s`;
      add({ name: capitalize(label), after: String(tokens.length) }, `${tokens.length} ${label}`);
      continue;
    }
    for (const change of tokens) {
      const name = tokenName(change);
      const [from, to] = [valueText(change.before), valueText(change.after)];
      const swatches = { before: hexOf(change.before), after: hexOf(change.after) };
      add(
        {
          name: capitalize(name),
          ...(from && to && { before: from }),
          after: to ?? 'edited',
          ...((swatches.before || swatches.after) && { colors: swatches }),
        },
        to && to.length <= MAX_VALUE ? `${name} ${to}` : name,
      );
    }
  }
  return { changes, message: joinPhrases(phrases) };
}

/** As many whole phrases as fit. */
function joinPhrases(phrases: readonly string[]): string {
  let message = '';
  for (const phrase of phrases) {
    const next = message ? `${message}, ${phrase}` : capitalize(phrase);
    if (next.length > MAX_MESSAGE_LENGTH) break;
    message = next;
  }
  return message;
}

const familiesOf = (value: unknown) => (Array.isArray(value) ? value.map(String) : []);

/** The name on the font's card. System is a list of families that starts with none of its own. */
function fontName(value: unknown): string {
  const [family = 'none'] = familiesOf(value);
  return BUILT_IN_FONTS.find(({ families }) => families[0] === family)?.name ?? family;
}

const fallback = (value: unknown) => familiesOf(value).slice(1).join(', ') || 'none';

/** "Muted text (dark theme)" for the colors of a theme, and "gray.600" for the ones they point to. */
function tokenName({ file, path }: TokenChange): string {
  const short = path.replace(/^color\./, '');
  const theme = file.match(/^themes\/(.+)\.json$/)?.[1];
  if (!theme) return short;
  const role = Object.entries(ROLE_NAMES).find(([key]) => key === short)?.[1].name ?? short;
  return `${role.replace(/^the /, '')} (${THEME_LABELS[theme as ThemeName]})`;
}

/** Undefined for a shadow, which has too many parts to read in a line. */
function valueText(value: unknown): string | undefined {
  if (Array.isArray(value)) return value.join(', ');
  if (typeof value === 'number') return String(value);
  if (typeof value === 'string') return referencePath(value)?.replace(/^color\./, '') ?? value;
}

const hexOf = (value: unknown) =>
  typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value) ? value : null;
