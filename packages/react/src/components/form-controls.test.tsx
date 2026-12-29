import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { expectNoAxeViolations } from '../test/axe.js';
import { Checkbox } from './checkbox/checkbox.js';
import { Combobox } from './combobox/combobox.js';
import { DatePicker, DateRangePicker } from './date-picker/date-picker.js';
import { Dialog, DialogContent, DialogTitle } from './dialog/dialog.js';
import { Radio, RadioGroup } from './radio-group/radio-group.js';
import { Select, type SelectItem } from './select/select.js';
import { Switch } from './switch/switch.js';

const formValues = (container: HTMLElement) =>
  Object.fromEntries(new FormData(container.querySelector('form') as HTMLFormElement));

describe('Checkbox', () => {
  it('toggles from its label and submits with a form', async () => {
    const { container } = render(
      <form>
        <Checkbox name="terms" value="yes" label="I accept" description="Read them first" />
      </form>,
    );
    await userEvent.click(screen.getByText('I accept'));
    const input = screen.getByRole('checkbox', { name: 'I accept' });
    expect(input).toBeChecked();
    expect(input).toHaveAccessibleDescription('Read them first');
    expect(formValues(container)).toEqual({ terms: 'yes' });
  });

  it('keeps the mixed state after a click that the parent ignores', async () => {
    const props = { label: 'All', checked: false, indeterminate: true, onChange: () => {} };
    const { rerender } = render(<Checkbox {...props} />);
    const input = screen.getByRole<HTMLInputElement>('checkbox');
    expect(input).toBePartiallyChecked();
    await userEvent.click(input);
    rerender(<Checkbox {...props} />);
    expect(input).toBePartiallyChecked();
  });

  it('announces the error', async () => {
    const { container } = render(<Checkbox label="I accept" required error="Accept the terms" />);
    const input = screen.getByRole('checkbox', { name: 'I accept' });
    expect(input).toBeInvalid();
    expect(input).toHaveAccessibleDescription('Accept the terms');
    await expectNoAxeViolations(container);
  });
});

describe('Switch', () => {
  it('is a switch that Space toggles', async () => {
    const onChange = vi.fn();
    const { container } = render(<Switch label="Notifications" onChange={onChange} />);
    const input = screen.getByRole('switch', { name: 'Notifications' });
    await userEvent.tab();
    await userEvent.keyboard(' ');
    expect(input).toBeChecked();
    expect(onChange).toHaveBeenCalledOnce();
    await expectNoAxeViolations(container);
  });
});

describe('RadioGroup', () => {
  it('selects one option, reports it and submits it', async () => {
    const onValueChange = vi.fn();
    const { container } = render(
      <form>
        <RadioGroup label="Plan" name="plan" defaultValue="free" onValueChange={onValueChange}>
          <Radio value="free" label="Free" />
          <Radio value="pro" label="Pro" description="US$ 10 a month" />
        </RadioGroup>
      </form>,
    );
    await userEvent.click(screen.getByText('Pro'));
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith('pro');
    expect(screen.getByRole('radio', { name: 'Free' })).not.toBeChecked();
    expect(formValues(container)).toEqual({ plan: 'pro' });
  });

  it('names and describes the group, and disables every option', async () => {
    const { container } = render(
      <RadioGroup label="Plan" description="Billed monthly" error="Pick one" required disabled>
        <Radio value="free" label="Free" />
      </RadioGroup>,
    );
    const group = screen.getByRole('radiogroup', { name: 'Plan' });
    expect(group).toHaveAccessibleDescription('Billed monthly Pick one');
    expect(within(group).getByRole('radio')).toBeDisabled();
    await expectNoAxeViolations(container);
  });
});

describe('Select', () => {
  const items: SelectItem[] = [
    { value: 'apple', label: 'Apple' },
    { value: 'apricot', label: 'Apricot' },
    { value: 'banana', label: 'Banana', disabled: true },
    { value: 'cherry', label: 'Cherry' },
  ];
  const active = () => {
    const id = screen.getByRole('combobox').getAttribute('aria-activedescendant');
    return id ? document.getElementById(id)?.textContent : null;
  };

  it('selects with the mouse and submits the value', async () => {
    const onValueChange = vi.fn();
    const { container } = render(
      <form>
        <Select label="Fruit" name="fruit" items={items} onValueChange={onValueChange} />
      </form>,
    );
    const trigger = screen.getByRole('combobox', { name: 'Fruit' });
    await userEvent.click(trigger);
    await userEvent.click(screen.getByRole('option', { name: 'Cherry' }));
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(trigger).toHaveTextContent('Cherry');
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith('cherry', items[3]);
    expect(formValues(container)).toEqual({ fruit: 'cherry' });
  });

  it('keeps the list open and focused while an option is pressed', async () => {
    // iOS Safari moves the focus on mousedown, which used to close the Combobox before the click.
    render(<Select label="Fruit" items={items} />);
    await userEvent.click(screen.getByRole('combobox'));
    expect(fireEvent.mouseDown(screen.getByRole('option', { name: 'Cherry' }))).toBe(false);
  });

  it('works with the keyboard and skips disabled options', async () => {
    render(<Select label="Fruit" items={items} />);
    await userEvent.tab();
    await userEvent.keyboard('{ArrowDown}');
    expect(active()).toBe('Apple');
    await userEvent.keyboard('{ArrowDown}{ArrowDown}');
    expect(active()).toBe('Cherry');
    await userEvent.keyboard('{ArrowDown}');
    expect(active()).toBe('Apple');
    await userEvent.keyboard('{End}{Enter}');
    expect(screen.getByRole('combobox')).toHaveTextContent('Cherry');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it('finds options by typing', async () => {
    render(<Select label="Fruit" items={items} />);
    await userEvent.tab();
    await userEvent.keyboard('a');
    expect(active()).toBe('Apple');
    await userEvent.keyboard('a');
    expect(active()).toBe('Apricot');
    await userEvent.keyboard('{Escape}');
    expect(screen.getByRole('combobox')).toHaveTextContent('Select an option');
  });

  it('closes on Escape without closing the dialog around it', async () => {
    render(
      <Dialog defaultOpen>
        <DialogContent>
          <DialogTitle>Order</DialogTitle>
          <Select label="Fruit" items={items} />
        </DialogContent>
      </Dialog>,
    );
    await userEvent.click(screen.getByRole('combobox'));
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('blocks the form while it is required and empty', async () => {
    const { container } = render(
      <form>
        <Select label="Fruit" name="fruit" items={items} required />
      </form>,
    );
    const form = container.querySelector('form') as HTMLFormElement;
    const input = container.querySelector<HTMLInputElement>('input:invalid');
    expect(form.checkValidity()).toBe(false);
    expect(formValues(container)).toEqual({ fruit: '' });
    // What the browser does to show its message.
    act(() => input?.focus());
    expect(screen.getByRole('combobox')).toHaveFocus();
    await expectNoAxeViolations(container);

    await userEvent.keyboard('{Enter}{Enter}');
    expect(form.checkValidity()).toBe(true);
    expect(formValues(container)).toEqual({ fruit: 'apple' });
    await userEvent.tab({ shift: true });
    expect(document.body).toHaveFocus();
  });

  it('does not block the form when it is disabled', () => {
    const { container } = render(
      <form>
        <Select label="Fruit" items={items} required disabled />
      </form>,
    );
    expect(container.querySelector('form')?.checkValidity()).toBe(true);
  });

  it('has no axe violations while open', async () => {
    const { container } = render(
      <Select label="Fruit" items={items} defaultValue="apple" error="Out of season" required />,
    );
    await userEvent.click(screen.getByRole('combobox'));
    await expectNoAxeViolations(container);
  });
});

describe('disabled fields', () => {
  it('do not submit their value', () => {
    const day = { year: 2027, month: 3, day: 1 };
    const items = [{ value: 'apple', label: 'Apple' }];
    const fields = (disabled: boolean) => (
      <form>
        <Select label="Fruit" name="fruit" items={items} defaultValue="apple" disabled={disabled} />
        <Combobox label="Also" name="also" items={items} defaultValue="apple" disabled={disabled} />
        <DatePicker label="Day" name="day" defaultValue={day} disabled={disabled} />
        <DateRangePicker
          label="Stay"
          startName="from"
          endName="to"
          defaultValue={{ start: day, end: day }}
          disabled={disabled}
        />
      </form>
    );
    const { container, rerender } = render(fields(false));
    expect(Object.keys(formValues(container))).toEqual(['fruit', 'also', 'day', 'from', 'to']);
    rerender(fields(true));
    expect(formValues(container)).toEqual({});
  });
});
