import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

// Runs against the built output (turbo runs `build` before `test`).
const dist = join(dirname(fileURLToPath(import.meta.url)), '..', 'dist');
const css = readFileSync(join(dist, 'css/tokens.css'), 'utf8');

describe('built CSS', () => {
  it('declares primitives on :root', () => {
    expect(css).toMatch(/:root \{[^}]*--forge-color-blue-600: #2557d6;/);
    expect(css).toContain('--forge-space-4: 1rem;');
  });

  it('semantic tokens reference primitives instead of inlining values', () => {
    expect(css).toContain('--forge-color-bg-canvas: var(--forge-color-gray-0);');
  });

  it.each(['[data-theme="dark"]', '[data-theme="high-contrast"]'])(
    'emits a %s block',
    (selector) => {
      expect(css).toContain(`${selector} {`);
    },
  );

  it('falls back to the OS preference when no theme is set', () => {
    expect(css).toMatch(
      /@media \(prefers-color-scheme: dark\) \{\s*:root:not\(\[data-theme\]\) \{\s*color-scheme: dark;/,
    );
  });
});

describe('JS entry', () => {
  it('exposes CSS variable references and the theme list', async () => {
    const mod = await import('../dist/js/index.js');
    expect(mod.vars.color.bg.canvas).toBe('var(--forge-color-bg-canvas)');
    expect(mod.themes).toEqual(['light', 'dark', 'high-contrast']);
  });
});
