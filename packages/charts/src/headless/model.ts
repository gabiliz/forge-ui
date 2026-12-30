import { createXPositions, createYScale, type XKind, type XValue, type YScale } from './scales.js';

/** How many series colors the tokens have. */
export const SERIES_COLORS = 6;
export type SeriesColor = 1 | 2 | 3 | 4 | 5 | 6;

export interface ChartSeries<Row> {
  /** Stable and unique. `activePoint` uses it. */
  id: string;
  /** Shown in the legend, the tooltip and the table. */
  label: string;
  /** The value of a row. `null`, `undefined` and `NaN` leave a gap. */
  y: (row: Row) => number | null | undefined;
  /**
   * Which of the six series colors to use, with its marker shape. Defaults to the position in
   * `series`. Set it when series can be filtered out, so the others keep their color.
   */
  color?: SeriesColor;
}

export interface ModelSeries {
  id: string;
  label: string;
  color: SeriesColor;
  /** An earlier series already has this color, so this one is dashed, with hollow markers. */
  repeated: boolean;
  /** One per column. Null where there is no value. */
  values: (number | null)[];
}

/** What every chart needs to draw, navigate and list its data. */
export interface ChartModel {
  kind: XKind;
  /** The x value of each column, from the start to the end of the axis. Dates are timestamps. */
  xs: (string | number)[];
  /** Where each column is, from 0 to 1. */
  positions: number[];
  /** The index in `data` of each column. Differs from the column when the data was not sorted. */
  rows: number[];
  series: ModelSeries[];
  y: YScale;
  /** Where each bar starts and ends, by series and column. Null where there is no value. */
  spans?: (readonly [number, number] | null)[][];
  /** The sum of each column, only when the series are stacked. */
  totals?: (number | null)[];
  /** There is no value to show. */
  empty: boolean;
}

export interface ModelOptions<Row> {
  data: readonly Row[];
  x: (row: Row) => XValue;
  series: readonly ChartSeries<Row>[];
  yMin?: number | undefined;
  yMax?: number | undefined;
  yTickCount?: number;
}

export function warn(message: string) {
  if (process.env.NODE_ENV !== 'production') console.warn(`[forge-ui] ${message}`);
}

const kindOf = (value: XValue | undefined): XKind => {
  if (value instanceof Date) return 'time';
  return typeof value === 'number' ? 'number' : 'category';
};

export function createChartModel<Row>({
  data,
  x,
  series,
  yMin,
  yMax,
  yTickCount,
}: ModelOptions<Row>): ChartModel {
  const raw = data.map((row, index) => ({ row, index, x: x(row) }));
  const kind = kindOf(raw[0]?.x);
  let columns = raw.map(({ x: value, ...rest }) => ({
    ...rest,
    x: kind === 'category' ? String(value) : Number(value),
  }));
  if (raw.some((column) => kindOf(column.x) !== kind)) {
    warn('The x values of a chart must be all dates, all numbers or all strings.');
  }
  if (kind !== 'category') {
    columns = columns
      .filter((column) => Number.isFinite(column.x))
      .sort((a, b) => Number(a.x) - Number(b.x));
    if (columns.length < raw.length) {
      warn('A chart left out rows whose x value is not a valid date or number.');
    }
  }
  if (new Set(series.map(({ id }) => id)).size < series.length) {
    warn('Every series of a chart needs its own `id`.');
  }
  if (series.length > SERIES_COLORS) {
    warn(
      `A chart has ${series.length} series, and only ${SERIES_COLORS} colors. The others repeat the colors with dashed lines. Group the small series, or split the chart.`,
    );
  }

  const used = new Set<SeriesColor>();
  const modelSeries = series.map(({ id, label, y, color: given }, position) => {
    const color = given ?? (((position % SERIES_COLORS) + 1) as SeriesColor);
    const repeated = used.has(color);
    used.add(color);
    const values = columns.map(({ row }) => {
      const value = y(row);
      return typeof value === 'number' && Number.isFinite(value) ? value : null;
    });
    return { id, label, color, repeated, values };
  });

  const present = modelSeries.flatMap(({ values }) => values.filter((value) => value !== null));
  const xs = columns.map((column) => column.x);
  return {
    kind,
    xs,
    positions: createXPositions(xs, kind),
    rows: columns.map(({ index }) => index),
    series: modelSeries,
    y: createYScale(present, {
      min: yMin,
      max: yMax,
      ...(yTickCount !== undefined && { tickCount: yTickCount }),
    }),
    empty: present.length === 0,
  };
}
