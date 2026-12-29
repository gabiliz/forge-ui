import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { type FormEvent, useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { expectNoAxeViolations } from '../test/axe.js';
import { Button } from './button/button.js';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from './dialog/dialog.js';
import { TextField } from './text-field/text-field.js';

function ControlledTextField() {
  const [value, setValue] = useState('');
  return (
    <>
      <TextField
        label="Handle"
        value={value}
        onChange={(e) => setValue(e.target.value.toLowerCase())}
      />
      <output>{value}</output>
    </>
  );
}

function ControlledDialog() {
  const [open, setOpen] = useState(true);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent onEscapeKeyDown={(event) => event.preventDefault()}>
        <DialogTitle>Unsaved changes</DialogTitle>
        <DialogClose>Discard</DialogClose>
      </DialogContent>
    </Dialog>
  );
}

describe('Button', () => {
  it('is a type="button" by default and exposes variant/size', async () => {
    render(
      <Button variant="outline" size="lg">
        Save
      </Button>,
    );
    const button = screen.getByRole('button', { name: 'Save' });
    expect(button).toHaveAttribute('type', 'button');
    expect(button).toHaveAttribute('data-variant', 'outline');
    await expectNoAxeViolations();
  });

  it('renders a link with button styles via asChild', () => {
    render(
      <Button asChild>
        <a href="/pricing">Pricing</a>
      </Button>,
    );
    const link = screen.getByRole('link', { name: 'Pricing' });
    expect(link).toHaveAttribute('data-variant', 'solid');
    expect(link).not.toHaveAttribute('type');
  });

  it('does not fire when disabled', async () => {
    const onClick = vi.fn();
    render(
      <Button disabled onClick={onClick}>
        Nope
      </Button>,
    );
    await userEvent.click(screen.getByRole('button'));
    expect(onClick).not.toHaveBeenCalled();
  });
});

describe('Button loading', () => {
  it('keeps its name and focus, and ignores activation', async () => {
    const onClick = vi.fn();
    const { rerender } = render(<Button onClick={onClick}>Save</Button>);
    const button = screen.getByRole('button', { name: 'Save' });
    button.focus();
    rerender(
      <Button loading onClick={onClick}>
        Save
      </Button>,
    );
    expect(button).toHaveFocus();
    expect(button).toBeEnabled();
    expect(button).toHaveAccessibleName('Save');
    expect(button).toHaveAttribute('aria-disabled', 'true');
    expect(button).toHaveAttribute('aria-busy', 'true');
    await userEvent.click(button);
    await userEvent.keyboard('{Enter} ');
    expect(onClick).not.toHaveBeenCalled();
    await expectNoAxeViolations();
  });

  it('does not submit its form by click or by Enter in a field', async () => {
    const onSubmit = vi.fn((event: FormEvent) => event.preventDefault());
    const form = (loading: boolean) => (
      <form onSubmit={onSubmit}>
        <TextField label="Name" />
        <Button type="submit" loading={loading}>
          Save
        </Button>
      </form>
    );
    const { rerender } = render(form(true));
    await userEvent.click(screen.getByRole('button'));
    await userEvent.type(screen.getByRole('textbox'), 'Ada{Enter}');
    expect(onSubmit).not.toHaveBeenCalled();

    rerender(form(false));
    await userEvent.type(screen.getByRole('textbox'), '{Enter}');
    expect(onSubmit).toHaveBeenCalledOnce();
  });

  it('blocks an asChild link before the handlers of the link', () => {
    const onClick = vi.fn();
    render(
      <Button asChild loading>
        <a href="/next" onClick={onClick}>
          Next
        </a>
      </Button>,
    );
    const link = screen.getByRole('link', { name: 'Next' });
    expect(link).toHaveAttribute('aria-disabled', 'true');
    // False means that the default action was prevented.
    expect(fireEvent.click(link)).toBe(false);
    expect(onClick).not.toHaveBeenCalled();
  });
});

describe('TextField', () => {
  it('keeps aria-invalid from the caller, and lets error win', () => {
    const { rerender } = render(<TextField label="Name" aria-invalid="true" />);
    expect(screen.getByRole('textbox')).toBeInvalid();
    rerender(<TextField label="Name" aria-invalid={false} error="Required." />);
    expect(screen.getByRole('textbox')).toHaveAttribute('aria-invalid', 'true');
  });

  it('links label, description and error to the input', async () => {
    render(
      <TextField
        label="Email"
        description="We never share it."
        error="Enter a valid email."
        required
      />,
    );
    const input = screen.getByRole('textbox', { name: 'Email' });
    expect(input).toBeRequired();
    expect(input).toBeInvalid();
    expect(input).toHaveAccessibleDescription('We never share it. Enter a valid email.');
    await expectNoAxeViolations();
  });

  it('keeps a consumer aria-describedby and is not invalid without an error', () => {
    render(
      <>
        <p id="hint">Hint</p>
        <TextField label="Name" aria-describedby="hint" />
      </>,
    );
    const input = screen.getByRole('textbox', { name: 'Name' });
    expect(input).not.toHaveAttribute('aria-invalid');
    expect(input).toHaveAccessibleDescription('Hint');
  });

  it('works controlled', async () => {
    render(<ControlledTextField />);
    await userEvent.type(screen.getByRole('textbox'), 'ABC');
    expect(screen.getByRole('status')).toHaveTextContent('abc');
  });
});

function Example(props: { onOpenChange?: (open: boolean) => void }) {
  return (
    <>
      <main>
        <p>Page content</p>
      </main>
      <Dialog {...props}>
        <DialogTrigger>Delete project</DialogTrigger>
        <DialogContent>
          <DialogTitle>Delete project?</DialogTitle>
          <DialogDescription>This cannot be undone.</DialogDescription>
          <TextField label="Type the project name" />
          <DialogClose>Cancel</DialogClose>
        </DialogContent>
      </Dialog>
    </>
  );
}

describe('Dialog', () => {
  it('opens as a labelled modal, moves focus in and inerts the page', async () => {
    const user = userEvent.setup();
    render(<Example />);
    const trigger = screen.getByRole('button', { name: 'Delete project' });
    expect(trigger).toHaveAttribute('aria-haspopup', 'dialog');
    expect(trigger).toHaveAttribute('aria-expanded', 'false');

    await user.click(trigger);
    const dialog = screen.getByRole('dialog', { name: 'Delete project?' });
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(dialog).toHaveAccessibleDescription('This cannot be undone.');
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(trigger).toHaveAttribute('aria-controls', dialog.id);
    expect(screen.getByRole('textbox')).toHaveFocus();
    expect(screen.getByText('Page content').closest('[inert]')).not.toBeNull();
    expect(document.body.style.overflow).toBe('hidden');
    await expectNoAxeViolations();
  });

  it('traps Tab inside the dialog', async () => {
    const user = userEvent.setup();
    render(<Example />);
    await user.click(screen.getByRole('button', { name: 'Delete project' }));
    await user.tab();
    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('textbox')).toHaveFocus();
  });

  it.each([
    ['Escape', async (user: ReturnType<typeof userEvent.setup>) => user.keyboard('{Escape}')],
    [
      'the close button',
      async (user: ReturnType<typeof userEvent.setup>) =>
        user.click(screen.getByRole('button', { name: 'Cancel' })),
    ],
    [
      'an overlay click',
      async (user: ReturnType<typeof userEvent.setup>) =>
        user.click(screen.getByTestId('dialog-overlay')),
    ],
  ])('closes with %s and returns focus to the trigger', async (_, close) => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    render(<Example onOpenChange={onOpenChange} />);
    const trigger = screen.getByRole('button', { name: 'Delete project' });
    await user.click(trigger);
    await close(user);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
    expect(trigger).toHaveFocus();
    expect(screen.getByText('Page content').closest('[inert]')).toBeNull();
    expect(document.body.style.overflow).toBe('');
  });

  it('returns focus to a trigger that the click did not focus, as in Safari', async () => {
    render(<Example />);
    const trigger = screen.getByRole('button', { name: 'Delete project' });
    // fireEvent only dispatches the click, without the focus that Chromium adds.
    fireEvent.click(trigger);
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(trigger).toHaveFocus();
  });

  it('can be controlled and can veto Escape', async () => {
    const user = userEvent.setup();
    render(<ControlledDialog />);
    await user.keyboard('{Escape}');
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Discard' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('closes only the innermost of nested dialogs on Escape', async () => {
    const user = userEvent.setup();
    render(
      <Dialog defaultOpen>
        <DialogContent>
          <DialogTitle>Outer</DialogTitle>
          <Dialog>
            <DialogTrigger>Open inner</DialogTrigger>
            <DialogContent>
              <DialogTitle>Inner</DialogTitle>
              <DialogClose>Close inner</DialogClose>
            </DialogContent>
          </Dialog>
        </DialogContent>
      </Dialog>,
    );
    await user.click(screen.getByRole('button', { name: 'Open inner' }));
    expect(screen.getByRole('button', { name: 'Close inner' })).toHaveFocus();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog', { name: 'Inner' })).toBeNull();
    expect(screen.getByRole('dialog', { name: 'Outer' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Open inner' })).toHaveFocus();
  });

  it('warns when the dialog has no title', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    render(
      <Dialog defaultOpen>
        <DialogContent>
          <p>Untitled</p>
        </DialogContent>
      </Dialog>,
    );
    await screen.findByText('Untitled');
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('DialogTitle'));
    warn.mockRestore();
  });
});
