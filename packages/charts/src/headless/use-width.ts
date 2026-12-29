import { type RefObject, useLayoutEffect, useState } from 'react';

/**
 * The width of an element, in pixels. Until it is known, as on the server, it is a typical one. Only
 * the number of ticks and markers depends on it, so nothing else moves when the real one arrives.
 */
export function useWidth(ref: RefObject<HTMLElement | null>, fallback = 600): number {
  const [width, setWidth] = useState(fallback);
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    // Zero in a hidden tab, and in jsdom.
    const measure = () => setWidth((current) => Math.round(element.clientWidth) || current);
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref]);
  return width;
}
