import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { expectNoAxeViolations } from '../../test/axe.js';
import { LineChart, type LineChartProps } from './line-chart.js';

interface Row {
  day: Date;
  a: number | null;
  b: number | null;
}

const data: Row[] = [
  { day: new Date('2027-01-01'), a: 10, b: 40 },
  { day: new Date('2027-01-02'), a: 20, b: null },
  { day: new Date('2027-01-03'), a: 30, b: 20 },
];
const series = [
  { id: 'a', label: 'Alpha', y: (row: Row) => row.a },
  { id: 'b', label: 'Beta', y: (row: Row) => row.b },
];

const Chart = (props: Partial<LineChartProps<Row, Date>>) => (
  <LineChart
    caption="Visits by day"
    data={data}
    x={(row) => row.day}
    series={series}
    locale="en-US"
    {...props}
  />
);

const plot = () => screen.getByRole('application', { name: 'Visits by day' });
const focusedPoint = () => document.activeElement?.getAttribute('aria-label');
const tooltip = () => document.querySelector<HTMLElement>('[data-forge-chart-tooltip]');

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('semantics', () => {
  it('has no axe violations, with the tooltip and the table open', async () => {
    const { container } = render(
      <Chart
        summary="Alpha grew."
        xLabel="Day"
        yLabel="Visits"
        defaultTableOpen
        defaultActivePoint={{ series: 'a', index: 1 }}
      />,
    );
    await expectNoAxeViolations(container);
  });

  it('names the figure, the plot and the table', () => {
    render(<Chart defaultTableOpen captionHidden summary="Alpha grew." />);
    expect(screen.getByRole('figure', { name: 'Visits by day' })).toBeInTheDocument();
    expect(plot()).toHaveAccessibleDescription(/arrow keys/);
    expect(plot()).toHaveAttribute('aria-roledescription', 'line chart');
    expect(screen.getByRole('table', { name: 'Visits by day' })).toBeInTheDocument();
    expect(screen.getByText('Alpha grew.')).toBeVisible();
  });

  it('shows a legend for more than one series, unless told otherwise', () => {
    const { rerender } = render(<Chart />);
    expect(within(screen.getByRole('list')).getAllByRole('listitem')).toHaveLength(2);
    rerender(<Chart series={series.slice(0, 1)} />);
    expect(screen.queryByRole('list')).toBeNull();
    rerender(<Chart legend={false} />);
    expect(screen.queryByRole('list')).toBeNull();
  });
});

describe('keyboard', () => {
  it('is one tab stop, followed by the table button', async () => {
    render(<Chart />);
    await userEvent.tab();
    expect(focusedPoint()).toBe('Jan 1, 2027, Alpha, 10, 1 of 3');
    await userEvent.tab();
    expect(screen.getByRole('button', { name: 'Data table' })).toHaveFocus();
    await userEvent.tab({ shift: true });
    expect(focusedPoint()).toBe('Jan 1, 2027, Alpha, 10, 1 of 3');
  });

  it('moves the focus between points and series, and says when there is no value', async () => {
    render(<Chart />);
    await userEvent.tab();
    await userEvent.keyboard('{ArrowRight}');
    expect(focusedPoint()).toBe('Jan 2, 2027, Alpha, 20, 2 of 3');
    await userEvent.keyboard('{ArrowDown}');
    expect(focusedPoint()).toBe('Jan 2, 2027, Beta, No data, 2 of 3');
    await userEvent.keyboard('{End}');
    expect(focusedPoint()).toBe('Jan 3, 2027, Beta, 20, 3 of 3');
    await userEvent.keyboard('{ArrowRight}');
    expect(focusedPoint()).toBe('Jan 3, 2027, Beta, 20, 3 of 3');
    await userEvent.keyboard('{Home}{ArrowUp}');
    expect(focusedPoint()).toBe('Jan 1, 2027, Alpha, 10, 1 of 3');
    // Only one point is ever exposed.
    expect(within(plot()).getAllByRole('img')).toHaveLength(1);
  });

  it('comes back to the same point', async () => {
    render(<Chart />);
    await userEvent.tab();
    await userEvent.keyboard('{End}');
    await userEvent.tab();
    expect(tooltip()).toBeNull();
    await userEvent.tab({ shift: true });
    expect(focusedPoint()).toBe('Jan 3, 2027, Alpha, 30, 3 of 3');
    expect(tooltip()).toHaveTextContent('Jan 3, 2027');
  });

  it('hides the tooltip with Escape, and nothing around the chart sees it', async () => {
    const onKeyDown = vi.fn();
    render(
      // biome-ignore lint/a11y: stands for a Dialog.
      <div onKeyDown={onKeyDown}>
        <Chart />
      </div>,
    );
    await userEvent.tab();
    expect(tooltip()).toHaveTextContent('Beta40');
    onKeyDown.mockClear();
    await userEvent.keyboard('{Escape}');
    expect(tooltip()).toBeNull();
    expect(onKeyDown).not.toHaveBeenCalled();
    expect(focusedPoint()).toContain('Alpha, 10');
    // The next one is not for the chart.
    await userEvent.keyboard('{Escape}');
    expect(onKeyDown).toHaveBeenCalled();
    await userEvent.keyboard('{ArrowRight}');
    expect(tooltip()).toHaveTextContent('Jan 2, 2027');
  });

  it('leaves shortcuts of the browser alone', async () => {
    render(<Chart />);
    await userEvent.tab();
    await userEvent.keyboard('{Alt>}{ArrowRight}{/Alt}');
    expect(focusedPoint()).toContain('1 of 3');
  });

  it('stays usable when the data shrinks', async () => {
    const { rerender } = render(<Chart />);
    await userEvent.tab();
    await userEvent.keyboard('{End}');
    rerender(<Chart data={data.slice(0, 2)} />);
    expect(focusedPoint()).toBe('Jan 1, 2027, Alpha, 10, 1 of 2');
    await userEvent.keyboard('{ArrowRight}');
    expect(focusedPoint()).toBe('Jan 2, 2027, Alpha, 20, 2 of 2');
  });
});

describe('active point', () => {
  it('reports each change once', async () => {
    const onActivePointChange = vi.fn();
    render(<Chart onActivePointChange={onActivePointChange} />);
    await userEvent.tab();
    await userEvent.keyboard('{ArrowRight}{ArrowUp}{Escape}');
    expect(onActivePointChange.mock.calls.map(([point]) => point)).toEqual([
      { series: 'a', index: 0 },
      { series: 'a', index: 1 },
      null,
    ]);
  });

  it('can be controlled', async () => {
    const onActivePointChange = vi.fn();
    render(
      <Chart activePoint={{ series: 'a', index: 2 }} onActivePointChange={onActivePointChange} />,
    );
    expect(tooltip()).toHaveTextContent('Jan 3, 2027');
    await userEvent.tab();
    expect(onActivePointChange).toHaveBeenLastCalledWith({ series: 'a', index: 0 });
    expect(tooltip()).toHaveTextContent('Jan 3, 2027');
  });

  it('uses the index in `data`, also when it is not sorted', async () => {
    const onActivePointChange = vi.fn();
    render(<Chart data={data.toReversed()} onActivePointChange={onActivePointChange} />);
    await userEvent.tab();
    expect(focusedPoint()).toContain('Jan 1, 2027');
    expect(onActivePointChange).toHaveBeenLastCalledWith({ series: 'a', index: 2 });
  });

  it('ignores a point that does not exist', () => {
    render(<Chart defaultActivePoint={{ series: 'gone', index: 9 }} />);
    expect(tooltip()).toBeNull();
  });
});

describe('pointer', () => {
  /** jsdom has no layout. The plot is 100 by 100. */
  const layout = () =>
    vi
      .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
      .mockReturnValue(new DOMRect(0, 0, 100, 100));

  it('shows the closest point, and hides it a moment after the pointer leaves', () => {
    vi.useFakeTimers();
    layout();
    render(<Chart />);
    fireEvent.pointerMove(plot(), { clientX: 45, clientY: 50, pointerType: 'mouse' });
    expect(tooltip()).toHaveTextContent('Jan 2, 2027');
    fireEvent.pointerLeave(plot(), { pointerType: 'mouse' });
    expect(tooltip()).not.toBeNull();
    // WCAG 1.4.13: the pointer can move onto the tooltip.
    fireEvent.pointerEnter(tooltip() as HTMLElement);
    act(() => vi.advanceTimersByTime(1000));
    expect(tooltip()).not.toBeNull();
    fireEvent.pointerLeave(tooltip() as HTMLElement, { pointerType: 'mouse' });
    act(() => vi.advanceTimersByTime(1000));
    expect(tooltip()).toBeNull();
  });

  it('does not come back on the same point after Escape', () => {
    layout();
    render(<Chart />);
    fireEvent.pointerMove(plot(), { clientX: 1, clientY: 90, pointerType: 'mouse' });
    fireEvent.keyDown(document.body, { key: 'Escape' });
    fireEvent.pointerMove(plot(), { clientX: 2, clientY: 90, pointerType: 'mouse' });
    expect(tooltip()).toBeNull();
    fireEvent.pointerMove(plot(), { clientX: 99, clientY: 90, pointerType: 'mouse' });
    expect(tooltip()).toHaveTextContent('Jan 3, 2027');
  });

  it('stays after a touch, until a tap somewhere else', () => {
    vi.useFakeTimers();
    layout();
    render(<Chart />);
    fireEvent.pointerDown(plot(), { clientX: 99, clientY: 50, pointerType: 'touch' });
    fireEvent.pointerLeave(plot(), { pointerType: 'touch' });
    act(() => vi.advanceTimersByTime(1000));
    expect(tooltip()).toHaveTextContent('Jan 3, 2027');
    fireEvent.pointerDown(document.body);
    expect(tooltip()).toBeNull();
  });

  it('gives the keyboard its place', async () => {
    layout();
    render(<Chart />);
    fireEvent.pointerDown(plot(), { clientX: 99, clientY: 90, pointerType: 'mouse' });
    await userEvent.tab();
    expect(focusedPoint()).toContain('3 of 3');
  });
});

describe('in an app', () => {
  const layout = () =>
    vi
      .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
      .mockReturnValue(new DOMRect(0, 0, 100, 100));
  const axis = () => plot().nextElementSibling as HTMLElement;

  it('takes a minimum of digits without a maximum', () => {
    const { container } = render(<Chart yFormat={{ minimumFractionDigits: 2 }} />);
    expect(container).toHaveTextContent('40.00');
  });

  describe('size', () => {
    let width = 0;
    let observers: { run: () => void; elements: Set<Element> }[] = [];
    const resize = (next: number) =>
      act(() => {
        width = next;
        for (const { run, elements } of observers) if (elements.size > 0) run();
      });
    const months = Array.from({ length: 12 }, (_, month) => ({
      day: new Date(Date.UTC(2027, month, 1)),
      a: month,
      b: null,
    }));
    const labels = () => axis().children.length;

    beforeEach(() => {
      width = 0;
      observers = [];
      vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(function (
        this: HTMLElement,
      ) {
        return this.isConnected ? width : 0;
      });
      vi.stubGlobal(
        'ResizeObserver',
        class {
          elements = new Set<Element>();
          constructor(public run: () => void) {
            observers.push(this);
          }
          observe(element: Element) {
            this.elements.add(element);
          }
          disconnect() {
            this.elements.clear();
          }
        },
      );
    });
    afterEach(() => vi.unstubAllGlobals());

    it('is measured when the data arrives, and again after the chart was empty', () => {
      width = 224;
      const { rerender } = render(<Chart data={months} />);
      const narrow = labels();
      expect(narrow).toBeLessThan(6);
      resize(900);
      expect(labels()).toBeGreaterThan(narrow);

      rerender(<Chart data={[]} />);
      resize(224);
      rerender(<Chart data={months} />);
      expect(labels()).toBe(narrow);
      resize(900);
      expect(labels()).toBeGreaterThan(narrow);
    });

    it('is measured when a chart that started empty gets data', () => {
      width = 224;
      const { rerender } = render(<Chart data={[]} />);
      rerender(<Chart data={months} />);
      expect(labels()).toBeLessThan(6);
      resize(900);
      expect(labels()).toBeGreaterThan(6);
    });

    it('is measured when a hidden tab shows', () => {
      render(<Chart data={months} />);
      const hidden = labels();
      resize(224);
      expect(labels()).toBeLessThan(hidden);
      // Hiding it again changes nothing.
      const shown = labels();
      resize(0);
      expect(labels()).toBe(shown);
    });
  });

  it('describes the plot and the table with the title of the y axis, and not the points', async () => {
    render(<Chart yLabel="Temperature (°C)" defaultTableOpen />);
    const description = /^Temperature \(°C\) Left and right arrow keys/;
    expect(plot()).toHaveAccessibleDescription(description);
    expect(screen.getByRole('table')).toHaveAccessibleDescription('Temperature (°C)');
    await userEvent.tab();
    expect(focusedPoint()).toBe('Jan 1, 2027, Alpha, 10, 1 of 3');
    expect(document.activeElement).not.toHaveAccessibleDescription();
  });

  it('describes nothing with a title that does not exist', () => {
    render(<Chart defaultTableOpen />);
    expect(plot()).toHaveAccessibleDescription(/^Left and right/);
    expect(screen.getByRole('table')).not.toHaveAttribute('aria-describedby');
  });

  it('shows the tooltip after a tap on the x axis', () => {
    layout();
    render(<Chart />);
    fireEvent.pointerDown(axis(), { clientX: 99, clientY: 110, pointerType: 'touch' });
    expect(tooltip()).toHaveTextContent('Jan 3, 2027');
    fireEvent.pointerDown(axis(), { clientX: 1, clientY: 110, pointerType: 'touch' });
    expect(tooltip()).toHaveTextContent('Jan 1, 2027');
    fireEvent.pointerDown(document.body, { pointerType: 'touch' });
    expect(tooltip()).toBeNull();
  });

  describe('Escape', () => {
    const pressTwice = async (props: Partial<LineChartProps<Row, Date>>) => {
      const onKeyDown = vi.fn();
      render(
        // biome-ignore lint/a11y: stands for a Dialog.
        <div onKeyDown={onKeyDown}>
          <button type="button">Outside</button>
          <Chart {...props} />
        </div>,
      );
      screen.getByRole('button', { name: 'Outside' }).focus();
      await userEvent.keyboard('{Escape}');
      const first = onKeyDown.mock.calls.length;
      await userEvent.keyboard('{Escape}');
      return [first, onKeyDown.mock.calls.length];
    };
    const point = { series: 'a', index: 2 };

    it('is not for the chart when the app keeps the point active', async () => {
      expect(await pressTwice({ activePoint: point })).toEqual([1, 2]);
      expect(tooltip()).not.toBeNull();
    });

    it('goes to the chart only once when the app refuses to close the tooltip', async () => {
      const onActivePointChange = vi.fn();
      expect(await pressTwice({ activePoint: point, onActivePointChange })).toEqual([0, 1]);
      expect(onActivePointChange).toHaveBeenCalledWith(null);
    });

    it('closes a tooltip that was open from the start first', async () => {
      expect(await pressTwice({ defaultActivePoint: point })).toEqual([0, 1]);
      expect(tooltip()).toBeNull();
    });

    it('closes the tooltip every time that it comes back', async () => {
      const onKeyDown = vi.fn();
      render(
        // biome-ignore lint/a11y: stands for a Dialog.
        <div onKeyDown={onKeyDown}>
          <Chart />
        </div>,
      );
      await userEvent.tab();
      await userEvent.keyboard('{Escape}{ArrowRight}');
      onKeyDown.mockClear();
      await userEvent.keyboard('{Escape}');
      expect(tooltip()).toBeNull();
      expect(onKeyDown).not.toHaveBeenCalled();
    });
  });

  it('keeps the point of the keyboard when the pointer left just before', () => {
    vi.useFakeTimers();
    layout();
    render(<Chart />);
    act(() => within(plot()).getByRole('img').focus());
    // On another point than the keyboard.
    fireEvent.pointerMove(plot(), { clientX: 99, clientY: 90, pointerType: 'mouse' });
    fireEvent.pointerLeave(plot(), { pointerType: 'mouse' });
    fireEvent.keyDown(document.activeElement as Element, { key: 'ArrowRight' });
    act(() => vi.advanceTimersByTime(1000));
    expect(focusedPoint()).toContain('Jan 2, 2027');
    expect(tooltip()).toHaveTextContent('Jan 2, 2027');
  });

  it('closes the tooltip when the pointer enters and leaves at once', () => {
    vi.useFakeTimers();
    layout();
    render(<Chart />);
    act(() => {
      const at = { bubbles: true, clientX: 1, clientY: 90, pointerType: 'mouse' };
      plot().dispatchEvent(new PointerEvent('pointermove', at));
      plot().dispatchEvent(new PointerEvent('pointerout', { ...at, relatedTarget: document.body }));
    });
    act(() => vi.advanceTimersByTime(1000));
    expect(tooltip()).toBeNull();
  });

  it('keeps the focus and the tooltip after a click', async () => {
    layout();
    render(<Chart />);
    await userEvent.tab();
    const target = plot();
    await userEvent.pointer({ target, coords: { clientX: 99, clientY: 90 }, keys: '[MouseLeft]' });
    expect(focusedPoint()).toContain('Jan 3, 2027');
    expect(tooltip()).toHaveTextContent('Jan 3, 2027');
  });
});

describe('data table', () => {
  it('has the same values as the chart', async () => {
    const onTableOpenChange = vi.fn();
    render(<Chart xLabel="Day" onTableOpenChange={onTableOpenChange} />);
    const button = screen.getByRole('button', { name: 'Data table', expanded: false });
    expect(button).toHaveAccessibleDescription('Visits by day');
    await userEvent.click(button);
    expect(onTableOpenChange).toHaveBeenCalledWith(true);
    expect(button).toHaveAttribute('aria-expanded', 'true');
    const rows = screen
      .getAllByRole('row')
      .map((row) => [...row.children].map((cell) => cell.textContent));
    expect(rows).toEqual([
      ['Day', 'Alpha', 'Beta'],
      ['Jan 1, 2027', '10', '40'],
      ['Jan 2, 2027', '20', 'No data'],
      ['Jan 3, 2027', '30', '20'],
    ]);
  });

  it('can be controlled', async () => {
    render(<Chart tableOpen={false} />);
    await userEvent.click(screen.getByRole('button', { name: 'Data table' }));
    expect(screen.queryByRole('table')).toBeNull();
  });
});

describe('data', () => {
  it('draws one path per run of values', () => {
    const { container } = render(<Chart />);
    const paths = [...container.querySelectorAll('svg[viewBox="0 0 100 100"] path')];
    expect(paths.map((path) => path.getAttribute('d')?.match(/M/g)?.length ?? 0)).toEqual([1, 0]);
  });

  it.each([
    ['no rows', []],
    ['no values', data.map((row) => ({ ...row, a: null, b: null }))],
  ])('says so when there are %s', async (_, rows) => {
    const { container } = render(
      <Chart data={rows} defaultActivePoint={{ series: 'a', index: 0 }} />,
    );
    expect(screen.getByText('No data to show')).toBeVisible();
    expect(screen.queryByRole('application')).toBeNull();
    expect(screen.queryByRole('button')).toBeNull();
    expect(tooltip()).toBeNull();
    await expectNoAxeViolations(container);
  });

  it('draws one point', async () => {
    render(<Chart data={data.slice(0, 1)} />);
    await userEvent.tab();
    expect(focusedPoint()).toBe('Jan 1, 2027, Alpha, 10, 1 of 1');
  });

  it('keeps the page small with 1,000 points', () => {
    const rows = Array.from({ length: 1000 }, (_, index) => index);
    const { container } = render(
      <LineChart
        caption="Many"
        data={rows}
        x={(row) => row}
        series={[1, 2, 3].map((id) => ({
          id: String(id),
          label: String(id),
          y: (row: number) => row * id,
        }))}
      />,
    );
    expect(container.querySelectorAll('*').length).toBeLessThan(200);
  });
});

describe('text', () => {
  it('replaces every built-in text, and formats with the locale', async () => {
    const { container } = render(
      <Chart
        locale="pt-BR"
        yFormat={{ style: 'currency', currency: 'BRL' }}
        defaultTableOpen
        labels={{
          chart: 'gráfico de linhas',
          dataPoint: 'ponto',
          instructions: 'Use as setas.',
          point: ({ series: name, x, y, position, count }) =>
            `${x}, ${name}: ${y} (${position} de ${count})`,
          missing: 'Sem dados',
          table: 'Tabela',
          date: 'Data',
        }}
      />,
    );
    await userEvent.tab();
    expect(focusedPoint()?.replaceAll('\u00a0', ' ')).toBe(
      '1 de jan. de 2027, Alpha: R$ 10,00 (1 de 3)',
    );
    expect(container.outerHTML).not.toMatch(/No data|arrow|Data table|data point|line chart|Date/);
  });

  it('takes functions, which know where the text goes', () => {
    render(
      <Chart
        defaultTableOpen
        yFormat={(value, { place }) => (place === 'axis' ? `~${value}` : `${value} visits`)}
        xFormat={(day) => `day ${day.getUTCDate()}`}
      />,
    );
    expect(screen.getByText('~20')).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: '10 visits' })).toBeInTheDocument();
    expect(screen.getByRole('rowheader', { name: 'day 3' })).toBeInTheDocument();
  });
});

describe('server render', () => {
  const RealFormat = Intl.DateTimeFormat;
  /** Simulates the environment's default locale and time zone. Explicit ones are untouched. */
  const setRuntime = (locale: string, timeZone: string) => {
    Intl.DateTimeFormat = class extends RealFormat {
      constructor(requested?: Intl.LocalesArgument, options?: Intl.DateTimeFormatOptions) {
        super(requested ?? locale, { timeZone, ...options });
      }
    } as typeof Intl.DateTimeFormat;
  };
  afterEach(() => {
    Intl.DateTimeFormat = RealFormat;
  });

  it('hydrates in another locale and time zone without a mismatch', async () => {
    const element = (
      <LineChart
        caption="Visits"
        data={data}
        x={(row) => row.day}
        series={series}
        defaultTableOpen
        defaultActivePoint={{ series: 'a', index: 0 }}
      />
    );
    setRuntime('en-US', 'UTC');
    const container = document.createElement('div');
    container.innerHTML = renderToString(element);
    document.body.append(container);
    expect(container.textContent).toContain('Jan 1, 2027');
    // The lines are already there, at every width.
    expect(container.querySelector('path[d^="M0,"]')).not.toBeNull();

    setRuntime('pt-BR', 'America/Sao_Paulo');
    const errors: unknown[] = [];
    const root = await act(async () =>
      hydrateRoot(container, element, { onRecoverableError: (error) => errors.push(error) }),
    );
    expect(errors).toEqual([]);
    expect(container.textContent).toContain('1 de jan. de 2027');
    await act(async () => root.unmount());
    container.remove();
  });
});
