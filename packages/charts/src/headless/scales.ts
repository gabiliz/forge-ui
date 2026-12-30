import { scaleLinear, scaleUtc } from 'd3-scale';

/**
 * Scales turn values into fractions of the plot, from 0 to 1, and not into pixels. The browser places
 * the marks with percentages, so a chart rendered on the server is right at every width.
 */

export type XValue = string | number | Date;
export type XKind = 'category' | 'time' | 'number';

export interface YScale {
  /** The values at the bottom and at the top of the plot. */
  domain: [number, number];
  ticks: number[];
  /** Distance between two ticks. */
  step: number;
  /** 0 is the bottom of the plot and 1 the top. */
  at: (value: number) => number;
}

export interface YScaleOptions {
  /** The scale starts here or lower. */
  min?: number | undefined;
  /** The scale ends here or higher. */
  max?: number | undefined;
  tickCount?: number;
}

/** A linear scale around all the values, with round numbers at both ends. */
export function createYScale(
  values: readonly number[],
  { min, max, tickCount = 5 }: YScaleOptions = {},
): YScale {
  let low = min ?? Number.POSITIVE_INFINITY;
  let high = max ?? Number.NEGATIVE_INFINITY;
  // Not Math.min(...values), which fails with a very long list.
  for (const value of values) {
    low = Math.min(low, value);
    high = Math.max(high, value);
  }
  if (low > high) [low, high] = [0, 1];
  // A flat line has no range. Zero gives it one, and puts the line in the middle of the plot.
  if (low === high) [low, high] = low === 0 ? [0, 1] : [Math.min(0, 2 * low), Math.max(0, 2 * low)];

  const scale = scaleLinear().domain([low, high]).nice(tickCount);
  const [start = 0, end = 1] = scale.domain();
  const ticks = scale.ticks(tickCount);
  const [first = start, second = end] = ticks;
  return {
    domain: [start, end],
    ticks,
    step: second - first,
    at: (value) => (value - start) / (end - start),
  };
}

/** Where each value goes along the x axis. Numbers must be in ascending order. */
export function createXPositions(values: readonly (string | number)[], kind: XKind): number[] {
  // The middle of its band, which leaves room for a label, and for a bar.
  if (kind === 'category') return values.map((_, index) => (index + 0.5) / values.length);
  const first = Number(values[0]);
  const range = Number(values.at(-1)) - first;
  return values.map((value) => (range === 0 ? 0.5 : (Number(value) - first) / range));
}

/** Index of the position closest to a fraction. */
export function nearest(positions: readonly number[], fraction: number): number {
  let low = 0;
  let high = positions.length - 1;
  while (low < high) {
    const middle = (low + high) >> 1;
    if ((positions[middle] ?? 0) < fraction) low = middle + 1;
    else high = middle;
  }
  const before = positions[low - 1];
  const after = positions[low] ?? 0;
  return before !== undefined && fraction - before < after - fraction ? low - 1 : low;
}

/** Milliseconds to add to a moment to read the clock of a time zone with the UTC methods. */
function zoneOffset(time: number, timeZone: string): number {
  const parts: Record<string, number> = {};
  for (const { type, value } of new Intl.DateTimeFormat('en-US', {
    timeZone,
    calendar: 'gregory',
    numberingSystem: 'latn',
    hourCycle: 'h23',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
  }).formatToParts(time)) {
    parts[type] = Number(value);
  }
  const { year = 0, month = 1, day = 1, hour = 0, minute = 0, second = 0 } = parts;
  return Date.UTC(year, month - 1, day, hour, minute, second) - Math.floor(time / 1000) * 1000;
}

/** Round moments between two times: midnights, first days of a month and so on, in a time zone. */
export function timeTicks(start: number, end: number, count: number, timeZone: string): number[] {
  const utc = timeZone === 'UTC';
  const shift = (time: number) => (utc ? time : time + zoneOffset(time, timeZone));
  return scaleUtc()
    .domain([shift(start), shift(end)])
    .ticks(count)
    .map((date) => {
      const wall = date.getTime();
      if (utc) return wall;
      // The offset at that moment, which daylight saving time can make different from the one at `wall`.
      const guess = wall - zoneOffset(wall, timeZone);
      return wall - zoneOffset(guess, timeZone);
    })
    .filter((time) => time >= start && time <= end);
}

export const numberTicks = (start: number, end: number, count: number): number[] =>
  start === end ? [start] : scaleLinear().domain([start, end]).ticks(count);
