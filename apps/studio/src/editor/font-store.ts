/**
 * The fonts that are not built in, loaded in this page. It lives outside React, so the fonts stay
 * while the panel that added them is closed, and every part of the editor sees the same ones.
 */
import {
  BUILT_IN_FONTS,
  type FontFormat,
  type FontSources,
  type FontStyle,
  fontWeights,
  googleFontUrl,
  listTokens,
  SANS_FONT,
  type TokenDocument,
} from '@gabiliz/forge-shared';
import { useEffect, useMemo, useSyncExternalStore } from 'react';
import { isVariableFont } from './font-detect.ts';
import {
  deleteFile,
  type FontMemo,
  readFiles,
  readMemos,
  type StoredFile,
  saveFile,
  writeMemos,
} from './font-storage.ts';

export const SAMPLE_TEXT = 'Quick fox, 123';
const TIMEOUT = 15_000;

export type GoogleStatus = 'loading' | 'ready' | 'failed';

export interface Fonts {
  memos: ReadonlyMap<string, FontMemo>;
  files: ReadonlyMap<string, StoredFile>;
  google: ReadonlyMap<string, GoogleStatus>;
  /** False until the files of earlier visits have been read. */
  restored: boolean;
}

let state: Fonts = {
  memos: readMemos(),
  files: new Map(),
  google: new Map(),
  restored: false,
};
const listeners = new Set<() => void>();
const faces = new Map<string, FontFace>();
const links = new Map<string, HTMLLinkElement>();
const requests = new Map<string, Promise<boolean>>();

function update(change: Partial<Fonts>) {
  state = { ...state, ...change };
  for (const listener of listeners) listener();
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

const withEntry = <T>(map: ReadonlyMap<string, T>, key: string, value: T | null) => {
  const next = new Map(map);
  if (value === null) next.delete(key);
  else next.set(key, value);
  return next;
};

function remember(family: string, memo: FontMemo | null) {
  const memos = withEntry(state.memos, family, memo);
  writeMemos(memos);
  update({ memos });
}

/** Keeps what the person said a font looks like. */
export function rememberStyle(family: string, style: FontStyle) {
  const memo = state.memos.get(family);
  if (memo) remember(family, { ...memo, style });
}

/**
 * A face made from bytes downloads nothing, so it needs no exception in the security policy. Without
 * a range of weights, a variable font shows medium text as regular and fakes its bold.
 */
export async function createFace(family: string, bytes: ArrayBuffer): Promise<FontFace> {
  const descriptors = isVariableFont(bytes) ? { weight: '1 1000' } : {};
  return new FontFace(family, bytes, descriptors).load();
}

function setFace(family: string, face: FontFace | null) {
  const before = faces.get(family);
  if (before) document.fonts.delete(before);
  if (face) {
    document.fonts.add(face);
    faces.set(family, face);
  } else faces.delete(family);
}

let restoring: Promise<void> | undefined;

async function readStored() {
  let stored: StoredFile[] = [];
  try {
    stored = await readFiles();
  } catch {
    // Blocked or broken storage. The person can add the files again.
  }
  const files = new Map(state.files);
  const memos = new Map(state.memos);
  for (const file of stored) {
    // Added in this visit while the storage was being read.
    if (files.has(file.family)) continue;
    try {
      setFace(file.family, await createFace(file.family, file.bytes));
    } catch {
      continue;
    }
    files.set(file.family, file);
    memos.set(file.family, { ...memos.get(file.family), source: file.format });
  }
  update({ files, memos, restored: true });
}

const restore = () => (restoring ??= readStored());

function loadStylesheet(href: string): Promise<HTMLLinkElement | null> {
  return new Promise((resolve) => {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = href;
    const finish = (loaded: boolean) => {
      clearTimeout(timer);
      if (!loaded) link.remove();
      resolve(loaded ? link : null);
    };
    const timer = setTimeout(() => finish(false), TIMEOUT);
    link.onload = () => finish(true);
    link.onerror = () => finish(false);
    document.head.append(link);
  });
}

async function fetchGoogle(family: string, weights: number[]): Promise<HTMLLinkElement | null> {
  // Google answers 400 when a family has none of the weights, so the second try asks for no weight.
  for (const attempt of [weights, []]) {
    const link = await loadStylesheet(googleFontUrl(family, attempt));
    if (!link) continue;
    try {
      // The stylesheet only names the files. This downloads one, to know that the font works.
      const loaded = await document.fonts.load(`16px "${family}"`, SAMPLE_TEXT);
      if (loaded.length > 0) return link;
    } catch {
      // The font file did not arrive.
    }
    link.remove();
  }
  return null;
}

/**
 * Loads a font from Google, once. The browser of the person contacts Google, so call this only for
 * a font they asked for, now or on an earlier visit. `family` has passed `checkFontName`.
 */
export function loadGoogle(family: string, weights: number[]): Promise<boolean> {
  if (links.has(family)) return Promise.resolve(true);
  let request = requests.get(family);
  if (!request) {
    update({ google: withEntry(state.google, family, 'loading') });
    request = fetchGoogle(family, weights).then((link) => {
      // Removed while it was loading.
      if (requests.get(family) !== request) {
        link?.remove();
        return false;
      }
      requests.delete(family);
      if (link) links.set(family, link);
      update({ google: withEntry(state.google, family, link ? 'ready' : 'failed') });
      return link !== null;
    });
    requests.set(family, request);
  }
  return request;
}

export const addGoogle = (family: string, style: FontStyle) =>
  remember(family, { source: 'google', style });

function unload(family: string) {
  links.get(family)?.remove();
  links.delete(family);
  requests.delete(family);
  setFace(family, null);
}

/** Keeps the file in this browser. `kept` is false when it could not be stored for next time. */
export async function addFile(
  family: string,
  format: FontFormat,
  bytes: ArrayBuffer,
  style: FontStyle,
): Promise<{ kept: boolean }> {
  await restore();
  const face = await createFace(family, bytes);
  unload(family);
  setFace(family, face);
  const file = { family, format, bytes };
  update({
    files: withEntry(state.files, family, file),
    google: withEntry(state.google, family, null),
  });
  remember(family, { source: format, style });
  try {
    await saveFile(file);
    return { kept: true };
  } catch {
    return { kept: false };
  }
}

export async function removeFont(family: string): Promise<void> {
  unload(family);
  update({
    files: withEntry(state.files, family, null),
    google: withEntry(state.google, family, null),
  });
  remember(family, null);
  try {
    await deleteFile(family);
  } catch {
    // It is gone from this page, and storage that cannot delete cannot read it back either.
  }
}

/** The first font of the main font token: the one the interface uses. */
export function mainFont(tokens: TokenDocument): { family: string; fallback: string[] } {
  const value = listTokens(tokens).find(({ id }) => id === SANS_FONT)?.value;
  const [family = '', ...fallback] = Array.isArray(value) ? value.map(String) : [];
  return { family, fallback };
}

export const builtInFont = (family: string) => BUILT_IN_FONTS.find(({ name }) => name === family);

export function useFonts(tokens: TokenDocument): Fonts & { sources: FontSources } {
  const fonts = useSyncExternalStore(subscribe, () => state);
  useEffect(() => void restore(), []);

  // Brings back the Google font this set uses, which the person asked for on an earlier visit.
  const { family } = mainFont(tokens);
  const wanted = fonts.memos.get(family)?.source === 'google' && !fonts.google.has(family);
  useEffect(() => {
    if (wanted) void loadGoogle(family, fontWeights(tokens));
  }, [wanted, family, tokens]);

  // Whether a file is variable is read from its bytes, so fonts added before need nothing new. Without
  // the file, the export only knows the format.
  const sources = useMemo<FontSources>(
    () =>
      Object.fromEntries(
        [...fonts.memos].map(([name, { source }]) => {
          const file = fonts.files.get(name);
          return [
            name,
            source !== 'google' && file
              ? { format: file.format, variable: isVariableFont(file.bytes) }
              : source,
          ];
        }),
      ),
    [fonts.memos, fonts.files],
  );
  return { ...fonts, sources };
}
