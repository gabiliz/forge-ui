import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import pkg from '../../package.json' with { type: 'json' };

// Checks the published output, which unit tests (running on source) cannot see. Turbo builds first.
const root = join(import.meta.dirname, '../..');
const dist = (path: string) => readFileSync(join(root, 'dist', path), 'utf8');

describe('published package', () => {
  it.each(Object.entries(pkg.exports))('%s resolves to built files', (_, target) => {
    const files = typeof target === 'string' ? [target] : Object.values(target);
    for (const file of files) expect(existsSync(join(root, file)), file).toBe(true);
  });

  it('keeps development warnings, guarded by NODE_ENV', () => {
    const model = dist('headless/model.js');
    expect(model).toContain('process.env.NODE_ENV');
    expect(model).toContain('needs its own `id`');
  });

  it('marks every component entry with "use client"', () => {
    const entries = Object.entries(pkg.exports).flatMap(([name, target]) =>
      typeof target === 'string' || name === '.' ? [] : [target.default],
    );
    expect(entries.length).toBeGreaterThan(0);
    for (const file of entries) {
      expect(readFileSync(join(root, file), 'utf8'), file).toMatch(/^["']use client["']/);
    }
  });

  it('declares the layer order before any component rule, and leaves the tokens out', () => {
    const css = dist('styles.css');
    expect(css).toMatch(/^@layer forge\.base, forge\.components;/);
    // A second copy of the tokens would undo the overrides of a custom theme.
    expect(css).not.toMatch(/--forge-[\w-]+:/);
    expect(css).not.toContain('@import');
  });
});
