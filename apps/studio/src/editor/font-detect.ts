/** What this page can find out about a font without a permission or a request. */
import { checkFontName } from '@gabiliz/forge-shared';

const GENERICS = ['monospace', 'serif', 'sans-serif'];
const PROBE = 'mmmmmmmmmmlliWWQ@0123456789';

/**
 * Whether this computer has the font. Text in a font that is not there takes the fallback, so it is
 * exactly as wide as the fallback alone. An installed font differs from at least one of three very
 * different fallbacks, even one that shares its widths with another, as Arial does with Helvetica.
 * `document.fonts.check` cannot tell: it answers true for a font that does not exist.
 */
export function isInstalled(family: string): boolean {
  if (checkFontName(family)) return false;
  const context = document.createElement('canvas').getContext('2d');
  if (!context) return false;
  const width = (families: string) => {
    context.font = `72px ${families}`;
    return context.measureText(PROBE).width;
  };
  return GENERICS.some((generic) => width(`"${family}", ${generic}`) !== width(generic));
}

/** `fvar`, the table that only variable fonts have. */
const FVAR = 0x66766172;
const WOFF2 = 0x774f4632;
const WOFF = 0x774f4646;
/** The number WOFF2 gives to `fvar` in its list of known tables. */
const WOFF2_FVAR = 47;

/** Every font format lists its tables uncompressed, so this reads no table. */
export function isVariableFont(bytes: ArrayBuffer): boolean {
  try {
    const view = new DataView(bytes);
    const signature = view.getUint32(0);
    if (signature !== WOFF2) {
      const [count, start, size] =
        signature === WOFF ? [view.getUint16(12), 44, 20] : [view.getUint16(4), 12, 16];
      return Array.from({ length: count }, (_, i) => view.getUint32(start + i * size)).includes(
        FVAR,
      );
    }
    let at = 48;
    // A number of one to five bytes, where the high bit says that another byte follows.
    const skipNumber = () => {
      while (view.getUint8(at++) & 0x80);
    };
    for (let table = view.getUint16(12); table > 0; table--) {
      const flags = view.getUint8(at++);
      const known = flags & 0x3f;
      if (known === WOFF2_FVAR) return true;
      // 63 means that the tag follows, in full.
      if (known === 63) {
        if (view.getUint32(at) === FVAR) return true;
        at += 4;
      }
      skipNumber();
      // `glyf` and `loca` are transformed unless the version says 3; the others, when it is not 0.
      const transformed = known === 10 || known === 11 ? flags >> 6 === 0 : flags >> 6 !== 0;
      if (transformed) skipNumber();
    }
  } catch {
    // Not a font this can read. The browser decides whether it can use it.
  }
  return false;
}
