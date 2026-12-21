import type { Meta, StoryObj } from '@storybook/react-vite';
import { Calendar, RangeCalendar } from './calendar.js';
import { addDays, today } from './date-utils.js';

const meta = {
  title: 'Components/Calendar',
  component: Calendar,
  parameters: {
    docs: {
      description: {
        component:
          'Grid with roving focus. Arrows move by day/week (mirrored in RTL), Home/End go to the week edges, PageUp/PageDown change the month and Shift+PageUp/PageDown the year. Names and the first weekday come from `Intl` for the given `locale`.',
      },
    },
  },
} satisfies Meta<typeof Calendar>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Locales: Story = {
  render: () => (
    <div style={{ display: 'flex', gap: '2rem', flexWrap: 'wrap' }}>
      <Calendar locale="pt-BR" />
      <Calendar locale="de-DE" />
      <Calendar locale="ja-JP" />
    </div>
  ),
};

export const RightToLeft: Story = {
  render: () => (
    <div dir="rtl">
      <Calendar locale="ar-EG" />
    </div>
  ),
};

export const MinMaxAndUnavailable: Story = {
  args: {
    min: today(),
    max: addDays(today(), 45),
    isDateUnavailable: (date) =>
      [0, 6].includes(new Date(date.year, date.month - 1, date.day).getDay()),
  },
};

export const Range: StoryObj<typeof RangeCalendar> = {
  render: () => <RangeCalendar />,
};
