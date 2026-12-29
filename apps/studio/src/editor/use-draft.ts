import {
  diffDocuments,
  listTokens,
  setTokenValue,
  type TokenDocument,
} from '@gabiliz/forge-shared';
import { useCallback, useMemo, useRef, useState } from 'react';

export type Edits = Record<string, unknown>;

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

const isSame = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/**
 * Unsaved edits, stored as `token id -> value` on top of the latest version. They survive a reload or
 * signing in again, and when someone else saves first they simply apply to the newer version.
 */
export function useDraft(setId: string, saved: TokenDocument) {
  const [edits, setEdits] = useState(() => readEdits(setId));
  // For callbacks that outlive the render that made them, such as the Undo of a toast.
  const latest = useRef(edits);
  latest.current = edits;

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
    edits,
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
    /** Drops every edit, and returns them so they can be restored. */
    discard: useCallback(() => {
      const discarded = latest.current;
      update(() => ({}));
      return discarded;
    }, [update]),
    /**
     * Brings discarded edits back underneath the ones made since, which are newer and win. Returns the
     * ids of the tokens where that happened.
     */
    restore: useCallback(
      (discarded: Edits) => {
        const kept = Object.keys(discarded).filter(
          (id) => id in latest.current && !isSame(latest.current[id], discarded[id]),
        );
        update((current) => ({ ...discarded, ...current }));
        return kept;
      },
      [update],
    ),
    /** Drops the edits that a save sent. The ones made or restored while it ran stay. */
    removeSaved: useCallback(
      (sent: Edits) =>
        update((current) =>
          Object.fromEntries(
            Object.entries(current).filter(
              ([id, value]) => !(id in sent && isSame(value, sent[id])),
            ),
          ),
        ),
      [update],
    ),
  };
}
