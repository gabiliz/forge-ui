import { type RefObject, useEffect, useLayoutEffect, useRef } from 'react';
import { getTabbableElements } from './focusable.js';

export interface UseFocusTrapOptions {
  enabled?: boolean;
  /**
   * Element to focus on activation. Without it, focus that content already placed inside the
   * container is kept; otherwise the first tabbable element, then the container, gets focus.
   */
  initialFocus?: RefObject<HTMLElement | null> | undefined;
  /** Move focus back to whatever had it before activation. Defaults to `true`. */
  returnFocus?: boolean;
}

/** Only the most recently activated trap handles focus, so nested dialogs behave. */
const trapStack: HTMLElement[] = [];
const isTopmost = (container: HTMLElement) => trapStack.at(-1) === container;

/**
 * Keeps keyboard focus inside `containerRef` while enabled: Tab and Shift+Tab wrap,
 * and focus that escapes (for example a click on the page) is pulled back.
 * The container should have `tabIndex={-1}` so it can hold focus when it has no tabbable children.
 */
export function useFocusTrap(
  containerRef: RefObject<HTMLElement | null>,
  { enabled = true, initialFocus, returnFocus = true }: UseFocusTrapOptions = {},
) {
  const lastFocused = useRef<HTMLElement | null>(null);
  const returnTarget = useRef<HTMLElement | null>(null);

  // Layout effects run before every passive effect, so this still sees the trigger even when
  // content focuses itself in a child useEffect (autoFocus).
  useLayoutEffect(() => {
    if (enabled) returnTarget.current = document.activeElement as HTMLElement | null;
  }, [enabled]);

  useEffect(() => {
    const container = containerRef.current;
    if (!enabled || !container) return;

    const previouslyFocused = returnTarget.current;
    trapStack.push(container);

    const active = document.activeElement as HTMLElement | null;
    if (!initialFocus?.current && active && container.contains(active)) {
      // Content already placed focus itself (child effects run first, e.g. an autoFocus calendar day).
      lastFocused.current = active;
    } else {
      const target = initialFocus?.current ?? getTabbableElements(container)[0] ?? container;
      target.focus();
      lastFocused.current = target;
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Tab' || !isTopmost(container)) return;
      const tabbable = getTabbableElements(container);
      const first = tabbable[0];
      const last = tabbable.at(-1);
      if (!first || !last) {
        event.preventDefault();
        container.focus();
      } else if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    const onFocusIn = (event: FocusEvent) => {
      if (!isTopmost(container)) return;
      const target = event.target as Node | null;
      if (target && container.contains(target)) {
        lastFocused.current = target as HTMLElement;
      } else {
        (lastFocused.current?.isConnected ? lastFocused.current : container).focus();
      }
    };

    document.addEventListener('keydown', onKeyDown, true);
    document.addEventListener('focusin', onFocusIn);

    return () => {
      document.removeEventListener('keydown', onKeyDown, true);
      document.removeEventListener('focusin', onFocusIn);
      trapStack.splice(trapStack.lastIndexOf(container), 1);
      lastFocused.current = null;
      if (returnFocus && previouslyFocused?.isConnected) previouslyFocused.focus();
    };
  }, [containerRef, enabled, initialFocus, returnFocus]);
}
