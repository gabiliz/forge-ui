import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { expectNoAxeViolations } from '../../test/axe.js';
import { getPageItems } from './page-range.js';
import { Pagination } from './pagination.js';

describe('getPageItems', () => {
  const show = (page: number, count: number, siblings = 1) =>
    getPageItems(page, count, siblings)
      .map((item) => (typeof item === 'number' ? item : '…'))
      .join(' ');

  it.each([
    [1, 1, '1'],
    [1, 7, '1 2 3 4 5 6 7'],
    [1, 10, '1 2 3 4 5 … 10'],
    [4, 10, '1 2 3 4 5 … 10'],
    [5, 10, '1 … 4 5 6 … 10'],
    [7, 10, '1 … 6 7 8 9 10'],
    [10, 10, '1 … 6 7 8 9 10'],
  ])('page %i of %i', (page, count, expected) => {
    expect(show(page, count)).toBe(expected);
  });

  it('keeps the same length on every page and always includes the current one', () => {
    for (const siblings of [0, 1, 2]) {
      for (let page = 1; page <= 20; page++) {
        const items = getPageItems(page, 20, siblings);
        expect(items).toHaveLength(siblings * 2 + 5);
        expect(items).toContain(page);
        expect(new Set(items).size).toBe(items.length);
      }
    }
  });
});

describe('Pagination', () => {
  it('marks the current page and keeps the focus on Next at the end', async () => {
    const onPageChange = vi.fn();
    const { container } = render(
      <Pagination count={3} defaultPage={2} onPageChange={onPageChange} />,
    );
    const next = screen.getByRole('button', { name: 'Next page' });
    await userEvent.click(next);
    await userEvent.click(next);
    expect(onPageChange).toHaveBeenCalledExactlyOnceWith(3);
    expect(next).toHaveFocus();
    expect(next).toHaveAttribute('aria-disabled', 'true');
    expect(screen.getByRole('button', { name: 'Page 3' })).toHaveAttribute('aria-current', 'page');
    await expectNoAxeViolations(container);
  });

  it('renders links, with translated labels', async () => {
    const { container } = render(
      <Pagination
        count={3}
        page={1}
        getHref={(page) => `?page=${page}`}
        labels={{ navigation: 'Paginação', page: (page) => `Página ${page}`, previous: 'Anterior' }}
      />,
    );
    expect(screen.getByRole('navigation', { name: 'Paginação' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Página 2' })).toHaveAttribute('href', '?page=2');
    expect(screen.getByRole('link', { name: 'Anterior' })).not.toHaveAttribute('href');
    await expectNoAxeViolations(container);
  });
});
