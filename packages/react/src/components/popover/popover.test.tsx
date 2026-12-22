import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { expectNoAxeViolations } from '../../test/axe.js';
import { Dialog, DialogContent, DialogTitle } from '../dialog/dialog.js';
import { Popover, PopoverClose, PopoverContent, PopoverTrigger } from './popover.js';

const Example = ({ onOpenChange }: { onOpenChange?: (open: boolean) => void }) => (
  <Popover {...(onOpenChange && { onOpenChange })}>
    <PopoverTrigger>Filters</PopoverTrigger>
    <PopoverContent aria-label="Filters">
      <input aria-label="Name" />
      <PopoverClose>Apply</PopoverClose>
    </PopoverContent>
  </Popover>
);

describe('Popover', () => {
  it('moves focus in, and back to the trigger on Escape', async () => {
    const onOpenChange = vi.fn();
    const { container } = render(<Example onOpenChange={onOpenChange} />);
    const trigger = screen.getByRole('button', { name: 'Filters' });
    await userEvent.click(trigger);
    expect(screen.getByRole('dialog', { name: 'Filters' })).toBeInTheDocument();
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByLabelText('Name')).toHaveFocus();
    await expectNoAxeViolations(container);

    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
    expect(onOpenChange.mock.calls).toEqual([[true], [false]]);
  });

  it('closes from PopoverClose, from the trigger and from a press outside', async () => {
    render(
      <>
        <Example />
        <button type="button">Outside</button>
      </>,
    );
    const trigger = screen.getByRole('button', { name: 'Filters' });
    for (const target of ['Apply', 'Filters', 'Outside']) {
      await userEvent.click(trigger);
      expect(screen.getByRole('dialog')).toBeInTheDocument();
      await userEvent.click(screen.getByRole('button', { name: target }));
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    }
    expect(screen.getByRole('button', { name: 'Outside' })).toHaveFocus();
  });

  it('closes on Escape without closing the dialog around it', async () => {
    render(
      <Dialog defaultOpen>
        <DialogContent>
          <DialogTitle>Report</DialogTitle>
          <Example />
        </DialogContent>
      </Dialog>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Filters' }));
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('dialog', { name: 'Filters' })).not.toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: 'Report' })).toBeInTheDocument();
  });

  it('warns when it has no accessible name', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    render(
      <Popover defaultOpen>
        <PopoverContent>Text</PopoverContent>
      </Popover>,
    );
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('aria-label'));
    warn.mockRestore();
  });
});
