import { describe, expect, it } from 'vitest';
import {
  addDays,
  addMonths,
  firstDayOfWeek,
  formatDate,
  formatRange,
  monthGrid,
  parseISODate,
  startOfWeek,
  toISODate,
} from './date-utils.js';

const d = (year: number, month: number, day: number) => ({ year, month, day });

describe('date-utils', () => {
  it('adds days across months, years and leap days', () => {
    expect(addDays(d(2027, 12, 31), 1)).toEqual(d(2028, 1, 1));
    expect(addDays(d(2028, 2, 28), 1)).toEqual(d(2028, 2, 29));
    expect(addDays(d(2028, 3, 1), -1)).toEqual(d(2028, 2, 29));
  });

  it('is immune to DST transitions', () => {
    // US DST starts 2027-03-14; Brazil historically shifted at midnight, which breaks naive local-time math.
    expect(addDays(d(2027, 3, 13), 1)).toEqual(d(2027, 3, 14));
    expect(addDays(d(2027, 3, 14), 1)).toEqual(d(2027, 3, 15));
  });

  it('adds months clamping the day', () => {
    expect(addMonths(d(2027, 1, 31), 1)).toEqual(d(2027, 2, 28));
    expect(addMonths(d(2028, 1, 31), 1)).toEqual(d(2028, 2, 29));
    expect(addMonths(d(2027, 1, 15), -1)).toEqual(d(2026, 12, 15));
    expect(addMonths(d(2027, 1, 15), 12)).toEqual(d(2028, 1, 15));
  });

  it('round-trips ISO dates and rejects impossible ones', () => {
    expect(toISODate(d(2027, 3, 5))).toBe('2027-03-05');
    expect(parseISODate('2027-03-05')).toEqual(d(2027, 3, 5));
    expect(parseISODate('2027-02-30')).toBeNull();
    expect(parseISODate('03/05/2027')).toBeNull();
  });

  it('builds a 6-week grid starting on the given weekday', () => {
    // 2027-03-01 is a Monday.
    const sundayFirst = monthGrid(d(2027, 3, 1), 0);
    expect(sundayFirst).toHaveLength(6);
    expect(sundayFirst[0]?.[0]).toEqual(d(2027, 2, 28));
    const mondayFirst = monthGrid(d(2027, 3, 1), 1);
    expect(mondayFirst[0]?.[0]).toEqual(d(2027, 3, 1));
    expect(startOfWeek(d(2027, 3, 7), 1)).toEqual(d(2027, 3, 1));
  });

  it('reads the first day of the week from Intl', () => {
    expect(firstDayOfWeek('en-US')).toBe(0);
    expect(firstDayOfWeek('pt-BR')).toBe(0);
    expect(firstDayOfWeek('de-DE')).toBe(1);
  });

  it('formats without time-zone drift', () => {
    expect(formatDate(d(2027, 1, 1), 'en-US', { dateStyle: 'long' })).toBe('January 1, 2027');
    expect(formatDate(d(2027, 1, 1), 'pt-BR', { dateStyle: 'long' })).toBe('1 de janeiro de 2027');
    expect(
      // Intl uses thin/narrow no-break spaces around the dash.
      formatRange({ start: d(2027, 1, 3), end: d(2027, 1, 9) }, 'en-US', {
        dateStyle: 'medium',
      }).replace(/\s/g, ' '),
    ).toBe('Jan 3 – 9, 2027');
  });
});
