/** A place in the grid of points: one row per series and one column per x value. */
export interface GridPoint {
  series: number;
  column: number;
}

export interface GridSize {
  series: number;
  columns: number;
  /** The x axis runs from right to left. */
  rtl: boolean;
}

const clamp = (value: number, count: number) => Math.min(count - 1, Math.max(0, value));

/**
 * Where a key leads from a point, or null for keys that do nothing here. It stops at the edges.
 * Points without a value are part of the grid, so that people who do not see the gap learn about it.
 */
export function moveInGrid(point: GridPoint, key: string, size: GridSize): GridPoint | null {
  const along = (columns: number) => ({
    ...point,
    column: clamp(point.column + columns, size.columns),
  });
  const across = (series: number) => ({
    ...point,
    series: clamp(point.series + series, size.series),
  });
  const page = Math.max(1, Math.round(size.columns / 10));
  switch (key) {
    case 'ArrowRight':
      return along(size.rtl ? -1 : 1);
    case 'ArrowLeft':
      return along(size.rtl ? 1 : -1);
    case 'ArrowDown':
      return across(1);
    case 'ArrowUp':
      return across(-1);
    case 'PageDown':
      return along(page);
    case 'PageUp':
      return along(-page);
    case 'Home':
      return { ...point, column: 0 };
    case 'End':
      return { ...point, column: size.columns - 1 };
    default:
      return null;
  }
}
