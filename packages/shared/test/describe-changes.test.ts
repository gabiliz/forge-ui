import { describe, expect, it } from 'vitest';
import {
  brandValues,
  type DescribedChange,
  defaultPaletteValues,
  describeChanges,
  fixContrast,
  fontValues,
  listTokens,
  PALETTES,
  type Palette,
  paletteValues,
  SANS_FONT,
  setTokenValue,
  setTokenValues,
  styleOptions,
  type TokenDocument,
} from '../src/index.ts';
import { defaults } from './documents.ts';

const LILAC = PALETTES.find(({ name }) => name === 'Lilac haze') as Palette;
const withPalette = (palette: Palette, document = defaults) =>
  setTokenValues(document, paletteValues(document, defaults, palette.roles));
const styles = styleOptions(defaults);
const style = (group: keyof typeof styles, name: string) =>
  styles[group].find((option) => option.name === name)?.values ?? {};

const text = ({ name, before, after }: DescribedChange) =>
  `${name}: ${before === undefined ? '' : `${before} to `}${after}`;
function describeText(
  after: TokenDocument,
  {
    before = defaults,
    old = null,
    chosen = null,
  }: Partial<{
    before: TokenDocument;
    old: Palette | null;
    chosen: Palette | null;
  }> = {},
) {
  const { changes, message } = describeChanges({
    before,
    after,
    defaults,
    palettes: { before: old, after: chosen },
  });
  return { lines: changes.map(text), message };
}

describe('describeChanges', () => {
  it('has nothing to say without changes', () => {
    expect(describeText(defaults)).toEqual({ lines: [], message: '' });
  });

  it('says a palette in two lines', () => {
    const lines = [
      'Palette: Lilac haze, with grays tinted #f0e8f6',
      'Main color: #2557d6 to #a77fd0',
    ];
    const expected = { lines, message: 'Lilac haze palette' };
    expect(describeText(withPalette(LILAC), { chosen: LILAC })).toEqual(expected);
    // One of ours is recognized without knowing what was chosen.
    expect(describeText(withPalette(LILAC))).toEqual(expected);
  });

  it('does not name a palette that is no longer in use', () => {
    const [shade] = Object.keys(brandValues(defaults, '#a77fd0'));
    const document = setTokenValue(withPalette(LILAC), shade ?? '', '#ffeeff');
    expect(describeText(document, { chosen: LILAC })).toEqual({
      lines: [
        'Main color: #2557d6 to #a77fd0',
        'Tint of the grays: none to #f0e8f6',
        expect.stringMatching(/^brand\.50: .+ to #ffeeff$/),
      ],
      message: 'Main color #a77fd0, grays tinted #f0e8f6, brand.50 #ffeeff',
    });
    // Another main color, typed by hand.
    const other = setTokenValues(defaults, brandValues(defaults, '#0b5cad'));
    expect(describeText(other, { chosen: LILAC }).lines).toEqual([
      'Main color: #2557d6 to #0b5cad',
    ]);
  });

  it('keeps the colors for the swatches', () => {
    const document = setTokenValues(defaults, brandValues(defaults, '#ff6347'));
    expect(describeChanges({ before: defaults, after: document, defaults })).toEqual({
      changes: [
        {
          name: 'Main color',
          before: '#2557d6',
          after: '#ff6347',
          colors: { before: '#2557d6', after: '#ff6347' },
        },
      ],
      message: 'Main color #ff6347',
    });
  });

  it('says when a tint is removed', () => {
    const tinted = withPalette(LILAC);
    const roles = { main: LILAC.roles.main, tint: null };
    const document = setTokenValues(tinted, paletteValues(tinted, defaults, roles));
    expect(describeText(document, { before: tinted, old: LILAC })).toEqual({
      lines: ['Tint of the grays: #f0e8f6 to none'],
      message: 'No tint in the grays',
    });
    expect(
      describeText(setTokenValues(tinted, defaultPaletteValues(defaults)), {
        before: tinted,
        old: LILAC,
      }),
    ).toEqual({
      lines: ['Main color: #a77fd0 to #2557d6', 'Tint of the grays: #f0e8f6 to none'],
      message: 'Main color #2557d6, no tint in the grays',
    });
  });

  it('says a font by the name on its card', () => {
    const lora = setTokenValues(defaults, fontValues('Lora', 'serif'));
    expect(describeText(lora)).toEqual({ lines: ['Font: Inter to Lora'], message: 'Font Lora' });
    const system = setTokenValues(defaults, style('font', 'System'));
    expect(describeText(system).lines).toEqual(['Font: Inter to System']);
    const sans = setTokenValues(defaults, fontValues('Lora', 'sans'));
    expect(describeText(sans, { before: lora })).toEqual({
      lines: [expect.stringMatching(/^Fonts that replace Lora: .*serif to .*sans-serif$/)],
      message: 'Fonts that replace Lora',
    });
  });

  it('says corners, spacing and text size by the name of the choice', () => {
    const document = setTokenValues(defaults, {
      ...style('corners', 'Round'),
      ...style('spacing', 'Compact'),
      ...style('textSize', 'Large'),
    });
    expect(describeText(document)).toEqual({
      lines: [
        'Corners: Default to Round',
        'Spacing: Default to Compact',
        'Text size: Default to Large',
      ],
      message: 'Round corners, compact spacing, large text',
    });
    expect(describeText(defaults, { before: document }).message).toBe(
      'Default corners, default spacing, default text',
    );
  });

  it('names a few tokens edited by hand, and counts more', () => {
    const few = setTokenValues(defaults, {
      'core/color.json#color.gray.600': '#444444',
      'themes/dark.json#color.fg.muted': '{color.gray.200}',
      'core/dimension.json#radius.md': '1rem',
    });
    expect(describeText(few)).toEqual({
      lines: [
        'gray.600: #525b69 to #444444',
        expect.stringMatching(/^Muted text \(dark theme\): gray\.\d+ to gray\.200$/),
        'radius.md: 0.5rem to 1rem',
      ],
      message: 'gray.600 #444444, muted text (dark theme) gray.200, radius.md 1rem',
    });

    const greens = listTokens(defaults).filter(({ path }) => path.startsWith('color.green.'));
    expect(greens.length).toBeGreaterThan(3);
    const many = Object.fromEntries(greens.map(({ id }) => [id, '#123456']));
    expect(describeText(setTokenValues(defaults, many))).toEqual({
      lines: [`Colors: ${greens.length}`],
      message: `${greens.length} colors`,
    });
    expect(
      describeText(setTokenValues(defaults, { ...many, ...style('corners', 'Round') })),
    ).toEqual({
      lines: ['Corners: Default to Round', `Other colors: ${greens.length}`],
      message: `Round corners, ${greens.length} other colors`,
    });
  });

  it('says a contrast fix by the text it changes', () => {
    const broken = setTokenValue(defaults, 'core/color.json#color.gray.600', '#cccccc');
    const { fix } = fixContrast(broken);
    const { message } = describeText(setTokenValues(broken, fix?.values ?? {}));
    expect(message).toMatch(/^gray\.600 #cccccc, muted text \(light theme\) gray\.\d+/);
  });

  it('puts several choices in one message', () => {
    const document = setTokenValues(defaults, {
      ...brandValues(defaults, '#a77fd0'),
      ...fontValues('Lora', 'serif'),
      ...style('corners', 'Round'),
    });
    expect(describeText(document).message).toBe('Main color #a77fd0, font Lora, round corners');
  });

  it('cuts a long message after a whole item, and keeps the whole list', () => {
    const chosen = { ...LILAC, name: `Name ${'x'.repeat(95)}` };
    const font = `Font ${'y'.repeat(55)}`;
    const document = setTokenValues(withPalette(LILAC), {
      ...fontValues(font, 'sans'),
      ...style('corners', 'Round'),
      ...style('spacing', 'Compact'),
      ...style('textSize', 'Large'),
    });
    const { lines, message } = describeText(document, { chosen });
    expect(lines).toHaveLength(6);
    expect(message).toBe(`${chosen.name} palette, font ${font}, round corners`);
    expect(message.length + ', compact spacing'.length).toBeGreaterThan(200);
  });

  it('works for a set from before brand colors', () => {
    const old = structuredClone(defaults);
    const palette = old['core/color.json'].color as Record<string, unknown>;
    palette.blue = palette.brand;
    delete palette.brand;
    const before = JSON.parse(JSON.stringify(old).replaceAll('{color.brand.', '{color.blue.'));
    const after = setTokenValues(before, {
      'core/color.json#color.blue.600': '#0b5cad',
      [SANS_FONT]: ['Lora', 'serif'],
    });
    expect(describeText(after, { before })).toEqual({
      lines: ['Font: Inter to Lora', 'blue.600: #2557d6 to #0b5cad'],
      message: 'Font Lora, blue.600 #0b5cad',
    });
  });
});
