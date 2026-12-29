import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { expectNoAxeViolations } from '../../test/axe.js';
import { DatePicker, DateRangePicker } from '../date-picker/date-picker.js';
import { Calendar, RangeCalendar } from './calendar.js';
import type { CalendarDate } from './date-utils.js';

const d = (year: number, month: number, day: number): CalendarDate => ({ year, month, day });
const focusedDay = () => document.activeElement?.getAttribute('data-date');
const title = () => screen.getByRole('heading', { level: 2 });

describe('Calendar', () => {
  it('renders an APG grid with localized weekdays and passes axe', async () => {
    render(<Calendar locale="en-US" defaultValue={d(2027, 3, 10)} />);
    const grid = screen.getByRole('grid', { name: 'March 2027' });
    const headers = within(grid).getAllByRole('columnheader');
    expect(headers.map((h) => h.textContent)).toEqual([
      'Sun',
      'Mon',
      'Tue',
      'Wed',
      'Thu',
      'Fri',
      'Sat',
    ]);
    expect(
      within(grid).getByRole('button', { name: 'Wednesday, March 10, 2027' }).parentElement,
    ).toHaveAttribute('aria-selected', 'true');
    await expectNoAxeViolations();
  });

  it('uses the locale for names and the first day of the week', () => {
    render(<Calendar locale="de-DE" defaultValue={d(2027, 3, 10)} />);
    expect(title()).toHaveTextContent('März 2027');
    expect(screen.getAllByRole('columnheader')[0]).toHaveTextContent('Mo');
  });

  it('uses the locale numbering system for day numbers', () => {
    render(<Calendar locale="ar-EG" defaultValue={d(2027, 3, 10)} />);
    expect(screen.getByRole('button', { name: /١٠/ })).toHaveTextContent('١٠');
  });

  it('has exactly one tabbable day (roving tabindex)', () => {
    render(<Calendar defaultValue={d(2027, 3, 10)} />);
    const tabbable = screen
      .getAllByRole('button')
      .filter((b) => b.dataset.date && b.tabIndex === 0);
    expect(tabbable.map((b) => b.dataset.date)).toEqual(['2027-03-10']);
  });

  it('moves focus with the APG keys and changes month at the edges', async () => {
    const user = userEvent.setup();
    render(<Calendar locale="en-US" defaultValue={d(2027, 3, 31)} autoFocus />);
    expect(focusedDay()).toBe('2027-03-31');

    await user.keyboard('{ArrowRight}');
    expect(focusedDay()).toBe('2027-04-01');
    expect(title()).toHaveTextContent('April 2027');

    await user.keyboard('{ArrowUp}');
    expect(focusedDay()).toBe('2027-03-25');
    await user.keyboard('{Home}');
    expect(focusedDay()).toBe('2027-03-21'); // Sunday
    await user.keyboard('{End}');
    expect(focusedDay()).toBe('2027-03-27');
    await user.keyboard('{PageDown}');
    expect(focusedDay()).toBe('2027-04-27');
    await user.keyboard('{Shift>}{PageUp}{/Shift}');
    expect(focusedDay()).toBe('2026-04-27');
  });

  it('mirrors horizontal arrows in RTL', async () => {
    const user = userEvent.setup();
    render(
      <div dir="rtl" style={{ direction: 'rtl' }}>
        <Calendar defaultValue={d(2027, 3, 10)} autoFocus />
      </div>,
    );
    await user.keyboard('{ArrowLeft}');
    expect(focusedDay()).toBe('2027-03-11');
  });

  it('clamps navigation and ignores clicks on unavailable days', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <Calendar
        locale="en-US"
        defaultValue={d(2027, 3, 10)}
        min={d(2027, 3, 5)}
        max={d(2027, 3, 20)}
        isDateUnavailable={(date) => date.day === 15}
        onChange={onChange}
        autoFocus
      />,
    );
    expect(screen.getByRole('button', { name: 'Previous month' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    await user.keyboard('{PageUp}');
    expect(focusedDay()).toBe('2027-03-05');

    const unavailable = screen.getByRole('button', { name: 'Monday, March 15, 2027' });
    expect(unavailable).toHaveAttribute('aria-disabled', 'true');
    await user.click(unavailable);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('keeps the focus on the month buttons at min and max', async () => {
    const user = userEvent.setup();
    render(
      <Calendar
        locale="en-US"
        defaultValue={d(2027, 3, 10)}
        min={d(2027, 2, 5)}
        max={d(2027, 4, 20)}
      />,
    );
    for (const [name, month] of [
      ['Previous month', 'February 2027'],
      ['Next month', 'April 2027'],
    ] as const) {
      const button = screen.getByRole('button', { name });
      await user.click(button);
      await user.click(button);
      await user.click(button);
      expect(title()).toHaveTextContent(month);
      expect(button).toBeEnabled();
      expect(button).toHaveAttribute('aria-disabled', 'true');
      expect(button).toHaveFocus();
    }
  });

  it('jumps to another year from the title, within min and max', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<Calendar locale="en-US" defaultValue={d(2024, 2, 29)} />);
    const year = () => screen.getByRole<HTMLSelectElement>('combobox', { name: 'Year' });
    await user.selectOptions(year(), '1990');
    expect(title()).toHaveTextContent('February 1990');
    expect(year()).toHaveFocus();
    await expectNoAxeViolations();

    rerender(
      <Calendar locale="en-US" min={d(1990, 6, 1)} max={d(1992, 5, 31)} labels={{ year: 'Ano' }} />,
    );
    const limited = screen.getByRole<HTMLSelectElement>('combobox', { name: 'Ano' });
    expect([...limited.options].map((option) => option.value)).toEqual(['1990', '1991', '1992']);
    await user.selectOptions(limited, '1992');
    expect(title()).toHaveTextContent('February 1992');
    await user.selectOptions(limited, '1990');
    expect(title()).toHaveTextContent('June 1990');
  });

  it('shows the years as the locale writes them', () => {
    render(<Calendar locale="ar-EG" defaultValue={d(2027, 3, 10)} />);
    expect(screen.getByRole('option', { name: '٢٠٢٧' })).toBeInTheDocument();
  });

  it('has no year control when there is only one year', () => {
    render(<Calendar min={d(2027, 1, 1)} max={d(2027, 12, 31)} />);
    expect(screen.queryByRole('combobox')).toBeNull();
  });

  it('selects with Enter and marks today', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Calendar onChange={onChange} autoFocus />);
    expect(document.activeElement).toHaveAttribute('aria-current', 'date');
    await user.keyboard('{ArrowRight}{Enter}');
    expect(onChange).toHaveBeenCalledOnce();
  });
});

describe('RangeCalendar', () => {
  it('selects a range in two steps, in either order, with a preview', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <RangeCalendar
        locale="en-US"
        defaultValue={{ start: d(2027, 3, 1), end: d(2027, 3, 1) }}
        onChange={onChange}
        autoFocus
      />,
    );
    const day = (n: number) => screen.getByRole('button', { name: new RegExp(`March ${n},`) });

    await user.click(day(12));
    await user.hover(day(8));
    expect(day(10).parentElement).toHaveAttribute('data-range', 'middle');
    expect(onChange).not.toHaveBeenCalled();

    await user.click(day(8));
    expect(onChange).toHaveBeenCalledWith({ start: d(2027, 3, 8), end: d(2027, 3, 12) });
    expect(day(8).parentElement).toHaveAttribute('data-range', 'start');
    expect(day(12).parentElement).toHaveAttribute('data-range', 'end');
  });
});

describe('RangeCalendar announcements', () => {
  it('says that the start was chosen and the end is missing', async () => {
    const user = userEvent.setup();
    const { rerender } = render(
      <RangeCalendar locale="en-US" defaultValue={{ start: d(2027, 3, 1), end: d(2027, 3, 2) }} />,
    );
    const status = screen.getByRole('status');
    expect(status).toBeEmptyDOMElement();
    await user.click(screen.getByRole('button', { name: /March 12,/ }));
    expect(status).toHaveTextContent(
      'Start date: Friday, March 12, 2027. Now choose the end date.',
    );
    rerender(
      <RangeCalendar locale="pt-BR" labels={{ startSelected: (date) => `Início: ${date}` }} />,
    );
    expect(status).toHaveTextContent('Início: sexta-feira, 12 de março de 2027');
    await user.click(screen.getByRole('button', { name: /15 de março/ }));
    expect(status).toBeEmptyDOMElement();
  });
});

describe('DatePicker', () => {
  it('opens on the selected date, selects, closes and returns focus', async () => {
    const user = userEvent.setup();
    render(
      <form>
        <DatePicker label="Due date" locale="en-US" name="due" defaultValue={d(2027, 3, 10)} />
      </form>,
    );
    const trigger = screen.getByRole('button', { name: 'Due date Mar 10, 2027' });
    expect(trigger).toHaveAttribute('aria-haspopup', 'dialog');

    await user.click(trigger);
    expect(screen.getByRole('dialog', { name: 'Choose date' })).toBeInTheDocument();
    expect(focusedDay()).toBe('2027-03-10');
    await expectNoAxeViolations();

    await user.keyboard('{ArrowDown}{Enter}');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(trigger).toHaveFocus();
    expect(trigger).toHaveAccessibleName('Due date Mar 17, 2027');
    expect(document.querySelector('input[name=due]')).toHaveValue('2027-03-17');
  });

  it('closes on Escape and outside click without changing the value', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <>
        <DatePicker label="Due date" onChange={onChange} />
        <p>elsewhere</p>
      </>,
    );
    const trigger = screen.getByRole('button', { name: /Due date/ });
    await user.click(trigger);
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(trigger).toHaveFocus();

    await user.click(trigger);
    await user.click(screen.getByText('elsewhere'));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(onChange).not.toHaveBeenCalled();
  });

  it('shows the placeholder in the accessible name when empty', () => {
    render(<DatePicker label="Due date" />);
    expect(screen.getByRole('button', { name: 'Due date Select a date' })).toBeInTheDocument();
  });
});

describe('DatePicker in forms', () => {
  const pickers = {
    DatePicker: <DatePicker label="Due date" name="due" required />,
    DateRangePicker: <DateRangePicker label="Due date" startName="due" required />,
  };
  it.each(Object.entries(pickers))('%s blocks the form while required and empty', async (_, el) => {
    const user = userEvent.setup();
    const { container } = render(<form>{el}</form>);
    const form = container.querySelector('form') as HTMLFormElement;
    const trigger = screen.getByRole('button', { name: /Due date/ });
    expect(trigger).toHaveAccessibleDescription('Required');
    expect(form.checkValidity()).toBe(false);
    expect([...new FormData(form)]).toEqual([['due', '']]);
    // What the browser does to show its message.
    act(() => container.querySelector<HTMLInputElement>('input:invalid')?.focus());
    expect(trigger).toHaveFocus();
    await expectNoAxeViolations();

    await user.keyboard('{Enter}{Enter}');
    if (screen.queryByRole('dialog')) await user.keyboard('{Enter}');
    expect(form.checkValidity()).toBe(true);
    expect([...new FormData(form)]).toHaveLength(1);
    await user.click(trigger);
    expect(screen.queryByRole('button', { name: 'Clear' })).toBeNull();
  });

  it('returns focus to a trigger that the click did not focus, as in Safari', async () => {
    render(<DatePicker label="Due date" />);
    const trigger = screen.getByRole('button', { name: /Due date/ });
    fireEvent.click(trigger);
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(trigger).toHaveFocus();
  });

  it('clears an optional value and returns to the trigger', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<DatePicker label="Due date" defaultValue={d(2027, 3, 10)} onChange={onChange} />);
    const trigger = screen.getByRole('button', { name: /Due date/ });
    await user.click(trigger);
    await user.click(screen.getByRole('button', { name: 'Clear' }));
    expect(onChange).toHaveBeenCalledExactlyOnceWith(null);
    expect(trigger).toHaveFocus();
    expect(trigger).toHaveAccessibleName('Due date Select a date');
    await user.click(trigger);
    expect(screen.queryByRole('button', { name: 'Clear' })).toBeNull();
  });

  it('clears a range', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const range = { start: d(2027, 3, 1), end: d(2027, 3, 2) };
    render(<DateRangePicker label="Trip" defaultValue={range} onChange={onChange} />);
    await user.click(screen.getByRole('button', { name: /Trip/ }));
    await user.click(screen.getByRole('button', { name: 'Clear' }));
    expect(onChange).toHaveBeenCalledExactlyOnceWith(null);
  });

  it('translates its text and the text of the calendar', async () => {
    const labels = {
      dialog: 'Escolher data',
      clear: 'Limpar',
      required: 'Obrigatório',
      previousMonth: 'Mês anterior',
      nextMonth: 'Próximo mês',
      year: 'Ano',
    };
    const props = { label: 'Entrega', labels, defaultValue: d(2027, 3, 10) };
    const { rerender } = render(<DatePicker {...props} />);
    const trigger = screen.getByRole('button', { name: /Entrega/ });
    await userEvent.click(trigger);
    expect(screen.getByRole('dialog', { name: 'Escolher data' })).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Ano' })).toBeInTheDocument();
    for (const name of ['Limpar', 'Mês anterior', 'Próximo mês']) {
      expect(screen.getByRole('button', { name })).toBeInTheDocument();
    }
    rerender(<DatePicker {...props} required />);
    expect(trigger).toHaveAccessibleDescription('Obrigatório');
  });
});

describe('DateRangePicker', () => {
  it('closes after the second date and formats the range', async () => {
    const user = userEvent.setup();
    render(
      <DateRangePicker
        label="Trip"
        locale="en-US"
        startName="from"
        endName="to"
        defaultValue={{ start: d(2027, 3, 1), end: d(2027, 3, 2) }}
      />,
    );
    await user.click(screen.getByRole('button', { name: /Trip/ }));
    await user.keyboard('{ArrowRight}{ArrowRight}{Enter}');
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    await user.keyboard('{ArrowDown}{Enter}');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.querySelector('input[name=from]')).toHaveValue('2027-03-03');
    expect(document.querySelector('input[name=to]')).toHaveValue('2027-03-10');
    expect(screen.getByRole('button', { name: /Trip/ }).textContent?.replace(/\s/g, ' ')).toContain(
      'Mar 3 – 10, 2027',
    );
  });
});
