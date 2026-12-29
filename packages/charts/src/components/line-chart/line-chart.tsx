'use client';

import type { XValue } from '../../headless/scales.js';
import { CartesianChart, type CartesianChartProps } from '../../parts/cartesian-chart.js';
import { LineMarks } from '../../parts/line-marks.js';

export type LineChartProps<Row, X extends XValue = XValue> = CartesianChartProps<Row, X>;

/**
 * One or more lines over time, numbers or categories.
 *
 * There is no WAI-ARIA APG pattern for charts. The plot is one tab stop with `role="application"`,
 * and the arrow keys move the focus between points, as in the APG grid pattern
 * (https://www.w3.org/WAI/ARIA/apg/patterns/grid/). The tooltip shows for pointer, touch and keyboard
 * and follows WCAG 1.4.13. A button under the chart opens the same data as a table.
 */
export function LineChart<Row, X extends XValue = XValue>({
  labels,
  ...props
}: LineChartProps<Row, X>) {
  return (
    <CartesianChart
      {...props}
      labels={{ ...labels, chart: labels?.chart ?? 'line chart' }}
      marks={LineMarks}
    />
  );
}
