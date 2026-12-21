/**
 * Writes dist/styles.css (the public `@forge-ui/react/styles.css`): the source stylesheet
 * (layer order, tokens, base layer) plus an import of the extracted component CSS.
 * `@import` rules must come before any other rule, so the component import goes right after the existing ones.
 */
import { readFile, writeFile } from 'node:fs/promises';

const source = await readFile(new URL('../src/styles.css', import.meta.url), 'utf8');
const lines = source.split('\n');
const lastImport = lines.findLastIndex((line) => line.startsWith('@import'));
if (lastImport === -1) throw new Error('src/styles.css must import the tokens.');
lines.splice(lastImport + 1, 0, '@import "./components.css";');
await writeFile(new URL('../dist/styles.css', import.meta.url), lines.join('\n'));
