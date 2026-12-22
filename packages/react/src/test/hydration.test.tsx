import { act } from '@testing-library/react';
import type { ReactElement } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Calendar } from '../components/calendar/calendar.js';
import { Combobox } from '../components/combobox/combobox.js';
import { DatePicker } from '../components/date-picker/date-picker.js';
import { Table } from '../components/table/table.js';
import { ToastProvider } from '../components/toast/toast.js';

const RealFormat = Intl.DateTimeFormat;
/** Simulates the environment's default locale; explicit locales are untouched. */
function setRuntimeLocale(locale: string) {
  Intl.DateTimeFormat = class extends RealFormat {
    constructor(requested?: Intl.LocalesArgument, options?: Intl.DateTimeFormatOptions) {
      super(requested ?? locale, options);
    }
  } as typeof Intl.DateTimeFormat;
}

afterEach(() => {
  vi.useRealTimers();
  Intl.DateTimeFormat = RealFormat;
});

/** Renders in January/en-US, as a static build would, and hydrates in March/pt-BR. */
async function hydrateElsewhere(element: ReactElement) {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2027, 0, 15, 12));
  setRuntimeLocale('en-US');
  const container = document.createElement('div');
  container.innerHTML = renderToString(element);
  document.body.append(container);

  vi.setSystemTime(new Date(2027, 2, 10, 12));
  setRuntimeLocale('pt-BR');
  const errors: unknown[] = [];
  const root = await act(async () =>
    hydrateRoot(container, element, { onRecoverableError: (error) => errors.push(error) }),
  );
  const { textContent } = container;
  const today = container.querySelector('[aria-current="date"]')?.getAttribute('data-date');
  const hidden = container.querySelector('[style*="hidden"]') !== null;
  await act(async () => root.unmount());
  container.remove();
  return { errors, textContent, today, hidden };
}

describe('hydration with a different date and locale than the server', () => {
  it('Calendar switches to the visitor’s today without a mismatch', async () => {
    const result = await hydrateElsewhere(<Calendar />);
    expect(result.errors).toEqual([]);
    expect(result.today).toBe('2027-03-10');
    expect(result.textContent).toContain('março de 2027');
    expect(result.hidden).toBe(false);
  });

  it('DatePicker reformats its value without a mismatch', async () => {
    const result = await hydrateElsewhere(
      <DatePicker label="Due" defaultValue={{ year: 2027, month: 3, day: 5 }} />,
    );
    expect(result.errors).toEqual([]);
    expect(result.textContent).toContain('5 de mar. de 2027');
  });

  it('Combobox hydrates cleanly', async () => {
    const result = await hydrateElsewhere(
      <Combobox label="Fruit" items={[{ value: 'a', label: 'Apple' }]} defaultValue="a" />,
    );
    expect(result.errors).toEqual([]);
  });

  it('Table and ToastProvider hydrate cleanly', async () => {
    const result = await hydrateElsewhere(
      <ToastProvider>
        <Table
          caption="Fruit"
          columns={[
            { key: 'name', header: 'Name', cell: (row: string) => row, sortBy: (row) => row },
          ]}
          rows={['pear', 'apple']}
          getRowId={(row) => row}
          defaultSort={{ key: 'name', direction: 'ascending' }}
          selectable
        />
      </ToastProvider>,
    );
    expect(result.errors).toEqual([]);
    expect(result.textContent).toContain('applepear');
  });
});
