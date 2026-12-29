import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { barAt, barBox, createBarModel, hasBar } from './bars.js';
import { moveInGrid } from './navigation.js';
import type { XValue } from './scales.js';

type Row = [XValue, ...(number | null)[]];
const model = (data: Row[], stacked = false, options = {}) =>
  createBarModel(
    {
      data,
      x: (row) => row[0],
      series: Array.from({ length: (data[0]?.length ?? 1) - 1 }, (_, index) => ({
        id: String(index),
        label: '',
        y: (row: Row) => row[index + 1] as number | null,
      })),
      ...options,
    },
    stacked,
  );

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
});

describe('createBarModel', () => {
  it.each([
    [[90, 100], {}, [0, 100]],
    [[-90, -100], {}, [-100, 0]],
    [[90, 100], { yMin: 50 }, [0, 100]],
    [[-90, -100], { yMax: -50 }, [-100, 0]],
    [[90, 100], { yMax: 200 }, [0, 200]],
    [[0, 0], {}, [0, 1]],
  ])('has zero on the axis for %j with %j', ([a = 0, b = 0], options, domain) => {
    expect(
      model(
        [
          ['a', a],
          ['b', b],
        ],
        false,
        options,
      ).y.domain,
    ).toEqual(domain);
  });

  it('stacks positive and negative values apart, and keeps the value of each', () => {
    const stack = model([['a', 10, -5, 20, -3, null]], true);
    expect(stack.spans?.map(([span]) => span)).toEqual([
      [0, 10],
      [0, -5],
      [10, 30],
      [-5, -8],
      null,
    ]);
    expect(stack.series.map(({ values }) => values[0])).toEqual([10, -5, 20, -3, null]);
    expect(stack.totals).toEqual([22]);
    expect(stack.y.domain[1]).toBeGreaterThanOrEqual(30);
    expect(stack.y.domain[0]).toBeLessThanOrEqual(-8);
  });

  it('has a total only when there is something to add up', () => {
    expect(model([['a', 1]], true).totals).toBeUndefined();
    expect(model([['a', 1, 2]]).totals).toBeUndefined();
    expect(
      model(
        [
          ['a', null, null],
          ['b', 1, null],
        ],
        true,
      ).totals,
    ).toEqual([null, 1]);
  });

  it('turns dates and numbers into categories, with a warning', () => {
    const day = new Date('2027-01-31');
    expect(
      model([
        [day, 1],
        [new Date('2027-01-01'), 1],
      ]).xs,
    ).toEqual(['2027-01-31', '2027-01-01']);
    expect(console.warn).toHaveBeenCalledOnce();
    const numbers = model([
      [30, 1],
      [10, 1],
    ]);
    expect(numbers.xs).toEqual(['30', '10']);
    expect(numbers.positions).toEqual([0.25, 0.75]);
    expect(model([[new Date('nope'), 1]]).xs).toEqual(['']);
  });
});

describe('bars', () => {
  it('draws a zero, and nothing for a missing value', () => {
    const grouped = model([['a', 0, null, 5]]);
    const drawn = [0, 1, 2].map((series) => hasBar(grouped, { series, column: 0 }));
    expect(drawn).toEqual([true, false, true]);
    expect(barBox(grouped, { series: 0, column: 0 }).height).toBe('2px');
    // It would cover the segment next to it.
    expect(hasBar(model([['a', 0, 5]], true), { series: 0, column: 0 })).toBe(false);
  });

  it('ends exactly at the value, up and down', () => {
    const stack = model([['a', 50, 50, -50, -50]], true);
    const [a, b, c, d] = [0, 1, 2, 3].map((series) => barBox(stack, { series, column: 0 }));
    expect(stack.y.domain).toEqual([-100, 100]);
    expect(a?.top).toBe('25%');
    expect(b).toMatchObject({ top: '0%', height: 'max(1px, 25% - 2px)' });
    expect(c).toMatchObject({ top: 'calc(50% + 0px)', height: 'max(1px, 25% - 0px)' });
    expect(d).toMatchObject({ top: 'calc(75% + 2px)', height: 'max(1px, 25% - 2px)' });
  });

  it('finds the bar under the pointer', () => {
    // One category in 200 pixels: bars of 40, from 40 to 160.
    const grouped = model([['a', 100, 10, null]]);
    const lane = (x: number) => barAt(grouped, 0, { x: x / 200, y: 0.9, width: 200 });
    expect([0, 41, 79, 81, 119, 121, 200].map(lane)).toEqual([0, 0, 0, 1, 1, 2, 2]);

    const stack = model([['a', 40, 0, 60, null]], true);
    const segment = (y: number) => barAt(stack, 0, { x: 0.5, y, width: 200 });
    expect([0, 0.39, 0.41, 1].map(segment)).toEqual([0, 0, 2, 2]);
  });
});

it('the up arrow goes up in a stack', () => {
  const size = { series: 3, columns: 1, rtl: false, upwards: true };
  expect(moveInGrid({ series: 0, column: 0 }, 'ArrowUp', size)?.series).toBe(1);
  expect(moveInGrid({ series: 1, column: 0 }, 'ArrowDown', size)?.series).toBe(0);
});
