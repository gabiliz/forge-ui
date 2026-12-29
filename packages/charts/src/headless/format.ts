import type { ChartModel } from './model.js';
import { numberTicks, timeTicks } from './scales.js';

export interface FormatContext {
  /** The locale in use: the `locale` prop, or the one of the browser. */
  locale: string;
  /** `axis` has little room. `value` is for the tooltip, the table and screen readers. */
  place: 'axis' | 'value';
}

/** `Intl` options, which follow the locale, or a function for anything else. */
export type NumberFormat =
  Intl.NumberFormatOptions | ((value: number, context: FormatContext) => string);
/** For dates, numbers or categories, depending on what `x` returns. Categories only take a function. */
export type XFormat<X> =
  | Intl.DateTimeFormatOptions
  | Intl.NumberFormatOptions
  | ((value: X, context: FormatContext) => string);

export interface Formatters {
  axis: (value: number) => string;
  value: (value: number) => string;
}

/** Decimals needed to tell two ticks apart. */
const decimals = (step: number) =>
  step > 0 ? Math.min(20, Math.max(0, -Math.floor(Math.log10(step) + 1e-9))) : 0;

export function numberFormatters(
  format: NumberFormat | undefined,
  locale: string,
  { step, max }: { step: number; max: number },
): Formatters {
  if (typeof format === 'function') {
    return {
      axis: (value) => format(value, { locale, place: 'axis' }),
      value: (value) => format(value, { locale, place: 'value' }),
    };
  }
  const digits = Math.max(0, decimals(step) - (format?.style === 'percent' ? 2 : 0));
  // 12,500 becomes 12.5K, unless the ticks are so close that they would all read the same.
  const unit = 1000 ** Math.floor(Math.log10(Math.max(1, max)) / 3);
  const compact = max >= 10_000 && step / unit >= 0.01;
  // `Intl` throws when the maximum is below the minimum, so the automatic one gives way.
  const most = Math.max(compact ? 2 : digits, format?.minimumFractionDigits ?? 0);
  // `roundingIncrement` only works with the digits that it was given with.
  const automatic: Intl.NumberFormatOptions =
    (format?.roundingIncrement ?? 1) !== 1
      ? {}
      : {
          ...(compact && { notation: 'compact' }),
          minimumFractionDigits: 0,
          maximumFractionDigits: most,
        };
  const axis = new Intl.NumberFormat(locale, { ...automatic, ...format });
  // The default is at most 3 decimals, which would show a small value as 0.
  const value = new Intl.NumberFormat(
    locale,
    format ?? { maximumFractionDigits: Math.min(20, Math.max(3, digits + 2)) },
  );
  return { axis: (number) => axis.format(number), value: (number) => value.format(number) };
}

const DAY = 86_400_000;

/** The parts of a date that change between ticks. */
function tickDateOptions(ticks: readonly number[], timeZone: string): Intl.DateTimeFormatOptions {
  const [first = 0, second = first] = ticks;
  const step = second - first;
  const year = new Intl.DateTimeFormat('en-US', { timeZone, year: 'numeric' });
  const day = new Intl.DateTimeFormat('en-US', { timeZone, dateStyle: 'short' });
  const changes = (format: Intl.DateTimeFormat) =>
    format.format(first) !== format.format(ticks.at(-1) ?? first);
  if (step === 0) return { dateStyle: 'medium' };
  if (step >= 365 * DAY) return { year: 'numeric' };
  if (step >= 28 * DAY) {
    return changes(year) ? { month: 'short', year: 'numeric' } : { month: 'short' };
  }
  const date: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' };
  // A day with a change to or from daylight saving time has 23 hours.
  if (step >= DAY - 3_600_000) return changes(year) ? { ...date, year: 'numeric' } : date;
  const time: Intl.DateTimeFormatOptions = {
    hour: 'numeric',
    minute: '2-digit',
    ...(step < 60_000 && { second: '2-digit' }),
  };
  return changes(day) ? { ...date, ...time } : time;
}

export interface XTick {
  /** From 0 to 1. */
  position: number;
  label: string;
  /** A label in the middle would leave the plot, so it starts or ends at the tick instead. */
  align: 'start' | 'center' | 'end';
  /** The widest it can be, in CSS. A longer label is cut, and the tooltip and the table have it all. */
  maxSize: string;
}

export interface XFormatting {
  /** The x value of a column, in full. */
  value: (column: number) => string;
  /** As many ticks as fit in a width, with a font size, both in pixels. */
  ticks: (width: number, fontSize?: number) => XTick[];
}

/**
 * About how wide a label is, in pixels. Measuring would need the DOM, and a wrong guess only means one
 * tick more or less.
 */
const labelWidth = (label: string, fontSize: number) => {
  let width = 0;
  for (const character of label) width += character > '\u2e80' ? 12 : 7;
  return (width * fontSize) / 12;
};

const LABEL_GAP = 12;
/** Under the y axis, and after the plot, there is some room for a label. */
const EDGE = 16;
/** Room for a short piece of a name that is too long. */
const CUT_LABEL = 96;

type Tick = Pick<XTick, 'position' | 'label'>;
const percent = (fraction: number) => `${Number((fraction * 100).toFixed(3))}%`;

function place(tick: Tick, width: number, fontSize: number): XTick {
  const middle = tick.position * width;
  const half = labelWidth(tick.label, fontSize) / 2;
  const before = tick.position;
  const after = 1 - tick.position;
  if (middle < half - EDGE) {
    return { ...tick, align: 'start', maxSize: `calc(${percent(after)} + ${EDGE}px)` };
  }
  if (width - middle < half - EDGE) {
    return { ...tick, align: 'end', maxSize: `calc(${percent(before)} + ${EDGE}px)` };
  }
  const room = percent(2 * Math.min(before, after));
  return { ...tick, align: 'center', maxSize: `calc(${room} + ${2 * EDGE}px)` };
}

export function xFormatting<X>(
  model: ChartModel,
  format: XFormat<X> | undefined,
  locale: string,
  timeZone: string,
): XFormatting {
  const { kind, xs, positions } = model;
  const custom = typeof format === 'function' ? format : undefined;
  const options = custom ? undefined : (format as Intl.DateTimeFormatOptions | undefined);
  const call = (value: string | number, place: FormatContext['place']) =>
    custom?.((kind === 'time' ? new Date(value) : value) as X, { locale, place }) ?? '';

  const start = Number(xs[0] ?? 0);
  const end = Number(xs.at(-1) ?? 0);

  const formatTicks = (ticks: number[]): ((value: number) => string) => {
    if (custom) return (value) => call(value, 'axis');
    if (kind === 'time') {
      const date = new Intl.DateTimeFormat(locale, {
        timeZone,
        ...(options ?? tickDateOptions(ticks, timeZone)),
      });
      return (value) => date.format(value);
    }
    return numberFormatters(options as Intl.NumberFormatOptions | undefined, locale, {
      step: (ticks[1] ?? 0) - (ticks[0] ?? 0),
      max: Math.max(Math.abs(start), Math.abs(end)),
    }).axis;
  };

  const candidates = (count: number): Tick[] => {
    if (kind === 'category') {
      const every = Math.max(1, Math.ceil(xs.length / count));
      return xs.flatMap((value, column) =>
        column % every === 0
          ? {
              position: positions[column] ?? 0,
              label: custom ? call(value, 'axis') : String(value),
            }
          : [],
      );
    }
    let values =
      kind === 'time' ? timeTicks(start, end, count, timeZone) : numberTicks(start, end, count);
    if (values.length === 0) values = [start];
    const text = formatTicks(values);
    return values.map((value) => ({
      position: start === end ? 0.5 : (value - start) / (end - start),
      label: text(value),
    }));
  };

  const fits = (ticks: Tick[], width: number, fontSize: number) =>
    ticks.every((tick, index) => {
      const next = ticks[index + 1];
      if (!next) return true;
      const room = (next.position - tick.position) * width;
      const own = labelWidth(tick.label, fontSize);
      const other = labelWidth(next.label, fontSize);
      if ((own + other) / 2 + LABEL_GAP > room) return false;
      // The first and the last one can move away from the middle, and towards the other.
      const after = place(tick, width, fontSize).align === 'start' ? own : own / 2;
      const before = place(next, width, fontSize).align === 'end' ? other : other / 2;
      return after + before <= room;
    });

  const day = new Intl.DateTimeFormat('en-US', { timeZone, timeStyle: 'medium', hourCycle: 'h23' });
  const midnight = (time: number) => day.format(time) === '00:00:00';
  const dates =
    kind === 'time'
      ? new Intl.DateTimeFormat(locale, {
          timeZone,
          ...(options ??
            (xs.every((time) => midnight(Number(time)))
              ? { dateStyle: 'medium' }
              : { dateStyle: 'medium', timeStyle: 'short' })),
        })
      : undefined;
  const numbers =
    kind === 'number'
      ? numberFormatters(options as Intl.NumberFormatOptions | undefined, locale, {
          step: (end - start) / 1000,
          max: 0,
        })
      : undefined;

  return {
    value: (column) => {
      const value = xs[column] ?? '';
      if (custom) return call(value, 'value');
      return dates?.format(Number(value)) ?? numbers?.value(Number(value)) ?? String(value);
    },
    ticks: (width, fontSize = 12) => {
      if (xs.length === 0) return [];
      const most = kind === 'category' ? xs.length : 10;
      let count = Math.max(1, Math.min(most, Math.floor(width / 40)));
      let ticks = candidates(count);
      while (count > 1 && !fits(ticks, width, fontSize)) ticks = candidates(--count);
      if (fits(ticks, width, fontSize) && (ticks.length > 1 || xs.length === 1)) {
        return ticks.map((tick) => place(tick, width, fontSize));
      }
      if (kind !== 'category') return ticks.slice(0, 1).map((tick) => place(tick, width, fontSize));
      // Not even two names fit, so each one gets a part of the axis, and is cut.
      const pieces = candidates(Math.max(1, Math.floor((width * 12) / (CUT_LABEL * fontSize))));
      const step = (pieces[1]?.position ?? 1) - (pieces[0]?.position ?? 0);
      return pieces.map((tick) => {
        const edge = 2 * Math.min(tick.position, 1 - tick.position);
        const maxSize =
          pieces.length === 1
            ? place(tick, width, fontSize).maxSize
            : `min(${percent(step)} - ${LABEL_GAP}px, ${percent(edge)} + ${2 * EDGE}px)`;
        return { ...tick, align: 'center', maxSize };
      });
    },
  };
}
