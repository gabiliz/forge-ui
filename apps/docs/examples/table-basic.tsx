'use client';

import { Table, type TableColumn } from '@gabiliz/forge-react';
import { useState } from 'react';

interface Invoice {
  id: string;
  customer: string;
  amount: number;
  dueDate: Date;
}

const invoices: Invoice[] = [
  { id: 'INV-001', customer: 'Ada Lovelace', amount: 1250, dueDate: new Date(2027, 0, 12) },
  { id: 'INV-002', customer: 'Grace Hopper', amount: 320, dueDate: new Date(2026, 11, 3) },
  { id: 'INV-003', customer: 'Alan Turing', amount: 8400, dueDate: new Date(2027, 1, 28) },
  { id: 'INV-004', customer: 'Katherine Johnson', amount: 990, dueDate: new Date(2027, 0, 5) },
];

const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const date = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium' });

const columns: TableColumn<Invoice>[] = [
  { key: 'id', header: 'Invoice', cell: (row) => row.id, sortBy: (row) => row.id },
  {
    key: 'customer',
    header: 'Customer',
    cell: (row) => row.customer,
    sortBy: (row) => row.customer,
  },
  {
    key: 'due',
    header: 'Due',
    cell: (row) => date.format(row.dueDate),
    sortBy: (row) => row.dueDate,
  },
  {
    key: 'amount',
    header: 'Amount',
    align: 'end',
    cell: (row) => money.format(row.amount),
    sortBy: (row) => row.amount,
  },
];

export default function TableBasic() {
  const [selected, setSelected] = useState<string[]>([]);

  return (
    <Table
      caption={`Open invoices, ${selected.length} selected`}
      columns={columns}
      rows={invoices}
      getRowId={(row) => row.id}
      defaultSort={{ key: 'due', direction: 'ascending' }}
      selectable
      selected={selected}
      onSelectedChange={setSelected}
    />
  );
}
