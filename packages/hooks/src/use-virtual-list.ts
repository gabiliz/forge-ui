import { type RefCallback, useCallback, useRef, useState } from 'react';

export interface UseVirtualListOptions {
  count: number;
  /** Fixed height of every item, in px. */
  itemHeight: number;
  /** Extra items rendered above and below the viewport. */
  overscan?: number;
  /** Used until the container can be measured (SSR, jsdom, first render). */
  initialViewportHeight?: number;
}

export interface VirtualItem {
  index: number;
  /** Offset from the top of the list, in px. */
  start: number;
}

export interface VirtualList {
  /** Attach to the scroll container. Setup runs when it mounts, so the list may appear later (popups). */
  scrollRef: RefCallback<HTMLElement>;
  items: VirtualItem[];
  totalHeight: number;
  /** Scrolls the minimum distance needed to show `index`, and renders it in the same update. */
  scrollToIndex: (index: number) => void;
}

/**
 * Windowing for fixed-height lists: only the items in (or near) the viewport are rendered.
 * See ADR 0004.
 *
 * The scroll container must not have vertical padding: items are positioned from its top edge and
 * its `clientHeight` is used as the viewport height.
 */
export function useVirtualList({
  count,
  itemHeight,
  overscan = 4,
  initialViewportHeight = 320,
}: UseVirtualListOptions): VirtualList {
  const [scrollTop, setScrollTop] = useState(0);
  const [viewportHeight, setViewportHeight] = useState(initialViewportHeight);
  const elementRef = useRef<HTMLElement | null>(null);

  const scrollRef = useCallback<RefCallback<HTMLElement>>((element) => {
    elementRef.current = element;
    if (!element) return;
    const measure = () => {
      if (element.clientHeight > 0) setViewportHeight(element.clientHeight);
    };
    const onScroll = () => setScrollTop(element.scrollTop);
    measure();
    setScrollTop(element.scrollTop);
    element.addEventListener('scroll', onScroll, { passive: true });
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    observer?.observe(element);
    return () => {
      elementRef.current = null;
      element.removeEventListener('scroll', onScroll);
      observer?.disconnect();
    };
  }, []);

  const totalHeight = count * itemHeight;
  // The list may have shrunk (for example after filtering) while scrolled down.
  const top = Math.min(scrollTop, Math.max(0, totalHeight - viewportHeight));
  const first = Math.max(0, Math.floor(top / itemHeight) - overscan);
  const last = Math.min(count - 1, Math.ceil((top + viewportHeight) / itemHeight) + overscan);

  const items: VirtualItem[] = [];
  for (let index = first; index <= last; index++) items.push({ index, start: index * itemHeight });

  const scrollToIndex = useCallback(
    (index: number) => {
      const element = elementRef.current;
      const current = element?.scrollTop ?? 0;
      const itemTop = index * itemHeight;
      let next = current;
      if (itemTop < current) next = itemTop;
      else if (itemTop + itemHeight > current + viewportHeight) {
        next = itemTop + itemHeight - viewportHeight;
      }
      if (next === current) return;
      if (element) element.scrollTop = next;
      setScrollTop(next);
    },
    [itemHeight, viewportHeight],
  );

  return { scrollRef, items, totalHeight, scrollToIndex };
}
