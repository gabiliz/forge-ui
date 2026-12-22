import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { expectNoAxeViolations } from '../../test/axe.js';
import { Table, type TableColumn } from './table.js';

interface Person {
  id: string;
  name: string;
  age: number | null;
}
const rows: Person[] = [
  { id: 'a', name: 'Zoe', age: 9 },
  { id: 'b', name: 'Álvaro', age: null },
  { id: 'c', name: 'Bea', age: 30 },
];
const columns: TableColumn<Person>[] = [
  { key: 'name', header: 'Name', cell: (row) => row.name, sortBy: (row) => row.name },
  { key: 'age', header: 'Age', cell: (row) => row.age, sortBy: (row) => row.age, align: 'end' },
  { key: 'id', header: 'Id', cell: (row) => row.id },
];
const base = { caption: 'People', columns, rows, getRowId: (row: Person) => row.id };
const names = () => screen.getAllByRole('rowheader').map((cell) => cell.textContent);
const checkbox = (name: string) => screen.getByRole('checkbox', { name });

describe('Table', () => {
  it('sorts text by locale and numbers by value, with empty values last', async () => {
    const onSortChange = vi.fn();
    const { container } = render(<Table {...base} locale="pt-BR" onSortChange={onSortChange} />);
    expect(names()).toEqual(['Zoe', 'Álvaro', 'Bea']);
    await userEvent.click(screen.getByRole('button', { name: 'Name' }));
    expect(names()).toEqual(['Álvaro', 'Bea', 'Zoe']);
    expect(screen.getByRole('columnheader', { name: 'Name' })).toHaveAttribute(
      'aria-sort',
      'ascending',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Age' }));
    expect(names()).toEqual(['Zoe', 'Bea', 'Álvaro']);
    await userEvent.click(screen.getByRole('button', { name: 'Age' }));
    expect(names()).toEqual(['Bea', 'Zoe', 'Álvaro']);
    expect(onSortChange).toHaveBeenLastCalledWith({ key: 'age', direction: 'descending' });
    expect(container.querySelectorAll('[aria-sort]')).toHaveLength(1);
    await expectNoAxeViolations(container);
  });

  it('leaves the order alone when the rows come sorted', async () => {
    const onSortChange = vi.fn();
    const server = columns.map((column) => ({ ...column, sortBy: true as const }));
    render(<Table {...base} columns={server} onSortChange={onSortChange} />);
    await userEvent.click(screen.getByRole('button', { name: 'Name' }));
    expect(names()).toEqual(['Zoe', 'Álvaro', 'Bea']);
    expect(onSortChange).toHaveBeenCalledOnce();
  });

  it('selects rows and all of them, keeping the selection of other pages', async () => {
    const onSelectedChange = vi.fn();
    const { container } = render(
      <Table
        {...base}
        selectable
        defaultSelected={['other-page']}
        onSelectedChange={onSelectedChange}
      />,
    );
    const all = checkbox('Select all rows');
    expect(all).not.toBePartiallyChecked();
    await userEvent.click(checkbox('Select Bea'));
    expect(onSelectedChange).toHaveBeenLastCalledWith(['other-page', 'c']);
    expect(all).toBePartiallyChecked();
    await expectNoAxeViolations(container);
    await userEvent.click(all);
    expect(onSelectedChange).toHaveBeenLastCalledWith(['other-page', 'a', 'b', 'c']);
    expect(all).toBeChecked();
    await userEvent.click(all);
    expect(onSelectedChange).toHaveBeenLastCalledWith(['other-page']);
  });

  it('says when there is nothing to show', () => {
    render(<Table {...base} rows={[]} selectable labels={{ empty: 'Nobody here' }} />);
    expect(
      within(screen.getByRole('table', { name: 'People' })).getByText('Nobody here'),
    ).toBeVisible();
    expect(checkbox('Select all rows')).toBeDisabled();
  });
});
