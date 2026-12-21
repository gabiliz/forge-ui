import { act, render, renderHook, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRef, useRef, useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import {
  composeRefs,
  useControllableState,
  useFocusTrap,
  useInertOthers,
  useScrollLock,
} from './index.js';

describe('useControllableState', () => {
  it('owns the value when uncontrolled', () => {
    const onChange = vi.fn();
    const { result } = renderHook(() => useControllableState({ defaultValue: 1, onChange }));
    act(() => result.current[1](2));
    expect(result.current[0]).toBe(2);
    expect(onChange).toHaveBeenCalledWith(2);
  });

  it('only reports changes when controlled', () => {
    const onChange = vi.fn();
    const { result } = renderHook(() =>
      useControllableState({ value: 'a', defaultValue: 'z', onChange }),
    );
    act(() => result.current[1]('b'));
    expect(result.current[0]).toBe('a');
    expect(onChange).toHaveBeenCalledWith('b');
  });

  it('supports functional updates and skips no-op changes', () => {
    const onChange = vi.fn();
    const { result } = renderHook(() => useControllableState({ defaultValue: 1, onChange }));
    act(() => result.current[1]((n) => n + 1));
    act(() => result.current[1](2));
    expect(result.current[0]).toBe(2);
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('warns when switching between controlled and uncontrolled', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { rerender } = renderHook(
      ({ value }: { value: number | undefined }) =>
        useControllableState({ value, defaultValue: 0, name: 'Dialog' }),
      { initialProps: { value: undefined as number | undefined } },
    );
    rerender({ value: 1 });
    expect(warn).toHaveBeenCalledWith(
      expect.stringMatching(/Dialog .* uncontrolled to controlled/),
    );
    warn.mockRestore();
  });
});

describe('composeRefs', () => {
  it('assigns object and callback refs, then clears them', () => {
    const object = createRef<HTMLDivElement>();
    const callback = vi.fn();
    const ref = composeRefs<HTMLDivElement>(object, callback);
    const node = document.createElement('div');
    const cleanup = ref(node);
    expect(object.current).toBe(node);
    expect(callback).toHaveBeenCalledWith(node);
    if (typeof cleanup === 'function') cleanup();
    expect(object.current).toBeNull();
    expect(callback).toHaveBeenLastCalledWith(null);
  });

  it('runs React 19 ref cleanups instead of calling with null', () => {
    const cleanup = vi.fn();
    const callback = vi.fn(() => cleanup);
    const detach = composeRefs<HTMLDivElement>(callback)(document.createElement('div'));
    if (typeof detach === 'function') detach();
    expect(cleanup).toHaveBeenCalledOnce();
    expect(callback).toHaveBeenCalledTimes(1);
  });
});

function Trap({ withInitial = false }: { withInitial?: boolean }) {
  const [active, setActive] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const initial = useRef<HTMLButtonElement>(null);
  useFocusTrap(ref, { enabled: active, initialFocus: withInitial ? initial : undefined });
  return (
    <>
      <button type="button" onClick={() => setActive(true)}>
        open
      </button>
      {active && (
        <div ref={ref} tabIndex={-1}>
          <button type="button">first</button>
          <button type="button" ref={initial}>
            second
          </button>
          <button type="button" onClick={() => setActive(false)}>
            close
          </button>
        </div>
      )}
      <button type="button">outside</button>
    </>
  );
}

describe('useFocusTrap', () => {
  it('focuses the first tabbable element and wraps Tab in both directions', async () => {
    const user = userEvent.setup();
    render(<Trap />);
    await user.click(screen.getByRole('button', { name: 'open' }));
    expect(screen.getByRole('button', { name: 'first' })).toHaveFocus();

    await user.tab({ shift: true });
    expect(screen.getByRole('button', { name: 'close' })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', { name: 'first' })).toHaveFocus();
  });

  it('honours initialFocus', async () => {
    const user = userEvent.setup();
    render(<Trap withInitial />);
    await user.click(screen.getByRole('button', { name: 'open' }));
    expect(screen.getByRole('button', { name: 'second' })).toHaveFocus();
  });

  it('pulls focus back when it escapes', async () => {
    const user = userEvent.setup();
    render(<Trap />);
    await user.click(screen.getByRole('button', { name: 'open' }));
    act(() => screen.getByRole('button', { name: 'outside' }).focus());
    expect(screen.getByRole('button', { name: 'first' })).toHaveFocus();
  });

  it('returns focus to the trigger on deactivation', async () => {
    const user = userEvent.setup();
    render(<Trap />);
    await user.click(screen.getByRole('button', { name: 'open' }));
    await user.click(screen.getByRole('button', { name: 'close' }));
    expect(screen.getByRole('button', { name: 'open' })).toHaveFocus();
  });
});

describe('useScrollLock', () => {
  it('locks body scroll while any lock is held', () => {
    const first = renderHook(() => useScrollLock());
    const second = renderHook(() => useScrollLock());
    expect(document.body.style.overflow).toBe('hidden');
    first.unmount();
    expect(document.body.style.overflow).toBe('hidden');
    second.unmount();
    expect(document.body.style.overflow).toBe('');
  });
});

function Overlay() {
  const ref = useRef<HTMLDivElement>(null);
  useInertOthers(ref);
  return <div ref={ref}>overlay</div>;
}

describe('useInertOthers', () => {
  it('inerts siblings along the ancestor chain and restores them', () => {
    const outside = document.createElement('main');
    const alreadyInert = document.createElement('aside');
    alreadyInert.setAttribute('inert', '');
    document.body.append(outside, alreadyInert);

    const { unmount } = render(<Overlay />);
    expect(outside).toHaveAttribute('inert');
    expect(screen.getByText('overlay').closest('[inert]')).toBeNull();

    unmount();
    expect(outside).not.toHaveAttribute('inert');
    expect(alreadyInert).toHaveAttribute('inert');
    outside.remove();
    alreadyInert.remove();
  });
});

function AutoFocusTrap() {
  const ref = useRef<HTMLDivElement>(null);
  useFocusTrap(ref);
  return (
    <div ref={ref} tabIndex={-1}>
      <button type="button">first</button>
      {/* biome-ignore lint/a11y/noAutofocus: testing that the trap respects autofocus. */}
      <button type="button" autoFocus>
        autofocused
      </button>
    </div>
  );
}

describe('useFocusTrap with content that focuses itself', () => {
  it('keeps focus that is already inside the container', () => {
    render(<AutoFocusTrap />);
    expect(screen.getByRole('button', { name: 'autofocused' })).toHaveFocus();
  });
});
