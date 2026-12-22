import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { expectNoAxeViolations } from '../../test/axe.js';
import { Button } from '../button/button.js';
import { Dialog, DialogContent, DialogTitle } from '../dialog/dialog.js';
import { Tooltip } from './tooltip.js';

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms));
const tooltip = () => screen.queryByRole('tooltip');
const example = (
  <Tooltip content="Cannot be undone">
    <Button aria-describedby="other">Delete</Button>
  </Tooltip>
);

describe('Tooltip', () => {
  it('opens after a delay on hover and stays while the pointer is on it', () => {
    render(example);
    const button = screen.getByRole('button');
    fireEvent.pointerEnter(button, { pointerType: 'mouse' });
    wait(400);
    expect(tooltip()).toBeNull();
    wait(100);
    expect(tooltip()).toBeInTheDocument();

    fireEvent.pointerLeave(button);
    wait(50);
    fireEvent.pointerEnter(tooltip() as HTMLElement, { pointerType: 'mouse' });
    wait(1000);
    expect(tooltip()).toBeInTheDocument();
    fireEvent.pointerLeave(tooltip() as HTMLElement);
    wait(100);
    expect(tooltip()).toBeNull();
  });

  it('describes the trigger next to its own description, without remounting it', async () => {
    const { container } = render(
      <>
        <p id="other">Your account</p>
        {example}
      </>,
    );
    const button = screen.getByRole('button');
    act(() => button.focus());
    wait(0);
    expect(button).toHaveAccessibleDescription('Your account Cannot be undone');
    expect(button).toHaveFocus();
    vi.useRealTimers();
    await expectNoAxeViolations(container);
  });

  it('ignores touch and closes on click', () => {
    render(example);
    const button = screen.getByRole('button');
    fireEvent.pointerEnter(button, { pointerType: 'touch' });
    wait(1000);
    expect(tooltip()).toBeNull();
    fireEvent.pointerEnter(button, { pointerType: 'mouse' });
    wait(500);
    fireEvent.click(button);
    expect(tooltip()).toBeNull();
  });

  it('closes on Escape without closing the dialog around it', () => {
    render(
      <Dialog defaultOpen>
        <DialogContent>
          <DialogTitle>Account</DialogTitle>
          {example}
        </DialogContent>
      </Dialog>,
    );
    const button = screen.getByRole('button');
    fireEvent.pointerEnter(button, { pointerType: 'mouse' });
    wait(500);
    fireEvent.keyDown(button, { key: 'Escape' });
    expect(tooltip()).toBeNull();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });
});
