import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import type { ActivePoint } from '../../headless/use-chart-point.js';
import { LineChart } from './line-chart.js';

const meta: Meta<typeof LineChart> = {
  title: 'Charts/LineChart',
  component: LineChart,
};
export default meta;
type Story = StoryObj;

interface Month {
  month: Date;
  online: number | null;
  store: number | null;
  partners: number | null;
}

const months: Month[] = [
  [42_100, 61_300, 12_400],
  [45_800, 58_900, 14_100],
  [51_200, 60_200, 13_800],
  [49_700, 57_400, 17_300],
  [56_900, 55_100, 19_900],
  [63_400, 53_800, 22_600],
  [61_800, 52_200, 24_800],
  [68_500, 50_900, 23_100],
  [74_200, 51_700, 27_400],
  [79_900, 49_300, 31_200],
  [91_600, 54_800, 33_900],
  [98_300, 59_600, 36_500],
].map(([online = 0, store = 0, partners = 0], index) => ({
  month: new Date(Date.UTC(2026, index, 1)),
  online,
  store,
  partners,
}));

const monthOf = (row: Month) => row.month;
const channels = [
  { id: 'online', label: 'Online', y: (row: Month) => row.online },
  { id: 'store', label: 'Stores', y: (row: Month) => row.store },
  { id: 'partners', label: 'Partners', y: (row: Month) => row.partners },
];
const dollars = { style: 'currency', currency: 'USD', maximumFractionDigits: 0 } as const;

export const Default: Story = {
  render: () => (
    <LineChart
      caption="Online revenue by month"
      summary="Revenue more than doubled in 2026, with the largest jump in November."
      data={months}
      x={monthOf}
      xLabel="Month"
      xFormat={{ month: 'short', year: 'numeric' }}
      yFormat={dollars}
      series={channels.slice(0, 1)}
    />
  ),
};

export const MultipleSeries: Story = {
  render: () => (
    <LineChart
      caption="Revenue by channel"
      data={months}
      x={monthOf}
      xLabel="Month"
      yLabel="Revenue (USD)"
      yFormat={dollars}
      series={channels}
    />
  ),
};

export const WithTooltip: Story = {
  render: () => (
    <LineChart
      caption="Revenue by channel"
      data={months}
      x={monthOf}
      yFormat={dollars}
      series={channels}
      yMin={0}
      defaultActivePoint={{ series: 'online', index: 7 }}
    />
  ),
};

export const WithTable: Story = {
  render: () => (
    <LineChart
      caption="Revenue by channel"
      data={months.slice(0, 5)}
      x={monthOf}
      xLabel="Month"
      yFormat={dollars}
      series={channels}
      defaultTableOpen
    />
  ),
};

/** April has no data for stores, and partners started in May, skipped July and closed in October. */
export const MissingValues: Story = {
  render: () => (
    <LineChart
      caption="Revenue by channel"
      data={months.map((row, index) => ({
        ...row,
        store: index === 3 ? null : row.store,
        partners: index < 4 || index === 6 || index > 8 || index === 5 ? null : row.partners,
      }))}
      x={monthOf}
      yFormat={dollars}
      series={channels}
      defaultActivePoint={{ series: 'online', index: 3 }}
    />
  ),
};

const weekdays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export const Categories: Story = {
  render: () => (
    <LineChart
      caption="Average visits by weekday"
      data={weekdays.map((day, index) => ({
        day,
        visits: [820, 932, 901, 934, 1290, 1330, 1120][index],
      }))}
      x={(row) => row.day}
      xLabel="Weekday"
      series={[{ id: 'visits', label: 'Visits', y: (row) => row.visits }]}
      yMin={0}
    />
  ),
};

/** The points are not evenly spaced, and neither are the marks. */
export const NumericAxis: Story = {
  render: () => (
    <LineChart
      caption="Fuel use by speed"
      data={[
        [20, 9.8, 6.1],
        [30, 7.4, 5],
        [50, 5.9, 4.1],
        [60, 5.6, 4],
        [80, 5.7, 4.4],
        [100, 6.4, 5.2],
        [130, 8.9, 7.1],
      ].map(([speed = 0, petrol, hybrid]) => ({ speed, petrol, hybrid }))}
      x={(row) => row.speed}
      xLabel="Speed (km/h)"
      yLabel="Liters per 100 km"
      series={[
        { id: 'petrol', label: 'Petrol', y: (row) => row.petrol },
        { id: 'hybrid', label: 'Hybrid', y: (row) => row.hybrid },
      ]}
    />
  ),
};

export const NegativeValues: Story = {
  render: () => (
    <LineChart
      caption="Change in net profit"
      data={['Q1', 'Q2', 'Q3', 'Q4', 'Q1 ’27', 'Q2 ’27'].map((quarter, index) => ({
        quarter,
        change: [0.12, 0.04, -0.08, -0.15, 0.02, 0.09][index],
      }))}
      x={(row) => row.quarter}
      yFormat={{ style: 'percent', signDisplay: 'exceptZero' }}
      series={[{ id: 'change', label: 'Change', y: (row) => row.change }]}
    />
  ),
};

const waves = (count: number) =>
  Array.from({ length: count }, (_, index) => ({
    id: `s${index + 1}`,
    label: `Team ${index + 1}`,
    y: (row: number) => 20 + index * 9 + 7 * Math.sin(row / 2 + index * 1.4),
  }));
const steps = Array.from({ length: 13 }, (_, index) => index);

export const SixSeries: Story = {
  render: () => (
    <LineChart
      caption="Closed issues by week"
      data={steps}
      x={(row) => row}
      xLabel="Week"
      series={waves(6)}
      defaultActivePoint={{ series: 's3', index: 5 }}
    />
  ),
};

/** The seventh series on repeats the colors, with dashed lines and hollow markers. */
export const MoreThanSixSeries: Story = {
  render: () => (
    <LineChart
      caption="Closed issues by week"
      data={steps}
      x={(row) => row}
      xLabel="Week"
      series={waves(8)}
    />
  ),
};

const hours = Array.from({ length: 1000 }, (_, index) => ({
  time: new Date(Date.UTC(2026, 10, 1, index)),
  requests: 5200 + 2400 * Math.sin((index * Math.PI) / 12) + 900 * Math.sin(index / 57),
  errors: 1400 + 500 * Math.cos((index * Math.PI) / 12) + 700 * Math.sin(index / 91),
}));

export const ThousandPoints: Story = {
  render: () => (
    <LineChart
      caption="Requests and errors by hour"
      data={hours}
      x={(row) => row.time}
      series={[
        { id: 'requests', label: 'Requests', y: (row) => row.requests },
        { id: 'errors', label: 'Errors', y: (row) => row.errors },
      ]}
    />
  ),
};

export const OnePoint: Story = {
  render: () => (
    <LineChart
      caption="Online revenue by month"
      data={months.slice(0, 1)}
      x={monthOf}
      yFormat={dollars}
      series={channels.slice(0, 1)}
    />
  ),
};

export const EqualValues: Story = {
  render: () => (
    <LineChart
      caption="Open incidents"
      data={steps}
      x={(row) => row}
      xLabel="Day"
      series={[{ id: 'open', label: 'Open', y: () => 4 }]}
    />
  ),
};

export const Empty: Story = {
  render: () => (
    <LineChart
      caption="Online revenue by month"
      data={[]}
      x={monthOf}
      series={channels.slice(0, 1)}
    />
  ),
};

export const RightToLeft: Story = {
  render: () => (
    <div dir="rtl" lang="ar">
      <LineChart
        caption="الإيرادات حسب القناة"
        locale="ar-EG"
        data={months}
        x={monthOf}
        xLabel="الشهر"
        yFormat={{ notation: 'compact' }}
        series={[
          { id: 'online', label: 'عبر الإنترنت', y: (row) => row.online },
          { id: 'store', label: 'المتاجر', y: (row) => row.store },
        ]}
        defaultActivePoint={{ series: 'online', index: 2 }}
        labels={{ table: 'جدول البيانات' }}
      />
    </div>
  ),
};

export const Narrow: Story = {
  render: () => (
    <div style={{ inlineSize: 240 }}>
      <LineChart
        caption="Faturamento por canal"
        locale="pt-BR"
        data={months}
        x={monthOf}
        yFormat={{ style: 'currency', currency: 'BRL', notation: 'compact' }}
        series={channels}
        height={180}
        labels={{ table: 'Tabela de dados' }}
      />
    </div>
  ),
};

const surveys = [
  { question: 'How satisfied are you with the time it takes to load a page?', score: 3.8 },
  { question: 'Donaudampfschifffahrtselektrizitätenhauptbetriebswerkbauunterbeamten', score: 4.4 },
];

/** Not even two names fit. The second one, and the one of the series, have no spaces. */
export const LongNames: Story = {
  render: () => (
    <LineChart
      caption="Average score"
      data={surveys}
      x={(row) => row.question}
      series={[
        {
          id: 'score',
          label: 'Rindfleischetikettierungsüberwachung'.repeat(2),
          y: (row) => row.score,
        },
        { id: 'goal', label: 'Goal', y: () => 4 },
      ]}
    />
  ),
};

/** The size is measured when the data arrives. */
export const Loading: Story = {
  render: function Loading() {
    const [loaded, setLoaded] = useState(false);
    return (
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 16 }}>
        <button type="button" onClick={() => setLoaded(!loaded)}>
          {loaded ? 'Clear' : 'Load'}
        </button>
        <LineChart
          caption="Online revenue by month"
          data={loaded ? months : []}
          x={monthOf}
          yFormat={dollars}
          series={channels.slice(0, 1)}
          labels={{ empty: 'Loading' }}
        />
      </div>
    );
  },
};

/** The app owns the active point, here to show it next to the chart. */
export const Controlled: Story = {
  render: function Controlled() {
    const [index, setIndex] = useState<number | null>(4);
    const props = {
      data: months,
      x: monthOf,
      height: 120,
      yFormat: dollars,
      onActivePointChange: (point: ActivePoint | null) => setIndex(point?.index ?? null),
    };
    const point = (series: string) => (index === null ? null : { series, index });
    return (
      <div style={{ display: 'grid', gap: 16 }}>
        <p style={{ margin: 0 }}>Month: {index === null ? 'none' : index + 1}</p>
        <LineChart
          {...props}
          caption="Online"
          series={channels.slice(0, 1)}
          activePoint={point('online')}
        />
      </div>
    );
  },
};
