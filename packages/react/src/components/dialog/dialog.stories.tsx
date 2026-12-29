import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { Button } from '../button/button.js';
import { Popover, PopoverContent, PopoverTrigger } from '../popover/popover.js';
import { TextField } from '../text-field/text-field.js';
import { Tooltip } from '../tooltip/tooltip.js';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from './dialog.js';

const meta = {
  title: 'Components/Dialog',
  component: Dialog,
  parameters: {
    docs: {
      description: {
        component:
          'APG pattern: [Dialog (Modal)](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/). Focus is trapped and returned to the trigger, the page behind is `inert`, and Escape or an overlay click closes it.',
      },
    },
  },
  args: { children: null },
} satisfies Meta<typeof Dialog>;

export default meta;
type Story = StoryObj<typeof meta>;

const footer = { display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' } as const;

export const Default: Story = {
  render: () => (
    <Dialog>
      <DialogTrigger>Edit profile</DialogTrigger>
      <DialogContent>
        <DialogTitle>Edit profile</DialogTitle>
        <DialogDescription>Changes are visible to your team.</DialogDescription>
        <TextField label="Display name" defaultValue="Ada Lovelace" />
        <div style={footer}>
          <DialogClose>Cancel</DialogClose>
          <DialogClose variant="solid">Save</DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  ),
};

function ControlledExample() {
  const [open, setOpen] = useState(false);
  const [dirty, setDirty] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>Write a note</Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          onEscapeKeyDown={(event) => dirty && event.preventDefault()}
          onOverlayClick={(event) => dirty && event.preventDefault()}
        >
          <DialogTitle>New note</DialogTitle>
          <DialogDescription>
            Once you type, Escape and overlay clicks are blocked until you save or discard.
          </DialogDescription>
          <TextField label="Note" onChange={(e) => setDirty(e.target.value.length > 0)} />
          <div style={footer}>
            <DialogClose onClick={() => setDirty(false)}>Discard</DialogClose>
            <DialogClose variant="solid" onClick={() => setDirty(false)}>
              Save
            </DialogClose>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

export const ControlledWithGuard: Story = {
  name: 'Controlled, blocks dismiss when dirty',
  render: () => <ControlledExample />,
};

export const Nested: Story = {
  render: () => (
    <Dialog>
      <DialogTrigger>Open settings</DialogTrigger>
      <DialogContent>
        <DialogTitle>Settings</DialogTitle>
        <Dialog>
          <DialogTrigger variant="outline">Delete account…</DialogTrigger>
          <DialogContent>
            <DialogTitle>Are you sure?</DialogTitle>
            <DialogDescription>Escape closes only this dialog.</DialogDescription>
            <div style={footer}>
              <DialogClose>Keep account</DialogClose>
            </div>
          </DialogContent>
        </Dialog>
        <div style={footer}>
          <DialogClose>Done</DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  ),
};

/** They go at once with the dialog, which would otherwise carry them along as it shrinks. */
export const WithPopups: Story = {
  render: () => (
    <Dialog>
      <DialogTrigger>Edit image</DialogTrigger>
      <DialogContent>
        <DialogTitle>Edit image</DialogTitle>
        <div style={footer}>
          <Popover>
            <PopoverTrigger variant="outline">Size</PopoverTrigger>
            <PopoverContent aria-label="Size">
              <TextField label="Width" />
            </PopoverContent>
          </Popover>
          <Tooltip content="Without saving">
            <DialogClose>Close</DialogClose>
          </Tooltip>
        </div>
      </DialogContent>
    </Dialog>
  ),
};

export const Open: Story = {
  ...Default,
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Edit profile' }));
  },
};
