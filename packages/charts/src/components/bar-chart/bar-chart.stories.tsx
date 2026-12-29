import type { Meta, StoryObj } from '@storybook/react-vite';
import { BarChart } from './bar-chart.js';

const meta: Meta<typeof BarChart> = {
  title: 'Charts/BarChart',
  component: BarChart,
};
export default meta;
type Story = StoryObj;

const quarters = [
  { quarter: 'Q1', online: 139_100, store: 180_400, partners: 40_300 },
  { quarter: 'Q2', online: 170_000, store: 166_300, partners: 59_800 },
  { quarter: 'Q3', online: 204_500, store: 154_800, partners: 75_300 },
  { quarter: 'Q4', online: 269_800, store: 163_700, partners: 101_600 },
];
type Quarter = (typeof quarters)[number];
const channels = [
  { id: 'online', label: 'Online', y: (row: Quarter) => row.online },
  { id: 'store', label: 'Stores', y: (row: Quarter) => row.store },
  { id: 'partners', label: 'Partners', y: (row: Quarter) => row.partners },
];
const dollars = { style: 'currency', currency: 'USD', maximumFractionDigits: 0 } as const;
const quarterOf = (row: Quarter) => row.quarter;

export const Default: Story = {
  render: () => (
    <BarChart
      caption="Online revenue by quarter"
      summary="The fourth quarter almost doubled the first."
      data={quarters}
      x={quarterOf}
      xLabel="Quarter"
      yFormat={dollars}
      series={channels.slice(0, 1)}
    />
  ),
};

export const Grouped: Story = {
  render: () => (
    <BarChart
      caption="Revenue by channel"
      data={quarters}
      x={quarterOf}
      yFormat={dollars}
      series={channels}
      defaultActivePoint={{ series: 'store', index: 2 }}
    />
  ),
};

export const Stacked: Story = {
  render: () => (
    <BarChart
      caption="Revenue by channel"
      data={quarters}
      x={quarterOf}
      xLabel="Quarter"
      yFormat={dollars}
      series={channels}
      stacked
      defaultActivePoint={{ series: 'store', index: 1 }}
    />
  ),
};

export const StackedWithTable: Story = {
  render: () => (
    <BarChart
      caption="Revenue by channel"
      data={quarters}
      x={quarterOf}
      xLabel="Quarter"
      yFormat={dollars}
      series={channels}
      height={160}
      stacked
      defaultTableOpen
    />
  ),
};

const flows = [
  { month: 'Jan', sales: 42, services: 12, costs: -38, taxes: -9 },
  { month: 'Feb', sales: 48, services: 15, costs: -41, taxes: -11 },
  { month: 'Mar', sales: 31, services: 9, costs: -52, taxes: -6 },
  { month: 'Apr', sales: 55, services: 18, costs: -40, taxes: -13 },
];
const flowSeries = (['sales', 'services', 'costs', 'taxes'] as const).map((id) => ({
  id,
  label: id[0]?.toUpperCase() + id.slice(1),
  y: (row: (typeof flows)[number]) => row[id],
}));

export const NegativeValues: Story = {
  render: () => (
    <BarChart
      caption="Cash flow by month"
      data={flows}
      x={(row) => row.month}
      yLabel="Thousands of euros"
      series={flowSeries}
      defaultActivePoint={{ series: 'costs', index: 2 }}
    />
  ),
};

export const StackedNegativeValues: Story = {
  render: () => (
    <BarChart
      caption="Cash flow by month"
      data={flows}
      x={(row) => row.month}
      yLabel="Thousands of euros"
      series={flowSeries}
      stacked
      defaultActivePoint={{ series: 'taxes', index: 2 }}
    />
  ),
};

/** Tuesday had no visits at the store, and nobody counted the ones online. */
export const ZeroAndMissing: Story = {
  render: () => (
    <BarChart
      caption="Visits by weekday"
      data={[
        { day: 'Monday', store: 34, online: 52 },
        { day: 'Tuesday', store: 0, online: null },
        { day: 'Wednesday', store: 41, online: 47 },
      ]}
      x={(row) => row.day}
      series={[
        { id: 'store', label: 'Store', y: (row) => row.store },
        { id: 'online', label: 'Online', y: (row) => row.online },
      ]}
      defaultActivePoint={{ series: 'store', index: 1 }}
    />
  ),
};

const teams = (count: number) =>
  Array.from({ length: count }, (_, index) => ({
    id: `t${index + 1}`,
    label: `Team ${index + 1}`,
    y: (row: number) => 14 + ((index * 5 + row * 7) % 11),
  }));

export const SixSeries: Story = {
  render: () => (
    <BarChart
      caption="Closed issues by sprint"
      data={[1, 2, 3]}
      x={(row) => `Sprint ${row}`}
      series={teams(6)}
    />
  ),
};

/** The seventh series on repeats the colors, inverted and with an outline. */
export const StackedMoreThanSixSeries: Story = {
  render: () => (
    <BarChart
      caption="Closed issues by sprint"
      data={[1, 2, 3, 4, 5]}
      x={(row) => `Sprint ${row}`}
      series={teams(12)}
      stacked
      height={400}
    />
  ),
};

const days = Array.from({ length: 60 }, (_, index) => index + 1);

/** The labels thin out. The tooltip, the keyboard and the table still have every category. */
export const ManyCategories: Story = {
  render: () => (
    <BarChart
      caption="Orders by day"
      data={days}
      x={(row) => `Day ${row}`}
      series={[
        { id: 'new', label: 'New', y: (row) => 30 + ((row * 17) % 23) },
        { id: 'returning', label: 'Returning', y: (row) => 20 + ((row * 11) % 19) },
      ]}
    />
  ),
};

export const Narrow: Story = {
  render: () => (
    <div style={{ inlineSize: 240 }}>
      <BarChart
        caption="Faturamento por canal"
        locale="pt-BR"
        data={quarters}
        x={quarterOf}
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
    <BarChart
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

export const RightToLeft: Story = {
  render: () => (
    <div dir="rtl" lang="ar">
      <BarChart
        caption="الإيرادات حسب القناة"
        locale="ar-EG"
        data={quarters}
        x={(row) => row.quarter}
        yFormat={{ notation: 'compact' }}
        series={[
          { id: 'online', label: 'عبر الإنترنت', y: (row) => row.online },
          { id: 'store', label: 'المتاجر', y: (row) => row.store },
        ]}
        defaultActivePoint={{ series: 'store', index: 1 }}
        labels={{ table: 'جدول البيانات' }}
      />
    </div>
  ),
};

export const Empty: Story = {
  render: () => <BarChart caption="Revenue by channel" data={[]} x={quarterOf} series={channels} />,
};
