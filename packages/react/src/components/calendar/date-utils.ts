/**
 * A calendar day with no time and no time zone. `month` is 1-12.
 *
 * Arithmetic goes through UTC timestamps, so DST transitions and the host time zone can never
 * shift a day. Formatting uses `timeZone: 'UTC'` for the same reason.
 */
export interface CalendarDate {
  year: number;
  month: number;
  day: number;
}

export interface DateRange {
  start: CalendarDate;
  end: CalendarDate;
}

const DAY_MS = 86_400_000;

const toUTC = ({ year, month, day }: CalendarDate) => Date.UTC(year, month - 1, day);

function fromUTC(ms: number): CalendarDate {
  const date = new Date(ms);
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, day: date.getUTCDate() };
}

export const daysInMonth = (year: number, month: number) =>
  new Date(Date.UTC(year, month, 0)).getUTCDate();

export const addDays = (date: CalendarDate, days: number) => fromUTC(toUTC(date) + days * DAY_MS);

/** Adds months, clamping the day (Jan 31 + 1 month = Feb 28/29). */
export function addMonths(date: CalendarDate, months: number): CalendarDate {
  const total = date.year * 12 + (date.month - 1) + months;
  const year = Math.floor(total / 12);
  const month = total - year * 12 + 1;
  return { year, month, day: Math.min(date.day, daysInMonth(year, month)) };
}

export const compare = (a: CalendarDate, b: CalendarDate) => toUTC(a) - toUTC(b);
export const isSameDay = (a: CalendarDate | null | undefined, b: CalendarDate | null | undefined) =>
  !!a && !!b && compare(a, b) === 0;
export const isSameMonth = (a: CalendarDate, b: CalendarDate) =>
  a.year === b.year && a.month === b.month;

/** 0 = Sunday … 6 = Saturday. */
export const dayOfWeek = (date: CalendarDate) => new Date(toUTC(date)).getUTCDay();

export const startOfWeek = (date: CalendarDate, firstDay: number) =>
  addDays(date, -((dayOfWeek(date) - firstDay + 7) % 7));

export const endOfWeek = (date: CalendarDate, firstDay: number) =>
  addDays(startOfWeek(date, firstDay), 6);

export function clamp(date: CalendarDate, min?: CalendarDate, max?: CalendarDate): CalendarDate {
  if (min && compare(date, min) < 0) return min;
  if (max && compare(date, max) > 0) return max;
  return date;
}

export function today(): CalendarDate {
  const now = new Date();
  return { year: now.getFullYear(), month: now.getMonth() + 1, day: now.getDate() };
}

export const toISODate = ({ year, month, day }: CalendarDate) =>
  `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

/** Parses `YYYY-MM-DD`. Returns null for malformed or impossible dates (2027-02-30). */
export function parseISODate(text: string): CalendarDate | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (!match) return null;
  const [year, month, day] = match.slice(1).map(Number) as [number, number, number];
  if (month < 1 || month > 12 || day < 1 || day > daysInMonth(year, month)) return null;
  return { year, month, day };
}

/** The 6×7 grid of days shown for `month`, starting on `firstDay`. */
export function monthGrid(month: CalendarDate, firstDay: number): CalendarDate[][] {
  let cursor = startOfWeek({ ...month, day: 1 }, firstDay);
  return Array.from({ length: 6 }, () =>
    Array.from({ length: 7 }, () => {
      const day = cursor;
      cursor = addDays(cursor, 1);
      return day;
    }),
  );
}

export function formatDate(
  date: CalendarDate,
  locale: string | undefined,
  options: Intl.DateTimeFormatOptions,
): string {
  return new Intl.DateTimeFormat(locale, { ...options, timeZone: 'UTC' }).format(toUTC(date));
}

/** The number of each year as the title of a month shows it. Some locales count from another year. */
export function formatYears(
  years: number[],
  month: number,
  locale: string | undefined,
): { year: number; label: string }[] {
  const formatter = new Intl.DateTimeFormat(locale, { year: 'numeric', timeZone: 'UTC' });
  return years.map((year) => ({ year, label: formatter.format(toUTC({ year, month, day: 1 })) }));
}

export function formatRange(
  range: DateRange,
  locale: string | undefined,
  options: Intl.DateTimeFormatOptions,
): string {
  return new Intl.DateTimeFormat(locale, { ...options, timeZone: 'UTC' }).formatRange(
    toUTC(range.start),
    toUTC(range.end),
  );
}

type WeekInfoLocale = Intl.Locale & {
  getWeekInfo?: () => { firstDay: number };
  weekInfo?: { firstDay: number };
};

/** First day of the week for a locale (0 = Sunday). Falls back to Sunday where `Intl.Locale` week info is unsupported. */
export function firstDayOfWeek(locale: string | undefined): number {
  try {
    const intlLocale = new Intl.Locale(
      locale ?? new Intl.DateTimeFormat().resolvedOptions().locale,
    ) as WeekInfoLocale;
    const info = intlLocale.getWeekInfo?.() ?? intlLocale.weekInfo;
    return info ? info.firstDay % 7 : 0;
  } catch {
    return 0;
  }
}
