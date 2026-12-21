'use client';

import { isThemePreference, useTheme } from '@gabiliz/forge-react/theme';

export function ThemeSelect() {
  const { theme, setTheme } = useTheme();
  return (
    <label className="theme-select">
      Theme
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
    </label>
  );
}
