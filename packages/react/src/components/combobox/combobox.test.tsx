import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { expectNoAxeViolations } from '../../test/axe.js';
import { Combobox, type ComboboxItem } from './combobox.js';

const fruits: ComboboxItem[] = [
  { value: 'apple', label: 'Apple' },
  { value: 'apricot', label: 'Apricot' },
  { value: 'banana', label: 'Banana', disabled: true },
  { value: 'cherry', label: 'Cherry' },
  { value: 'acai', label: 'Açaí' },
];

const many: ComboboxItem[] = Array.from({ length: 10_000 }, (_, i) => ({
  value: `item-${i}`,
  label: `Item ${i}`,
}));

const input = () => screen.getByRole('combobox');
const activeOption = () => {
  const id = input().getAttribute('aria-activedescendant');
  return id ? document.getElementById(id) : null;
};

function ControlledCombobox() {
  const [value, setValue] = useState<string | null>('apple');
  return (
    <>
      <Combobox label="Fruit" items={fruits} value={value} onValueChange={setValue} />
      <button type="button" onClick={() => setValue('apricot')}>
        set apricot
      </button>
    </>
  );
}

describe('Combobox', () => {
  it('wires the APG combobox attributes and passes axe', async () => {
    const user = userEvent.setup();
    render(<Combobox label="Fruit" items={fruits} description="Pick one" />);
    expect(input()).toHaveAccessibleName('Fruit');
    expect(input()).toHaveAttribute('aria-autocomplete', 'list');
    expect(input()).toHaveAttribute('aria-expanded', 'false');

    await user.click(input());
    await user.keyboard('{ArrowDown}');
    const listbox = screen.getByRole('listbox');
    expect(input()).toHaveAttribute('aria-expanded', 'true');
    expect(input()).toHaveAttribute('aria-controls', listbox.id);
    expect(activeOption()).toHaveTextContent('Apple');
    await expectNoAxeViolations();
  });

  it('filters as you type (accent-insensitive) and makes the first match active', async () => {
    const user = userEvent.setup();
    render(<Combobox label="Fruit" items={fruits} />);
    await user.type(input(), 'ac');
    await waitFor(() => expect(screen.getAllByRole('option')).toHaveLength(1));
    expect(activeOption()).toHaveTextContent('Açaí');
    expect(screen.getByRole('status')).toHaveTextContent('1 result available');
  });

  it('skips disabled options and wraps with the arrow keys', async () => {
    const user = userEvent.setup();
    render(<Combobox label="Fruit" items={fruits} />);
    await user.click(input());
    await user.keyboard('{ArrowDown}{ArrowDown}{ArrowDown}');
    expect(activeOption()).toHaveTextContent('Cherry'); // Banana is disabled
    await user.keyboard('{ArrowDown}{ArrowDown}');
    expect(activeOption()).toHaveTextContent('Apple');
    await user.keyboard('{ArrowUp}');
    expect(activeOption()).toHaveTextContent('Açaí');
  });

  it('selects with Enter, closes, and reports the value', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<Combobox label="Fruit" items={fruits} onValueChange={onValueChange} name="fruit" />);
    await user.type(input(), 'cher{Enter}');
    expect(input()).toHaveValue('Cherry');
    expect(input()).toHaveAttribute('aria-expanded', 'false');
    expect(onValueChange).toHaveBeenCalledWith('cherry', fruits[3]);
    expect(document.querySelector('input[type=hidden]')).toHaveValue('cherry');
  });

  it('selects with a click without losing focus', async () => {
    const user = userEvent.setup();
    render(<Combobox label="Fruit" items={fruits} />);
    await user.click(screen.getByRole('button', { name: 'Show suggestions' }));
    await user.click(screen.getByRole('option', { name: 'Apricot' }));
    expect(input()).toHaveValue('Apricot');
    expect(input()).toHaveFocus();
  });

  // iOS Safari can send mousedown even when pointerdown was prevented. If it is not prevented too, the
  // input blurs and the list closes before the click.
  it.each(['pointerDown', 'mouseDown'] as const)('keeps focus in the input on %s', async (type) => {
    const user = userEvent.setup();
    render(<Combobox label="Fruit" items={fruits} />);
    const toggle = screen.getByRole('button', { name: 'Show suggestions' });
    await user.click(toggle);
    // fireEvent returns false when the default action, moving focus, was prevented.
    expect(fireEvent[type](screen.getByRole('option', { name: 'Apricot' }))).toBe(false);
    expect(fireEvent[type](toggle)).toBe(false);
  });

  it('marks the selected option and reopens on it', async () => {
    const user = userEvent.setup();
    render(<Combobox label="Fruit" items={fruits} defaultValue="cherry" />);
    expect(input()).toHaveValue('Cherry');
    await user.click(input());
    await user.keyboard('{ArrowDown}');
    expect(activeOption()).toHaveTextContent('Cherry');
    expect(screen.getByRole('option', { name: 'Cherry' })).toHaveAttribute('aria-selected', 'true');
  });

  it('Escape closes first, then clears', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <Combobox label="Fruit" items={fruits} defaultValue="apple" onValueChange={onValueChange} />,
    );
    await user.click(input());
    await user.keyboard('{ArrowDown}{Escape}');
    expect(input()).toHaveAttribute('aria-expanded', 'false');
    expect(input()).toHaveValue('Apple');
    await user.keyboard('{Escape}');
    expect(input()).toHaveValue('');
    expect(onValueChange).toHaveBeenLastCalledWith(null, null);
  });

  it('reverts unmatched text on blur', async () => {
    const user = userEvent.setup();
    render(
      <>
        <Combobox label="Fruit" items={fruits} defaultValue="apple" />
        <button type="button">next</button>
      </>,
    );
    await user.clear(input());
    await user.type(input(), 'zzz');
    expect(screen.getByText('No results')).toBeInTheDocument();
    await user.tab();
    expect(input()).toHaveValue('Apple');
  });

  it('works controlled', async () => {
    const user = userEvent.setup();
    render(<ControlledCombobox />);
    await user.click(screen.getByRole('button', { name: 'set apricot' }));
    expect(input()).toHaveValue('Apricot');
  });

  describe('with 10,000 items', () => {
    it('renders a small window but announces the full set', async () => {
      const user = userEvent.setup();
      render(<Combobox label="Item" items={many} />);
      await user.click(input());
      await user.keyboard('{ArrowDown}');
      const options = screen.getAllByRole('option');
      expect(options.length).toBeLessThan(30);
      expect(options[0]).toHaveAttribute('aria-setsize', '10000');
      expect(options[0]).toHaveAttribute('aria-posinset', '1');
    });

    it('keeps the active option in the DOM when jumping far', async () => {
      const user = userEvent.setup();
      render(<Combobox label="Item" items={many} />);
      await user.click(input());
      await user.keyboard('{ArrowDown}{ArrowUp}');
      expect(activeOption()).toHaveTextContent('Item 9999');
      expect(activeOption()).toHaveAttribute('aria-posinset', '10000');
      await user.keyboard('{PageUp}');
      expect(activeOption()).toHaveTextContent('Item 9989');
    });
  });

  it('translates its built-in text', async () => {
    const user = userEvent.setup();
    let fail = (_: Error) => {};
    const labels = {
      toggle: 'Mostrar sugestões',
      loading: 'Carregando',
      error: 'Falha ao carregar',
      results: (count: number) => `${count} resultados`,
    };
    const { rerender } = render(<Combobox label="Fruta" items={fruits} labels={labels} />);
    await user.click(screen.getByRole('button', { name: 'Mostrar sugestões' }));
    expect(screen.getByRole('status')).toHaveTextContent('5 resultados');

    const loadItems = () =>
      new Promise<ComboboxItem[]>((_, reject) => {
        fail = reject;
      });
    rerender(<Combobox label="Fruta" loadItems={loadItems} debounceMs={0} labels={labels} />);
    // In the list and in the live region.
    expect(await screen.findAllByText('Carregando')).toHaveLength(2);
    await act(() => new Promise((resolve) => setTimeout(resolve, 5)));
    act(() => fail(new Error('500')));
    expect(await screen.findAllByText('Falha ao carregar')).toHaveLength(2);
  });

  describe('async', () => {
    it('debounces, aborts stale requests and shows loading/results', async () => {
      vi.useFakeTimers({ shouldAdvanceTime: true });
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      const signals: AbortSignal[] = [];
      const loadItems = vi.fn(async (query: string, { signal }: { signal: AbortSignal }) => {
        signals.push(signal);
        return fruits.filter((f) => f.label.toLowerCase().startsWith(query.toLowerCase()));
      });

      render(<Combobox label="Fruit" loadItems={loadItems} debounceMs={200} />);
      await user.type(input(), 'ap');
      expect(screen.getByText('Loading…')).toBeInTheDocument();
      expect(input()).toHaveAttribute('aria-busy', 'true');

      await act(() => vi.advanceTimersByTimeAsync(250));
      // Only the final query hits the loader; the "a" request was cancelled before its timer fired.
      expect(loadItems).toHaveBeenCalledTimes(1);
      expect(loadItems).toHaveBeenLastCalledWith('ap', expect.anything());
      expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['Apple', 'Apricot']);
      vi.useRealTimers();
    });

    it('shows an error state when loading fails', async () => {
      const user = userEvent.setup();
      render(
        <Combobox
          label="Fruit"
          debounceMs={0}
          loadItems={() => Promise.reject(new Error('500'))}
        />,
      );
      await user.type(input(), 'a');
      expect(await screen.findByText('Could not load results.')).toBeInTheDocument();
    });
  });
});
