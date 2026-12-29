import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { expectNoAxeViolations } from '../../test/axe.js';
import { Dialog, DialogContent, DialogTitle } from '../dialog/dialog.js';
import { type ToastApi, ToastProvider, useToast } from './toast.js';

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

let api: ToastApi;
function Capture() {
  api = useToast();
  return <button type="button">Save</button>;
}
const setup = () =>
  render(
    <ToastProvider>
      <Capture />
    </ToastProvider>,
  );
const show = (...args: Parameters<ToastApi['toast']>) => act(() => void api.toast(...args));
const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms));

describe('Toast', () => {
  it('announces through a live region that exists beforehand', async () => {
    setup();
    const region = screen.getByRole('region', { name: 'Notifications' });
    const live = region.querySelector('[aria-live="polite"]');
    expect(live).toBeEmptyDOMElement();
    show({ title: 'Saved', description: 'Two files', tone: 'success' });
    expect(live).toHaveTextContent('SavedTwo files');
    vi.useRealTimers();
    await expectNoAxeViolations(region);
  });

  it('queues what is over the limit', () => {
    setup();
    for (const title of ['One', 'Two', 'Three', 'Four']) show({ title });
    expect(screen.queryByText('Four')).toBeNull();
    fireEvent.click(screen.getAllByRole('button', { name: 'Dismiss' })[0] as HTMLElement);
    expect(screen.queryByText('One')).toBeNull();
    expect(screen.getByText('Four')).toBeInTheDocument();
    // The time only counts on screen.
    wait(5000);
    expect(screen.queryByText('Four')).toBeNull();
  });

  it('pauses the time while hovered', () => {
    setup();
    show({ title: 'Saved' });
    wait(4000);
    const region = screen.getByRole('region');
    fireEvent.pointerEnter(region);
    wait(10_000);
    expect(screen.getByText('Saved')).toBeInTheDocument();
    fireEvent.pointerLeave(region);
    wait(900);
    expect(screen.getByText('Saved')).toBeInTheDocument();
    wait(100);
    expect(screen.queryByText('Saved')).toBeNull();
  });

  it('pauses the time while the page is in the background', () => {
    const hidden = vi.spyOn(document, 'hidden', 'get');
    const setHidden = (value: boolean) => {
      hidden.mockReturnValue(value);
      act(() => void document.dispatchEvent(new Event('visibilitychange')));
    };
    setup();
    show({ title: 'Saved' });
    wait(4000);
    setHidden(true);
    wait(60_000);
    expect(screen.getByText('Saved')).toBeInTheDocument();
    setHidden(false);
    wait(900);
    expect(screen.getByText('Saved')).toBeInTheDocument();
    wait(100);
    expect(screen.queryByText('Saved')).toBeNull();
    hidden.mockRestore();
  });

  it('keeps a toast with an action, runs it and gives the focus back', () => {
    setup();
    const onClick = vi.fn();
    act(() => screen.getByRole('button', { name: 'Save' }).focus());
    show({ title: 'Deleted', action: { label: 'Undo', onClick } });
    wait(60_000);
    const undo = screen.getByRole('button', { name: 'Undo' });
    act(() => undo.focus());
    fireEvent.click(undo);
    expect(onClick).toHaveBeenCalledOnce();
    expect(screen.queryByText('Deleted')).toBeNull();
    expect(screen.getByRole('button', { name: 'Save' })).toHaveFocus();
  });

  it('gives the focus back when the app dismisses it', () => {
    setup();
    act(() => screen.getByRole('button', { name: 'Save' }).focus());
    let id = 0;
    act(() => {
      id = api.toast({ title: 'Uploading', action: { label: 'Cancel', onClick: () => {} } });
    });
    show({ title: 'Other', duration: null });
    act(() => screen.getByRole('button', { name: 'Cancel' }).focus());
    act(() => api.dismiss(id));
    expect(screen.getByRole('button', { name: 'Save' })).toHaveFocus();

    // One without the focus leaves it alone.
    const other = screen.getByRole('button', { name: 'Dismiss' });
    show({ title: 'Third', duration: 1000 });
    act(() => other.focus());
    act(() => api.dismiss(id + 2));
    expect(screen.queryByText('Third')).toBeNull();
    expect(other).toHaveFocus();
  });

  it('stays reachable while a dialog is open', () => {
    render(
      <ToastProvider>
        <Capture />
        <Dialog defaultOpen>
          <DialogContent>
            <DialogTitle>Edit</DialogTitle>
          </DialogContent>
        </Dialog>
      </ToastProvider>,
    );
    show({ title: 'Could not save' });
    expect(screen.getByText('Could not save').closest('[inert]')).toBeNull();
    expect(screen.getByText('Save').closest('[inert]')).not.toBeNull();
  });
});
