import { type Theme, themes } from '@gabiliz/forge-tokens';

export type ThemePreference = Theme | 'system';

export const DEFAULT_STORAGE_KEY = 'forge-theme';
export const THEME_ATTRIBUTE = 'data-theme';

export interface ThemeScriptOptions {
  /** localStorage key that holds the user's preference. */
  storageKey?: string;
  /** Used when nothing is stored. `system` defers to `prefers-color-scheme`. */
  defaultTheme?: ThemePreference;
}

export function isThemePreference(value: unknown): value is ThemePreference {
  return value === 'system' || (themes as readonly unknown[]).includes(value);
}

/** Applies a preference to the root element. `system` removes the attribute so CSS media queries take over. */
export function applyTheme(
  preference: ThemePreference,
  root: HTMLElement = document.documentElement,
) {
  if (preference === 'system') root.removeAttribute(THEME_ATTRIBUTE);
  else root.setAttribute(THEME_ATTRIBUTE, preference);
}

/**
 * Returns a self-contained script to inline in `<head>` before any stylesheet paints,
 * so a stored theme is applied before first paint (no flash of the wrong theme during SSR).
 *
 * @example
 * <script dangerouslySetInnerHTML={{ __html: getThemeScript() }} />
 */
export function getThemeScript({
  storageKey = DEFAULT_STORAGE_KEY,
  defaultTheme = 'system',
}: ThemeScriptOptions = {}): string {
  const args = [storageKey, defaultTheme, themes, THEME_ATTRIBUTE].map((v) => JSON.stringify(v));
  return `(${inlineThemeScript.toString()})(${args.join(',')})`;
}

/** Serialized into the page by `getThemeScript`, so it must not reference anything outside its own scope. */
function inlineThemeScript(
  storageKey: string,
  defaultTheme: string,
  validThemes: readonly string[],
  attribute: string,
) {
  let preference = defaultTheme;
  try {
    const stored = window.localStorage.getItem(storageKey);
    if (stored === 'system' || (stored !== null && validThemes.includes(stored))) {
      preference = stored;
    }
  } catch {
    // Storage can throw (privacy mode, sandboxed iframes); fall back to the default.
  }
  const root = document.documentElement;
  if (validThemes.includes(preference)) root.setAttribute(attribute, preference);
  else root.removeAttribute(attribute);
}
