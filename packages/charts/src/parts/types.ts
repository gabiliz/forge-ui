import type { ChartModel } from '../headless/model.js';
import type { GridPoint } from '../headless/navigation.js';

export interface ChartPointLabel {
  series: string;
  x: string;
  /** Formatted, or the `missing` label. */
  y: string;
  /** Position along the x axis, from 1. */
  position: number;
  count: number;
  /** False when the chart has a single series, whose name would only repeat the caption. */
  showSeries: boolean;
}

export interface ChartLabels {
  /** What a screen reader calls the plot. */
  chart?: string;
  /** What a screen reader calls each point. */
  dataPoint?: string;
  /** How to use the plot, read after its name. */
  instructions?: string;
  /** What a screen reader says for each point. */
  point?: (point: ChartPointLabel) => string;
  /** Replaces a value that does not exist. */
  missing?: string;
  /** Shown instead of the chart when there is nothing to draw. */
  empty?: string;
  /** The button that shows the data table. */
  table?: string;
  /** Header of the first column of the table, when there is no `xLabel`. */
  date?: string;
  number?: string;
  category?: string;
}

export const DEFAULT_LABELS: Required<ChartLabels> = {
  chart: 'chart',
  dataPoint: 'data point',
  instructions:
    'Left and right arrow keys move along the chart, up and down arrow keys change the series.',
  point: ({ series, x, y, position, count, showSeries }) =>
    [x, ...(showSeries ? [series] : []), y, `${position} of ${count}`].join(', '),
  missing: 'No data',
  empty: 'No data to show',
  table: 'Data table',
  date: 'Date',
  number: 'Value',
  category: 'Category',
};

/** What the parts of a chart need to draw it. */
export interface ChartView {
  model: ChartModel;
  /** Width of the plot, in pixels. A guess on the server. */
  width: number;
  active: GridPoint | null;
  formatX: (column: number) => string;
  formatY: (value: number) => string;
  labels: Required<ChartLabels>;
}
