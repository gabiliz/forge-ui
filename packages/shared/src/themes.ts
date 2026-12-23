import type { ThemeName } from './document.ts';

export interface ThemeConfig {
  /** Output file name under dist/css/themes. */
  name: string;
  /** Source file under src/themes (without .json). */
  source: ThemeName;
  selector: string;
  colorScheme: 'light' | 'dark';
  /** Wraps the block in a media query (used for the OS-preference fallback). */
  media?: string;
}

/**
 * Order matters: later blocks win at equal specificity.
 * - `light` is the default on `:root`.
 * - `dark-system` applies dark when the OS prefers it and no explicit `data-theme` is set.
 * - Explicit `data-theme` attributes override both.
 */
export const THEMES: readonly ThemeConfig[] = [
  { name: 'light', source: 'light', selector: ':root, [data-theme="light"]', colorScheme: 'light' },
  {
    name: 'dark-system',
    source: 'dark',
    selector: ':root:not([data-theme])',
    colorScheme: 'dark',
    media: '@media (prefers-color-scheme: dark)',
  },
  { name: 'dark', source: 'dark', selector: '[data-theme="dark"]', colorScheme: 'dark' },
  {
    name: 'high-contrast',
    source: 'high-contrast',
    selector: '[data-theme="high-contrast"]',
    colorScheme: 'dark',
  },
];
