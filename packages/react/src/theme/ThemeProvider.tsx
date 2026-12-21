'use client';

import type { Theme } from '@gabiliz/forge-tokens';
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
} from 'react';
import {
  applyTheme,
  DEFAULT_STORAGE_KEY,
  isThemePreference,
  type ThemePreference,
} from './theme-script.js';

export interface ThemeContextValue {
  /** What the user chose, including `system`. */
  theme: ThemePreference;
  /** The theme actually on screen (`system` resolved through `prefers-color-scheme`). */
  resolvedTheme: Theme;
  setTheme: (theme: ThemePreference) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export interface ThemeProviderProps {
  children: ReactNode;
  defaultTheme?: ThemePreference;
  storageKey?: string;
}

const DARK_QUERY = '(prefers-color-scheme: dark)';
const localListeners = new Set<() => void>();

function readStoredTheme(storageKey: string): ThemePreference | null {
  try {
    const value = window.localStorage.getItem(storageKey);
    return isThemePreference(value) ? value : null;
  } catch {
    return null;
  }
}

function subscribeToStorage(onChange: () => void) {
  localListeners.add(onChange);
  window.addEventListener('storage', onChange); // keeps other tabs in sync
  return () => {
    localListeners.delete(onChange);
    window.removeEventListener('storage', onChange);
  };
}

function subscribeToSystem(onChange: () => void) {
  const media = window.matchMedia(DARK_QUERY);
  media.addEventListener('change', onChange);
  return () => media.removeEventListener('change', onChange);
}

const getSystemTheme = (): Theme => (window.matchMedia(DARK_QUERY).matches ? 'dark' : 'light');

/**
 * Owns the theme preference: persists it, syncs it across tabs and writes `data-theme` on `<html>`.
 * Pair it with `getThemeScript()` in `<head>` for flash-free SSR.
 */
export function ThemeProvider({
  children,
  defaultTheme = 'system',
  storageKey = DEFAULT_STORAGE_KEY,
}: ThemeProviderProps) {
  const theme = useSyncExternalStore(
    subscribeToStorage,
    () => readStoredTheme(storageKey) ?? defaultTheme,
    () => defaultTheme,
  );
  const systemTheme = useSyncExternalStore<Theme>(subscribeToSystem, getSystemTheme, () => 'light');

  useEffect(() => applyTheme(theme), [theme]);

  const setTheme = useCallback(
    (next: ThemePreference) => {
      try {
        window.localStorage.setItem(storageKey, next);
      } catch {
        // Persisting is best-effort; the attribute below still updates the page.
      }
      applyTheme(next);
      for (const listener of localListeners) listener();
    },
    [storageKey],
  );

  const value = useMemo<ThemeContextValue>(
    () => ({ theme, resolvedTheme: theme === 'system' ? systemTheme : theme, setTheme }),
    [theme, systemTheme, setTheme],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const context = useContext(ThemeContext);
  if (!context) throw new Error('useTheme must be used inside <ThemeProvider>.');
  return context;
}
