export type PageItem = number | 'start-gap' | 'end-gap';

/**
 * Pages to show: the first, the last and `siblings` on each side of the current one. The number of
 * items stays the same on every page, so the buttons do not move under the pointer.
 */
export function getPageItems(page: number, count: number, siblings: number): PageItem[] {
  const range = (from: number, to: number) =>
    Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => from + i);
  if (count <= siblings * 2 + 5) return range(1, count);

  const start = Math.max(Math.min(page - siblings, count - siblings * 2 - 2), 3);
  const end = Math.min(Math.max(page + siblings, siblings * 2 + 3), count - 2);
  return [
    1,
    // A gap that would hide a single page shows that page instead.
    start > 3 ? 'start-gap' : 2,
    ...range(start, end),
    end < count - 2 ? 'end-gap' : count - 1,
    count,
  ];
}
