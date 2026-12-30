import { listTokens, type Token, type TokenDocument } from './document.ts';
import { BUILT_IN_FONTS, SANS_FONT } from './fonts.ts';

/** A named look for one group of tokens: `token id -> value`. */
export interface StyleOption {
  name: string;
  values: Record<string, unknown>;
}

const RADIUS = 'core/dimension.json#radius.';
const SPACE = 'core/dimension.json#space.';
const TEXT_SIZE = 'core/typography.json#font.size.';

const rem = (value: number) => `${Number(value.toFixed(4))}rem`;

/** Every rem value in the group, multiplied. Keeping the proportions keeps the components aligned. */
const scaled = (tokens: Token[], prefix: string, factor: number) =>
  Object.fromEntries(
    tokens
      .filter(({ id, value }) => id.startsWith(prefix) && String(value).endsWith('rem'))
      .map(({ id, value }) => [id, rem(Number.parseFloat(String(value)) * factor)]),
  );

/** The choices for each group. `defaults` are Forge UI's own tokens, which the scales start from. */
export function styleOptions(defaults: TokenDocument) {
  const tokens = listTokens(defaults);
  const scale = (prefix: string, factors: Record<string, number>): StyleOption[] =>
    Object.entries(factors).map(([name, factor]) => ({
      name,
      values: scaled(tokens, prefix, factor),
    }));
  return {
    corners: scale(RADIUS, { Square: 0, Subtle: 0.5, Default: 1, Round: 1.75 }),
    font: BUILT_IN_FONTS.map(
      ({ name, families }): StyleOption => ({
        name,
        values: { [SANS_FONT]: families },
      }),
    ),
    spacing: scale(SPACE, { Compact: 0.75, Default: 1, Comfortable: 1.25 }),
    // Nothing below the default: iOS zooms the page when a field has text under 16px.
    textSize: scale(TEXT_SIZE, { Default: 1, Large: 1.125, Larger: 1.25 }),
  };
}

/** The option the document uses now. Undefined after editing one of its tokens by hand. */
export function activeOption(
  document: TokenDocument,
  options: readonly StyleOption[],
): StyleOption | undefined {
  const values = new Map(listTokens(document).map(({ id, value }) => [id, JSON.stringify(value)]));
  return options.find((option) =>
    Object.entries(option.values).every(([id, value]) => values.get(id) === JSON.stringify(value)),
  );
}
