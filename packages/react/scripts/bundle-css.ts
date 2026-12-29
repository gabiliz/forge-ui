/**
 * Writes dist/styles.css (the public `@gabiliz/forge-react/styles.css`): the source stylesheet
 * (layer order, tokens, base layer) plus an import of the extracted component CSS.
 * `@import` rules must come before any other rule, so the component import goes right after the existing ones.
 *
 * The layer order is repeated at the top of dist/components.css. Turbopack (Next.js) moves imported
 * CSS above the `@layer` statement in styles.css, which would make the base layer win over components.
 *
 * The comments of the component CSS are for whoever reads the source, and were 15% of the download.
 */
import { readFile, writeFile } from 'node:fs/promises';

const source = await readFile(new URL('../src/styles.css', import.meta.url), 'utf8');
const lines = source.split('\n');
const lastImport = lines.findLastIndex((line) => line.startsWith('@import'));
if (lastImport === -1) throw new Error('src/styles.css must import the tokens.');
lines.splice(lastImport + 1, 0, '@import "./components.css";');
await writeFile(new URL('../dist/styles.css', import.meta.url), lines.join('\n'));

const order = lines.find((line) => /^@layer [^{]+;$/.test(line));
if (!order) throw new Error('src/styles.css must declare the layer order.');
const components = new URL('../dist/components.css', import.meta.url);
const css = (await readFile(components, 'utf8')).replace(/^\s*\/\*[\s\S]*?\*\/\n?/gm, '');
await writeFile(components, `${order}\n${css}`);
