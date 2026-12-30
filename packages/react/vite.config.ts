import { resolve } from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';
import pkg from './package.json' with { type: 'json' };

const externals = [
  ...Object.keys(pkg.peerDependencies),
  ...Object.keys(pkg.dependencies),
  'react/jsx-runtime',
];

/** Keep in sync with `exports` in package.json (checked by src/test/package-exports.test.ts). */
const entries = [
  'index.ts',
  'components/accordion/accordion.tsx',
  'components/alert/alert.tsx',
  'components/badge/badge.tsx',
  'components/button/button.tsx',
  'components/calendar/index.ts',
  'components/card/card.tsx',
  'components/checkbox/checkbox.tsx',
  'components/combobox/combobox.tsx',
  'components/date-picker/date-picker.tsx',
  'components/dialog/dialog.tsx',
  'components/dropdown-menu/dropdown-menu.tsx',
  'components/pagination/pagination.tsx',
  'components/popover/popover.tsx',
  'components/progress/progress.tsx',
  'components/radio-group/radio-group.tsx',
  'components/select/select.tsx',
  'components/skeleton/skeleton.tsx',
  'components/slider/slider.tsx',
  'components/switch/switch.tsx',
  'components/table/table.tsx',
  'components/tabs/tabs.tsx',
  'components/text-field/text-field.tsx',
  'components/textarea/textarea.tsx',
  'components/toast/toast.tsx',
  'components/tooltip/tooltip.tsx',
  'theme/index.ts',
];

export default defineConfig({
  plugins: [react()],
  build: {
    lib: {
      entry: entries.map((entry) => resolve(import.meta.dirname, 'src', entry)),
      formats: ['es'],
      cssFileName: 'components',
    },
    rollupOptions: {
      external: (id) => externals.some((dep) => id === dep || id.startsWith(`${dep}/`)),
      // One output file per source module keeps per-component imports tree-shakeable.
      output: { preserveModules: true, preserveModulesRoot: 'src', entryFileNames: '[name].js' },
    },
    // Consumers minify. Readable names keep React DevTools and stack traces useful.
    minify: false,
    sourcemap: true,
    emptyOutDir: true,
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    css: false,
    // e2e/ belongs to Playwright.
    include: ['src/**/*.test.{ts,tsx}'],
  },
});
