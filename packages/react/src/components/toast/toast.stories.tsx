import type { Meta, StoryObj } from '@storybook/react-vite';
import { Stack } from '../../primitives/stack.js';
import { Button } from '../button/button.js';
import { type ToastOptions, ToastProvider, useToast } from './toast.js';

function Trigger(options: ToastOptions) {
  const { toast } = useToast();
  return <Button onClick={() => toast(options)}>Show toast</Button>;
}

const meta = {
  title: 'Components/Toast',
  component: ToastProvider,
  args: { children: null },
} satisfies Meta<typeof ToastProvider>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { args: { children: <Trigger title="Changes saved" /> } };
export const Danger: Story = {
  args: {
    children: <Trigger title="Could not send" description="Check your connection." tone="danger" />,
  },
};
export const WithAction: Story = {
  args: {
    children: <Trigger title="Message archived" action={{ label: 'Undo', onClick: () => {} }} />,
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button'));
  },
};

export const Tones: Story = {
  args: {
    limit: 4,
    children: (
      <Stack direction="row" gap={2}>
        <Trigger title="Draft created" duration={null} />
        <Trigger title="Changes saved" tone="success" duration={null} />
        <Trigger title="Storage is almost full" tone="warning" duration={null} />
        <Trigger title="Could not send" tone="danger" duration={null} />
      </Stack>
    ),
  },
  play: async ({ canvas, userEvent }) => {
    for (const button of canvas.getAllByRole('button')) await userEvent.click(button);
  },
};
