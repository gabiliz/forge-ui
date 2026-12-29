'use client';

import { vars } from '@gabiliz/forge-tokens';
import { type NumberFormat, numberFormatters } from '../../headless/format.js';
import { createLine } from '../../headless/line.js';
import type { SeriesColor } from '../../headless/model.js';
import { useLocale } from '../../headless/use-environment.js';
import chartStyles from '../../parts/chart.module.css';
import { Marker } from '../../parts/marker.js';
import styles from './sparkline.module.css';

export interface SparklineSummary {
  /** The `label` prop. */
  label: string;
  /** Formatted values. Missing ones do not count. */
  first: string;
  last: string;
  lowest: string;
  highest: string;
  /** How many values there are. */
  count: number;
}

export interface SparklineLabels {
  /** All that a screen reader says, with the label. */
  summary?: (summary: SparklineSummary) => string;
  /** Said after the label when there is no value. */
  empty?: string;
}

export interface SparklineProps {
  /** Says what the line is, for example "Visits, last 30 days". Nobody sees it. */
  label: string;
  /** At equal distances, from the oldest to the newest. `null`, `undefined` and `NaN` leave a gap. */
  values: readonly (number | null | undefined)[];
  /** One of the six series colors. Use the one the same data has in a larger chart. */
  color?: SeriesColor;
  /** Marks the last value. */
  showLast?: boolean;
  /** `Intl` options, or a function, for the values in the summary. */
  format?: NumberFormat;
  /** Defaults to the runtime locale. */
  locale?: string;
  /** Replaces the built-in English text. */
  labels?: SparklineLabels;
  /** The default size is 5em by 1.25em, which fits in a line of text. Change it here. */
  className?: string;
}

const defaultSummary = ({ label, first, last, lowest, highest }: SparklineSummary) =>
  `${label}: from ${first} to ${last}, lowest ${lowest}, highest ${highest}`;

/**
 * A small line without axes, for a table cell or next to a number. It is an image with a text, not a
 * widget: no tab stop and no tooltip. Show the number that matters as text next to it.
 */
export function Sparkline({
  label,
  values,
  color = 1,
  showLast = false,
  format,
  locale: localeProp,
  labels,
  className,
}: SparklineProps) {
  const locale = useLocale(localeProp);
  const points = values.map((value) =>
    typeof value === 'number' && Number.isFinite(value) ? value : null,
  );
  const present = points.filter((value) => value !== null);
  const [first] = present;
  const last = present.at(-1);

  let name = `${label}: ${labels?.empty ?? 'No data'}`;
  let low = Number.POSITIVE_INFINITY;
  let high = Number.NEGATIVE_INFINITY;
  for (const value of present) {
    low = Math.min(low, value);
    high = Math.max(high, value);
  }
  if (first !== undefined && last !== undefined) {
    const text = numberFormatters(format, locale, { step: (high - low) / 100, max: 0 }).value;
    name = (labels?.summary ?? defaultSummary)({
      label,
      first: text(first),
      last: text(last),
      lowest: text(low),
      highest: text(high),
      count: present.length,
    });
  }

  // Room above and below for the width of the line and the marker. A flat line is in the middle.
  const at = (value: number) => (high === low ? 0.5 : 0.15 + (0.7 * (value - low)) / (high - low));
  const positions = points.map((_, index) =>
    points.length === 1 ? 0.5 : index / (points.length - 1),
  );
  const { path, isolated } = createLine(positions, points, { at });
  const marked = new Set(isolated);
  if (showLast && present.length > 0) marked.add(points.findLastIndex((value) => value !== null));

  return (
    <svg
      role="img"
      aria-label={name}
      className={className ? `${styles.root} ${className}` : styles.root}
      style={{ color: vars.color.series[color] }}
    >
      <svg
        width="100%"
        height="100%"
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        overflow="visible"
        aria-hidden="true"
      >
        <path className={chartStyles.line} d={path} />
      </svg>
      {[...marked].map((index) => (
        <Marker
          key={index}
          series={{ color, repeated: false }}
          x={positions[index] ?? 0}
          y={at(points[index] ?? 0)}
        />
      ))}
    </svg>
  );
}
