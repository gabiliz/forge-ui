import type { Meta, StoryObj } from '@storybook/react-vite';
import { Table, type TableColumn } from './table.js';

interface Person {
  name: string;
  role: string;
  commits: number | null;
}

const rows: Person[] = [
  { name: 'Ada Lovelace', role: 'Editor', commits: 128 },
  { name: 'Grace Hopper', role: 'Admin', commits: 1024 },
  { name: 'Alan Turing', role: 'Viewer', commits: null },
];

const columns: TableColumn<Person>[] = [
  { key: 'name', header: 'Name', cell: (row) => row.name, sortBy: (row) => row.name },
  { key: 'role', header: 'Role', cell: (row) => row.role },
  {
    key: 'commits',
    header: 'Commits',
    align: 'end',
    cell: (row) => row.commits ?? '–',
    sortBy: (row) => row.commits,
  },
];

const meta = {
  title: 'Components/Table',
  component: Table<Person>,
  args: { caption: 'Team', columns, rows, getRowId: (row) => row.name },
} satisfies Meta<typeof Table<Person>>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Sorted: Story = {
  args: { defaultSort: { key: 'commits', direction: 'descending' } },
};
export const Selectable: Story = {
  args: { selectable: true, defaultSelected: ['Grace Hopper'] },
};
export const Empty: Story = { args: { rows: [] } };
/** The box scrolls, and the keyboard can reach it. */
export const Narrow: Story = {
  decorators: [(Story) => <div style={{ width: '14rem' }}>{Story()}</div>],
};
