import { existsSync, readdirSync, readFileSync } from 'node:fs';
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
    const dialog = dist('components/dialog/dialog.js');
    expect(dialog).toContain('process.env.NODE_ENV');
    expect(dialog).toContain('needs a <DialogTitle>');
  });

  it('marks every module that uses client-only React APIs with "use client"', () => {
    const files = (readdirSync(join(root, 'dist'), { recursive: true }) as string[]).filter(
      (file) => /(components|theme|primitives)\/.*\.js$/.test(file) && !file.endsWith('.css.js'),
    );
    const clientOnly =
      /\b(useState|useEffect|useLayoutEffect|useSyncExternalStore|createContext)\(/;
    // Internal hooks are only imported by modules that already carry the directive.
    const missing = files.filter((file) => {
      if (/primitives\/use-/.test(file)) return false;
      const code = dist(file);
      return clientOnly.test(code) && !/^["']use client["']/.test(code);
    });
    expect(missing).toEqual([]);
  });

  it('declares the layer order before any component rule', () => {
    // Bundlers may hoist this file above styles.css, so it cannot rely on the order declared there.
    expect(dist('components.css')).toMatch(/^@layer forge\.base, forge\.components;/);
  });

  it('keeps getThemeScript callable from Server Components', () => {
    expect(dist('theme/theme-script.js')).not.toMatch(/use client/);
    expect(dist('index.js')).not.toMatch(/use client/);
  });
});
