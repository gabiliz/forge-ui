import type { Meta, StoryObj } from '@storybook/react-vite';
import { Progress } from './progress.js';

const meta = {
  title: 'Components/Progress',
  component: Progress,
  args: { label: 'Uploading photos', value: 60 },
  decorators: [(Story) => <div style={{ maxWidth: '20rem' }}>{Story()}</div>],
} satisfies Meta<typeof Progress>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Indeterminate: Story = {
  args: { label: 'Preparing the download', value: undefined },
};

export const RightToLeft: Story = {
  args: { label: 'מעלה תמונות', value: 30 },
  render: (args) => (
    <div dir="rtl">
      <Progress {...args} />
    </div>
  ),
};
