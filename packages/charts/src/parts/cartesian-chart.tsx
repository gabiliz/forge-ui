'use client';

import { useControllableState } from '@gabiliz/forge-hooks';
import { type ReactNode, useId, useMemo, useRef } from 'react';
import {
  type NumberFormat,
  numberFormatters,
  type XFormat,
  xFormatting,
} from '../headless/format.js';
import type { ChartSeries } from '../headless/model.js';
import type { XValue } from '../headless/scales.js';
import { useAxisSize } from '../headless/use-axis-size.js';
import { type ActivePoint, useChartPoint } from '../headless/use-chart-point.js';
import { useLocale } from '../headless/use-environment.js';
import styles from './chart.module.css';
import { DataTable } from './data-table.js';
import { percent } from './marker.js';
import { Tooltip } from './tooltip.js';
import { type ChartKind, type ChartLabels, type ChartView, DEFAULT_LABELS } from './types.js';

export interface CartesianChartProps<Row, X extends XValue = XValue> {
  /** Names the chart. Say what it shows, for example "Revenue by month". */
  caption: ReactNode;
  /** Keeps the caption for screen readers only, for when a heading next to the chart already says it. */
  captionHidden?: boolean;
  /** What the data says, in a sentence or two. Everyone sees it, under the caption. */
  summary?: ReactNode;
  /** One row for each place on the x axis, with the values of every series. */
  data: readonly Row[];
  /**
   * Where a row goes on the x axis. The type picks the scale: `Date` for time, a number for a linear
   * scale, and a string for categories, which keep the order of the data.
   */
  x: (row: Row) => X;
  /** The lines or bars, each with the value it takes from a row. */
  series: readonly ChartSeries<Row>[];
  /** Title of the x axis, and header of the first column of the table. */
  xLabel?: string;
  /** Title of the y axis. A good place for the unit. Screen readers say it with the plot and the table. */
  yLabel?: string;
  /** Height of the plot in pixels, without the axis and the legend. Defaults to 280. The width is the one of the container. */
  height?: number;
  /** Lines across the plot at each tick of the y axis. Defaults to true. */
  grid?: boolean;
  /** Defaults to true when there is more than one series. */
  legend?: boolean;
  /** The y axis starts here or lower. It never cuts data. */
  yMin?: number;
  /** The y axis ends here or higher. It never cuts data. */
  yMax?: number;
  /** `Intl` options, or a function. */
  xFormat?: XFormat<X>;
  /** `Intl` options, such as `{ style: 'currency', currency: 'USD' }`, or a function. */
  yFormat?: NumberFormat;
  /** Defaults to the runtime locale. */
  locale?: string;
  /** Time zone of the dates. The default, UTC, keeps `new Date('2027-01-31')` on that day everywhere. */
  timeZone?: string;
  /** The point with the tooltip, or null. */
  activePoint?: ActivePoint | null;
  defaultActivePoint?: ActivePoint | null;
  onActivePointChange?: (point: ActivePoint | null) => void;
  /** Whether the data table is open. */
  tableOpen?: boolean;
  defaultTableOpen?: boolean;
  onTableOpenChange?: (open: boolean) => void;
  /** Replaces the built-in English text. */
  labels?: ChartLabels;
  className?: string;
}

export interface CartesianChartInternalProps<Row, X extends XValue>
  extends CartesianChartProps<Row, X> {
  kind: ChartKind;
}

/**
 * Everything around the marks: caption, legend, axes, keyboard, tooltip and table.
 * See ADR 0010 for the accessibility model.
 */
export function CartesianChart<Row, X extends XValue>({
  kind,
  caption,
  captionHidden = false,
  summary,
  data,
  x,
  series,
  xLabel,
  yLabel,
  height = 280,
  grid = true,
  legend = series.length > 1,
  yMin,
  yMax,
  xFormat,
  yFormat,
  locale: localeProp,
  timeZone = 'UTC',
  activePoint,
  defaultActivePoint,
  onActivePointChange,
  tableOpen,
  defaultTableOpen = false,
  onTableOpenChange,
  labels: labelsProp,
  className,
}: CartesianChartInternalProps<Row, X>) {
  const id = useId();
  const captionId = `${id}-caption`;
  const instructionsId = `${id}-instructions`;
  const tableId = `${id}-table`;
  const yTitleId = yLabel ? `${id}-y-title` : undefined;
  const plotRef = useRef<HTMLDivElement>(null);
  const axisRef = useRef<HTMLDivElement>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);
  const locale = useLocale(localeProp);
  const labels = { ...DEFAULT_LABELS, ...labelsProp };
  const [isTableOpen, setTableOpen] = useControllableState({
    value: tableOpen,
    defaultValue: defaultTableOpen,
    onChange: onTableOpenChange,
    name: 'chart table',
  });

  // Moving the tooltip renders again with the same props, so a large chart does this work once.
  const yTickCount = Math.max(2, Math.min(8, Math.round(height / 56)));
  const model = useMemo(
    () => kind.createModel({ data, x, series, yMin, yMax, yTickCount }),
    [kind, data, x, series, yMin, yMax, yTickCount],
  );
  const yText = useMemo(() => {
    const [low, high] = model.y.domain;
    const max = Math.max(Math.abs(low), Math.abs(high));
    return numberFormatters(yFormat, locale, { step: model.y.step, max });
  }, [model, yFormat, locale]);
  const xText = useMemo(
    () => xFormatting(model, xFormat, locale, timeZone),
    [model, xFormat, locale, timeZone],
  );
  const { width, fontSize } = useAxisSize(axisRef, !model.empty);
  const xTicks = useMemo(() => xText.ticks(width, fontSize), [xText, width, fontSize]);

  const { active, cursor, slot, slotRefs, pointerProps, tooltipProps, keyboardProps } =
    useChartPoint({
      model,
      plotRef,
      axisRef,
      tooltipRef,
      seriesAt: kind.seriesAt,
      activePoint,
      defaultActivePoint,
      onActivePointChange,
    });
  const shown = model.empty ? null : active;
  const view: ChartView = {
    id,
    kind,
    model,
    width,
    active: shown,
    formatX: xText.value,
    formatY: yText.value,
    labels,
  };

  const { Marks, Swatch } = kind;
  const cursorMark = kind.cursor(model, cursor);
  const cursorTotal = model.totals?.[cursor.column];
  const cursorSeries = model.series[cursor.series];
  const cursorValue = cursorSeries?.values[cursor.column] ?? null;
  const cursorProps = {
    role: 'img',
    tabIndex: 0,
    'aria-roledescription': labels.dataPoint,
    'aria-label': labels.point({
      series: cursorSeries?.label ?? '',
      x: xText.value(cursor.column),
      y: cursorValue === null ? labels.missing : yText.value(cursorValue),
      ...(cursorTotal != null && { total: yText.value(cursorTotal) }),
      position: cursor.column + 1,
      count: model.xs.length,
      showSeries: model.series.length > 1,
    }),
    style: cursorMark.style,
  };

  const [bottom] = model.y.domain;
  const tableXLabel =
    xLabel ?? { time: labels.date, number: labels.number, category: labels.category }[model.kind];

  return (
    <figure
      className={className ? `${styles.root} ${className}` : styles.root}
      aria-labelledby={captionId}
    >
      <figcaption id={captionId} className={captionHidden ? styles.hidden : styles.caption}>
        {caption}
      </figcaption>
      {summary && <div className={styles.summary}>{summary}</div>}
      {legend && model.series.length > 0 && (
        // Safari drops the role of a list without bullets.
        // biome-ignore lint/a11y/noRedundantRoles: see above.
        <ul className={styles.legend} role="list">
          {model.series.map((item) => (
            <li key={item.id}>
              <Swatch series={item} chartId={id} />
              {item.label}
            </li>
          ))}
        </ul>
      )}
      {model.empty ? (
        <div className={styles.empty} style={{ blockSize: height }}>
          {labels.empty}
        </div>
      ) : (
        <>
          <div className={styles.chart}>
            {yLabel && (
              // Not read on its own, but as the description of the plot and of the table.
              <div id={yTitleId} className={styles.yTitle} aria-hidden="true">
                {yLabel}
              </div>
            )}
            <div className={styles.yAxis} aria-hidden="true">
              {model.y.ticks.map((tick) => (
                <span key={tick} style={{ insetBlockStart: percent(1 - model.y.at(tick)) }}>
                  {yText.axis(tick)}
                </span>
              ))}
            </div>
            <div
              ref={plotRef}
              className={styles.plot}
              style={{ blockSize: height }}
              role="application"
              aria-roledescription={labels.chart}
              aria-labelledby={captionId}
              aria-describedby={yTitleId ? `${yTitleId} ${instructionsId}` : instructionsId}
              {...pointerProps}
              {...keyboardProps}
            >
              <svg className={styles.layer} aria-hidden="true">
                {model.y.ticks.map((tick) => {
                  // The strong line means zero. An axis that starts somewhere else does not have one.
                  const zero = tick === 0;
                  if (!grid && !zero && tick !== bottom) return null;
                  const at = percent(1 - model.y.at(tick));
                  return (
                    <line
                      key={tick}
                      className={styles.gridLine}
                      data-zero={zero || undefined}
                      x1="0"
                      x2="100%"
                      y1={at}
                      y2={at}
                    />
                  );
                })}
              </svg>
              <Marks view={view} />
              {([0, 1] as const).map((index) => (
                <div
                  key={index}
                  ref={slotRefs[index]}
                  className={cursorMark.className ?? styles.cursor}
                  {...(index === slot ? cursorProps : { 'aria-hidden': true, tabIndex: -1 })}
                />
              ))}
            </div>
            <div ref={axisRef} className={styles.xAxis} aria-hidden="true" {...pointerProps}>
              {xTicks.map(({ position, label, align, maxSize }) => (
                <span
                  key={position}
                  data-align={align}
                  style={{ insetInlineStart: percent(position), maxInlineSize: maxSize }}
                >
                  {label}
                </span>
              ))}
            </div>
            {xLabel && (
              <div className={styles.xTitle} aria-hidden="true">
                {xLabel}
              </div>
            )}
          </div>
          <span id={instructionsId} hidden>
            {labels.instructions}
          </span>
          {shown && (
            <Tooltip
              view={view}
              point={shown}
              plotRef={plotRef}
              tooltipRef={tooltipRef}
              handlers={tooltipProps}
            />
          )}
          <button
            type="button"
            className={styles.tableButton}
            aria-expanded={isTableOpen}
            aria-controls={isTableOpen ? tableId : undefined}
            aria-describedby={captionId}
            onClick={() => setTableOpen(!isTableOpen)}
          >
            <svg aria-hidden="true" viewBox="0 0 16 16" width="16" height="16">
              <path d="M6 4l4 4-4 4" />
            </svg>
            {labels.table}
          </button>
          {isTableOpen && (
            <DataTable
              view={view}
              id={tableId}
              captionId={captionId}
              yTitleId={yTitleId}
              xLabel={tableXLabel}
            />
          )}
        </>
      )}
    </figure>
  );
}
