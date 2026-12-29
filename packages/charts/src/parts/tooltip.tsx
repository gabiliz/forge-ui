import { type RefObject, useLayoutEffect } from 'react';
import type { GridPoint } from '../headless/navigation.js';
import styles from './chart.module.css';
import type { ChartView } from './types.js';

const MARGIN = 8;

export interface TooltipProps {
  view: ChartView;
  point: GridPoint;
  plotRef: RefObject<HTMLDivElement | null>;
  tooltipRef: RefObject<HTMLDivElement | null>;
  /** The handlers that keep it open while the pointer is on it. */
  handlers: object;
}

/**
 * The values of every series at one x. It touches the edge of the plot, above the point or under it.
 * That way it never covers the data, and a pointer that goes straight to it stays on the same point.
 *
 * It is hidden from screen readers, which get the same values from the focused point and the table.
 */
export function Tooltip({ view, point, plotRef, tooltipRef, handlers }: TooltipProps) {
  const { model, formatX, formatY, labels, kind } = view;
  const total = model.totals?.[point.column];
  const position = model.positions[point.column] ?? 0;

  // On every render, because the content changes the size.
  useLayoutEffect(() => {
    const place = () => {
      const [plot, tooltip] = [plotRef.current, tooltipRef.current];
      if (!plot || !tooltip) return;
      const box = plot.getBoundingClientRect();
      const size = tooltip.getBoundingClientRect();
      const viewport = document.documentElement;
      const along = getComputedStyle(plot).direction === 'rtl' ? 1 - position : position;
      const left = box.left + along * box.width - size.width / 2;
      const above = box.top - size.height;
      const below = box.bottom;
      const room = { above: box.top, below: viewport.clientHeight - below };
      const top = above >= MARGIN || room.above >= room.below ? Math.max(0, above) : below;
      const edge = viewport.clientWidth - size.width - MARGIN;
      Object.assign(tooltip.style, {
        left: `${Math.max(MARGIN, Math.min(left, edge))}px`,
        top: `${top}px`,
        visibility: 'visible',
      });
    };
    place();
    window.addEventListener('scroll', place, { capture: true, passive: true });
    window.addEventListener('resize', place);
    return () => {
      window.removeEventListener('scroll', place, { capture: true });
      window.removeEventListener('resize', place);
    };
  });

  return (
    <div
      ref={tooltipRef}
      className={styles.tooltip}
      style={{ visibility: 'hidden' }}
      aria-hidden="true"
      data-forge-chart-tooltip=""
      {...handlers}
    >
      <div className={styles.tooltipTitle}>{formatX(point.column)}</div>
      {/* A stack starts at the bottom, so its rows go from the last series to the first. */}
      {(model.totals ? [...model.series].reverse() : model.series).map((series) => {
        const value = series.values[point.column] ?? null;
        return (
          <div
            key={series.id}
            className={styles.tooltipRow}
            data-active={
              (model.series.length > 1 && series === model.series[point.series]) || undefined
            }
          >
            <kind.Swatch series={series} chartId={view.id} />
            <span className={styles.tooltipLabel}>{series.label}</span>
            <span className={styles.tooltipValue}>
              {value === null ? labels.missing : formatY(value)}
            </span>
          </div>
        );
      })}
      {total != null && (
        <div className={styles.tooltipRow} data-total="">
          <span className={styles.tooltipLabel}>{labels.total}</span>
          <span className={styles.tooltipValue}>{formatY(total)}</span>
        </div>
      )}
    </div>
  );
}
