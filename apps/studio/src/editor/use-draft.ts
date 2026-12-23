import {
  diffDocuments,
  listTokens,
  setTokenValue,
  type TokenDocument,
} from '@gabiliz/forge-shared';
import { useCallback, useMemo, useState } from 'react';

type Edits = Record<string, unknown>;

const storageKey = (setId: string) => `forge-studio-draft:${setId}`;

function readEdits(setId: string): Edits {
  try {
    const value = JSON.parse(localStorage.getItem(storageKey(setId)) ?? '{}');
    return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  } catch {
    return {};
  }
}

function writeEdits(setId: string, edits: Edits) {
  try {
    if (Object.keys(edits).length === 0) localStorage.removeItem(storageKey(setId));
    else localStorage.setItem(storageKey(setId), JSON.stringify(edits));
  } catch {
    // Keeping drafts is best-effort. The edits are still in memory.
  }
}

/**
 * Unsaved edits, stored as `token id -> value` on top of the latest version. They survive a reload or
 * signing in again, and when someone else saves first they simply apply to the newer version.
 */
export function useDraft(setId: string, saved: TokenDocument) {
  const [edits, setEdits] = useState(() => readEdits(setId));

  const document = useMemo(() => {
    const known = new Set(listTokens(saved).map((token) => token.id));
    return Object.entries(edits)
      .filter(([id]) => known.has(id))
      .reduce((result, [id, value]) => setTokenValue(result, id, value), saved);
  }, [saved, edits]);
  const changes = useMemo(() => diffDocuments(saved, document), [saved, document]);

  const update = useCallback(
    (change: (edits: Edits) => Edits) =>
      setEdits((current) => {
        const next = change(current);
        writeEdits(setId, next);
        return next;
      }),
    [setId],
  );

  return {
    document,
    changes,
    setValue: useCallback(
      (id: string, value: unknown) => update((current) => ({ ...current, [id]: value })),
      [update],
    ),
    setValues: useCallback(
      (values: Edits) => update((current) => ({ ...current, ...values })),
      [update],
    ),
    reset: useCallback(
      (...ids: string[]) =>
        update((current) =>
          Object.fromEntries(Object.entries(current).filter(([id]) => !ids.includes(id))),
        ),
      [update],
    ),
    clear: useCallback(() => update(() => ({})), [update]),
  };
}
