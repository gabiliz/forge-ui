import { type RefObject, useLayoutEffect, useState } from 'react';

export interface AxisSize {
  /** In pixels. */
  width: number;
  /** In pixels. It grows with the font size that people set in the browser. */
  fontSize: number;
}

/**
 * The width and the font size of the x axis, which is as wide as the plot. Until they are known, as on
 * the server, they are typical ones. Only the number of ticks and markers depends on them, so nothing
 * else moves when the real ones arrive.
 */
export function useAxisSize(
  ref: RefObject<HTMLElement | null>,
  /** Whether the axis is in the page. A chart without data does not have one. */
  present: boolean,
): AxisSize {
  const [size, setSize] = useState<AxisSize>({ width: 600, fontSize: 12 });
  useLayoutEffect(() => {
    const element = ref.current;
    if (!present || !element) return;
    const measure = () => {
      // Zero in a hidden tab, and in jsdom.
      const width = Math.round(element.clientWidth);
      if (width === 0) return;
      const fontSize = Number.parseFloat(getComputedStyle(element).fontSize) || 12;
      setSize((current) =>
        current.width === width && current.fontSize === fontSize ? current : { width, fontSize },
      );
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    // Another font size reaches it too, because the height of the axis is in rem.
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref, present]);
  return size;
}
