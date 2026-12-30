import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { expectNoAxeViolations } from '../../test/axe.js';
import { BarChart, type BarChartProps } from './bar-chart.js';

interface Row {
  day: string;
  a: number | null;
  b: number | null;
}
const data: Row[] = [
  { day: 'Mon', a: 10, b: 40 },
  { day: 'Tue', a: 0, b: null },
  { day: 'Wed', a: 30, b: -20 },
];

const Chart = (props: Partial<BarChartProps<Row>>) => (
  <BarChart
    caption="Visits by day"
    data={data}
    x={(row) => row.day}
    series={[
      { id: 'a', label: 'Alpha', y: (row) => row.a },
      { id: 'b', label: 'Beta', y: (row) => row.b },
    ]}
    locale="en-US"
    {...props}
  />
);
const plot = () => screen.getByRole('application', { name: 'Visits by day' });
const focusedPoint = () => document.activeElement?.getAttribute('aria-label');
const tooltip = () => document.querySelector<HTMLElement>('[data-forge-chart-tooltip]');
const table = () =>
  screen.getAllByRole('row').map((row) => [...row.children].map((cell) => cell.textContent));

afterEach(() => {
  vi.restoreAllMocks();
});

describe.each([false, true])('stacked: %s', (stacked) => {
  it('has no axe violations, with the tooltip and the table open', async () => {
    const { container } = render(
      <Chart stacked={stacked} defaultTableOpen defaultActivePoint={{ series: 'a', index: 0 }} />,
    );
    expect(plot()).toHaveAttribute('aria-roledescription', 'bar chart');
    await expectNoAxeViolations(container);
  });

  it('renders on the server', () => {
    expect(renderToString(<Chart stacked={stacked} />)).toContain('Wed');
  });
});

describe('grouped', () => {
  it('tells a zero from a missing value, to a screen reader and in the table', async () => {
    render(<Chart defaultTableOpen />);
    await userEvent.tab();
    await userEvent.keyboard('{ArrowRight}');
    expect(focusedPoint()).toBe('Tue, Alpha, 0, 2 of 3');
    await userEvent.keyboard('{ArrowDown}');
    expect(focusedPoint()).toBe('Tue, Beta, No data, 2 of 3');
    expect(table()).toEqual([
      ['Category', 'Alpha', 'Beta'],
      ['Mon', '10', '40'],
      ['Tue', '0', 'No data'],
      ['Wed', '30', '-20'],
    ]);
  });
});

describe('stacked', () => {
  it('gives each series its own value, and the total', async () => {
    render(<Chart stacked defaultTableOpen />);
    await userEvent.tab();
    expect(focusedPoint()).toBe('Mon, Alpha, 10, total 50, 1 of 3');
    // The same order as the segments, from top to bottom.
    expect(tooltip()).toHaveTextContent('MonBeta40Alpha10Total50');
    await userEvent.keyboard('{ArrowUp}{End}');
    expect(focusedPoint()).toBe('Wed, Beta, -20, total 10, 3 of 3');
    expect(table()).toEqual([
      ['Category', 'Alpha', 'Beta', 'Total'],
      ['Mon', '10', '40', '50'],
      ['Tue', '0', 'No data', '0'],
      ['Wed', '30', '-20', '10'],
    ]);
  });

  it('can translate the total', async () => {
    render(
      <Chart
        stacked
        defaultTableOpen
        labels={{ total: 'Soma', point: ({ x, y, total }) => `${x}: ${y} de ${total}` }}
      />,
    );
    await userEvent.tab();
    expect(focusedPoint()).toBe('Mon: 10 de 50');
    expect(tooltip()).toHaveTextContent('Soma50');
    expect(screen.getByRole('columnheader', { name: 'Soma' })).toBeInTheDocument();
  });
});

it('picks the bar under the pointer, not the closest value', () => {
  // The plot is 300 by 100, so each category has two bars of 40 pixels.
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(
    new DOMRect(0, 0, 300, 100),
  );
  const onActivePointChange = vi.fn();
  render(<Chart onActivePointChange={onActivePointChange} />);
  // Low, where the value of Alpha is, but on the bar of Beta.
  fireEvent.pointerMove(plot(), { clientX: 60, clientY: 60, pointerType: 'mouse' });
  expect(onActivePointChange).toHaveBeenLastCalledWith({ series: 'b', index: 0 });
  fireEvent.pointerMove(plot(), { clientX: 40, clientY: 5, pointerType: 'mouse' });
  expect(onActivePointChange).toHaveBeenLastCalledWith({ series: 'a', index: 0 });
});

it('takes a function to write the categories', () => {
  render(<Chart xFormat={(day) => `${day}.`} defaultTableOpen />);
  expect(screen.getByRole('rowheader', { name: 'Mon.' })).toBeInTheDocument();
});
