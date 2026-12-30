import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// CSS Modules have no type checking for variable names (ADR 0003), so check them against the built tokens.
const srcDir = join(import.meta.dirname, '..');
const tokensCss = readFileSync(
  join(srcDir, '../node_modules/@gabiliz/forge-tokens/dist/css/tokens.css'),
  'utf8',
);
const defined = new Set(tokensCss.match(/--forge-[\w-]+(?=:)/g));

const cssFiles = (readdirSync(srcDir, { recursive: true }) as string[]).filter((file) =>
  file.endsWith('.css'),
);

describe('component CSS only uses existing tokens', () => {
  it.each(cssFiles)('%s', (file) => {
    const used = readFileSync(join(srcDir, file), 'utf8').match(/--forge-[\w-]+/g) ?? [];
    expect(used.filter((name) => !defined.has(name))).toEqual([]);
  });
});
