import { useEffect } from 'react';

let locks = 0;
let restore: (() => void) | null = null;

function lock() {
  if (locks++ > 0) return;
  const { body, documentElement } = document;
  const scrollbarWidth = window.innerWidth - documentElement.clientWidth;
  const previous = { overflow: body.style.overflow, paddingInlineEnd: body.style.paddingInlineEnd };
  body.style.overflow = 'hidden';
  // Compensate for the disappearing scrollbar so the page does not shift sideways.
  if (scrollbarWidth > 0) body.style.paddingInlineEnd = `${scrollbarWidth}px`;
  restore = () => Object.assign(body.style, previous);
}

function unlock() {
  if (--locks > 0) return;
  restore?.();
  restore = null;
}

/** Prevents the page behind an overlay from scrolling. Reference-counted, so nested overlays are safe. */
export function useScrollLock(enabled = true) {
  useEffect(() => {
    if (!enabled) return;
    lock();
    return unlock;
  }, [enabled]);
}
