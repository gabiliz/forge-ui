import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { Stack } from '../../primitives/stack.js';
import { Button } from '../button/button.js';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from '../dialog/dialog.js';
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

function ArchiveInDialog() {
  const { toast } = useToast();
  const [archived, setArchived] = useState(false);
  const archive = () => {
    setArchived(true);
    toast({
      title: 'Message archived',
      action: { label: 'Undo', onClick: () => setArchived(false) },
    });
  };
  return (
    <Dialog>
      <DialogTrigger>Open message</DialogTrigger>
      <DialogContent>
        <DialogTitle>Lunch on Friday?</DialogTitle>
        <p>{archived ? 'In the archive.' : 'In the inbox.'}</p>
        <Button onClick={archive}>Archive</Button>
        <DialogClose>Close</DialogClose>
      </DialogContent>
    </Dialog>
  );
}

/** Tab goes from the dialog to the toast and back, although the page behind is inert. */
export const OverDialog: Story = {
  args: { children: <ArchiveInDialog /> },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Open message' }));
    // The dialog is in a portal, outside the canvas, and starts with the focus on this button.
    await userEvent.keyboard('{Enter}');
  },
};
