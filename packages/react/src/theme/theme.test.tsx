import { act, render, renderHook, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getThemeScript, ThemeProvider, useTheme } from './index.js';

const root = document.documentElement;
let prefersDark = false;
let notifySystemChange: (() => void) | undefined;

beforeEach(() => {
  prefersDark = false;
  vi.stubGlobal('matchMedia', (query: string) => ({
    get matches() {
      return query.includes('dark') && prefersDark;
    },
    addEventListener: (_: string, listener: () => void) => {
      notifySystemChange = listener;
    },
    removeEventListener: () => {},
  }));
});

const wrapper = ({ children }: { children: ReactNode }) => (
  <ThemeProvider>{children}</ThemeProvider>
);

function Toggle() {
  const { setTheme } = useTheme();
  return (
    <button type="button" onClick={() => setTheme('dark')}>
      dark
    </button>
  );
}
function Label() {
  return <output>{useTheme().resolvedTheme}</output>;
}

describe('getThemeScript', () => {
  const run = (script: string) => new Function(script)();

  it('applies a stored theme before React hydrates', () => {
    localStorage.setItem('forge-theme', 'high-contrast');
    run(getThemeScript());
    expect(root).toHaveAttribute('data-theme', 'high-contrast');
  });

  it('leaves the attribute off for "system" so CSS media queries decide', () => {
    root.setAttribute('data-theme', 'dark');
    localStorage.setItem('forge-theme', 'system');
    run(getThemeScript());
    expect(root).not.toHaveAttribute('data-theme');
  });

  it('ignores garbage in storage and uses the default', () => {
    localStorage.setItem('custom-key', '<script>');
    run(getThemeScript({ storageKey: 'custom-key', defaultTheme: 'dark' }));
    expect(root).toHaveAttribute('data-theme', 'dark');
  });
});

describe('ThemeProvider', () => {
  it('defaults to system and resolves it from prefers-color-scheme', () => {
    prefersDark = true;
    const { result } = renderHook(() => useTheme(), { wrapper });
    expect(result.current.theme).toBe('system');
    expect(result.current.resolvedTheme).toBe('dark');
    expect(root).not.toHaveAttribute('data-theme');
  });

  it('follows OS changes while on system', () => {
    const { result } = renderHook(() => useTheme(), { wrapper });
    expect(result.current.resolvedTheme).toBe('light');
    act(() => {
      prefersDark = true;
      notifySystemChange?.();
    });
    expect(result.current.resolvedTheme).toBe('dark');
  });

  it('setTheme persists the choice and writes data-theme', () => {
    const { result } = renderHook(() => useTheme(), { wrapper });
    act(() => result.current.setTheme('dark'));
    expect(result.current.theme).toBe('dark');
    expect(localStorage.getItem('forge-theme')).toBe('dark');
    expect(root).toHaveAttribute('data-theme', 'dark');
  });

  it('picks up changes made in another tab', () => {
    const { result } = renderHook(() => useTheme(), { wrapper });
    act(() => {
      localStorage.setItem('forge-theme', 'high-contrast');
      window.dispatchEvent(new StorageEvent('storage', { key: 'forge-theme' }));
    });
    expect(result.current.theme).toBe('high-contrast');
  });

  it('shares state across consumers', () => {
    render(
      <ThemeProvider>
        <Toggle />
        <Label />
      </ThemeProvider>,
    );
    act(() => screen.getByRole('button').click());
    expect(screen.getByRole('status')).toHaveTextContent('dark');
  });

  it('throws a helpful error outside the provider', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => renderHook(() => useTheme())).toThrow(/inside <ThemeProvider>/);
  });
});
