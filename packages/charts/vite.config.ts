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
  'components/bar-chart/bar-chart.tsx',
  'components/line-chart/line-chart.tsx',
  'components/sparkline/sparkline.tsx',
];

export default defineConfig({
  plugins: [react()],
  build: {
    lib: {
      entry: entries.map((entry) => resolve(import.meta.dirname, 'src', entry)),
      formats: ['es'],
      cssFileName: 'styles',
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
