import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { Button } from '../button/button.js';
import { addDays, type CalendarDate, today } from '../calendar/date-utils.js';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from '../dialog/dialog.js';
import { DatePicker, DateRangePicker } from './date-picker.js';

const meta = {
  title: 'Components/DatePicker',
  component: DatePicker,
  decorators: [(Story) => <div style={{ maxWidth: '20rem', minHeight: '26rem' }}>{Story()}</div>],
  args: { label: 'Due date' },
  parameters: {
    docs: {
      description: {
        component:
          'APG pattern: [Date Picker Dialog](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/examples/datepicker-dialog/). The trigger’s accessible name includes the current value. Submits `YYYY-MM-DD` through a hidden input.',
      },
    },
  },
} satisfies Meta<typeof DatePicker>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Localized: Story = {
  args: {
    label: 'Data de entrega',
    locale: 'pt-BR',
    placeholder: 'Escolha uma data',
    defaultValue: today(),
  },
};

export const Constrained: Story = {
  args: {
    label: 'Appointment',
    description: 'Weekdays in the next 30 days.',
    min: today(),
    max: addDays(today(), 30),
    isDateUnavailable: (date: CalendarDate) =>
      [0, 6].includes(new Date(date.year, date.month - 1, date.day).getDay()),
  },
};

export const WithError: Story = {
  args: { error: 'Pick a date after today.', required: true },
};

export const Range: StoryObj<typeof DateRangePicker> = {
  render: () => <DateRangePicker label="Trip dates" startName="from" endName="to" />,
};

function InDialogExample() {
  const [value, setValue] = useState<CalendarDate | null>(null);
  return (
    <Dialog>
      <DialogTrigger>Schedule</DialogTrigger>
      <DialogContent>
        <DialogTitle>Schedule post</DialogTitle>
        <DatePicker label="Publish on" value={value} onChange={setValue} min={today()} />
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
          <DialogClose>Cancel</DialogClose>
          <Button disabled={!value}>Schedule</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export const InsideDialog: Story = {
  name: 'Inside a Dialog',
  render: () => <InDialogExample />,
};

export const Open: Story = {
  args: { defaultValue: today() },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: /Due date/ }));
  },
};
