import { type RefObject, useEffect, useRef } from 'react';

/**
 * Calls `handler` when a pointer goes down outside every element in `refs`.
 * Used to dismiss popovers. The handler is read from a ref, so it can change on every render.
 */
export function useOutsidePointerDown(
  refs: RefObject<HTMLElement | null>[],
  handler: (event: PointerEvent) => void,
  enabled = true,
) {
  const latest = useRef(handler);
  latest.current = handler;

  // biome-ignore lint/correctness/useExhaustiveDependencies: `refs` is a fresh array each render; the refs inside are stable.
  useEffect(() => {
    if (!enabled) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (target && refs.some((ref) => ref.current?.contains(target))) return;
      latest.current(event);
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [enabled]);
}
