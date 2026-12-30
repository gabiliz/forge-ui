import type { ComponentType, CSSProperties } from 'react';
import type { ChartModel, ModelOptions, ModelSeries } from '../headless/model.js';
import type { GridPoint } from '../headless/navigation.js';
import type { SeriesAt } from '../headless/use-chart-point.js';

export interface ChartPointLabel {
  series: string;
  x: string;
  /** Formatted, or the `missing` label. */
  y: string;
  /** The sum of the series at this x, only when they are stacked. */
  total?: string;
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
  /** Names the sum of stacked series, in the tooltip and in the table. */
  total?: string;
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
  point: ({ series, x, y, total, position, count, showSeries }) =>
    [
      x,
      ...(showSeries ? [series] : []),
      y,
      ...(total ? [`total ${total}`] : []),
      `${position} of ${count}`,
    ].join(', '),
  missing: 'No data',
  total: 'Total',
  empty: 'No data to show',
  table: 'Data table',
  date: 'Date',
  number: 'Value',
  category: 'Category',
};

/** What the parts of a chart need to draw it. */
export interface ChartView {
  /** Unique in the page. */
  id: string;
  kind: ChartKind;
  model: ChartModel;
  /** Width of the plot, in pixels. A guess on the server. */
  width: number;
  active: GridPoint | null;
  formatX: (column: number) => string;
  formatY: (value: number) => string;
  labels: Required<ChartLabels>;
}

/** What makes a chart a line or a bar chart. The rest is the same. */
export interface ChartKind {
  createModel: <Row>(options: ModelOptions<Row>) => ChartModel;
  /** Draws the data inside the plot. */
  Marks: ComponentType<{ view: ChartView }>;
  /** Shows how a series looks, in the legend and in the tooltip. */
  Swatch: ComponentType<{ series: ModelSeries; chartId: string }>;
  seriesAt: SeriesAt;
  /** The element that takes the focus, placed over a point. */
  cursor: (model: ChartModel, point: GridPoint) => { className?: string; style: CSSProperties };
}
