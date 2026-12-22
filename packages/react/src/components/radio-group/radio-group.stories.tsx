import type { Meta, StoryObj } from '@storybook/react-vite';
import { Radio, RadioGroup } from './radio-group.js';

const meta = {
  title: 'Components/RadioGroup',
  component: RadioGroup,
  args: {
    label: 'Plan',
    children: (
      <>
        <Radio value="free" label="Free" description="One project." />
        <Radio value="pro" label="Pro" description="Unlimited projects." />
        <Radio value="enterprise" label="Enterprise" disabled />
      </>
    ),
  },
} satisfies Meta<typeof RadioGroup>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Horizontal: Story = { args: { orientation: 'horizontal' } };
export const Invalid: Story = { args: { required: true, error: 'Choose a plan.' } };
export const Disabled: Story = { args: { disabled: true, defaultValue: 'free' } };
