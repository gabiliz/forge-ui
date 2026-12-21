import { type Ref, type RefCallback, useCallback } from 'react';

type PossibleRef<T> = Ref<T> | undefined;

function setRef<T>(ref: PossibleRef<T>, value: T | null): ReturnType<RefCallback<T>> {
  if (typeof ref === 'function') return ref(value);
  if (ref) ref.current = value;
  return undefined;
}

/**
 * Merges several refs into one callback ref. Supports React 19 ref cleanup functions:
 * a callback ref that returns a cleanup gets it called on detach instead of `ref(null)`.
 */
export function composeRefs<T>(...refs: PossibleRef<T>[]): RefCallback<T> {
  return (node) => {
    const cleanups = refs.map((ref) => setRef(ref, node));
    return () => {
      cleanups.forEach((cleanup, index) => {
        if (typeof cleanup === 'function') cleanup();
        else setRef(refs[index], null);
      });
    };
  };
}

/** Memoized `composeRefs`, so the merged ref is stable while the inputs are. */
export function useComposedRefs<T>(...refs: PossibleRef<T>[]): RefCallback<T> {
  // biome-ignore lint/correctness/useExhaustiveDependencies: the refs array is the dependency list.
  return useCallback(composeRefs(...refs), refs);
}
