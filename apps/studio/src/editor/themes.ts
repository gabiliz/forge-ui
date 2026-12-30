import { THEME_NAMES, type ThemeName } from '@gabiliz/forge-shared';

export const THEME_NAMES_SHOWN: Record<ThemeName, string> = {
  light: 'Light',
  dark: 'Dark',
  'high-contrast': 'High contrast',
};

export const THEME_OPTIONS = THEME_NAMES.map((value) => ({
  value,
  label: THEME_NAMES_SHOWN[value],
}));
