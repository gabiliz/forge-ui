import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRef, useRef, useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import {
  composeRefs,
  getTabbableElements,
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

describe('getTabbableElements', () => {
  const tabbable = (html: string) => {
    const container = document.createElement('div');
    container.innerHTML = html;
    document.body.replaceChildren(container);
    return getTabbableElements(container);
  };
  const ids = (html: string) => tabbable(html).map((element) => element.id);

  it('counts only the checked radio of a group', () => {
    expect(
      ids(`
        <input type="radio" name="plan" id="free" checked>
        <input type="radio" name="plan" id="pro">
        <input type="radio" name="size" id="small">
        <input type="radio" name="size" id="large" checked>
      `),
    ).toEqual(['free', 'large']);
  });

  it('counts the first radio when none is checked, or the one with the focus', () => {
    const html = `
      <input type="radio" name="plan" id="disabled" disabled>
      <input type="radio" name="plan" id="free">
      <input type="radio" name="plan" id="pro">
    `;
    const [first] = tabbable(html);
    expect(first).toHaveAttribute('id', 'free');
    const pro = document.getElementById('pro') as HTMLElement;
    pro.focus();
    expect(getTabbableElements(pro.parentElement as HTMLElement)).toEqual([pro]);
  });

  it('separates radios by form, and radios without a name', () => {
    expect(
      ids(`
        <form><input type="radio" name="plan" id="a" checked><input type="radio" name="plan" id="b"></form>
        <form><input type="radio" name="plan" id="c"><input type="radio" name="plan" id="d"></form>
        <input type="radio" id="e" checked>
        <input type="radio" id="f">
      `),
    ).toEqual(['a', 'c', 'e', 'f']);
  });

  it('skips what an ancestor hides or disables', () => {
    expect(
      ids(`
        <div style="display: none"><button id="display">x</button></div>
        <div style="visibility: hidden">
          <button id="visibility">x</button>
          <button id="visible" style="visibility: visible">x</button>
        </div>
        <details><summary id="summary" tabindex="0">x</summary><button id="closed">x</button></details>
        <details open><summary>x</summary><button id="opened">x</button></details>
        <fieldset disabled><button id="fieldset">x</button></fieldset>
      `).filter(Boolean),
    ).toEqual(['visible', 'summary', 'opened']);
  });
});

function LiveTrap() {
  const ref = useRef<HTMLDivElement>(null);
  const [saving, setSaving] = useState(false);
  useFocusTrap(ref);
  return (
    <>
      <section data-forge-live="">
        <button type="button">undo</button>
        <button type="button">dismiss</button>
      </section>
      <div ref={ref} tabIndex={-1} data-testid="trap">
        <button type="button">first</button>
        <button type="button" disabled={saving} onClick={() => setSaving(true)}>
          save
        </button>
      </div>
      <button type="button">outside</button>
    </>
  );
}

function Confirm({ onClose }: { onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useFocusTrap(ref);
  return (
    <div ref={ref} tabIndex={-1}>
      <button type="button" onClick={onClose}>
        confirm
      </button>
    </div>
  );
}

function NestedTraps() {
  const ref = useRef<HTMLDivElement>(null);
  const [item, setItem] = useState(true);
  const [confirming, setConfirming] = useState(false);
  useFocusTrap(ref);
  return (
    <>
      <div ref={ref} tabIndex={-1} data-testid="outer">
        <button type="button">first</button>
        {item && (
          <button type="button" onClick={() => setConfirming(true)}>
            delete
          </button>
        )}
      </div>
      <button type="button" onClick={() => setItem(false)}>
        remove
      </button>
      {confirming && <Confirm onClose={() => setConfirming(false)} />}
    </>
  );
}

function Wizard({ hide }: { hide: (step: HTMLElement) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useFocusTrap(ref);
  return (
    <div ref={ref} tabIndex={-1} data-testid="trap">
      <details open>
        <summary>step</summary>
        <button
          type="button"
          onClick={(event) => hide(event.currentTarget.parentElement as HTMLElement)}
        >
          next
        </button>
      </details>
    </div>
  );
}

describe('useFocusTrap with notifications and lost focus', () => {
  it('includes live regions in the Tab cycle, after the container', async () => {
    const user = userEvent.setup();
    render(<LiveTrap />);
    const visited: (string | null | undefined)[] = [];
    for (let i = 0; i < 4; i++) {
      await user.tab();
      visited.push(document.activeElement?.textContent);
    }
    expect(visited).toEqual(['save', 'undo', 'dismiss', 'first']);

    visited.length = 0;
    for (let i = 0; i < 4; i++) {
      await user.tab({ shift: true });
      visited.push(document.activeElement?.textContent);
    }
    expect(visited).toEqual(['dismiss', 'undo', 'save', 'first']);
  });

  it('takes the focus back when the focused element is disabled', async () => {
    render(<LiveTrap />);
    await userEvent.click(screen.getByRole('button', { name: 'save' }));
    await waitFor(() => expect(screen.getByTestId('trap')).toHaveFocus());
  });

  it('gives the focus to the trap around it when the trigger is gone', async () => {
    render(<NestedTraps />);
    await userEvent.click(screen.getByRole('button', { name: 'delete' }));
    expect(screen.getByRole('button', { name: 'confirm' })).toHaveFocus();
    // The request ends first, and the outer trap does nothing while the inner one is open.
    fireEvent.click(screen.getByText('remove'));
    await act(async () => {});
    fireEvent.click(screen.getByRole('button', { name: 'confirm' }));
    expect(screen.getByTestId('outer')).toHaveFocus();
  });

  it.each<[string, (step: HTMLElement) => void]>([
    ['a style', (step) => step.style.setProperty('display', 'none')],
    ['a class', (step) => step.classList.add('gone')],
    ['a closed <details>', (step) => step.removeAttribute('open')],
  ])('takes the focus back when %s hides the focused element', async (_, hide) => {
    const sheet = document.createElement('style');
    sheet.textContent = '.gone { visibility: hidden }';
    document.head.append(sheet);
    render(<Wizard hide={hide} />);
    const next = screen.getByRole('button', { name: 'next' });
    act(() => next.focus());
    fireEvent.click(next);
    await waitFor(() => expect(screen.getByTestId('trap')).toHaveFocus());
    sheet.remove();
  });
});
