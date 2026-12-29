'use client';

import { useControllableState } from '@gabiliz/forge-hooks';
import { type KeyboardEvent, useEffect, useId, useMemo, useRef, useState } from 'react';
import { useHydrated, useLocale } from '../../primitives/use-environment.js';
import { VisuallyHidden } from '../../primitives/visually-hidden.js';
import { Button } from '../button/button.js';
import styles from './calendar.module.css';
import {
  addDays,
  addMonths,
  type CalendarDate,
  clamp,
  compare,
  type DateRange,
  endOfWeek,
  formatDate,
  formatYears,
  isSameDay,
  isSameMonth,
  firstDayOfWeek as localeFirstDay,
  monthGrid,
  startOfWeek,
  today,
  toISODate,
} from './date-utils.js';

export interface CalendarLabels {
  previousMonth?: string;
  nextMonth?: string;
  /** Name of the control that jumps to another year. */
  year?: string;
  /** RangeCalendar: announced after the start is chosen, with its full date. */
  startSelected?: (date: string) => string;
}

export interface CalendarBaseProps {
  /** BCP 47 locale for month/weekday names and the first day of the week. Defaults to the runtime locale. */
  locale?: string;
  min?: CalendarDate;
  max?: CalendarDate;
  isDateUnavailable?: (date: CalendarDate) => boolean;
  /** Overrides the locale's first day of the week (0 = Sunday). */
  firstDayOfWeek?: number;
  /** Move focus to the focused day on mount (used by the pickers). */
  autoFocus?: boolean;
  /** Replaces the English text that screen readers announce. */
  labels?: CalendarLabels;
  className?: string;
}

export interface CalendarProps extends CalendarBaseProps {
  value?: CalendarDate | null;
  defaultValue?: CalendarDate | null;
  onChange?: (date: CalendarDate | null) => void;
}

export interface RangeCalendarProps extends CalendarBaseProps {
  value?: DateRange | null;
  defaultValue?: DateRange | null;
  onChange?: (range: DateRange | null) => void;
}

interface GridProps extends CalendarBaseProps {
  /** Day that receives focus when the grid is first shown. Defaults to today. */
  initialFocus: CalendarDate | undefined;
  isSelected: (date: CalendarDate) => boolean;
  rangeEdge?: (date: CalendarDate) => 'start' | 'end' | 'middle' | null;
  onSelect: (date: CalendarDate) => void;
  /** Focus or pointer moved to a day (drives the range preview). */
  onDayHover?: (date: CalendarDate) => void;
  /** Range only: the chosen start while the end is missing, otherwise null. */
  pendingStart?: CalendarDate | null;
}

interface MonthGridProps extends GridProps {
  initialFocus: CalendarDate;
  now: CalendarDate | null;
  concealed: boolean;
}

/** Years on each side of the current one when there is no `min` or `max`. Enough for a birth date. */
const YEARS_AROUND = 100;

/**
 * Month grid with roving focus. WAI-ARIA APG pattern: Date Picker Dialog, grid part
 * (https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/examples/datepicker-dialog/).
 * Like the APG example it is a `<table role="grid">` whose cells hold the focusable day buttons,
 * which is why two Biome a11y rules are turned off for this file in biome.json.
 *
 * Arrows move by day/week (mirrored in RTL), Home/End go to the start/end of the week,
 * PageUp/PageDown change the month and Shift+PageUp/PageDown the year. The title is also a native
 * `<select>` of years: it reaches a distant year in two taps, and the browser provides the keyboard,
 * typing to search and the touch picker.
 */
function MonthGrid({
  locale,
  min,
  max,
  isDateUnavailable,
  firstDayOfWeek,
  autoFocus,
  labels,
  className,
  initialFocus,
  now,
  concealed,
  isSelected,
  rangeEdge,
  onSelect,
  onDayHover,
  pendingStart,
}: MonthGridProps) {
  const titleId = useId();
  const gridRef = useRef<HTMLTableElement>(null);
  const [focused, setFocused] = useState(() => clamp(initialFocus, min, max));
  const [shouldFocus, setShouldFocus] = useState(Boolean(autoFocus));
  const firstDay = firstDayOfWeek ?? localeFirstDay(locale);

  const weeks = useMemo(() => monthGrid(focused, firstDay), [focused, firstDay]);
  const dayFormatter = useMemo(
    () => new Intl.NumberFormat(locale, { useGrouping: false }),
    [locale],
  );
  const weekdays = useMemo(
    () =>
      (weeks[0] ?? []).map((date) => ({
        short: formatDate(date, locale, { weekday: 'short' }),
        long: formatDate(date, locale, { weekday: 'long' }),
      })),
    [weeks, locale],
  );

  const firstYear = min?.year ?? Math.max(1, focused.year - YEARS_AROUND);
  const lastYear = max?.year ?? focused.year + YEARS_AROUND;
  // Rendered once per range, because most updates only move the focus by a day.
  const yearOptions = useMemo(() => {
    const years = Array.from({ length: lastYear - firstYear + 1 }, (_, i) => firstYear + i);
    return formatYears(years, focused.month, locale).map(({ year, label }) => (
      <option key={year} value={year}>
        {label}
      </option>
    ));
  }, [firstYear, lastYear, focused.month, locale]);

  useEffect(() => {
    if (!shouldFocus) return;
    gridRef.current?.querySelector<HTMLElement>(`[data-date="${toISODate(focused)}"]`)?.focus();
    setShouldFocus(false);
  }, [focused, shouldFocus]);

  const isDisabled = (date: CalendarDate) =>
    (min !== undefined && compare(date, min) < 0) ||
    (max !== undefined && compare(date, max) > 0) ||
    (isDateUnavailable?.(date) ?? false);

  const moveFocus = (date: CalendarDate, focusDom = true) => {
    const next = clamp(date, min, max);
    setFocused(next);
    setShouldFocus(focusDom);
    onDayHover?.(next);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTableElement>) => {
    const rtl = getComputedStyle(event.currentTarget).direction === 'rtl';
    const horizontal = rtl ? -1 : 1;
    const targets: Record<string, () => CalendarDate> = {
      ArrowRight: () => addDays(focused, horizontal),
      ArrowLeft: () => addDays(focused, -horizontal),
      ArrowDown: () => addDays(focused, 7),
      ArrowUp: () => addDays(focused, -7),
      Home: () => startOfWeek(focused, firstDay),
      End: () => endOfWeek(focused, firstDay),
      PageUp: () => addMonths(focused, event.shiftKey ? -12 : -1),
      PageDown: () => addMonths(focused, event.shiftKey ? 12 : 1),
    };
    const target = targets[event.key];
    if (!target) return;
    event.preventDefault();
    moveFocus(target());
  };

  const atMin = min !== undefined && compare({ ...focused, day: 1 }, { ...min, day: 1 }) <= 0;
  const atMax = max !== undefined && compare({ ...focused, day: 1 }, { ...max, day: 1 }) >= 0;
  const title = formatDate(focused, locale, { month: 'long', year: 'numeric' });

  return (
    <div
      className={className ? `${styles.calendar} ${className}` : styles.calendar}
      style={concealed ? { visibility: 'hidden' } : undefined}
    >
      <div className={styles.header}>
        <Button
          variant="ghost"
          size="sm"
          aria-label={labels?.previousMonth ?? 'Previous month'}
          // Not `disabled`: reaching the first month with this button would drop the focus.
          aria-disabled={atMin || undefined}
          onClick={() => !atMin && moveFocus(addMonths(focused, -1), false)}
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 16 16"
            width="16"
            height="16"
            className={styles.chevron}
          >
            <path d="M10 4l-4 4 4 4" fill="none" stroke="currentColor" strokeWidth="1.5" />
          </svg>
        </Button>
        <div className={styles.heading}>
          <h2 id={titleId} className={styles.title} aria-live="polite">
            {title}
          </h2>
          {yearOptions.length > 1 && (
            <>
              <svg aria-hidden="true" viewBox="0 0 16 16" width="16" height="16">
                <path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.5" />
              </svg>
              {/* Transparent and on top of the title, which already shows the year. */}
              <select
                aria-label={labels?.year ?? 'Year'}
                className={styles.year}
                value={focused.year}
                onChange={(event) =>
                  moveFocus(
                    addMonths(focused, (Number(event.target.value) - focused.year) * 12),
                    false,
                  )
                }
              >
                {yearOptions}
              </select>
            </>
          )}
        </div>
        <Button
          variant="ghost"
          size="sm"
          aria-label={labels?.nextMonth ?? 'Next month'}
          aria-disabled={atMax || undefined}
          onClick={() => !atMax && moveFocus(addMonths(focused, 1), false)}
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 16 16"
            width="16"
            height="16"
            className={styles.chevron}
          >
            <path d="M6 4l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.5" />
          </svg>
        </Button>
      </div>
      <table
        ref={gridRef}
        role="grid"
        aria-labelledby={titleId}
        className={styles.grid}
        onKeyDown={onKeyDown}
      >
        <thead>
          <tr>
            {weekdays.map((weekday) => (
              <th key={weekday.long} scope="col" abbr={weekday.long} className={styles.weekday}>
                {weekday.short}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {weeks.map((week) => (
            <tr key={toISODate(week[0] as CalendarDate)}>
              {week.map((date) => {
                const iso = toISODate(date);
                if (!isSameMonth(date, focused)) return <td key={iso} />;
                const selected = isSelected(date);
                const disabled = isDisabled(date);
                return (
                  <td
                    key={iso}
                    role="gridcell"
                    aria-selected={selected}
                    data-range={rangeEdge?.(date) ?? undefined}
                  >
                    <button
                      type="button"
                      data-date={iso}
                      tabIndex={isSameDay(date, focused) ? 0 : -1}
                      aria-label={formatDate(date, locale, { dateStyle: 'full' })}
                      aria-disabled={disabled || undefined}
                      aria-current={isSameDay(date, now) ? 'date' : undefined}
                      className={styles.day}
                      onClick={() => {
                        if (disabled) return;
                        moveFocus(date, false);
                        onSelect(date);
                      }}
                      onFocus={() => {
                        if (!isSameDay(date, focused)) moveFocus(date, false);
                      }}
                      onPointerEnter={() => onDayHover?.(date)}
                    >
                      {dayFormatter.format(date.day)}
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      {pendingStart !== undefined && (
        <VisuallyHidden role="status">
          {pendingStart &&
            (labels?.startSelected ?? announceStart)(
              formatDate(pendingStart, locale, { dateStyle: 'full' }),
            )}
        </VisuallyHidden>
      )}
    </div>
  );
}

const announceStart = (date: string) => `Start date: ${date}. Now choose the end date.`;

/** Any fixed month works: it only reserves space until the real date is known. */
const PLACEHOLDER: CalendarDate = { year: 2000, month: 1, day: 1 };

/**
 * "Today" and the default locale differ between the server (or a static build) and the browser.
 * Until hydration finishes, today is not marked, and a calendar with no value is laid out but hidden.
 */
function CalendarGrid({ initialFocus, locale, ...props }: GridProps) {
  const hydrated = useHydrated();
  const resolvedLocale = useLocale(locale);
  const now = hydrated ? today() : null;
  return (
    <MonthGrid
      {...props}
      key={hydrated ? 'client' : 'server'}
      locale={resolvedLocale}
      now={now}
      concealed={!hydrated && !initialFocus}
      initialFocus={initialFocus ?? now ?? PLACEHOLDER}
    />
  );
}

/** Single-date calendar. */
export function Calendar({
  value: valueProp,
  defaultValue = null,
  onChange,
  ...props
}: CalendarProps) {
  const [value, setValue] = useControllableState({
    value: valueProp,
    defaultValue,
    onChange,
    name: 'Calendar',
  });
  return (
    <CalendarGrid
      {...props}
      initialFocus={value ?? undefined}
      isSelected={(date) => isSameDay(date, value)}
      onSelect={setValue}
    />
  );
}

/**
 * Range calendar: the first selection sets an anchor, the second completes the range
 * (in either order). The range previews while focus or the pointer moves, and a polite live region
 * says that the end is still missing.
 */
export function RangeCalendar({
  value: valueProp,
  defaultValue = null,
  onChange,
  ...props
}: RangeCalendarProps) {
  const [value, setValue] = useControllableState({
    value: valueProp,
    defaultValue,
    onChange,
    name: 'RangeCalendar',
  });
  const [anchor, setAnchor] = useState<CalendarDate | null>(null);
  const [hovered, setHovered] = useState<CalendarDate | null>(null);

  const preview: DateRange | null = anchor
    ? compare(anchor, hovered ?? anchor) <= 0
      ? { start: anchor, end: hovered ?? anchor }
      : { start: hovered ?? anchor, end: anchor }
    : value;

  const edge = (date: CalendarDate) => {
    if (!preview) return null;
    if (isSameDay(date, preview.start)) return 'start';
    if (isSameDay(date, preview.end)) return 'end';
    if (compare(date, preview.start) > 0 && compare(date, preview.end) < 0) return 'middle';
    return null;
  };

  return (
    <CalendarGrid
      {...props}
      initialFocus={value?.start}
      isSelected={(date) => edge(date) !== null}
      rangeEdge={edge}
      pendingStart={anchor}
      onDayHover={(date) => {
        if (anchor) setHovered(date);
      }}
      onSelect={(date) => {
        if (!anchor) {
          setAnchor(date);
          setHovered(date);
          return;
        }
        const [start, end] = compare(anchor, date) <= 0 ? [anchor, date] : [date, anchor];
        setAnchor(null);
        setHovered(null);
        setValue({ start, end });
      }}
    />
  );
}
