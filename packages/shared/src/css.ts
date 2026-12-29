import { parseColor } from './color.ts';
import { resolveTheme } from './contrast.ts';
import {
  listFileTokens,
  listTokens,
  type ThemeName,
  type Token,
  type TokenDocument,
} from './document.ts';
import { THEMES } from './themes.ts';

const variableName = (path: string) => `--forge-${path.replaceAll('.', '-')}`;

function colorValue(value: string): string {
  const color = parseColor(value);
  if (!color || color.a === 1) return value;
  return `rgba(${color.r}, ${color.g}, ${color.b}, ${Number(color.a.toFixed(2))})`;
}

/** One token value as CSS, in the same format the Style Dictionary build writes. */
export function cssValue({ type, value }: Pick<Token, 'type' | 'value'>): string {
  if (type === 'color' && typeof value === 'string') return colorValue(value);
  if (type === 'fontFamily' && Array.isArray(value))
    // A name such as `0xProto` starts with a digit, which CSS only allows in quotes.
    return value.map((name) => (/^-?[a-z_][\w-]*$/i.test(name) ? name : `'${name}'`)).join(', ');
  if (type === 'shadow' && value && typeof value === 'object') {
    const { offsetX, offsetY, blur, spread, color } = value as Record<string, string>;
    return `${offsetX} ${offsetY} ${blur} ${spread} ${colorValue(color ?? '')}`;
  }
  return String(value);
}

/**
 * Every CSS variable for one theme, with references already resolved. Set them on an element to
 * preview unsaved tokens there. A test in the tokens package compares this with the real build.
 */
export function cssVariables(document: TokenDocument, theme: ThemeName): Record<string, string> {
  const variables: Record<string, string> = {};
  for (const token of listTokens(document)) {
    if (token.file.startsWith('core/')) variables[variableName(token.path)] = cssValue(token);
  }
  const colors = resolveTheme(document, theme);
  const file = `themes/${theme}.json` as const;
  for (const { path } of listFileTokens(file, document[file])) {
    const value = colors.get(path.replace(/^color\./, ''));
    if (value) variables[variableName(path)] = colorValue(value);
  }
  return variables;
}

/**
 * A stylesheet with what `document` changes from `base`, for an app that loads it after Forge UI's
 * styles. Null when they look the same.
 */
export function themeCss(document: TokenDocument, base: TokenDocument): string | null {
  const themeNames = new Set(
    listFileTokens('themes/light.json', document['themes/light.json']).map(({ path }) =>
      variableName(path),
    ),
  );
  const isTheme = (name: string) => themeNames.has(name);
  const changed = new Set(
    THEMES.flatMap(({ source }) => {
      const before = cssVariables(base, source);
      return Object.entries(cssVariables(document, source))
        .filter(([name, value]) => before[name] !== value)
        .map(([name]) => name);
    }),
  );
  if (changed.size === 0) return null;

  const block = (selector: string, source: ThemeName, include: (name: string) => boolean) => {
    const lines = Object.entries(cssVariables(document, source))
      .filter(([name]) => changed.has(name) && include(name))
      .map(([name, value]) => `  ${name}: ${value};`);
    return lines.length > 0 ? `${selector} {\n${lines.join('\n')}\n}` : '';
  };
  const blocks = [
    block(':root', 'light', (name) => !isTheme(name)),
    // Every theme sets every changed color, even one it did not change. Otherwise the light value on
    // `:root` would win over the dark value in Forge UI's own stylesheet, which loads first.
    ...THEMES.map(({ selector, source, media }) => {
      const css = block(selector, source, isTheme);
      return media && css ? `${media} {\n${css.replace(/^/gm, '  ')}\n}` : css;
    }),
  ];
  return `/* Forge UI theme, from Token Studio. Load it after Forge UI's styles. */\n${blocks.filter(Boolean).join('\n\n')}\n`;
}
