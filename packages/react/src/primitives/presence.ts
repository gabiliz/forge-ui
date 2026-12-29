'use client';

import {
  createContext,
  type RefObject,
  useContext,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';

/** True inside content that is leaving, so what is open in there closes with it. */
export const LeavingContext = createContext(false);
export const useLeaving = () => useContext(LeavingContext);

/**
 * Calls `onExited` when the CSS transitions that `leaving` started on the element are over. Without
 * any, as in jsdom, under `display: none` or with no stylesheet, it does so before the next paint.
 * A canceled transition also counts, so nothing stays on screen waiting for an event.
 */
export function useExit(
  leaving: boolean,
  ref: RefObject<HTMLElement | null>,
  onExited: () => void,
) {
  const latest = useRef(onExited);
  latest.current = onExited;

  useLayoutEffect(() => {
    if (!leaving) return;
    // Reading the animations applies the new styles, so the transitions have started. Animations
    // from the consumer are left out, because they may never end.
    const running = (ref.current?.getAnimations?.() ?? []).filter(
      (animation) => 'transitionProperty' in animation,
    );
    if (!running.length) {
      latest.current();
      return;
    }
    let returned = false;
    Promise.allSettled(running.map((animation) => animation.finished)).then(() => {
      if (!returned) latest.current();
    });
    return () => {
      returned = true;
    };
  }, [leaving, ref]);
}

/**
 * Keeps content mounted while it leaves. Returns `props` while it is open, the last ones it had
 * while it leaves, so that the content does not change as it fades, and then null.
 *
 * Whoever uses this puts `presenceProps(open)` on the element and turns its effects off as soon as
 * `open` is false: only the pixels stay. See ADR 0009.
 */
export function usePresence<T extends object>(
  open: boolean,
  ref: RefObject<HTMLElement | null>,
  props: T,
): T | null {
  const [mounted, setMounted] = useState(open);
  const last = useRef(props);
  if (open) {
    last.current = props;
    if (!mounted) setMounted(true);
  }
  useExit(mounted && !open, ref, () => setMounted(false));
  return open || mounted ? last.current : null;
}

/** `inert` takes what is leaving out of the accessibility tree, the Tab order and the way of clicks. */
export const presenceProps = (open: boolean) => ({
  'data-state': open ? 'open' : 'closed',
  inert: !open,
});
