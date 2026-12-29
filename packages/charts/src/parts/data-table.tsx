import { type RefObject, useEffect, useRef, useState } from 'react';
import styles from './chart.module.css';
import type { ChartView } from './types.js';

/** A scroll container has to be reachable with the keyboard, but only when there is something to scroll. */
function useOverflows(ref: RefObject<HTMLElement | null>): boolean {
  const [overflows, setOverflows] = useState(false);
  useEffect(() => {
    const element = ref.current;
    if (!element || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() =>
      setOverflows(
        element.scrollWidth > element.clientWidth || element.scrollHeight > element.clientHeight,
      ),
    );
    observer.observe(element);
    if (element.firstElementChild) observer.observe(element.firstElementChild);
    return () => observer.disconnect();
  }, [ref]);
  return overflows;
}

export interface DataTableProps {
  view: ChartView;
  id: string;
  /** Id of the element that names the chart, and so the table. */
  captionId: string;
  /** Id of the title of the y axis, which often has the unit. */
  yTitleId: string | undefined;
  xLabel: string;
}

/** The same data as the chart, with the same formats. */
export function DataTable({ view, id, captionId, yTitleId, xLabel }: DataTableProps) {
  const { model, formatX, formatY, labels } = view;
  const cell = (value: number | null | undefined) =>
    value == null ? labels.missing : formatY(value);
  const ref = useRef<HTMLElement>(null);
  const overflows = useOverflows(ref);
  return (
    <section
      ref={ref}
      id={id}
      className={styles.tableScroll}
      {...(overflows && { 'aria-labelledby': captionId, tabIndex: 0 })}
    >
      <table className={styles.table} aria-labelledby={captionId} aria-describedby={yTitleId}>
        <thead>
          <tr>
            <th scope="col">{xLabel}</th>
            {model.series.map(({ id: key, label }) => (
              <th key={key} scope="col" data-align="end">
                {label}
              </th>
            ))}
            {model.totals && (
              <th scope="col" data-align="end">
                {labels.total}
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {model.rows.map((row, column) => (
            <tr key={row}>
              <th scope="row">{formatX(column)}</th>
              {model.series.map(({ id: key, values }) => (
                <td key={key} data-align="end">
                  {cell(values[column])}
                </td>
              ))}
              {model.totals && <td data-align="end">{cell(model.totals[column])}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
