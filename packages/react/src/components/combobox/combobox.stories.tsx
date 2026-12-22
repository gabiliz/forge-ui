import type { Meta, StoryObj } from '@storybook/react-vite';
import { Combobox, type ComboboxItem, type LoadItems } from './combobox.js';

const countries: ComboboxItem[] = [
  'Argentina',
  'Australia',
  'Brazil',
  'Canada',
  'Chile',
  'China',
  'Colombia',
  'Côte d’Ivoire',
  'Denmark',
  'Egypt',
  'France',
  'Germany',
  'India',
  'Indonesia',
  'Italy',
  'Japan',
  'Kenya',
  'Mexico',
  'Netherlands',
  'Nigeria',
  'Norway',
  'Peru',
  'Portugal',
  'São Tomé and Príncipe',
  'South Africa',
  'Spain',
  'Sweden',
  'Türkiye',
  'United Kingdom',
  'United States',
  'Uruguay',
].map((label) => ({ value: label.toLowerCase().replace(/\W+/g, '-'), label }));

const tenThousand: ComboboxItem[] = Array.from({ length: 10_000 }, (_, i) => ({
  value: `sku-${i}`,
  label: `SKU-${String(i).padStart(5, '0')} · ${['Bolt', 'Nut', 'Washer', 'Gear', 'Spring'][i % 5]}`,
  disabled: i % 97 === 0,
}));

const fakeSearch: LoadItems = (query, { signal }) =>
  new Promise((resolve, reject) => {
    const timer = setTimeout(
      () => resolve(countries.filter((c) => c.label.toLowerCase().includes(query.toLowerCase()))),
      600,
    );
    signal.addEventListener('abort', () => {
      clearTimeout(timer);
      reject(signal.reason);
    });
  });

const meta = {
  title: 'Components/Combobox',
  component: Combobox,
  decorators: [(Story) => <div style={{ maxWidth: '22rem', minHeight: '24rem' }}>{Story()}</div>],
  args: { label: 'Country', items: countries, placeholder: 'Start typing…' },
  parameters: {
    docs: {
      description: {
        component:
          'APG pattern: [Combobox](https://www.w3.org/WAI/ARIA/apg/patterns/combobox/) (list autocomplete with automatic selection). Focus stays in the input; the active option is `aria-activedescendant`. Options are virtualized (ADR 0004).',
      },
    },
  },
} satisfies Meta<typeof Combobox>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const WithDescriptionAndError: Story = {
  args: { description: 'Where you pay taxes.', error: 'Choose a country.', required: true },
};

export const TenThousandItems: Story = {
  name: '10,000 items (virtualized)',
  args: {
    label: 'Part',
    items: tenThousand,
    description: 'Only ~20 options are in the DOM. Every 97th is disabled. Try PageDown.',
  },
};

export const Async: Story = {
  args: {
    label: 'Country (server search)',
    loadItems: fakeSearch,
    description: '600 ms fake latency; stale requests are aborted.',
  },
};

export const Open: Story = {
  args: { defaultValue: 'brazil' },
  play: async ({ canvas, userEvent }) => {
    await userEvent.type(canvas.getByRole('combobox', { name: 'Country' }), '{ArrowDown}');
  },
};
