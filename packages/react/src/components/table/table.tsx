'use client';

import { useControllableState } from '@gabiliz/forge-hooks';
import { type ReactNode, useEffect, useId, useMemo, useRef, useState } from 'react';
import { useLocale } from '../../primitives/use-environment.js';
import { VisuallyHidden } from '../../primitives/visually-hidden.js';
import checkboxStyles from '../checkbox/checkbox.module.css';
import styles from './table.module.css';

export type SortValue = string | number | Date | null | undefined;

export interface TableSort {
  /** `key` of the sorted column. */
  key: string;
  direction: 'ascending' | 'descending';
}

export interface TableColumn<Row> {
  key: string;
  header: ReactNode;
  cell: (row: Row) => ReactNode;
  /**
   * Makes the column sortable by the returned value. Empty values go last. Use `true` when the rows
   * already come sorted, for example from a server, and update them in `onSortChange`.
   */
  sortBy?: ((row: Row) => SortValue) | true;
  /** Use `end` for numbers. */
  align?: 'start' | 'end';
  /** The cells that name each row. Defaults to the first column. */
  rowHeader?: boolean;
}

export interface TableLabels {
  selectAll?: string;
  /** Read before the row header, as in "Select Ada Lovelace". */
  selectRow?: string;
  empty?: ReactNode;
}

export interface TableProps<Row> {
  /** Names the table. */
  caption: ReactNode;
  /** Keeps the caption for screen readers only. */
  captionHidden?: boolean;
  columns: TableColumn<Row>[];
  rows: Row[];
  /** A stable, unique id. Selection uses it. */
  getRowId: (row: Row) => string;
  sort?: TableSort | null;
  defaultSort?: TableSort | null;
  onSortChange?: (sort: TableSort) => void;
  /** Adds a checkbox to each row and one for all of them. */
  selectable?: boolean;
  /** Ids of the selected rows. Ids that are not in `rows` are kept, so selection survives paging. */
  selected?: string[];
  defaultSelected?: string[];
  onSelectedChange?: (selected: string[]) => void;
  /** Used to sort text. Defaults to the runtime locale. */
  locale?: string;
  /** Replaces the built-in English text. */
  labels?: TableLabels;
  className?: string;
}

const none: string[] = [];

function compare(a: SortValue, b: SortValue, collator: Intl.Collator): number {
  if (typeof a === 'string' && typeof b === 'string') return collator.compare(a, b);
  return Number(a) - Number(b);
}

/**
 * A native `<table>` with sorting and row selection. Sorting follows the WAI-ARIA APG example
 * (https://www.w3.org/WAI/ARIA/apg/patterns/table/examples/sortable-table/): a button in the header
 * and `aria-sort` on the sorted column.
 */
export function Table<Row>({
  caption,
  captionHidden = false,
  columns,
  rows,
  getRowId,
  sort: sortProp,
  defaultSort = null,
  onSortChange,
  selectable = false,
  selected: selectedProp,
  defaultSelected = none,
  onSelectedChange,
  locale: localeProp,
  labels,
  className,
}: TableProps<Row>) {
  const id = useId();
  const locale = useLocale(localeProp);
  const [sort, setSort] = useControllableState<TableSort | null>({
    value: sortProp,
    defaultValue: defaultSort,
    onChange: (next) => next && onSortChange?.(next),
    name: 'Table sort',
  });
  const [selected, setSelected] = useControllableState<string[]>({
    value: selectedProp,
    defaultValue: defaultSelected,
    onChange: onSelectedChange,
    name: 'Table selection',
  });

  const sortBy = columns.find((column) => column.key === sort?.key)?.sortBy;
  const direction = sort?.direction;
  const sortedRows = useMemo(() => {
    if (typeof sortBy !== 'function') return rows;
    const collator = new Intl.Collator(locale, { numeric: true });
    const sign = direction === 'descending' ? -1 : 1;
    return rows
      .map((row) => ({ row, value: sortBy(row) }))
      .sort((a, b) => {
        const [emptyA, emptyB] = [a.value == null, b.value == null];
        if (emptyA || emptyB) return Number(emptyA) - Number(emptyB);
        return sign * compare(a.value, b.value, collator);
      })
      .map(({ row }) => row);
  }, [rows, sortBy, direction, locale]);

  const rowIds = rows.map(getRowId);
  const selectedIds = new Set(selected);
  const selectedCount = rowIds.filter((rowId) => selectedIds.has(rowId)).length;
  const allSelected = rows.length > 0 && selectedCount === rows.length;
  const toggleAll = () => {
    const others = selected.filter((other) => !rowIds.includes(other));
    setSelected(allSelected ? others : [...others, ...rowIds]);
  };
  const toggleRow = (rowId: string) =>
    setSelected(
      selectedIds.has(rowId) ? selected.filter((other) => other !== rowId) : [...selected, rowId],
    );

  // A scroll container has to be reachable with the keyboard, but only when there is something to scroll.
  const scrollRef = useRef<HTMLElement>(null);
  const [overflows, setOverflows] = useState(false);
  useEffect(() => {
    const element = scrollRef.current;
    if (!element || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() =>
      setOverflows(element.scrollWidth > element.clientWidth),
    );
    observer.observe(element);
    if (element.firstElementChild) observer.observe(element.firstElementChild);
    return () => observer.disconnect();
  }, []);

  const headerKey = (columns.find((column) => column.rowHeader) ?? columns[0])?.key;
  return (
    <section
      ref={scrollRef}
      {...(overflows && { 'aria-labelledby': `${id}-caption`, tabIndex: 0 })}
      className={className ? `${styles.scroll} ${className}` : styles.scroll}
    >
      <table className={styles.table}>
        <caption id={`${id}-caption`} className={captionHidden ? styles.hidden : styles.caption}>
          {captionHidden ? <VisuallyHidden>{caption}</VisuallyHidden> : caption}
        </caption>
        <thead>
          <tr>
            {selectable && (
              <td className={styles.select}>
                <input
                  type="checkbox"
                  aria-label={labels?.selectAll ?? 'Select all rows'}
                  className={checkboxStyles.checkbox}
                  checked={allSelected}
                  disabled={rows.length === 0}
                  // There is no HTML attribute for the mixed state.
                  ref={(input) => {
                    if (input) input.indeterminate = selectedCount > 0 && !allSelected;
                  }}
                  onChange={toggleAll}
                />
              </td>
            )}
            {columns.map((column) => {
              const sorted = sort?.key === column.key ? sort.direction : undefined;
              return (
                <th
                  key={column.key}
                  scope="col"
                  aria-sort={column.sortBy ? sorted : undefined}
                  data-align={column.align}
                >
                  {column.sortBy ? (
                    <button
                      type="button"
                      className={styles.sort}
                      onClick={() =>
                        setSort({
                          key: column.key,
                          direction: sorted === 'ascending' ? 'descending' : 'ascending',
                        })
                      }
                    >
                      {column.header}
                      <svg aria-hidden="true" viewBox="0 0 16 16" width="16" height="16">
                        <path className={styles.up} d="M8 2.5l3.5 4h-7z" fill="currentColor" />
                        <path className={styles.down} d="M8 13.5l3.5-4h-7z" fill="currentColor" />
                      </svg>
                    </button>
                  ) : (
                    column.header
                  )}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {sortedRows.map((row) => {
            const rowId = getRowId(row);
            const domId = `${id}-${encodeURIComponent(rowId)}`;
            const isSelected = selectable && selectedIds.has(rowId);
            return (
              <tr key={rowId} data-selected={isSelected || undefined}>
                {selectable && (
                  <td className={styles.select}>
                    <input
                      type="checkbox"
                      id={`${domId}-select`}
                      aria-label={labels?.selectRow ?? 'Select'}
                      // Its own label followed by the row header: "Select Ada Lovelace".
                      aria-labelledby={`${domId}-select ${domId}-header`}
                      className={checkboxStyles.checkbox}
                      checked={isSelected}
                      onChange={() => toggleRow(rowId)}
                    />
                  </td>
                )}
                {columns.map((column) =>
                  column.key === headerKey ? (
                    <th
                      key={column.key}
                      id={`${domId}-header`}
                      scope="row"
                      data-align={column.align}
                    >
                      {column.cell(row)}
                    </th>
                  ) : (
                    <td key={column.key} data-align={column.align}>
                      {column.cell(row)}
                    </td>
                  ),
                )}
              </tr>
            );
          })}
          {rows.length === 0 && (
            <tr>
              <td colSpan={columns.length + (selectable ? 1 : 0)} className={styles.empty}>
                {labels?.empty ?? 'No results'}
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </section>
  );
}
