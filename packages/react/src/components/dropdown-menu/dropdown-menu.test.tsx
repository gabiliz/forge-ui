import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { expectNoAxeViolations } from '../../test/axe.js';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuTrigger,
} from './dropdown-menu.js';

afterEach(() => void vi.useRealTimers());

const onSelect = vi.fn();
const Example = () => (
  <>
    <DropdownMenu>
      <DropdownMenuTrigger>Actions</DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuItem onSelect={() => onSelect('edit')}>Edit</DropdownMenuItem>
        <DropdownMenuItem disabled onSelect={() => onSelect('duplicate')}>
          Duplicate
        </DropdownMenuItem>
        <DropdownMenuSub label="Share">
          <DropdownMenuItem onSelect={() => onSelect('email')}>Email</DropdownMenuItem>
          <DropdownMenuSub label="Social">
            <DropdownMenuItem onSelect={() => onSelect('mastodon')}>Mastodon</DropdownMenuItem>
          </DropdownMenuSub>
        </DropdownMenuSub>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <a href="#docs">Documentation</a>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
    <button type="button">After</button>
  </>
);
const trigger = () => screen.getByRole('button', { name: 'Actions' });
const item = (name: string) => screen.getByRole('menuitem', { name });
const menus = () => screen.queryAllByRole('menu').length;

describe('DropdownMenu', () => {
  it('opens on click, focuses the first item and runs the action', async () => {
    onSelect.mockReset().mockImplementation(() => expect(trigger()).toHaveFocus());
    render(<Example />);
    await userEvent.click(trigger());
    expect(screen.getByRole('menu', { name: 'Actions' })).toBeInTheDocument();
    expect(item('Edit')).toHaveFocus();
    await userEvent.click(item('Duplicate'));
    expect(onSelect).not.toHaveBeenCalled();
    await userEvent.click(item('Edit'));
    expect(onSelect).toHaveBeenCalledExactlyOnceWith('edit');
    expect(menus()).toBe(0);
    expect(trigger()).toHaveFocus();
  });

  it('stays open when onSelect prevents the default', async () => {
    render(
      <DropdownMenu>
        <DropdownMenuTrigger>Actions</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem onSelect={(event) => event.preventDefault()}>Zoom in</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>,
    );
    await userEvent.click(trigger());
    await userEvent.keyboard('{Enter}');
    expect(item('Zoom in')).toHaveFocus();
  });

  it('moves with arrows, Home, End and typing, skipping disabled items', async () => {
    render(<Example />);
    await userEvent.tab();
    await userEvent.keyboard('{ArrowUp}');
    expect(item('Documentation')).toHaveFocus();
    await userEvent.keyboard('{ArrowDown}');
    expect(item('Edit')).toHaveFocus();
    await userEvent.keyboard('{ArrowDown}');
    expect(item('Share')).toHaveFocus();
    await userEvent.keyboard('{End}');
    expect(item('Documentation')).toHaveFocus();
    await userEvent.keyboard('{Home}d');
    expect(item('Documentation')).toHaveFocus();
  });

  it('opens nested submenus with the keyboard and closes one level at a time', async () => {
    onSelect.mockReset();
    const { container } = render(<Example />);
    await userEvent.tab();
    await userEvent.keyboard('{Enter}{ArrowDown}{ArrowRight}');
    expect(item('Email')).toHaveFocus();
    expect(item('Share')).toHaveAttribute('aria-expanded', 'true');
    await userEvent.keyboard('{ArrowDown}{Enter}');
    expect(item('Mastodon')).toHaveFocus();
    expect(menus()).toBe(3);
    await expectNoAxeViolations(container);

    await userEvent.keyboard('{ArrowLeft}');
    expect(item('Social')).toHaveFocus();
    expect(menus()).toBe(2);
    await userEvent.keyboard('{Escape}');
    expect(item('Share')).toHaveFocus();
    await userEvent.keyboard('{ArrowRight}{ArrowDown}{ArrowRight}{Enter}');
    expect(onSelect).toHaveBeenCalledExactlyOnceWith('mastodon');
    expect(menus()).toBe(0);
  });

  it('mirrors the arrows in right-to-left text', async () => {
    render(
      <div style={{ direction: 'rtl' }}>
        <Example />
      </div>,
    );
    await userEvent.click(trigger());
    await userEvent.keyboard('{ArrowDown}{ArrowLeft}');
    expect(item('Email')).toHaveFocus();
    await userEvent.keyboard('{ArrowRight}');
    expect(item('Share')).toHaveFocus();
  });

  it('opens submenus on hover, and forgives crossing another item on the way', () => {
    vi.useFakeTimers();
    const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms));
    const move = (name: string) => fireEvent.pointerMove(item(name), { pointerType: 'mouse' });
    render(<Example />);
    fireEvent.click(trigger());
    move('Share');
    expect(item('Share')).toHaveFocus();
    wait(150);
    expect(menus()).toBe(2);

    fireEvent.pointerLeave(item('Share'));
    move('Documentation');
    fireEvent.pointerLeave(item('Documentation'));
    move('Email');
    wait(500);
    expect(menus()).toBe(2);
    expect(item('Email')).toHaveFocus();

    move('Edit');
    wait(150);
    expect(menus()).toBe(1);
    expect(item('Edit')).toHaveFocus();
  });

  it('moves into a submenu that the mouse opened', async () => {
    render(<Example />);
    await userEvent.click(trigger());
    await userEvent.click(item('Share'));
    await userEvent.keyboard('{ArrowRight}');
    expect(item('Email')).toHaveFocus();
  });

  it('closes on Tab, which continues from the trigger, and on a press outside', async () => {
    render(<Example />);
    await userEvent.click(trigger());
    await userEvent.tab();
    expect(menus()).toBe(0);
    expect(screen.getByRole('button', { name: 'After' })).toHaveFocus();
    await userEvent.click(trigger());
    await userEvent.click(document.body);
    expect(menus()).toBe(0);
  });

  it('does not open while its trigger is loading', async () => {
    render(
      <DropdownMenu>
        <DropdownMenuTrigger loading>Actions</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem>Rename</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Actions' }));
    await userEvent.keyboard('{ArrowDown}');
    expect(screen.queryByRole('menu')).toBeNull();
  });
});
