import {
  diffDocuments,
  listTokens,
  type Palette,
  setTokenValues,
  type TokenDocument,
} from '@gabiliz/forge-shared';
import { useCallback, useMemo, useRef, useState } from 'react';
import { readPalettes, writePalettes } from './palette-storage.ts';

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

const isBrand = (id: string) => id.startsWith('core/color.json#color.brand.');

const isSame = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** What one Undo brings back. */
interface Snapshot {
  edits: Edits;
  /**
   * The palette chosen last. The tokens only hold two of its colors, so the others live here. Other
   * edits can change the tokens after it, so `currentColors` says if it still applies.
   */
  palette: Palette | null;
}

interface Step extends Snapshot {
  /** What was changed, to name the Undo button. */
  label: string;
}

interface State extends Snapshot {
  /** The palette of the saved version, which discarding and resetting go back to. */
  savedPalette: Palette | null;
  past: Step[];
  future: Step[];
  /** The values from before a save that `removeSaved` put back. Nobody typed them. */
  undone: Edits;
  /** Changes with the same key in a row, such as typing in one field, are one step. */
  key: string | undefined;
  changedAt: number;
}

export interface ChangeOptions {
  label: string;
  key?: string;
  /** The palette the change comes from. Null is none, and undefined keeps the one before. */
  palette?: Palette | null;
}

const MAX_STEPS = 100;
const SAME_STEP_MS = 1000;

/**
 * Unsaved edits, stored as `token id -> value` on top of the latest version. They survive a reload or
 * signing in again, and when someone else saves first they simply apply to the newer version.
 */
export function useDraft(setId: string, saved: TokenDocument) {
  const [state, setState] = useState<State>(() => {
    const palettes = readPalettes(setId);
    return {
      edits: readEdits(setId),
      palette: palettes.current,
      savedPalette: palettes.saved,
      past: [],
      future: [],
      undone: {},
      key: undefined,
      changedAt: 0,
    };
  });
  const { edits, palette, savedPalette, past, future } = state;
  // For callbacks that outlive the render that made them, such as the Undo of a toast.
  const latest = useRef(state);
  latest.current = state;

  const document = useMemo(() => {
    const known = new Set(listTokens(saved).map((token) => token.id));
    return setTokenValues(
      saved,
      Object.fromEntries(Object.entries(edits).filter(([id]) => known.has(id))),
    );
  }, [saved, edits]);
  const changes = useMemo(() => diffDocuments(saved, document), [saved, document]);

  const update = useCallback(
    (change: (state: State) => State) =>
      setState((current) => {
        const next = change(current);
        if (next.edits !== current.edits) writeEdits(setId, next.edits);
        if (next.palette !== current.palette || next.savedPalette !== current.savedPalette)
          writePalettes(setId, { current: next.palette, saved: next.savedPalette });
        return next;
      }),
    [setId],
  );

  const commit = useCallback(
    (
      change: (edits: Edits) => Edits,
      { label, key }: Omit<ChangeOptions, 'palette'>,
      choosePalette: (state: State) => Palette | null = (current) => current.palette,
    ) => {
      const now = Date.now();
      update((current) => {
        const next = change(current.edits);
        const nextPalette = choosePalette(current);
        // Nothing to undo. The new object still lets the editor announce what the person did.
        if (isSame(next, current.edits) && isSame(nextPalette, current.palette))
          return { ...current, edits: next };
        const continues =
          key !== undefined && key === current.key && now - current.changedAt < SAME_STEP_MS;
        const step = { edits: current.edits, palette: current.palette, label };
        return {
          ...current,
          edits: next,
          palette: nextPalette,
          past: continues ? current.past : [...current.past, step].slice(-MAX_STEPS),
          future: [],
          undone: Object.fromEntries(Object.entries(current.undone).filter(([id]) => id in next)),
          key,
          changedAt: now,
        };
      });
    },
    [update],
  );

  return {
    edits,
    document,
    changes,
    palette,
    savedPalette,
    setValues: useCallback(
      (values: Edits, { palette: chosen, ...options }: ChangeOptions) =>
        commit(
          (current) => ({ ...current, ...values }),
          options,
          (current) => (chosen === undefined ? current.palette : chosen),
        ),
      [commit],
    ),
    /** Goes back to the saved values. With `withPalette`, also to the palette they came from. */
    reset: useCallback(
      (ids: string[], label: string, withPalette = false) =>
        commit(
          (current) =>
            Object.fromEntries(Object.entries(current).filter(([id]) => !ids.includes(id))),
          { label: `reset of ${label}` },
          (current) => (withPalette ? current.savedPalette : current.palette),
        ),
      [commit],
    ),
    /** What the next Undo or Redo changes. Undefined when there is nothing to undo or redo. */
    undoLabel: past.at(-1)?.label,
    redoLabel: future[0]?.label,
    undo: useCallback(
      () =>
        update((current) => {
          const step = current.past.at(-1);
          if (!step) return current;
          return {
            ...current,
            edits: step.edits,
            palette: step.palette,
            past: current.past.slice(0, -1),
            future: [
              { edits: current.edits, palette: current.palette, label: step.label },
              ...current.future,
            ],
            key: undefined,
          };
        }),
      [update],
    ),
    redo: useCallback(
      () =>
        update((current) => {
          const [step, ...rest] = current.future;
          if (!step) return current;
          return {
            ...current,
            edits: step.edits,
            palette: step.palette,
            past: [
              ...current.past,
              { edits: current.edits, palette: current.palette, label: step.label },
            ],
            future: rest,
            key: undefined,
          };
        }),
      [update],
    ),
    /** Drops every edit, and returns what was there so it can be restored. */
    discard: useCallback((): Snapshot => {
      const discarded = latest.current;
      commit(
        () => ({}),
        { label: 'discarding changes' },
        (current) => current.savedPalette,
      );
      return discarded;
    }, [commit]),
    /**
     * Brings discarded edits back underneath the ones made since, which are newer and win. Returns the
     * ids of the tokens where that happened.
     */
    restore: useCallback(
      (discarded: Snapshot) => {
        const newerThan = ({ edits, undone }: State) =>
          Object.fromEntries(
            Object.entries(edits).filter(
              ([id, value]) =>
                !(id in discarded.edits && id in undone && isSame(value, undone[id])),
            ),
          );
        const newer = newerThan(latest.current);
        const kept = Object.keys(discarded.edits).filter(
          (id) => id in newer && !isSame(newer[id], discarded.edits[id]),
        );
        commit(
          () => ({ ...discarded.edits, ...newer }),
          { label: 'restoring changes' },
          // The palette goes with the main color, whichever edit that comes from.
          (current) => (Object.keys(newer).some(isBrand) ? current.palette : discarded.palette),
        );
        return kept;
      },
      [commit],
    ),
    /**
     * Drops the edits that a save sent, and keeps what was done while it ran. An edit that is gone was
     * taken back by Undo, Reset or Discard, so its value from `before`, the version the save started
     * from, becomes an edit of the new one. The steps go, because they started from `before` too.
     */
    removeSaved: useCallback(
      (sent: Edits, sentPalette: Palette | null, before: TokenDocument) =>
        update((current) => {
          const undone = Object.fromEntries(
            listTokens(before)
              .filter(
                ({ id, value }) => id in sent && !(id in current.edits) && !isSame(value, sent[id]),
              )
              .map(({ id, value }) => [id, value]),
          );
          const newer = Object.entries(current.edits).filter(
            ([id, value]) => !(id in sent && isSame(value, sent[id])),
          );
          return {
            ...current,
            savedPalette: sentPalette,
            edits: { ...undone, ...Object.fromEntries(newer) },
            undone,
            past: [],
            future: [],
            key: undefined,
          };
        }),
      [update],
    ),
  };
}
