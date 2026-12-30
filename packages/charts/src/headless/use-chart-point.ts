import { useControllableState, useOutsidePointerDown } from '@gabiliz/forge-hooks';
import {
  type FocusEvent,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type RefObject,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import type { ChartModel } from './model.js';
import { type GridPoint, moveInGrid } from './navigation.js';
import { nearest } from './scales.js';

export interface ActivePoint {
  /** `id` of the series. */
  series: string;
  /** Index of the row in `data`. */
  index: number;
}

/** Which series is under the pointer, in a column. */
export type SeriesAt = (
  model: ChartModel,
  column: number,
  /** Fractions of the plot, from the start and from the bottom, and the width in pixels. */
  pointer: { x: number; y: number; width: number },
) => number;

export interface UseChartPointOptions {
  model: ChartModel;
  plotRef: RefObject<HTMLElement | null>;
  /** Under the plot, with the same pointer handlers. */
  axisRef: RefObject<HTMLElement | null>;
  tooltipRef: RefObject<HTMLElement | null>;
  seriesAt: SeriesAt;
  activePoint?: ActivePoint | null | undefined;
  defaultActivePoint?: ActivePoint | null | undefined;
  onActivePointChange?: ((point: ActivePoint | null) => void) | undefined;
}

const isRtl = (element: Element) => getComputedStyle(element).direction === 'rtl';

/**
 * The point with the tooltip, moved by pointer, touch and keyboard.
 *
 * `active` is what the tooltip shows. `cursor` is where the keyboard is, and it stays when the
 * tooltip is dismissed or the pointer leaves, so that Tab comes back to the same place.
 */
export function useChartPoint({
  model,
  plotRef,
  axisRef,
  tooltipRef,
  seriesAt,
  activePoint,
  defaultActivePoint = null,
  onActivePointChange,
}: UseChartPointOptions) {
  const [activeValue, setActiveValue] = useControllableState<ActivePoint | null>({
    value: activePoint,
    defaultValue: defaultActivePoint,
    onChange: onActivePointChange,
    name: 'chart activePoint',
  });
  /**
   * The focus really moves on every step, because that is the one thing every screen reader
   * announces. It alternates between two elements, `slot` 0 and 1, whatever the number of points.
   */
  const [cursorValue, setCursorValue] = useState<ActivePoint & { slot: 0 | 1 }>({
    series: '',
    index: -1,
    slot: 0,
  });
  const slotRefs = [useRef<HTMLDivElement>(null), useRef<HTMLDivElement>(null)] as const;
  const moved = useRef(false);
  const focused = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  /** Dismissed with Escape. The pointer has to reach another point, or leave, to show one again. */
  const dismissed = useRef<ActivePoint | null>(null);

  const toGrid = (point: ActivePoint | null): GridPoint | null => {
    if (!point) return null;
    const series = model.series.findIndex(({ id }) => id === point.series);
    const column = model.rows.indexOf(point.index);
    return series === -1 || column === -1 ? null : { series, column };
  };
  const toPoint = ({ series, column }: GridPoint): ActivePoint => ({
    series: model.series[series]?.id ?? '',
    index: model.rows[column] ?? 0,
  });
  const same = (a: ActivePoint | null, b: ActivePoint | null) =>
    a?.series === b?.series && a?.index === b?.index;

  const active = toGrid(activeValue);
  // The first point, also when the data changed and the old one is gone.
  const cursor = toGrid(cursorValue) ?? { series: 0, column: 0 };
  const setActive = (point: GridPoint | null) => {
    const next = point && toPoint(point);
    if (!same(next, activeValue)) setActiveValue(next);
  };

  // Before the paint, so that there is never a frame without focus.
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs when the cursor moves.
  useLayoutEffect(() => {
    if (!moved.current) return;
    moved.current = false;
    slotRefs[cursorValue.slot].current?.focus();
  }, [cursorValue]);

  useEffect(() => () => clearTimeout(timer.current), []);

  const open = active !== null;
  /** Without a handler, an app that sets the active point keeps the tooltip open. */
  const closable = activePoint === undefined || onActivePointChange !== undefined;
  const dismiss = useRef(() => {});
  dismiss.current = () => {
    clearTimeout(timer.current);
    dismissed.current = activeValue;
    setActive(null);
  };
  useEffect(() => {
    if (!open || !closable) return;
    let tried = false;
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      // The app was asked to close the tooltip and did not, so the key is for something else.
      if (event.key !== 'Escape' || tried) return;
      tried = true;
      // Escape hides only the tooltip, not a Dialog around the chart.
      event.stopPropagation();
      dismiss.current();
    };
    document.addEventListener('keydown', onKeyDown, true);
    return () => document.removeEventListener('keydown', onKeyDown, true);
  }, [open, closable]);

  useOutsidePointerDown(
    [plotRef, axisRef, tooltipRef],
    () => {
      if (!focused.current) setActive(null);
    },
    open,
  );

  const locate = (event: PointerEvent): GridPoint | null => {
    const plot = plotRef.current;
    if (!plot || model.empty) return null;
    const box = plot.getBoundingClientRect();
    if (box.width === 0) return null;
    const left = (event.clientX - box.left) / box.width;
    const x = isRtl(plot) ? 1 - left : left;
    const y = 1 - (event.clientY - box.top) / box.height;
    const column = nearest(model.positions, x);
    return { series: seriesAt(model, column, { x, y, width: box.width }), column };
  };
  const point = (event: PointerEvent) => {
    clearTimeout(timer.current);
    const next = locate(event);
    if (!next) return null;
    if (same(dismissed.current, toPoint(next))) return next;
    dismissed.current = null;
    setActive(next);
    return next;
  };
  /** Read when the timer fires, because the keyboard can move in the meantime. */
  const onLeave = useRef(() => {});
  onLeave.current = () => {
    dismissed.current = null;
    setActive(focused.current ? cursor : null);
  };
  /** The delay gives the pointer time to reach the tooltip (WCAG 1.4.13). */
  const leave = (event: PointerEvent) => {
    // A finger that lifts also leaves. The tooltip stays until the next tap somewhere else.
    if (event.pointerType === 'touch') return;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => onLeave.current(), 100);
  };

  return {
    active,
    cursor,
    slot: cursorValue.slot,
    slotRefs,
    /** For the plot and the axis under it. */
    pointerProps: {
      onPointerDown: (event: PointerEvent) => {
        if (event.pointerType === 'touch') dismissed.current = null;
        const next = point(event);
        // The keyboard goes on from here.
        if (next) setCursorValue({ ...toPoint(next), slot: cursorValue.slot });
      },
      // A click would take the focus away from the plot, and hide the tooltip.
      onMouseDown: (event: MouseEvent) => {
        if (focused.current) event.preventDefault();
      },
      onPointerMove: point,
      onPointerLeave: leave,
    },
    tooltipProps: {
      onPointerEnter: () => clearTimeout(timer.current),
      onPointerLeave: leave,
    },
    keyboardProps: {
      onFocus: () => {
        if (focused.current) return;
        focused.current = true;
        setActive(cursor);
      },
      onBlur: (event: FocusEvent<HTMLElement>) => {
        if (event.currentTarget.contains(event.relatedTarget)) return;
        focused.current = false;
        setActive(null);
      },
      onKeyDown: (event: KeyboardEvent<HTMLElement>) => {
        if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
        const next = moveInGrid(cursor, event.key, {
          series: model.series.length,
          columns: model.xs.length,
          rtl: isRtl(event.currentTarget),
          upwards: model.totals !== undefined,
        });
        if (!next) return;
        event.preventDefault();
        dismissed.current = null;
        setActive(next);
        if (next.series === cursor.series && next.column === cursor.column) return;
        moved.current = true;
        setCursorValue({ ...toPoint(next), slot: cursorValue.slot === 0 ? 1 : 0 });
      },
    },
  };
}
