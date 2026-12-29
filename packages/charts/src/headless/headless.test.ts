import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { numberFormatters, xFormatting } from './format.js';
import { createLine, markerColumns } from './line.js';
import { type ChartSeries, createChartModel } from './model.js';
import { moveInGrid } from './navigation.js';
import { createXPositions, createYScale, nearest, timeTicks } from './scales.js';

describe('createYScale', () => {
  it('ends on round numbers', () => {
    const scale = createYScale([13, 87]);
    expect(scale.domain).toEqual([0, 100]);
    expect(scale.at(0)).toBe(0);
    expect(scale.at(100)).toBe(1);
    expect(scale.at(25)).toBe(0.25);
  });

  it.each([
    [[5, 5], 0.5],
    [[-5], 0.5],
    [[0, 0], 0],
  ])('gives %j a range', (values, position) => {
    const scale = createYScale(values);
    expect(scale.at(values[0] ?? 0)).toBe(position);
    expect(scale.ticks.length).toBeGreaterThan(2);
  });

  it('keeps every value inside `min` and `max`', () => {
    const { domain } = createYScale([-20, 120], { min: 0, max: 100 });
    expect(domain[0]).toBeLessThanOrEqual(-20);
    expect(domain[1]).toBeGreaterThanOrEqual(120);
    expect(createYScale([40, 60], { min: 0, max: 100 }).domain).toEqual([0, 100]);
  });

  it('works without values', () => {
    expect(createYScale([]).domain).toEqual([0, 1]);
  });
});

describe('x positions', () => {
  it('puts categories in the middle of equal bands, and numbers in proportion', () => {
    expect(createXPositions(['a', 'b'], 'category')).toEqual([0.25, 0.75]);
    expect(createXPositions([10, 20, 50], 'number')).toEqual([0, 0.25, 1]);
    expect(createXPositions([7], 'number')).toEqual([0.5]);
  });

  it('finds the nearest one', () => {
    const positions = [0, 0.25, 1];
    expect([-1, 0.1, 0.13, 0.6, 0.7, 2].map((at) => nearest(positions, at))).toEqual([
      0, 0, 1, 1, 2, 2,
    ]);
    expect(nearest([0.5], 0.9)).toBe(0);
  });
});

describe('timeTicks', () => {
  const iso = (ticks: number[]) => ticks.map((time) => new Date(time).toISOString());

  it('starts days at midnight in the time zone', () => {
    const ticks = timeTicks(Date.UTC(2027, 0, 1), Date.UTC(2027, 0, 4), 3, 'America/Sao_Paulo');
    expect(iso(ticks)).toEqual([
      '2027-01-01T03:00:00.000Z',
      '2027-01-02T03:00:00.000Z',
      '2027-01-03T03:00:00.000Z',
    ]);
  });

  it('follows daylight saving time', () => {
    // New York moved the clock on March 14, 2027.
    const ticks = timeTicks(
      Date.UTC(2027, 2, 13, 5),
      Date.UTC(2027, 2, 16, 4),
      4,
      'America/New_York',
    );
    expect(iso(ticks)).toEqual([
      '2027-03-13T05:00:00.000Z',
      '2027-03-14T05:00:00.000Z',
      '2027-03-15T04:00:00.000Z',
      '2027-03-16T04:00:00.000Z',
    ]);
  });
});

type Row = { x: Date | number | string; a?: number | null; b?: number | null };
const series: ChartSeries<Row>[] = [
  { id: 'a', label: 'A', y: (row) => row.a },
  { id: 'b', label: 'B', y: (row) => row.b },
];
const model = (data: Row[], list = series) =>
  createChartModel({ data, x: (row) => row.x, series: list });

describe('createChartModel', () => {
  beforeEach(() => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('sorts numbers and dates, and remembers the row of each', () => {
    const {
      xs,
      rows,
      series: list,
    } = model([
      { x: 3, a: 30 },
      { x: 1, a: 10 },
      { x: 2, a: null },
    ]);
    expect(xs).toEqual([1, 2, 3]);
    expect(rows).toEqual([1, 2, 0]);
    expect(list[0]?.values).toEqual([10, null, 30]);
    expect(console.warn).not.toHaveBeenCalled();
  });

  it('keeps the order of categories, and repeated names', () => {
    expect(model([{ x: 'b' }, { x: 'a' }, { x: 'b' }]).xs).toEqual(['b', 'a', 'b']);
  });

  it('is empty when no value is a number', () => {
    expect(model([]).empty).toBe(true);
    expect(model([{ x: 1, a: null, b: Number.NaN }]).empty).toBe(true);
    expect(model([{ x: 1, a: 0 }]).empty).toBe(false);
  });

  it('leaves out rows without a valid x, with a warning', () => {
    const { rows } = model([{ x: new Date('2027-01-01') }, { x: new Date('nope') }]);
    expect(rows).toEqual([0]);
    expect(console.warn).toHaveBeenCalledOnce();
  });

  it('repeats the colors after six, marked as repeated', () => {
    const many = Array.from({ length: 8 }, (_, index) => ({
      id: String(index),
      label: '',
      y: () => 1,
    }));
    const { series: list } = model([{ x: 1 }], many);
    expect(list.map(({ color }) => color)).toEqual([1, 2, 3, 4, 5, 6, 1, 2]);
    expect(list.map(({ repeated }) => repeated).indexOf(true)).toBe(6);
    expect(console.warn).toHaveBeenCalledOnce();
  });
});

describe('createLine', () => {
  const scale = createYScale([0, 10]);

  it('breaks at missing values and reports points no line reaches', () => {
    const { path, isolated } = createLine(
      [0, 0.2, 0.4, 0.6, 0.8, 1],
      [0, 10, null, 5, null, 10],
      scale,
    );
    expect(path).toBe('M0,100L20,0');
    expect(isolated).toEqual([3, 5]);
  });

  it('spaces the markers', () => {
    expect(markerColumns([0, 0.1, 0.2, 0.3, 1], 100, 20)).toEqual([0, 2, 4]);
  });
});

describe('moveInGrid', () => {
  const size = { series: 2, columns: 30, rtl: false };
  const from = { series: 0, column: 10 };

  it.each([
    ['ArrowRight', { series: 0, column: 11 }],
    ['ArrowLeft', { series: 0, column: 9 }],
    ['ArrowDown', { series: 1, column: 10 }],
    ['ArrowUp', { series: 0, column: 10 }],
    ['PageDown', { series: 0, column: 13 }],
    ['PageUp', { series: 0, column: 7 }],
    ['Home', { series: 0, column: 0 }],
    ['End', { series: 0, column: 29 }],
    ['a', null],
  ])('%s', (key, to) => {
    expect(moveInGrid(from, key, size)).toEqual(to);
  });

  it('follows the direction of the axis and stops at the edges', () => {
    expect(moveInGrid(from, 'ArrowRight', { ...size, rtl: true })?.column).toBe(9);
    expect(moveInGrid({ series: 0, column: 29 }, 'ArrowRight', size)?.column).toBe(29);
  });
});

describe('formats', () => {
  const axis = (values: number[], format?: Intl.NumberFormatOptions, locale = 'en-US') => {
    const { ticks, step, domain } = createYScale(values);
    return ticks.map(numberFormatters(format, locale, { step, max: domain[1] }).axis);
  };

  it.each([
    [[0, 1000], undefined, ['0', '200', '400', '600', '800', '1,000']],
    [[0, 12_000], undefined, ['0', '2K', '4K', '6K', '8K', '10K', '12K']],
    [[10_000, 12_000], undefined, ['10K', '10.5K', '11K', '11.5K', '12K']],
    [
      [1_000_000, 1_000_004],
      undefined,
      ['1,000,000', '1,000,001', '1,000,002', '1,000,003', '1,000,004'],
    ],
    [[0, 0.0004], undefined, ['0', '0.0001', '0.0002', '0.0003', '0.0004']],
    [[0, 0.4], { style: 'percent' }, ['0%', '10%', '20%', '30%', '40%']],
    [[0, 0.02], { style: 'percent' }, ['0%', '0.5%', '1%', '1.5%', '2%']],
    [[0, 80], { style: 'currency', currency: 'USD' }, ['$0', '$20', '$40', '$60', '$80']],
  ] as const)('%j with %j', (values, format, labels) => {
    expect(axis([...values], format)).toEqual(labels);
  });

  it('does not round a small value to zero', () => {
    const { value } = numberFormatters(undefined, 'en-US', { step: 0.0001, max: 0.0004 });
    expect(value(0.000123)).toBe('0.000123');
  });

  const dates = (...list: string[]) =>
    xFormatting(model(list.map((x) => ({ x: new Date(x), a: 1 }))), undefined, 'en-US', 'UTC');
  const labels = (formatting: ReturnType<typeof dates>, width = 600) =>
    formatting.ticks(width).map(({ label }) => label);

  it('names the parts of the date that change', () => {
    expect(labels(dates('2026-01-01', '2026-06-01')).slice(0, 2)).toEqual(['Jan', 'Feb']);
    expect(labels(dates('2026-10-01', '2027-03-01'))[0]).toBe('Oct 2026');
    expect(labels(dates('2020-01-01', '2026-01-01'))[0]).toBe('2020');
    expect(labels(dates('2026-01-01', '2026-01-05'))[0]).toBe('Jan 1');
    expect(labels(dates('2026-01-01T08:00Z', '2026-01-01T12:00Z'))[0]).toMatch(/^8:00\sAM$/);
  });

  it('shows the time of a value only when there is one', () => {
    expect(dates('2026-01-01', '2026-01-02').value(1)).toBe('Jan 2, 2026');
    expect(dates('2026-01-01', '2026-01-02T15:30Z').value(1)).toMatch(/^Jan 2, 2026, 3:30\sPM$/);
  });

  it('drops labels that do not fit', () => {
    const names = Array.from({ length: 12 }, (_, index) => ({ x: `Category ${index}`, a: 1 }));
    const { ticks } = xFormatting(model(names), undefined, 'en-US', 'UTC');
    expect(ticks(2000)).toHaveLength(12);
    expect(ticks(400).length).toBeLessThan(6);
    expect(ticks(20)).toHaveLength(1);
  });

  // Thousands of combinations: about a second on a laptop, and more than the default 5 s in CI.
  describe('options of `Intl`', { timeout: 30_000 }, () => {
    const digits = [undefined, 0, 1, 2, 3, 20];
    const styles: Intl.NumberFormatOptions[] = [
      {},
      { style: 'percent' },
      { style: 'currency', currency: 'USD' },
      { style: 'currency', currency: 'JPY' },
      { style: 'unit', unit: 'celsius' },
      { notation: 'compact' },
      { notation: 'scientific' },
      { maximumSignificantDigits: 3 },
      { minimumSignificantDigits: 2 },
      { minimumSignificantDigits: 2, maximumSignificantDigits: 4 },
      { maximumSignificantDigits: 2, roundingPriority: 'morePrecision' },
      { maximumSignificantDigits: 2, roundingPriority: 'lessPrecision' },
      { roundingIncrement: 5 },
      { trailingZeroDisplay: 'stripIfInteger' },
    ];
    const isValid = (options: Intl.NumberFormatOptions) => {
      try {
        new Intl.NumberFormat('en-US', options);
        return true;
      } catch {
        return false;
      }
    };
    /** With each minimum and maximum, also given as `undefined`, and without them. */
    const valid = styles
      .flatMap((style) => [
        style,
        ...digits.flatMap((minimumFractionDigits) => [
          { ...style, minimumFractionDigits },
          { ...style, maximumFractionDigits: minimumFractionDigits },
          ...digits.map((maximumFractionDigits) => ({
            ...style,
            minimumFractionDigits,
            maximumFractionDigits,
          })),
        ]),
      ])
      .filter(isValid) as Intl.NumberFormatOptions[];
    const ranges = [
      [10, 90],
      [0, 0.0004],
      [0, 1],
      [0, 40_000],
      [1_000_000, 1_000_004],
      [-5_000_000, 3],
      [7, 7],
    ];

    it('never throw on the y axis when they are valid', () => {
      expect(valid.length).toBeGreaterThan(300);
      for (const options of valid) {
        for (const range of ranges) {
          expect(() => axis(range, options), JSON.stringify({ options, range })).not.toThrow();
        }
      }
    });

    it('never throw on a number x axis when they are valid', () => {
      for (const options of valid) {
        for (const range of ranges) {
          const rows = range.map((x) => ({ x, a: 1 }));
          const format = () => {
            const { ticks, value } = xFormatting(model(rows), options, 'en-US', 'UTC');
            return [ticks(300), value(0)];
          };
          expect(format, JSON.stringify({ options, range })).not.toThrow();
        }
      }
    });

    it('never throw on a time axis when they are valid', () => {
      const rows = ['2026-01-01', '2026-01-03T10:30Z'].map((x) => ({ x: new Date(x), a: 1 }));
      const options: Intl.DateTimeFormatOptions[] = [
        { dateStyle: 'full' },
        { timeStyle: 'long' },
        { dateStyle: 'short', timeStyle: 'short' },
        { month: 'long' },
        { hour: 'numeric', fractionalSecondDigits: 2, second: 'numeric' },
        { weekday: 'short', timeZone: 'Asia/Tokyo' },
        { dayPeriod: 'long', hour: 'numeric', hour12: true },
        { timeZoneName: 'short' },
      ];
      for (const option of options) {
        const { ticks, value } = xFormatting(model(rows), option, 'en-US', 'UTC');
        expect(ticks(300)[0]?.label, JSON.stringify(option)).toBeTruthy();
        expect(value(0)).toBeTruthy();
      }
    });

    it('keep the digits that were asked for', () => {
      const twoDigits = { minimumFractionDigits: 2 };
      expect(axis([10, 30], twoDigits)[0]).toBe('10.00');
      expect(axis([0, 40_000], twoDigits)[1]).toBe('10.00K');
      expect(axis([0, 40_000], { minimumFractionDigits: 3 })[1]).toBe('10.000K');
      expect(axis([10, 30], { maximumFractionDigits: 1 })[0]).toBe('10');
      expect(axis([0, 0.4], { style: 'percent', minimumFractionDigits: 1 })[1]).toBe('10.0%');
    });
  });

  it('gives each long name a part of the axis when no two fit', () => {
    const names = ['A long name with many words '.repeat(3), 'Without'.repeat(12)];
    const { ticks } = xFormatting(
      model(names.map((x) => ({ x, a: 1 }))),
      undefined,
      'en-US',
      'UTC',
    );
    expect(ticks(260).map(({ align, maxSize }) => ({ align, maxSize }))).toEqual([
      { align: 'center', maxSize: 'min(50% - 12px, 50% + 32px)' },
      { align: 'center', maxSize: 'min(50% - 12px, 50% + 32px)' },
    ]);
    expect(ticks(100)).toHaveLength(1);
  });

  it('does not let one long name cover the next one', () => {
    const names = ['A long name with many words '.repeat(3), 'B', 'C', 'D', 'E'];
    const { ticks } = xFormatting(
      model(names.map((x) => ({ x, a: 1 }))),
      undefined,
      'en-US',
      'UTC',
    );
    for (let width = 200; width <= 1000; width += 20) {
      const shown = ticks(width);
      const [first, second] = shown;
      expect(shown.length).toBeGreaterThan(1);
      // Cut to its part of the axis, or with all of its room before the next one.
      if (first?.maxSize.startsWith('min(')) continue;
      const start = (first?.position ?? 0) * width - (first?.align === 'center' ? 7 * 42 : 0);
      expect(start + 7 * 84, `${width}px`).toBeLessThanOrEqual((second?.position ?? 0) * width);
    }
  });

  it('shows fewer labels when the text is larger', () => {
    const { ticks } = dates('2026-01-01', '2026-12-01');
    expect(ticks(500, 24).length).toBeLessThan(ticks(500, 12).length);
  });
});
