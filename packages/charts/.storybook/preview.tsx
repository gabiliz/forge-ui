import { themes } from '@gabiliz/forge-tokens';
import type { Preview } from '@storybook/react-vite';
import { useEffect } from 'react';
import '@gabiliz/forge-tokens/css';
import './preview.css';

const preview: Preview = {
  globalTypes: {
    theme: {
      description: 'Forge UI theme',
      toolbar: {
        title: 'Theme',
        icon: 'contrast',
        items: themes.map((theme) => ({ value: theme, title: theme })),
        dynamicTitle: true,
      },
    },
  },
  initialGlobals: { theme: 'light' },
  decorators: [
    (Story, { globals }) => {
      const theme = String(globals.theme ?? 'light');
      useEffect(() => {
        document.documentElement.setAttribute('data-theme', theme);
      }, [theme]);
      return <Story />;
    },
  ],
  parameters: {
    layout: 'padded',
    // Fail story tests on any axe violation (SPEC: 0 violations across all stories).
    a11y: { test: 'error' },
    backgrounds: { disable: true },
  },
};

export default preview;
