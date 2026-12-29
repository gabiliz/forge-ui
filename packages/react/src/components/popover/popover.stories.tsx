import type { Meta, StoryObj } from '@storybook/react-vite';
import { Stack } from '../../primitives/stack.js';
import { DatePicker } from '../date-picker/date-picker.js';
import { Radio, RadioGroup } from '../radio-group/radio-group.js';
import { TextField } from '../text-field/text-field.js';
import { Popover, PopoverClose, PopoverContent, PopoverTrigger } from './popover.js';

const meta = {
  title: 'Components/Popover',
  component: Popover,
  args: {
    children: (
      <>
        <PopoverTrigger variant="outline">Share</PopoverTrigger>
        <PopoverContent aria-label="Share this page">
          <Stack>
            <TextField label="Email" />
            <PopoverClose variant="solid">Send invite</PopoverClose>
          </Stack>
        </PopoverContent>
      </>
    ),
  },
} satisfies Meta<typeof Popover>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Open: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Share' }));
  },
};
export const OnTheRight: Story = { ...Open, args: { placement: 'right' } };
/** Tab leaves the radio group from any option and goes around to the first field. */
export const WithRadioGroup: Story = {
  args: {
    children: (
      <>
        <PopoverTrigger variant="outline">Export</PopoverTrigger>
        <PopoverContent aria-label="Export">
          <Stack>
            <TextField label="File name" />
            <RadioGroup label="Format" defaultValue="csv">
              <Radio value="csv" label="CSV" />
              <Radio value="json" label="JSON" />
            </RadioGroup>
          </Stack>
        </PopoverContent>
      </>
    ),
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Export' }));
  },
};
/** The calendar opens from inside the popover and is not clipped by it. */
export const WithNestedPopup: Story = {
  args: {
    children: (
      <>
        <PopoverTrigger variant="outline">Filter by date</PopoverTrigger>
        <PopoverContent aria-label="Filter by date">
          <DatePicker label="From" />
        </PopoverContent>
      </>
    ),
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Filter by date' }));
    await userEvent.click(canvas.getByRole('button', { name: /From/ }));
  },
};
