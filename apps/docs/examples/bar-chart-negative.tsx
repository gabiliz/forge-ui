'use client';

import { BarChart } from '@gabiliz/forge-charts';

const months = [
  { month: 'Jan', sales: 42, services: 12, costs: -38 },
  { month: 'Feb', sales: 48, services: 15, costs: -41 },
  { month: 'Mar', sales: 31, services: 9, costs: -52 },
  { month: 'Apr', sales: 55, services: 18, costs: -40 },
];
type Month = (typeof months)[number];

const series = [
  { id: 'sales', label: 'Sales', y: (row: Month) => row.sales },
  { id: 'services', label: 'Services', y: (row: Month) => row.services },
  { id: 'costs', label: 'Costs', y: (row: Month) => row.costs },
];
const monthOf = (row: Month) => row.month;

export default function BarChartNegative() {
  return (
    <BarChart
      caption="Cash flow by month"
      summary="March is the only month that lost money."
      data={months}
      x={monthOf}
      xLabel="Month"
      yLabel="Thousands of dollars"
      series={series}
      stacked
    />
  );
}
