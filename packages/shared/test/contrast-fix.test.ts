import { describe, expect, it } from 'vitest';
import {
  CONTRAST_PAIRS,
  type ContrastResult,
  checkContrast,
  explainContrast,
  fixContrast,
  listTokens,
  setTokenValue,
  setTokenValues,
  suggestFix,
  type TokenDocument,
} from '../src/index.ts';
import { defaults, randomNumbers } from './documents.ts';

const light = (path: string) => `themes/light.json#color.${path}`;
const palette = (path: string) => `core/color.json#color.${path}`;
const failures = (document: TokenDocument) => checkContrast(document).filter(({ pass }) => !pass);
const keyOf = ({ theme, foreground, background }: ContrastResult) =>
  `${theme} ${foreground}/${background}`;

function firstFailure(values: Record<string, string>) {
  const document = setTokenValues(defaults, values);
  const [result] = failures(document);
  if (!result) throw new Error('Expected a failing pair');
  return { document, result };
}

describe('explainContrast', () => {
  it.each([
    [
      'white text on a light button needs dark text, though it is already the lighter color',
      { [light('accent.default')]: '{color.amber.400}' },
      'too-light',
      'Button text is too light for the button background. It has 1.8 and needs 4.5.',
    ],
    [
      'plural names',
      { 'themes/dark.json#color.border.strong': '{color.gray.700}' },
      'too-dark',
      'Field borders are too dark for the page background. They have 1.8 and need 3.',
    ],
    [
      'nearly the same color',
      { [light('fg.default')]: '{color.gray.50}' },
      'too-close',
      'Main text is too close in lightness to the page background. It has 1.0 and needs 4.5.',
    ],
    [
      'a see-through color',
      { [light('bg.canvas')]: '{color.alpha.black-50}' },
      'unknown',
      'The contrast between main text and the page background cannot be measured, because one of the colors is see-through or not valid. It needs 4.5.',
    ],
  ])('%s', (_, values, problem, message) => {
    expect(explainContrast(firstFailure(values).result)).toMatchObject({ problem, message });
  });

  it('never shows a failing ratio as the number it needs', () => {
    const { result } = firstFailure({ [palette('gray.600')]: '#777777' });
    expect(result.ratio).toBeCloseTo(4.48, 2);
    expect(explainContrast(result).message).toContain('It has 4.4 and needs 4.5.');
  });

  it('says where each pair is and why it matters', () => {
    const texts = checkContrast(defaults).map(explainContrast);
    expect(new Set(texts.map(({ where }) => where)).size).toBe(CONTRAST_PAIRS.length);
    for (const { where, why } of texts)
      for (const text of [where, why]) expect(text).toMatch(/\.$/);
  });
});

describe('suggestFix', () => {
  it('changes the one reference that fixes the pair, and says what changes', () => {
    const { document, result } = firstFailure({ [light('fg.muted')]: '{color.gray.400}' });
    expect(suggestFix(document, result)).toEqual({
      reason: null,
      fix: {
        values: { [light('fg.muted')]: '{color.gray.600}' },
        changes: [
          {
            id: light('fg.muted'),
            theme: 'light',
            role: 'fg.muted',
            message: 'Change muted text from gray 400 (#9aa3b0) to gray 600 (#525b69).',
            before: { path: 'color.gray.400', color: '#9aa3b0' },
            after: { path: 'color.gray.600', color: '#525b69' },
          },
        ],
      },
    });
  });

  it('works when the palette color was edited, not the theme', () => {
    const { document, result } = firstFailure({ [palette('gray.600')]: '#cccccc' });
    expect(suggestFix(document, result).fix?.values).toEqual({
      [light('fg.muted')]: '{color.gray.700}',
    });
  });

  it('keeps error text red', () => {
    const { document, result } = firstFailure({ [light('danger.fg')]: '{color.red.300}' });
    expect(suggestFix(document, result).fix?.values).toEqual({
      [light('danger.fg')]: '{color.red.600}',
    });
  });

  it('changes nothing for a pair that passes', () => {
    const [result] = checkContrast(defaults);
    if (result) expect(suggestFix(defaults, result).fix).toEqual({ values: {}, changes: [] });
  });

  it('gives a reason when the palette has no solution', () => {
    const colors = listTokens(defaults).filter(({ file }) => file === 'core/color.json');
    const gray = setTokenValues(
      defaults,
      Object.fromEntries(colors.map(({ id }) => [id, '#808080'])),
    );
    const [result] = failures(gray);
    if (!result) throw new Error('Expected a failing pair');
    expect(suggestFix(gray, result)).toEqual({
      fix: null,
      reason: expect.stringContaining('No two colors in the palette are far enough apart'),
    });
    expect(fixContrast(gray)).toEqual({
      fix: null,
      reason: expect.stringContaining('light theme'),
    });
  });
});

it('fixes work for documents edited at random', () => {
  const random = randomNumbers(1);
  const pick = <T>(items: T[]) => items[Math.floor(random() * items.length)] as T;
  const tokens = listTokens(defaults);
  const colors = tokens.filter(({ file }) => file === 'core/color.json');
  const roles = tokens.filter(({ file }) => file.startsWith('themes/'));
  const channel = () =>
    Math.floor(random() * 256)
      .toString(16)
      .padStart(2, '0');

  let fixed = 0;
  for (let run = 0; run < 60; run++) {
    let document = defaults;
    for (let edit = 0; edit <= run % 8; edit++)
      document =
        random() < 0.4
          ? setTokenValue(document, pick(colors).id, `#${channel()}${channel()}${channel()}`)
          : setTokenValue(document, pick(roles).id, `{${pick(colors).path}}`);

    const before = failures(document);
    const all = fixContrast(document);
    if (all.fix) {
      expect(failures(setTokenValues(document, all.fix.values))).toEqual([]);
      if (before.length > 0) fixed++;
    }
    const [result] = before;
    const single = result && suggestFix(document, result);
    if (!result || !single?.fix) continue;
    const after = failures(setTokenValues(document, single.fix.values)).map(keyOf);
    expect(after).not.toContain(keyOf(result));
    // Nothing that passed before fails now.
    expect(before.map(keyOf)).toEqual(expect.arrayContaining(after));
    expect(single.fix.changes.every(({ theme }) => theme === result.theme)).toBe(true);
  }
  expect(fixed).toBeGreaterThan(20);
});

it('has nothing to fix in the default tokens', () => {
  expect(fixContrast(defaults)).toEqual({ fix: { values: {}, changes: [] }, reason: null });
});
