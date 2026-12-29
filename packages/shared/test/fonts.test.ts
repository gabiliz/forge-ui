import { describe, expect, it } from 'vitest';
import {
  activeOption,
  builtInFont,
  checkDocument,
  checkFontName,
  cleanFontName,
  cssValue,
  detectFontFormat,
  type FontSources,
  fontNameFromFile,
  fontOrigin,
  fontValues,
  fontWeights,
  googleFontUrl,
  guessFontStyle,
  MONO_FONT,
  parseGoogleFonts,
  readFontFile,
  SANS_FONT,
  setTokenValues,
  styleOptions,
} from '../src/index.ts';
import { defaults } from './documents.ts';

const SNIPPET = `<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:ital,opsz,wght@0,14..32,100..900;1,14..32,100..900&amp;family=Playfair+Display:wght@400..900&amp;display=swap" rel="stylesheet">`;

describe('parseGoogleFonts', () => {
  it.each([
    ['https://fonts.google.com/specimen/Playfair+Display', ['Playfair Display']],
    ['https://fonts.google.com/specimen/Playfair%20Display/about?query=play', ['Playfair Display']],
    ['fonts.google.com/noto/specimen/Noto+Sans+JP', ['Noto Sans JP']],
    [
      'https://fonts.google.com/share?selection.family=Inter:wght@100..900%7CSource+Serif+4:ital@0;1',
      ['Inter', 'Source Serif 4'],
    ],
    ['https://fonts.googleapis.com/css2?family=Inter:wght@400;700&family=Lora', ['Inter', 'Lora']],
    ['//fonts.googleapis.com/css?family=Open+Sans:400,700|Lora', ['Open Sans', 'Lora']],
    ["@import url('https://fonts.googleapis.com/css2?family=DM+Mono&display=swap');", ['DM Mono']],
    ['@import url(https://fonts.googleapis.com/css2?family=Lora&family=Lora);', ['Lora']],
    [SNIPPET, ['Inter', 'Playfair Display']],
    ['  IBM Plex   Sans ', ['IBM Plex Sans']],
    ['open sans', ['Open Sans']],
    ['0xProto', ['0xProto']],
  ])('reads %s', (text, families) => {
    expect(parseGoogleFonts(text)).toEqual({ value: families, error: null });
  });

  it.each([
    ['', 'Paste a link'],
    ['https://fonts.google.com/', 'has no font in it'],
    ['https://fonts.googleapis.com/icon?family=Material+Icons', 'has no font in it'],
    ['https://evil.test/css2?family=Inter', 'Only links from Google Fonts'],
    ['https://fonts.googleapis.com.evil.test/css2?family=Inter', 'Only links from Google Fonts'],
    ['https://fonts.googleapis.com@evil.test/css2?family=Inter', 'Only links from Google Fonts'],
    ['https://evil.test/fonts.google.com/specimen/Inter', 'Only links from Google Fonts'],
    ['https://fonts.google.com/specimen/%E0%A4%A', 'Only links from Google Fonts'],
    ['https://fonts.googleapis.com/css2?family=Inter%27;}', 'Font names use letters'],
    ['https://fonts.googleapis.com/css2?family=%3Cscript%3E', 'Font names use letters'],
    ['Inter"; color: red', 'Font names use letters'],
    ['serif', 'means something else in CSS'],
  ])('explains what is wrong with %j', (text, error) => {
    const result = parseGoogleFonts(text);
    expect(result).toEqual({ value: null, error: expect.stringContaining(error) });
  });
});

describe('googleFontUrl', () => {
  it('has the weights the tokens use, in order', () => {
    expect(fontWeights(defaults)).toEqual([400, 500, 600, 700]);
    expect(googleFontUrl('Playfair Display', [700, 400, 700])).toBe(
      'https://fonts.googleapis.com/css2?family=Playfair+Display:wght@400;700&display=swap',
    );
    expect(googleFontUrl('Pacifico')).toBe(
      'https://fonts.googleapis.com/css2?family=Pacifico&display=swap',
    );
  });

  it.each(['Inter&family=Evil', '', "Inter'"])('refuses %j', (name) => {
    expect(() => googleFontUrl(name)).toThrow();
  });

  it.each([0, 1001, 400.5, Number.NaN])('refuses the weight %s', (weight) => {
    expect(() => googleFontUrl('Inter', [weight])).toThrow();
  });
});

describe('fontValues', () => {
  it('ends with fallbacks for the style, without repeating the font', () => {
    expect(fontValues('Fira Code', 'mono', MONO_FONT)[MONO_FONT]).toEqual([
      'Fira Code',
      'ui-monospace',
      'SFMono-Regular',
      'Menlo',
      'monospace',
    ]);
    expect(fontValues('Lora', 'serif')[SANS_FONT]).toEqual(['Lora', 'Georgia', 'serif']);
    expect(fontValues('Roboto', 'display')[SANS_FONT]?.filter((f) => f === 'Roboto')).toHaveLength(
      1,
    );
  });

  it('gives valid tokens, and matches the built-in options', () => {
    const document = setTokenValues(defaults, fontValues('Nunito', 'sans'));
    expect(checkDocument(document)).toEqual([]);
    expect(activeOption(document, styleOptions(defaults).font)?.name).toBe('Nunito');
  });

  it('quotes a name that starts with a digit in the CSS', () => {
    expect(cssValue({ type: 'fontFamily', value: ['0xProto', '-apple-system', 'DM Sans'] })).toBe(
      "'0xProto', -apple-system, 'DM Sans'",
    );
  });

  it.each([
    ['JetBrains Mono', 'mono'],
    ['Noto Sans', 'sans'],
    ['Source Serif 4', 'serif'],
    ['Big Shoulders Display', 'display'],
    ['Poppins', 'sans'],
  ])('guesses that %s is %s', (name, style) => {
    expect(guessFontStyle(name)).toBe(style);
  });
});

describe('font files', () => {
  const bytes = (...values: number[]) => new Uint8Array([...values, 0, 1, 2]);
  const WOFF2 = bytes(0x77, 0x4f, 0x46, 0x32);

  it.each([
    [WOFF2, 'woff2'],
    [bytes(0x77, 0x4f, 0x46, 0x46), 'woff'],
    [bytes(0, 1, 0, 0), 'ttf'],
    [bytes(0x4f, 0x54, 0x54, 0x4f), 'otf'],
    [bytes(0x25, 0x50, 0x44, 0x46), null],
    [new Uint8Array(), null],
  ])('detects the format from the content (%#)', (content, format) => {
    expect(detectFontFormat(content)).toBe(format);
  });

  it('uses the real format of a file with the wrong extension', () => {
    expect(readFontFile('Brand Sans.ttf', WOFF2).value).toEqual({
      name: 'Brand Sans',
      format: 'woff2',
    });
  });

  it.each([
    ['font.zip', WOFF2, 'Use a font file'],
    ['font', WOFF2, 'Use a font file'],
    ['font.woff2', bytes(0x3c, 0x68, 0x74, 0x6d), 'it is not a font'],
  ])('refuses %s', (name, content, error) => {
    expect(readFontFile(name, content).error).toContain(error);
  });

  it.each([
    ['Brand_Sans-Regular.woff2', 'Brand Sans'],
    ['C:\\fonts\\Brand.Sans.ttf', 'Brand Sans'],
    ['Inter[opsz,wght].ttf', 'Inter'],
    ['Inter-VariableFont_opsz,wght.ttf', 'Inter'],
    ['Brand-Bold.otf', 'Brand-Bold'],
    ['Ação.otf', 'Acao'],
    ['字体.otf', ''],
  ])('names %s "%s"', (file, name) => {
    expect(fontNameFromFile(file)).toBe(name);
  });

  it('cleaned names are valid', () => {
    for (const text of ["  a';}</style> b ", `${'x'.repeat(59)} yz`, 'Tĥe "Bést" font!'])
      expect(checkFontName(cleanFontName(text)), text).toBeNull();
    for (const name of ['', '123', ' a', 'a  b', 'inherit', 'ui-serif', 'é', 'x'.repeat(61)])
      expect(checkFontName(name), name).toEqual(expect.any(String));
  });
});

describe('builtInFont', () => {
  it('ignores the case, as CSS does', () => {
    expect(builtInFont('dm SANS')?.name).toBe('DM Sans');
    expect(builtInFont('DM Sans Two')).toBeUndefined();
  });
});

describe('fontOrigin', () => {
  const sources: FontSources = { Lora: 'google', 'Brand Sans': 'woff2', Manrope: 'otf' };

  it.each([
    ['Inter', { kind: 'fontsource', package: '@fontsource/inter', weights: [100, 900] }],
    // CSS ignores the case, so the page shows Inter for this name too.
    ['inter', { kind: 'fontsource', package: '@fontsource/inter', weights: [100, 900] }],
    ['Lora', { kind: 'google' }],
    ['Brand Sans', { kind: 'file', format: 'woff2' }],
    ['Manrope', { kind: 'file', format: 'otf' }],
    ['system-ui', { kind: 'system' }],
    ['Comic Neue', { kind: 'unknown' }],
    ['constructor', { kind: 'unknown' }],
  ])('%s', (family, origin) => {
    expect(fontOrigin(family, sources)).toEqual(origin);
  });

  it('says whether an own file is variable, when the source says', () => {
    expect(fontOrigin('Lora', { Lora: { format: 'ttf', variable: true } })).toEqual({
      kind: 'file',
      format: 'ttf',
      variable: true,
    });
  });

  it('ignores values it does not know, because they come from browser storage', () => {
    expect(fontOrigin('Lora', { Lora: { format: 'exe' } } as unknown as FontSources)).toEqual({
      kind: 'unknown',
    });
    expect(fontOrigin('Lora', { Lora: 'exe' } as unknown as FontSources)).toEqual({
      kind: 'unknown',
    });
  });
});

describe('the length of a font name', () => {
  const issues = (name: string) =>
    checkDocument(setTokenValues(defaults, { [SANS_FONT]: [name, 'sans-serif'] }));

  it('has the same limit in a token as in the Font tab', () => {
    expect(issues('x'.repeat(60))).toEqual([]);
    expect(issues('x'.repeat(61))).toEqual([
      { id: SANS_FONT, message: 'Use font names with 60 characters or fewer.' },
    ]);
  });
});
