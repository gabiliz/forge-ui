'use client';

import type { FormatContext } from '../../headless/format.js';
import { GROUPED_BARS, STACKED_BARS } from '../../parts/bar-marks.js';
import { CartesianChart, type CartesianChartProps } from '../../parts/cartesian-chart.js';

export interface BarChartProps<Row>
  extends Omit<CartesianChartProps<Row, string>, 'xFormat' | 'timeZone'> {
  /** The category of a row. The bars keep the order of the data. */
  x: (row: Row) => string;
  /** Puts the series on top of each other, for parts of a whole. The default is side by side. */
  stacked?: boolean;
  /** Changes how a category is written. */
  xFormat?: (value: string, context: FormatContext) => string;
}

/**
 * Vertical bars over categories, one per series, side by side or stacked. The y axis always has zero,
 * because the length of a bar is its value.
 *
 * There is no WAI-ARIA APG pattern for charts. It works like `LineChart`: one tab stop with
 * `role="application"`, arrow keys that move the focus between bars, as in the APG grid pattern
 * (https://www.w3.org/WAI/ARIA/apg/patterns/grid/), and a data table.
 */
export function BarChart<Row>({ stacked = false, labels, ...props }: BarChartProps<Row>) {
  return (
    <CartesianChart
      {...props}
      labels={{ ...labels, chart: labels?.chart ?? 'bar chart' }}
      kind={stacked ? STACKED_BARS : GROUPED_BARS}
    />
  );
}
