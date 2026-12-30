'use client';

import { isThemePreference, useTheme } from '@gabiliz/forge-react/theme';

export function ThemeSelect() {
  const { theme, setTheme } = useTheme();
  return (
    <label className="theme-select">
      Theme
      <span className="select-control">
        <select
          value={theme}
          onChange={(event) => {
            if (isThemePreference(event.target.value)) setTheme(event.target.value);
          }}
        >
          <option value="system">System</option>
          <option value="light">Light</option>
          <option value="dark">Dark</option>
          <option value="high-contrast">High contrast</option>
        </select>
        <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
          <path d="m4 6 4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      </span>
    </label>
  );
}
