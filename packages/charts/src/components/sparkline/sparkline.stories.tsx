import type { Meta, StoryObj } from '@storybook/react-vite';
import type { SeriesColor } from '../../headless/model.js';
import { Sparkline } from './sparkline.js';

const meta: Meta<typeof Sparkline> = {
  title: 'Charts/Sparkline',
  component: Sparkline,
};
export default meta;
type Story = StoryObj;

const visits = [820, 932, 901, 934, 1290, 1330, 1120, 1180, 1250, 1410];

export const InText: Story = {
  render: () => (
    <p style={{ margin: 0 }}>
      Visits this week <Sparkline label="Visits, last 10 days" values={visits} showLast /> 1,410,
      the best result so far.
    </p>
  ),
};

const pages: { name: string; values: (number | null)[]; color: SeriesColor }[] = [
  { name: 'Home', values: visits, color: 1 },
  { name: 'Pricing', values: [90, 84, 86, 71, 66, 68, 52, 49, 45, 41], color: 2 },
  { name: 'Docs', values: [12, 30, 22, null, null, 41, 35, 52, 47, 58], color: 3 },
];

export const InTable: Story = {
  render: () => (
    <table style={{ borderSpacing: '1rem 0.5rem' }}>
      <thead>
        <tr>
          <th scope="col">Page</th>
          <th scope="col">Trend</th>
          <th scope="col">Today</th>
        </tr>
      </thead>
      <tbody>
        {pages.map(({ name, values, color }) => (
          <tr key={name}>
            <th scope="row">{name}</th>
            <td>
              <Sparkline label={`${name}, last 10 days`} values={values} color={color} showLast />
            </td>
            <td>{values.at(-1)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  ),
};

export const Colors: Story = {
  render: () => (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16 }}>
      {([1, 2, 3, 4, 5, 6] as const).map((color) => (
        <Sparkline key={color} label={`Color ${color}`} values={visits} color={color} showLast />
      ))}
    </div>
  ),
};

/** A gap, a point alone between two gaps, equal values, one value and none. */
export const UnusualData: Story = {
  render: () => (
    <div style={{ display: 'grid', justifyItems: 'start', gap: 8 }}>
      <Sparkline label="Gap" values={[3, 5, 4, null, 6, 8, 7]} />
      <Sparkline label="Alone" values={[3, 5, null, 6, null, 8, 7]} />
      <Sparkline label="Equal" values={[4, 4, 4]} showLast />
      <Sparkline label="One" values={[4]} />
      <Sparkline label="None" values={[]} />
    </div>
  ),
};

export const RightToLeft: Story = {
  render: () => (
    <p dir="rtl" lang="ar" style={{ margin: 0 }}>
      الزيارات{' '}
      <Sparkline
        label="الزيارات"
        locale="ar-EG"
        values={visits}
        labels={{ summary: ({ label, first, last }) => `${label}: من ${first} إلى ${last}` }}
        showLast
      />
    </p>
  ),
};
