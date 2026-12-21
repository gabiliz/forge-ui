import { vars } from '@gabiliz/forge-tokens';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { type ThemePreference, ThemeProvider, useTheme } from './index.js';

const OPTIONS: ThemePreference[] = ['system', 'light', 'dark', 'high-contrast'];

function ThemeSwitcher() {
  const { theme, resolvedTheme, setTheme } = useTheme();
  return (
    <fieldset
      style={{
        border: `1px solid ${vars.color.border.default}`,
        borderRadius: vars.radius.md,
        padding: vars.space[4],
        background: vars.color.bg.surface,
      }}
    >
      <legend>Theme</legend>
      {OPTIONS.map((option) => (
        <label key={option} style={{ display: 'block', padding: vars.space[1] }}>
          <input
            type="radio"
            name="theme"
            value={option}
            checked={theme === option}
            onChange={() => setTheme(option)}
          />{' '}
          {option}
        </label>
      ))}
      <p style={{ color: vars.color.fg.muted, marginBottom: 0 }}>
        Resolved: <strong>{resolvedTheme}</strong>
      </p>
    </fieldset>
  );
}

const meta = {
  title: 'Theming/ThemeProvider',
  component: ThemeProvider,
  parameters: {
    docs: {
      description: {
        component:
          'Persists the preference in localStorage, syncs across tabs and writes `data-theme` on `<html>`. Note: this story overrides the toolbar theme.',
      },
    },
  },
  args: { children: null, storageKey: 'forge-theme-storybook' },
  render: (args) => (
    <ThemeProvider {...args}>
      <ThemeSwitcher />
    </ThemeProvider>
  ),
} satisfies Meta<typeof ThemeProvider>;

export default meta;

export const Default: StoryObj<typeof meta> = {};
