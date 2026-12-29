'use client';

import { Sparkline } from '@gabiliz/forge-charts';
import { Table, type TableColumn } from '@gabiliz/forge-react';

interface Page {
  name: string;
  visits: (number | null)[];
  today: number;
}

const pages: Page[] = [
  { name: 'Home', visits: [820, 932, 901, 934, 1290, 1330, 1120, 1250, 1410], today: 1410 },
  { name: 'Pricing', visits: [90, 84, 86, 71, 66, 68, 52, 45, 41], today: 41 },
  { name: 'Docs', visits: [12, 30, 22, null, null, 41, 35, 47, 58], today: 58 },
];

const columns: TableColumn<Page>[] = [
  { key: 'name', header: 'Page', cell: (row) => row.name },
  {
    key: 'trend',
    header: 'Trend',
    cell: (row) => <Sparkline label={`${row.name}, last 9 days`} values={row.visits} showLast />,
  },
  { key: 'today', header: 'Today', align: 'end', cell: (row) => row.today },
];

export default function SparklineTable() {
  return (
    <Table caption="Visits by page" columns={columns} rows={pages} getRowId={(row) => row.name} />
  );
}
