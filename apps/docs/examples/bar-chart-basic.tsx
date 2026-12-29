'use client';

import { BarChart } from '@gabiliz/forge-charts';

const quarters = [
  { quarter: 'Q1', online: 139_100, stores: 180_400, partners: 40_300 },
  { quarter: 'Q2', online: 170_000, stores: 166_300, partners: 59_800 },
  { quarter: 'Q3', online: 204_500, stores: 154_800, partners: 75_300 },
  { quarter: 'Q4', online: 269_800, stores: 163_700, partners: 101_600 },
];
type Quarter = (typeof quarters)[number];

const series = [
  { id: 'online', label: 'Online', y: (row: Quarter) => row.online },
  { id: 'stores', label: 'Stores', y: (row: Quarter) => row.stores },
  { id: 'partners', label: 'Partners', y: (row: Quarter) => row.partners },
];
const quarterOf = (row: Quarter) => row.quarter;

export default function BarChartBasic() {
  return (
    <BarChart
      caption="Revenue by channel"
      summary="Online sales grew every quarter, and passed the stores in the second."
      data={quarters}
      x={quarterOf}
      xLabel="Quarter"
      yFormat={{ style: 'currency', currency: 'USD', maximumFractionDigits: 0 }}
      series={series}
    />
  );
}
