import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { TOKEN_FILES, type TokenDocument } from '../src/index.ts';

/** Forge UI's own tokens, from the files in the repository. */
export const defaults = Object.fromEntries(
  TOKEN_FILES.map((file) => [
    file,
    JSON.parse(readFileSync(join(import.meta.dirname, '../../tokens/src', file), 'utf8')),
  ]),
) as TokenDocument;

/** Numbers from 0 to 1 that are the same in every run, so a failure can be repeated. */
export function randomNumbers(seed: number): () => number {
  let state = seed;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
}
