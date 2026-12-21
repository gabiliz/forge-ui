'use client';

import { useControllableState } from '@gabiliz/forge-hooks';
import { type KeyboardEvent, useEffect, useId, useMemo, useRef, useState } from 'react';
import { useHydrated, useLocale } from '../../primitives/use-environment.js';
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
  isSameDay,
  isSameMonth,
  firstDayOfWeek as localeFirstDay,
  monthGrid,
  startOfWeek,
  today,
  toISODate,
} from './date-utils.js';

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
  /** Labels for the month navigation buttons. */
  labels?: { previousMonth?: string; nextMonth?: string };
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
}

interface MonthGridProps extends GridProps {
  initialFocus: CalendarDate;
  now: CalendarDate | null;
  concealed: boolean;
}

/**
 * Month grid with roving focus. WAI-ARIA APG pattern: Date Picker Dialog, grid part
 * (https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/examples/datepicker-dialog/).
 * Like the APG example it is a `<table role="grid">` whose cells hold the focusable day buttons,
 * which is why two Biome a11y rules are turned off for this file in biome.json.
 *
 * Arrows move by day/week (mirrored in RTL), Home/End go to the start/end of the week,
 * PageUp/PageDown change the month and Shift+PageUp/PageDown the year.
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
          disabled={min !== undefined && compare({ ...focused, day: 1 }, { ...min, day: 1 }) <= 0}
          onClick={() => moveFocus(addMonths(focused, -1), false)}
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
        <h2 id={titleId} className={styles.title} aria-live="polite">
          {title}
        </h2>
        <Button
          variant="ghost"
          size="sm"
          aria-label={labels?.nextMonth ?? 'Next month'}
          disabled={max !== undefined && compare({ ...focused, day: 1 }, { ...max, day: 1 }) >= 0}
          onClick={() => moveFocus(addMonths(focused, 1), false)}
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
    </div>
  );
}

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
 * (in either order). The range previews while focus or the pointer moves.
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
