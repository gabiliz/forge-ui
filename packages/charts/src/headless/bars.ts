import { type ChartModel, createChartModel, type ModelOptions, warn } from './model.js';
import type { GridPoint } from './navigation.js';
import { createYScale, type XValue } from './scales.js';

/** Widest a bar gets, in pixels. A few categories in a wide page would make heavy blocks. */
const MAX_BAR = 40;
/** Part of the band of a category that its bars can take. The rest separates the categories. */
const BAND_FILL = 0.8;
/** Between two bars, in pixels. */
const GAP = 2;

const toCategory = (value: XValue): string => {
  if (!(value instanceof Date)) return String(value);
  // The same text in every time zone, unlike `String(date)`.
  return Number.isNaN(value.getTime()) ? '' : value.toISOString().replace('T00:00:00.000Z', '');
};

/** Like the model of a line chart, always over categories and with zero on the y axis. */
export function createBarModel<Row>(
  { x, yMin = 0, yMax = 0, yTickCount, ...options }: ModelOptions<Row>,
  stacked: boolean,
): ChartModel {
  const [first] = options.data;
  if (first !== undefined && typeof x(first) !== 'string') {
    warn(
      'The x values of a BarChart must be strings. Dates and numbers become categories with the same distance between them, in the order of the data. Format them in `x`, or use a LineChart.',
    );
  }
  const model = createChartModel({ ...options, x: (row) => toCategory(x(row)) });

  // Positive and negative values grow apart, so that one does not hide the other.
  const above = model.xs.map(() => 0);
  const below = model.xs.map(() => 0);
  const spans = model.series.map(({ values }) =>
    values.map((value, column): [number, number] | null => {
      if (value === null) return null;
      if (!stacked) return [0, value];
      const side = value < 0 ? below : above;
      const start = side[column] ?? 0;
      side[column] = start + value;
      return [start, start + value];
    }),
  );

  const totals = model.xs.map((_, column) => {
    const values = model.series.flatMap((series) => series.values[column] ?? []);
    return values.length === 0 ? null : values.reduce((sum, value) => sum + value, 0);
  });
  return {
    ...model,
    spans,
    // One series is its own total.
    ...(stacked && model.series.length > 1 && { totals }),
    y: createYScale(
      spans.flatMap((list) => list.flatMap((span) => span ?? [])),
      {
        min: Math.min(0, yMin),
        max: Math.max(0, yMax),
        ...(yTickCount !== undefined && { tickCount: yTickCount }),
      },
    ),
  };
}

/** CSS lengths, from the start and the top of the plot. */
export interface BarBox {
  start: string;
  top: string;
  width: string;
  height: string;
}

const percent = (fraction: number) => `${Number((fraction * 100).toFixed(3))}%`;

/** Series next to each other in a category. A stack is a single one. */
const lanesOf = ({ totals, series }: ChartModel) => (totals ? 1 : series.length);

/**
 * Where a bar goes. The sizes are CSS, and not numbers, so that the limits in pixels hold at every
 * width without measuring.
 */
export function barBox(model: ChartModel, { series, column }: GridPoint): BarBox {
  const lanes = lanesOf(model);
  const share = BAND_FILL / model.xs.length / lanes;
  const lane = `min(${percent(share)}, ${MAX_BAR}px)`;
  const offset = (lanes === 1 ? 0 : series) - lanes / 2;
  const [from, to] = model.spans?.[series]?.[column] ?? [0, 0];
  const start = percent(1 - model.y.at(from));
  const end = percent(1 - model.y.at(to));
  const size = percent(Math.abs(model.y.at(to) - model.y.at(from)));
  // The gap is on the side of zero, so the other end is exactly at the value.
  const gap = from === 0 ? 0 : GAP;
  const box = {
    start: `calc(${percent(model.positions[column] ?? 0)} + ${offset} * ${lane})`,
    // Narrow bars keep three quarters of their place, so the gap never takes all of it.
    width:
      lanes === 1
        ? lane
        : `min(${MAX_BAR - GAP}px, max(${percent(share)} - ${GAP}px, ${percent(share * 0.75)}))`,
  };
  // Zero is a thin line on the axis, and a missing value is nothing.
  if (to === from) return { ...box, top: `calc(${start} - ${GAP}px)`, height: `${GAP}px` };
  return {
    ...box,
    top: to > from ? end : `calc(${start} + ${gap}px)`,
    // A very small value is still there.
    height: `max(1px, ${size} - ${gap}px)`,
  };
}

/** Whether a point has something to draw. A zero in a stack has no place of its own. */
export function hasBar(model: ChartModel, { series, column }: GridPoint): boolean {
  const span = model.spans?.[series]?.[column];
  return span != null && (span[0] !== span[1] || !model.totals);
}

/** The bar under the pointer, or the closest one in the category. */
export function barAt(
  model: ChartModel,
  column: number,
  { x, y, width }: { x: number; y: number; width: number },
): number {
  const lanes = lanesOf(model);
  if (lanes > 1 || !model.totals) {
    const lane = Math.min((BAND_FILL / model.xs.length / lanes) * width, MAX_BAR);
    const index = Math.floor(((x - (model.positions[column] ?? 0)) * width) / lane + lanes / 2);
    return Math.min(lanes - 1, Math.max(0, index));
  }
  let closest = 0;
  let distance = Number.POSITIVE_INFINITY;
  model.spans?.forEach((spans, series) => {
    const span = spans[column];
    if (!span || !hasBar(model, { series, column })) return;
    const [low, high] = span.map(model.y.at).sort((a, b) => a - b) as [number, number];
    const away = Math.max(low - y, y - high, 0);
    if (away < distance) [closest, distance] = [series, away];
  });
  return closest;
}
