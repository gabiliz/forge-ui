# @gabiliz/forge-charts

Accessible, themeable React 19 charts for [Forge UI](https://github.com/gabiliz/forge-ui). Every chart works with the keyboard, has a data table and renders on the server.

> Not on npm yet.

```bash
npm install @gabiliz/forge-charts @gabiliz/forge-tokens
```

```tsx
import '@gabiliz/forge-tokens/css'; // Not needed with `@gabiliz/forge-react/styles.css`.
import '@gabiliz/forge-charts/styles.css';
import { LineChart } from '@gabiliz/forge-charts';

const data = [
  { month: new Date('2027-01-01'), online: 42_100, stores: 61_300 },
  { month: new Date('2027-02-01'), online: 45_800, stores: null },
  { month: new Date('2027-03-01'), online: 51_200, stores: 60_200 },
];

export const Revenue = () => (
  <LineChart
    caption="Revenue by channel"
    summary="Online sales grew every month."
    data={data}
    x={(row) => row.month}
    xLabel="Month"
    yFormat={{ style: 'currency', currency: 'USD', maximumFractionDigits: 0 }}
    series={[
      { id: 'online', label: 'Online', y: (row) => row.online },
      { id: 'stores', label: 'Stores', y: (row) => row.stores },
    ]}
  />
);
```

```tsx
import { BarChart, Sparkline } from '@gabiliz/forge-charts';

<BarChart
  caption="Revenue by quarter"
  data={quarters}
  x={(row) => row.quarter}
  series={series}
  stacked
/>;

<Sparkline label="Visits, last 10 days" values={[820, 932, null, 934, 1290]} showLast />;
```

`LineChart` and `BarChart`:

- **The x axis** of a line chart is a time scale for `Date`, a linear scale for numbers, and categories for strings. Bars are always over categories.
- **The y axis** of a bar chart always has zero. The one of a line chart does not, unless you set `yMin={0}`.
- **`null` leaves a gap.** Screen readers and the table say "No data".
- **Dates use UTC** unless you set `timeZone`.
- **Up to six series** have their own color, and their own marker or pattern. Set `color` on a series to keep it when others are filtered out.
- **Keyboard:** Tab reaches the plot. Left and right move between points, up and down between series, Home and End go to the ends, Page Up and Page Down move by a tenth, and Escape hides the tooltip.
- **Right to left:** set `dir="rtl"` on the page or on an element around the chart, and the x axis starts on the right.

`Sparkline` is an image with a text summary: no axes, tooltip or tab stop. It is 5em by 1.25em, and `className` changes that.

ESM only. The reasons behind the design are in [ADR 0010](https://github.com/gabiliz/forge-ui/blob/main/docs/adr/0010-charts.md).
