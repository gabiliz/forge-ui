import { memo, useMemo } from 'react';
import { createLine, markerColumns } from '../headless/line.js';
import type { ChartModel } from '../headless/model.js';
import styles from './chart.module.css';
import { Marker, percent, seriesProps } from './marker.js';
import type { ChartView } from './types.js';

/** Closest two markers of a line can be, in pixels. */
const MARKER_GAP = 16;
/** Distance between markers when there is no room for all. */
const SPARSE_GAP = 72;

/** Apart from the rest, because it does not change while the pointer moves over a large chart. */
const Lines = memo(function Lines({ model, width }: { model: ChartModel; width: number }) {
  const { positions, series, y } = model;
  const lines = useMemo(
    () => series.map(({ values }) => createLine(positions, values, y)),
    [positions, series, y],
  );
  const all = markerColumns(positions, width, MARKER_GAP).length === positions.length;
  // A single line needs no marker to be recognized.
  const sparse = series.length > 1 ? markerColumns(positions, width, SPARSE_GAP) : [];
  const columns = all ? positions.map((_, column) => column) : sparse;
  return (
    <>
      <svg
        className={`${styles.layer} ${styles.lines}`}
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        {series.map((item, index) => (
          <path
            key={item.id}
            {...seriesProps(item)}
            className={styles.line}
            d={lines[index]?.path}
          />
        ))}
      </svg>
      <svg className={`${styles.layer} ${styles.markers}`} aria-hidden="true">
        {series.map((item, index) =>
          [...new Set([...columns, ...(lines[index]?.isolated ?? [])])].map((column) => {
            const value = item.values[column] ?? null;
            if (value === null) return null;
            return (
              <Marker
                key={`${item.id} ${column}`}
                series={item}
                x={positions[column] ?? 0}
                y={y.at(value)}
              />
            );
          }),
        )}
      </svg>
    </>
  );
});

export function LineMarks({ view: { model, width, active } }: { view: ChartView }) {
  const at = active && percent(model.positions[active.column] ?? 0);
  return (
    <>
      <Lines model={model} width={width} />
      {active && at && (
        <svg className={`${styles.layer} ${styles.markers}`} aria-hidden="true">
          <line className={styles.crosshair} x1={at} x2={at} y1="0" y2="100%" />
          {model.series.map((item, index) => {
            const value = item.values[active.column] ?? null;
            return value === null ? null : (
              <Marker
                key={item.id}
                series={item}
                x={model.positions[active.column] ?? 0}
                y={model.y.at(value)}
                active={index === active.series}
              />
            );
          })}
        </svg>
      )}
    </>
  );
}
