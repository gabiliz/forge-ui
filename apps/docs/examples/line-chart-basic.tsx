'use client';

import { LineChart } from '@gabiliz/forge-charts';

const months = [
  { month: new Date('2027-01-01'), online: 42_100, stores: 61_300 },
  { month: new Date('2027-02-01'), online: 45_800, stores: 58_900 },
  { month: new Date('2027-03-01'), online: 51_200, stores: null },
  { month: new Date('2027-04-01'), online: 49_700, stores: 57_400 },
  { month: new Date('2027-05-01'), online: 56_900, stores: 55_100 },
  { month: new Date('2027-06-01'), online: 63_400, stores: 53_800 },
];
type Month = (typeof months)[number];

const series = [
  { id: 'online', label: 'Online', y: (row: Month) => row.online },
  { id: 'stores', label: 'Stores', y: (row: Month) => row.stores },
];
const monthOf = (row: Month) => row.month;

export default function LineChartBasic() {
  return (
    <LineChart
      caption="Revenue by channel"
      summary="Online sales passed the stores in May. The stores have no data for March."
      data={months}
      x={monthOf}
      xLabel="Month"
      yFormat={{ style: 'currency', currency: 'USD', maximumFractionDigits: 0 }}
      series={series}
    />
  );
}
