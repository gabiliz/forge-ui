import type { Meta, StoryObj } from '@storybook/react-vite';
import { Checkbox } from './checkbox.js';

const meta = {
  title: 'Components/Checkbox',
  component: Checkbox,
  args: { label: 'Email me about new releases' },
} satisfies Meta<typeof Checkbox>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const WithDescription: Story = { args: { description: 'At most once a month.' } };
export const Indeterminate: Story = { args: { indeterminate: true } };
export const Invalid: Story = { args: { required: true, error: 'Accept the terms to continue.' } };
export const Disabled: Story = { args: { disabled: true, defaultChecked: true } };
