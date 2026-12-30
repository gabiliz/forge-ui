import type { ChartModel } from './model.js';
import type { YScale } from './scales.js';

const round = (value: number) => Number((value * 100).toFixed(3));

export interface LineShape {
  /** SVG path data, in a box of 100 by 100. */
  path: string;
  /** Columns with a gap on both sides. No line reaches them, so they always need a marker. */
  isolated: number[];
}

/** Straight lines between the values. A null ends the line, and the next value starts another. */
export function createLine(
  positions: readonly number[],
  values: readonly (number | null)[],
  y: Pick<YScale, 'at'>,
): LineShape {
  const isolated: number[] = [];
  let path = '';
  values.forEach((value, column) => {
    if (value === null) return;
    const starts = (values[column - 1] ?? null) === null;
    if (starts && (values[column + 1] ?? null) === null) {
      isolated.push(column);
      return;
    }
    path += `${starts ? 'M' : 'L'}${round(positions[column] ?? 0)},${round(1 - y.at(value))}`;
  });
  return { path, isolated };
}

/**
 * The columns that get a marker when there is no room for all of them. The markers still show which
 * line is which, and the line shows the values in between.
 */
export function markerColumns(positions: readonly number[], width: number, gap: number): number[] {
  const columns: number[] = [];
  let last = Number.NEGATIVE_INFINITY;
  positions.forEach((position, column) => {
    if ((position - last) * width < gap) return;
    columns.push(column);
    last = position;
  });
  return columns;
}

/** The series whose value in a column is closest to a height, from 0 to 1. */
export function nearestSeries({ series, y }: ChartModel, column: number, height: number): number {
  let closest = 0;
  let distance = Number.POSITIVE_INFINITY;
  series.forEach(({ values }, index) => {
    const value = values[column] ?? null;
    const away = value === null ? distance : Math.abs(y.at(value) - height);
    if (away < distance) [closest, distance] = [index, away];
  });
  return closest;
}
