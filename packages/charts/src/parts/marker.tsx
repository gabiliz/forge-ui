import { vars } from '@gabiliz/forge-tokens';
import type { CSSProperties } from 'react';
import type { ModelSeries, SeriesColor } from '../headless/model.js';
import styles from './chart.module.css';

/** One shape per color, so that color is never the only difference. About 8 pixels, around 0,0. */
const SHAPES: Record<SeriesColor, string> = {
  1: 'M4,0A4,4 0 1 1 -4,0A4,4 0 1 1 4,0Z',
  2: 'M-3.5,-3.5H3.5V3.5H-3.5Z',
  3: 'M0,-4.5L4.5,3.5H-4.5Z',
  4: 'M0,-5L5,0L0,5L-5,0Z',
  5: 'M0,4.5L4.5,-3.5H-4.5Z',
  6: 'M-1.5,-4.5H1.5V-1.5H4.5V1.5H1.5V4.5H-1.5V1.5H-4.5V-1.5H-1.5Z',
};

/** What the CSS needs to draw a series, for any mark. */
export const seriesProps = ({ color, repeated }: Pick<ModelSeries, 'color' | 'repeated'>) => ({
  'data-color': color,
  'data-repeated': repeated || undefined,
  style: { color: vars.color.series[color] } satisfies CSSProperties,
});

export interface MarkerProps {
  series: Pick<ModelSeries, 'color' | 'repeated'>;
  /** Fractions of the plot. */
  x: number;
  y: number;
  active?: boolean | undefined;
}

export const percent = (fraction: number) => `${Number((fraction * 100).toFixed(3))}%`;

/** The nested `<svg>` takes a position in percent, which a `transform` does not. */
export function Marker({ series, x, y, active }: MarkerProps) {
  return (
    <svg x={percent(x)} y={percent(1 - y)} overflow="visible" aria-hidden="true">
      <path
        {...seriesProps(series)}
        className={styles.marker}
        data-active={active || undefined}
        d={SHAPES[series.color]}
      />
    </svg>
  );
}

/** The line and the marker of a series, for the legend and the tooltip. */
export function Swatch({ series }: { series: ModelSeries }) {
  return (
    <svg
      {...seriesProps(series)}
      className={styles.swatch}
      viewBox="-12 -6 24 12"
      width="24"
      height="12"
      aria-hidden="true"
    >
      <path className={styles.line} d="M-12,0H12" />
      <path className={styles.marker} d={SHAPES[series.color]} />
    </svg>
  );
}
