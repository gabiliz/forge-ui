/**
 * Puts the layer order at the top of dist/styles.css (the public `@gabiliz/forge-charts/styles.css`),
 * the same as in `@gabiliz/forge-react`, so the order holds whichever file a page loads first.
 * Also drops the comments, which are for whoever reads the source.
 *
 * The tokens are not included. Most apps already load them with `@gabiliz/forge-react/styles.css`,
 * and a second copy would undo the overrides of a custom theme.
 */
import { readFile, writeFile } from 'node:fs/promises';

const file = new URL('../dist/styles.css', import.meta.url);
const css = (await readFile(file, 'utf8')).replace(/^\s*\/\*[\s\S]*?\*\/\n?/gm, '');
await writeFile(file, `@layer forge.base, forge.components;\n${css}`);
