import { vars } from '@gabiliz/forge-tokens';
import { memo, type ReactNode } from 'react';
import { barAt, barBox, createBarModel, hasBar } from '../headless/bars.js';
import type { ChartModel, ModelSeries, SeriesColor } from '../headless/model.js';
import type { GridPoint } from '../headless/navigation.js';
import styles from './bar-marks.module.css';
import chartStyles from './chart.module.css';
import { percent, seriesProps } from './marker.js';
import type { ChartKind, ChartView } from './types.js';

/** One pattern per color, in tiles of 8 by 8, so that color is never the only difference. */
const PATTERNS: Record<SeriesColor, ReactNode> = {
  1: null,
  2: <path d="M-2,2L2,-2M0,8L8,0M6,10L10,6" />,
  3: <path className={styles.dots} d="M1,1h2v2h-2ZM5,5h2v2h-2Z" />,
  4: <path d="M-2,6L2,10M0,0L8,8M6,-2L10,2" />,
  5: <path d="M0,0L8,8M0,8L8,0" />,
  6: <path className={styles.dots} d="M0,0h4v4h-4ZM4,4h4v4h-4Z" />,
};

/** `useId` can have characters that `url()` does not take. */
const patternId = (chartId: string, { color, repeated }: ModelSeries) =>
  `forge-bar${chartId.replace(/[^\w-]/g, '')}-${color}${repeated ? '-repeated' : ''}`;

/** The color after the pattern is for a chart without marks, where the pattern does not exist. */
const fill = (chartId: string, series: ModelSeries) =>
  `url(#${patternId(chartId, series)}) currentColor`;

function BarSwatch({ series, chartId }: { series: ModelSeries; chartId: string }) {
  return (
    <svg
      {...seriesProps(series)}
      className={styles.swatch}
      width="16"
      height="12"
      aria-hidden="true"
    >
      <rect className={styles.bar} width="16" height="12" fill={fill(chartId, series)} />
    </svg>
  );
}

const rectStyle = (model: ChartModel, point: GridPoint) => {
  const { start, top, width, height } = barBox(model, point);
  return { x: start, y: top, width, height };
};

/** Apart from the rest, because it does not change while the pointer moves. */
const Bars = memo(function Bars({ model, chartId }: { model: ChartModel; chartId: string }) {
  return (
    <svg className={`${chartStyles.layer} ${chartStyles.markers}`} aria-hidden="true">
      <defs>
        {model.series.map((series) => (
          <pattern
            key={series.id}
            {...seriesProps(series)}
            id={patternId(chartId, series)}
            className={styles.pattern}
            width="8"
            height="8"
            patternUnits="userSpaceOnUse"
          >
            <rect width="8" height="8" />
            {PATTERNS[series.color]}
          </pattern>
        ))}
      </defs>
      {model.series.map((item, series) => (
        <g key={item.id} {...seriesProps(item)}>
          {model.rows.map((row, column) =>
            hasBar(model, { series, column }) ? (
              <rect
                key={row}
                className={styles.bar}
                fill={fill(chartId, item)}
                style={rectStyle(model, { series, column })}
              />
            ) : null,
          )}
        </g>
      ))}
    </svg>
  );
});

function BarMarks({ view: { id, model, active } }: { view: ChartView }) {
  const band = 1 / model.xs.length;
  return (
    <>
      {active && (
        <svg className={`${chartStyles.layer} ${chartStyles.markers}`} aria-hidden="true">
          <rect
            className={styles.band}
            x={percent(active.column * band)}
            width={percent(band)}
            height="100%"
          />
        </svg>
      )}
      <Bars model={model} chartId={id} />
      {active && hasBar(model, active) && (
        <svg className={`${chartStyles.layer} ${chartStyles.markers}`} aria-hidden="true">
          <rect
            className={styles.active}
            data-active=""
            stroke={vars.color.fg.default}
            style={rectStyle(model, active)}
          />
        </svg>
      )}
    </>
  );
}

const barKind = (stacked: boolean): ChartKind => ({
  createModel: (options) => createBarModel(options, stacked),
  Marks: BarMarks,
  Swatch: BarSwatch,
  seriesAt: barAt,
  cursor: (model, point) => {
    const { start, top, width, height } = barBox(model, point);
    return {
      className: styles.cursor ?? '',
      style: {
        insetInlineStart: start,
        insetBlockStart: top,
        inlineSize: width,
        blockSize: height,
      },
    };
  },
});

export const GROUPED_BARS = barKind(false);
export const STACKED_BARS = barKind(true);
