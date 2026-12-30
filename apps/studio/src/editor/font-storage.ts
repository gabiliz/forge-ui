/**
 * What this browser remembers about fonts. Names and sources go to localStorage, and the files a
 * person added go to IndexedDB. Both can be full, blocked or broken, so every call may fail, and the
 * Studio keeps working from memory when it does.
 */
import {
  builtInFont,
  checkFontName,
  FONT_FORMATS,
  type FontFormat,
  type FontStyle,
  isSameFont,
} from '@gabiliz/forge-shared';

export interface FontMemo {
  source: 'google' | FontFormat;
  /** What the person said it looks like. Sans and display share a fallback, so tokens cannot tell. */
  style?: FontStyle;
}

export interface StoredFile {
  family: string;
  format: FontFormat;
  bytes: ArrayBuffer;
}

const MEMO_KEY = 'forge-studio-fonts';
const DATABASE = 'forge-studio-fonts';
const STORE = 'files';
const STYLES: readonly FontStyle[] = ['sans', 'serif', 'mono', 'display'];

/** The name of a file being looked at, before the person says what to call it. */
export const PREVIEW_FONT = 'Forge font preview';
/** The fonts of the Studio itself, as `main.tsx` loads them. */
const STUDIO_FONTS = ['DM Mono', 'Bricolage Grotesque Variable', PREVIEW_FONT];

/** A file with one of these names would replace that font everywhere in the Studio. */
export const isReservedForStudio = (family: string) =>
  STUDIO_FONTS.some((name) => isSameFont(name, family));

const isFreeForFile = (family: string) => !builtInFont(family) && !isReservedForStudio(family);

const isFormat = (value: unknown): value is FontFormat =>
  typeof value === 'string' && Object.hasOwn(FONT_FORMATS, value);

/** Storage can hold anything, and its names end up in CSS and URLs, so each entry is checked. */
export function readMemos(): Map<string, FontMemo> {
  const memos = new Map<string, FontMemo>();
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(MEMO_KEY) ?? '{}');
    if (!stored || typeof stored !== 'object') return memos;
    for (const [family, value] of Object.entries(stored)) {
      const { source, style } = (value ?? {}) as Partial<FontMemo>;
      if (checkFontName(family) || (source !== 'google' && !isFormat(source))) continue;
      if (source !== 'google' && !isFreeForFile(family)) continue;
      memos.set(family, { source, ...(style && STYLES.includes(style) && { style }) });
    }
  } catch {
    // Nothing remembered.
  }
  return memos;
}

export function writeMemos(memos: ReadonlyMap<string, FontMemo>): boolean {
  try {
    localStorage.setItem(MEMO_KEY, JSON.stringify(Object.fromEntries(memos)));
    return true;
  } catch {
    return false;
  }
}

const done = <T>(request: IDBRequest<T>) =>
  new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

async function withStore<T>(
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const open = indexedDB.open(DATABASE, 1);
  open.onupgradeneeded = () => open.result.createObjectStore(STORE, { keyPath: 'family' });
  const database = await done(open);
  try {
    const transaction = database.transaction(STORE, mode);
    const committed = new Promise<void>((resolve, reject) => {
      transaction.oncomplete = () => resolve();
      // A full disk aborts the transaction after the request worked.
      transaction.onabort = () => reject(transaction.error);
      transaction.onerror = () => reject(transaction.error);
    });
    const [result] = await Promise.all([done(run(transaction.objectStore(STORE))), committed]);
    return result;
  } finally {
    database.close();
  }
}

export async function readFiles(): Promise<StoredFile[]> {
  const files = await withStore('readonly', (store) => store.getAll() as IDBRequest<StoredFile[]>);
  return files.filter(
    ({ family, format, bytes }) =>
      typeof family === 'string' &&
      !checkFontName(family) &&
      isFreeForFile(family) &&
      isFormat(format) &&
      bytes instanceof ArrayBuffer,
  );
}

export const saveFile = (file: StoredFile) => withStore('readwrite', (store) => store.put(file));

export const deleteFile = (family: string) =>
  withStore('readwrite', (store) => store.delete(family));
