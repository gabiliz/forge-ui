import { act, fireEvent, render, screen } from '@testing-library/react';
import { StrictMode, useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Dialog, DialogClose, DialogContent, DialogTitle } from '../components/dialog/dialog.js';
import { Popover, PopoverContent, PopoverTrigger } from '../components/popover/popover.js';
import { Select } from '../components/select/select.js';
import { type ToastApi, ToastProvider, useToast } from '../components/toast/toast.js';
import { Tooltip } from '../components/tooltip/tooltip.js';

// jsdom has no transitions, so these stand in for the ones that the browser would run. The real ones
// are in e2e/motion.spec.ts.
let running: { transitionProperty: string; finished: Promise<void>; settle: () => void }[] = [];

beforeEach(() => {
  running = [];
  Element.prototype.getAnimations = () => {
    let settle = () => {};
    const finished = new Promise<void>((resolve) => {
      settle = resolve;
    });
    const transition = { transitionProperty: 'opacity', finished, settle, finish: () => {} };
    running.push(transition);
    return [transition as unknown as Animation];
  };
});
afterEach(() => {
  Reflect.deleteProperty(Element.prototype, 'getAnimations');
  vi.useRealTimers();
});

const finish = () =>
  act(async () => {
    for (const { settle } of running) settle();
  });
const dialog = () => document.querySelector('[role="dialog"]');

function Example({ item }: { item: string | null }) {
  return (
    <Dialog open={item !== null}>
      <DialogContent>
        <DialogTitle>{item}</DialogTitle>
        <button type="button">Action</button>
      </DialogContent>
    </Dialog>
  );
}

function Nested() {
  const [open, setOpen] = useState(true);
  return (
    <>
      <button type="button" onClick={() => setOpen(false)}>
        Time is up
      </button>
      <Dialog open={open}>
        <DialogContent>
          <DialogTitle>Outer</DialogTitle>
          <Popover defaultOpen>
            <PopoverTrigger>Filters</PopoverTrigger>
            <PopoverContent aria-label="Filters">
              <Select label="Size" items={[{ value: 's', label: 'Small' }]} />
            </PopoverContent>
          </Popover>
          <Dialog defaultOpen>
            <DialogContent>
              <DialogTitle>Inner</DialogTitle>
              <DialogClose>Close</DialogClose>
            </DialogContent>
          </Dialog>
        </DialogContent>
      </Dialog>
    </>
  );
}

let api: ToastApi;
function Capture() {
  api = useToast();
  return null;
}

describe('content that is leaving', () => {
  it.each([
    ['', false],
    [' in StrictMode', true],
  ])('stays as it was until its transition ends%s', async (_, strict) => {
    const wrapper = strict ? { wrapper: StrictMode } : {};
    const { rerender } = render(<Example item="Invoice" />, wrapper);
    expect(dialog()).toHaveAttribute('data-state', 'open');
    expect(document.body.style.overflow).toBe('hidden');

    rerender(<Example item={null} />);
    expect(dialog()).toHaveAttribute('data-state', 'closed');
    expect(dialog()).toHaveAttribute('inert');
    // The parent no longer has the item, but the fading dialog does not go blank.
    expect(dialog()).toHaveTextContent('Invoice');
    expect(document.body.style.overflow).toBe('');

    await finish();
    expect(dialog()).toBeNull();
    expect(document.querySelector('[data-forge-portal]')).toBeNull();
  });

  it('stays mounted when it opens again before the end', async () => {
    const { rerender } = render(<Example item="Invoice" />);
    const element = dialog();
    for (let i = 0; i < 3; i++) {
      rerender(<Example item={null} />);
      rerender(<Example item="Receipt" />);
    }
    await finish();
    expect(dialog()).toBe(element);
    expect(element).not.toHaveAttribute('inert');
    expect(element).toHaveTextContent('Receipt');
    expect(screen.getByRole('button', { name: 'Action' })).toHaveFocus();
    expect(document.body.style.overflow).toBe('hidden');

    rerender(<Example item={null} />);
    await finish();
    expect(dialog()).toBeNull();
  });

  it('can be unmounted together with its owner', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { rerender, unmount } = render(<Example item="Invoice" />);
    rerender(<Example item={null} />);
    unmount();
    await finish();
    expect(dialog()).toBeNull();
    expect(document.body.style.overflow).toBe('');
    expect(error).not.toHaveBeenCalled();
    error.mockRestore();
  });

  it('closes what is open inside it, and gives the page back', async () => {
    render(<Nested />);
    fireEvent.click(document.querySelector('[role="combobox"]') as HTMLElement);
    expect(document.querySelector('[role="listbox"]')).not.toBeNull();

    fireEvent.click(screen.getByText('Time is up'));
    // The popover is inside the outer one, whose transform would move it.
    const leaving = document.querySelectorAll('[role="dialog"]');
    expect(Array.from(leaving, (element) => element.querySelector('h2')?.textContent)).toEqual([
      'Outer',
      'Inner',
    ]);
    expect(document.querySelector('[role="listbox"]')).toBeNull();
    expect(screen.getByText('Time is up').closest('[inert]')).toBeNull();
    expect(document.body.style.overflow).toBe('');
    const tab = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
    document.body.dispatchEvent(tab);
    expect(tab.defaultPrevented).toBe(false);

    await finish();
    expect(dialog()).toBeNull();
  });
});

describe('Toast that is leaving', () => {
  const show = (title: string) => {
    let id = 0;
    act(() => {
      id = api.toast({ title, duration: null });
    });
    return id;
  };
  const states = () =>
    Array.from(document.querySelectorAll<HTMLElement>('[data-tone]')).map(
      (toast) => `${toast.textContent} ${toast.dataset.state}`,
    );

  it('takes the tooltip of its text with it', () => {
    render(
      <ToastProvider>
        <Capture />
      </ToastProvider>,
    );
    let id = 0;
    act(() => {
      id = api.toast({
        title: (
          <Tooltip content="report.pdf" delayMs={0}>
            <button type="button">1 file</button>
          </Tooltip>
        ),
        duration: null,
      });
    });
    vi.useFakeTimers();
    fireEvent.pointerEnter(screen.getByText('1 file'), { pointerType: 'mouse' });
    act(() => vi.advanceTimersByTime(0));
    expect(document.querySelector('[role="tooltip"]')).not.toBeNull();
    act(() => api.dismiss(id));
    expect(screen.getByText('1 file')).toBeInTheDocument();
    expect(document.querySelector('[role="tooltip"]')).toBeNull();
  });

  it('makes room for the next one and is not announced again', async () => {
    render(
      <ToastProvider limit={2}>
        <Capture />
      </ToastProvider>,
    );
    const one = show('One');
    show('Two');
    show('Three');
    const four = show('Four');
    expect(states()).toEqual(['One open', 'Two open']);

    const element = screen.getByText('One');
    const added: Node[] = [];
    const observer = new MutationObserver((records) => {
      for (const record of records) added.push(...record.addedNodes);
    });
    observer.observe(document.querySelector('[aria-live]') as Node, {
      childList: true,
      subtree: true,
    });
    act(() => api.dismiss(one));
    expect(states()).toEqual(['One closed', 'Two open', 'Three open']);
    expect(screen.getByText('One')).toBe(element);
    // One that waits just goes away.
    act(() => api.dismiss(four));
    await finish();
    expect(states()).toEqual(['Two open', 'Three open']);
    expect(added.map((node) => node.textContent)).toEqual(['Three']);
    observer.disconnect();
  });
});

describe('Tooltips next to each other', () => {
  const both = (
    <>
      <Tooltip content="Bold text">
        <button type="button">Bold</button>
      </Tooltip>
      <Tooltip content="Italic text">
        <button type="button">Italic</button>
      </Tooltip>
    </>
  );
  const enter = (name: string) =>
    fireEvent.pointerEnter(screen.getByRole('button', { name }), { pointerType: 'mouse' });
  const leave = (name: string) => fireEvent.pointerLeave(screen.getByRole('button', { name }));
  const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms));
  const texts = () =>
    Array.from(document.querySelectorAll('[role="tooltip"]')).map((tooltip) => tooltip.textContent);

  beforeEach(() => {
    vi.useFakeTimers();
    Reflect.deleteProperty(Element.prototype, 'getAnimations');
  });

  it('only the first one waits', () => {
    render(both);
    enter('Bold');
    wait(499);
    expect(texts()).toEqual([]);
    wait(1);
    leave('Bold');
    enter('Italic');
    wait(0);
    expect(texts()).toEqual(['Italic text']);

    // Just closed.
    leave('Italic');
    wait(300);
    expect(texts()).toEqual([]);
    enter('Bold');
    wait(0);
    expect(texts()).toEqual(['Bold text']);

    // Closed for a while.
    leave('Bold');
    // React only commits at the end of each `act`.
    wait(100);
    wait(300);
    enter('Italic');
    wait(499);
    expect(texts()).toEqual([]);
  });

  it('start again once all of them are gone', () => {
    const { unmount } = render(both);
    enter('Bold');
    wait(500);
    expect(texts()).toEqual(['Bold text']);
    unmount();
    render(both);
    enter('Italic');
    wait(499);
    expect(texts()).toEqual([]);
  });
});
