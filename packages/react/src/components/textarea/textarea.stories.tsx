import type { Meta, StoryObj } from '@storybook/react-vite';
import { Textarea } from './textarea.js';

const meta = {
  title: 'Components/Textarea',
  component: Textarea,
  args: { label: 'Release notes', placeholder: 'What changed?' },
  decorators: [(Story) => <div style={{ maxWidth: '24rem' }}>{Story()}</div>],
} satisfies Meta<typeof Textarea>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const WithDescription: Story = {
  args: { description: 'Shown in the pull request.', required: true },
};

export const WithError: Story = {
  args: { defaultValue: 'Fix', error: 'Write at least 10 characters.' },
};

export const Disabled: Story = {
  args: { disabled: true, defaultValue: 'This release is closed.' },
};

export const AutoGrow: Story = {
  args: {
    autoGrow: true,
    defaultValue:
      'New brand color.\nRounder corners.\nLarger shadows.\nA darker border.\nNew fonts.',
  },
};
