import { contrastRatio } from './color.ts';
import {
  listFileTokens,
  referencePath,
  THEME_NAMES,
  type ThemeName,
  type TokenDocument,
} from './document.ts';

/** Color pairs that components put together. `ui` is for borders and focus rings. */
export const CONTRAST_PAIRS = [
  ['fg.default', 'bg.canvas', 'text'],
  ['fg.default', 'bg.surface', 'text'],
  ['fg.default', 'bg.subtle', 'text'],
  ['fg.muted', 'bg.canvas', 'text'],
  ['fg.muted', 'bg.surface', 'text'],
  ['fg.muted', 'bg.subtle', 'text'],
  ['fg.on-accent', 'accent.default', 'text'],
  ['fg.on-accent', 'accent.hover', 'text'],
  ['accent.fg', 'bg.canvas', 'text'],
  ['accent.fg', 'bg.surface', 'text'],
  ['accent.fg', 'bg.subtle', 'text'],
  ['danger.fg', 'bg.canvas', 'text'],
  ['danger.fg', 'bg.surface', 'text'],
  ['danger.fg', 'bg.subtle', 'text'],
  ['danger.fg', 'danger.bg', 'text'],
  ['success.fg', 'success.bg', 'text'],
  ['warning.fg', 'warning.bg', 'text'],
  ['border.strong', 'bg.canvas', 'ui'],
  ['border.strong', 'bg.surface', 'ui'],
  ['border.focus', 'bg.canvas', 'ui'],
  ['border.focus', 'bg.surface', 'ui'],
] as const satisfies readonly (readonly [string, string, 'text' | 'ui'])[];

/** WCAG AA for text in light and dark, AAA in high contrast, and 3:1 for UI in every theme. */
export const requiredRatio = (theme: ThemeName, kind: 'text' | 'ui'): number => {
  if (kind === 'ui') return 3;
  return theme === 'high-contrast' ? 7 : 4.5;
};

export interface ContrastResult {
  theme: ThemeName;
  foreground: string;
  background: string;
  foregroundColor: string | null;
  backgroundColor: string | null;
  kind: 'text' | 'ui';
  /** Null when a color is invalid or translucent. That counts as a failure. */
  ratio: number | null;
  required: number;
  /** The highest WCAG level the pair reaches. UI pairs only have AA. */
  level: 'AAA' | 'AA' | null;
  pass: boolean;
}

/** Semantic color path (`bg.canvas`) to its palette value, for one theme. */
export function resolveTheme(document: TokenDocument, theme: ThemeName): Map<string, string> {
  const palette = new Map(
    listFileTokens('core/color.json', document['core/color.json']).map((t) => [t.path, t.value]),
  );
  const file = `themes/${theme}.json` as const;
  const colors = new Map<string, string>();
  for (const token of listFileTokens(file, document[file])) {
    const value = palette.get(referencePath(token.value) ?? '');
    if (typeof value === 'string') colors.set(token.path.replace(/^color\./, ''), value);
  }
  return colors;
}

export function checkContrast(document: TokenDocument): ContrastResult[] {
  return THEME_NAMES.flatMap((theme) => {
    const colors = resolveTheme(document, theme);
    return CONTRAST_PAIRS.map(([foreground, background, kind]) => {
      const foregroundColor = colors.get(foreground) ?? null;
      const backgroundColor = colors.get(background) ?? null;
      const ratio =
        foregroundColor && backgroundColor ? contrastRatio(foregroundColor, backgroundColor) : null;
      const required = requiredRatio(theme, kind);
      const [aa, aaa] = kind === 'text' ? [4.5, 7] : [3, Number.POSITIVE_INFINITY];
      return {
        theme,
        foreground,
        background,
        foregroundColor,
        backgroundColor,
        kind,
        ratio,
        required,
        level: ratio === null || ratio < aa ? null : ratio < aaa ? 'AA' : 'AAA',
        pass: ratio !== null && ratio >= required,
      };
    });
  });
}
