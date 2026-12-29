import { z } from 'zod';

/** The token source files, relative to `packages/tokens/src`. A document holds all of them. */
export const TOKEN_FILES = [
  'core/color.json',
  'core/dimension.json',
  'core/typography.json',
  'core/shadow.json',
  'themes/light.json',
  'themes/dark.json',
  'themes/high-contrast.json',
] as const;
export type TokenFile = (typeof TOKEN_FILES)[number];

export const THEME_NAMES = ['light', 'dark', 'high-contrast'] as const;
export type ThemeName = (typeof THEME_NAMES)[number];

/** A DTCG token tree, exactly as it is stored in the JSON file. */
export type TokenTree = { [key: string]: unknown };
export type TokenDocument = Record<TokenFile, TokenTree>;

export interface Token {
  /** Unique in a document. Themes share paths, so the file is part of it. */
  id: string;
  file: TokenFile;
  /** Dot path, for example `color.bg.canvas`. */
  path: string;
  type: string;
  value: unknown;
}

export interface TokenIssue {
  id: string;
  message: string;
}

const tokenId = (file: TokenFile, path: string) => `${file}#${path}`;

const isTree = (value: unknown): value is TokenTree =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

function walk(
  tree: TokenTree,
  visit: (node: TokenTree, path: string[], type: string) => void,
  path: string[] = [],
  inherited = '',
) {
  const type = typeof tree.$type === 'string' ? tree.$type : inherited;
  if ('$value' in tree) {
    visit(tree, path, type);
    return;
  }
  for (const [key, child] of Object.entries(tree)) {
    if (!key.startsWith('$') && isTree(child)) walk(child, visit, [...path, key], type);
  }
}

export function listFileTokens(file: TokenFile, tree: TokenTree): Token[] {
  const tokens: Token[] = [];
  walk(tree, (node, path, type) => {
    const dotted = path.join('.');
    tokens.push({ id: tokenId(file, dotted), file, path: dotted, type, value: node.$value });
  });
  return tokens;
}

export const listTokens = (document: TokenDocument): Token[] =>
  TOKEN_FILES.flatMap((file) => listFileTokens(file, document[file]));

/** Returns a copy of the document with one value replaced. Untouched files keep their identity. */
export function setTokenValue(document: TokenDocument, id: string, value: unknown): TokenDocument {
  const file = TOKEN_FILES.find((name) => id.startsWith(`${name}#`));
  if (!file) throw new Error(`Unknown token "${id}"`);
  const tree = structuredClone(document[file]);
  let found = false;
  walk(tree, (node, path) => {
    if (tokenId(file, path.join('.')) !== id) return;
    node.$value = value;
    found = true;
  });
  if (!found) throw new Error(`Unknown token "${id}"`);
  return { ...document, [file]: tree };
}

/** Returns a copy with several values replaced, as `token id -> value`. */
export const setTokenValues = (
  document: TokenDocument,
  values: Record<string, unknown>,
): TokenDocument =>
  Object.entries(values).reduce(
    (result, [id, value]) => setTokenValue(result, id, value),
    document,
  );

const COLOR = /^(#[0-9a-f]{6}([0-9a-f]{2})?|rgba\(\d{1,3}, ?\d{1,3}, ?\d{1,3}, ?(0|1|0?\.\d+)\))$/i;
const DIMENSION = /^-?\d+(\.\d+)?(rem|px)$/;
/** What a font name can have. It keeps quotes and semicolons out of the exported CSS. */
export const FONT_NAME = /^[\w -]+$/;
/** Longer text is not a name, and names end up in the instructions for coding agents. */
export const MAX_FONT_NAME = 60;
const REFERENCE = /^\{(color\.[a-z0-9.-]+)\}$/i;

export const referencePath = (value: unknown): string | undefined =>
  typeof value === 'string' ? value.match(REFERENCE)?.[1] : undefined;

const color = z.string().regex(COLOR, 'Use a hex color such as #2557d6 or #00000080.');
const dimension = z.string().regex(DIMENSION, 'Use a number with rem or px, such as 0.5rem.');
const length = dimension.refine((value) => !value.startsWith('-'), 'Must not be negative.');

const VALUE_SCHEMAS: Record<string, z.ZodType> = {
  color,
  dimension: length,
  fontFamily: z
    .array(
      z
        .string()
        .regex(FONT_NAME, 'Font names use letters, digits, spaces and hyphens.')
        .max(MAX_FONT_NAME, `Use font names with ${MAX_FONT_NAME} characters or fewer.`),
    )
    .min(1, 'Add at least one font.'),
  fontWeight: z
    .number('Use a number from 1 to 1000.')
    .int('Use a whole number.')
    .min(1, 'Use a number from 1 to 1000.')
    .max(1000, 'Use a number from 1 to 1000.'),
  number: z.number('Use a number.').positive('Must be greater than zero.'),
  shadow: z.strictObject({
    color,
    offsetX: dimension,
    offsetY: dimension,
    blur: length,
    spread: dimension,
  }),
};

/** Checks every value: the right format for its type, and themes that only point to palette colors. */
export function checkDocument(document: TokenDocument): TokenIssue[] {
  const tokens = listTokens(document);
  const palette = new Set(tokens.filter((t) => t.file === 'core/color.json').map((t) => t.path));

  return tokens.flatMap(({ id, file, type, value }) => {
    if (file.startsWith('themes/')) {
      const target = referencePath(value);
      return target && palette.has(target)
        ? []
        : [{ id, message: 'Choose a color from the palette.' }];
    }
    const schema = VALUE_SCHEMAS[type];
    if (!schema) return [{ id, message: `Unsupported token type "${type}".` }];
    const result = schema.safeParse(value);
    return result.success
      ? []
      : [{ id, message: result.error.issues[0]?.message ?? 'Invalid value.' }];
  });
}

/** The document without its values: names, types and nesting, in a stable order. */
function shape(value: unknown): unknown {
  if (!isTree(value)) return value;
  return Object.keys(value)
    .sort()
    .map((key) => [key, key === '$value' ? null : shape(value[key])]);
}

/**
 * True when both documents define the same tokens. The Studio edits values only: adding, renaming or
 * removing a token changes the public API of the packages, so that happens in a normal pull request.
 */
export const hasSameShape = (a: TokenDocument, b: TokenDocument): boolean =>
  JSON.stringify(shape(a)) === JSON.stringify(shape(b));

/** Structure only. Values are checked by `checkDocument`, which can name the token at fault. */
export const tokenDocumentSchema = z.strictObject(
  Object.fromEntries(
    TOKEN_FILES.map((file) => [file, z.record(z.string(), z.unknown())]),
  ) as Record<TokenFile, z.ZodRecord<z.ZodString, z.ZodUnknown>>,
);

export interface TokenChange {
  id: string;
  file: TokenFile;
  path: string;
  type: string;
  /** `undefined` when the token does not exist on that side. */
  before?: unknown;
  after?: unknown;
}

export function diffDocuments(before: TokenDocument, after: TokenDocument): TokenChange[] {
  const old = new Map(listTokens(before).map((token) => [token.id, token]));
  const changes: TokenChange[] = [];
  for (const { value, ...token } of listTokens(after)) {
    const previous = old.get(token.id);
    old.delete(token.id);
    if (!previous) changes.push({ ...token, after: value });
    else if (JSON.stringify(sorted(previous.value)) !== JSON.stringify(sorted(value)))
      changes.push({ ...token, before: previous.value, after: value });
  }
  for (const { value, ...token } of old.values()) changes.push({ ...token, before: value });
  return changes;
}

/** Key order is not part of a value (it matters for shadows, the only object values). */
const sorted = (value: unknown): unknown =>
  isTree(value) ? Object.entries(value).sort(([a], [b]) => (a < b ? -1 : 1)) : value;
