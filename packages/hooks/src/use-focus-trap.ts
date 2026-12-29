import { type RefObject, useEffect, useLayoutEffect, useRef } from 'react';
import { getTabbableElements, isHidden } from './focusable.js';
import { getLiveRegions } from './live-regions.js';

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
const trapStack: { container: HTMLElement; recoverFocus: () => void }[] = [];
const isTopmost = (container: HTMLElement) => trapStack.at(-1)?.container === container;

/** True once the element is disabled or hidden, even before the browser takes its focus away. */
const losesFocus = (element: HTMLElement) => element.matches(':disabled') || isHidden(element);

/** The element that Tab moves to from `active` inside `zone`, or undefined at its edge. */
function nextInZone(zone: HTMLElement[], active: Element, backward: boolean) {
  const side = backward ? Node.DOCUMENT_POSITION_PRECEDING : Node.DOCUMENT_POSITION_FOLLOWING;
  // By position and not by index: the active element may not be tabbable, like the container itself.
  const isNext = (element: HTMLElement) => active.compareDocumentPosition(element) & side;
  return backward ? zone.findLast(isNext) : zone.find(isNext);
}

/**
 * Keeps keyboard focus inside `containerRef` while enabled: Tab and Shift+Tab wrap,
 * and focus that escapes (for example a click on the page) is pulled back.
 *
 * Notifications (`data-forge-live`) are part of the cycle, after the content of the container, so
 * their buttons can be used while a dialog is open.
 *
 * Browsers drop focus when the focused element is removed, disabled or hidden. It then goes back to
 * the container, so Escape and Tab keep working. Hiding is noticed when an attribute inside the
 * container does it, such as `hidden`, `style` or `class`, but not when only a stylesheet changes.
 *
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

    const restoreFocus = () => {
      const last = lastFocused.current;
      (last?.isConnected && !losesFocus(last) ? last : container).focus();
      // CSS can also hide the last element.
      if (!container.contains(document.activeElement)) container.focus();
    };

    const recoverFocus = () => {
      const active = document.activeElement as HTMLElement | null;
      // An element that was just disabled is still the active one until the next frame.
      if (!active || active === document.body || losesFocus(active)) restoreFocus();
    };
    trapStack.push({ container, recoverFocus });

    const active = document.activeElement as HTMLElement | null;
    if (!initialFocus?.current && active && container.contains(active)) {
      // Content already placed focus itself (child effects run first, e.g. an autoFocus calendar day).
      lastFocused.current = active;
    } else {
      const target = initialFocus?.current ?? getTabbableElements(container)[0] ?? container;
      target.focus();
      lastFocused.current = target;
    }

    const zones = () => [container, ...getLiveRegions(container)];

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Tab' || !isTopmost(container)) return;
      const active = document.activeElement;
      const regions = zones();
      const current = regions.findIndex((region) => region.contains(active));
      const stops = regions.map(getTabbableElements);
      const zone = stops[current];
      // Inside a zone the browser moves focus.
      if (active && zone && nextInZone(zone, active, event.shiftKey)) return;

      event.preventDefault();
      const next = event.shiftKey ? Math.max(current, 0) : current + 1;
      const cycle = [...stops.slice(next), ...stops.slice(0, next)].flat();
      (cycle.at(event.shiftKey ? -1 : 0) ?? container).focus();
    };

    const onFocusIn = (event: FocusEvent) => {
      if (!isTopmost(container)) return;
      const target = event.target as Node | null;
      if (target && container.contains(target)) {
        lastFocused.current = target as HTMLElement;
      } else if (!getLiveRegions(container).some((region) => region.contains(target))) {
        restoreFocus();
      }
    };

    // There is no event for this: browsers do not fire blur on an element that is disabled, and
    // not all of them do when it is removed.
    const observer = new MutationObserver(() => {
      if (isTopmost(container)) recoverFocus();
    });
    for (const zone of zones()) {
      observer.observe(zone, {
        subtree: true,
        childList: true,
        attributeFilter: ['disabled', 'hidden', 'inert', 'style', 'class', 'open'],
      });
    }

    document.addEventListener('keydown', onKeyDown, true);
    document.addEventListener('focusin', onFocusIn);

    return () => {
      observer.disconnect();
      document.removeEventListener('keydown', onKeyDown, true);
      document.removeEventListener('focusin', onFocusIn);
      trapStack.splice(
        trapStack.findIndex((trap) => trap.recoverFocus === recoverFocus),
        1,
      );
      lastFocused.current = null;
      if (returnFocus && previouslyFocused?.isConnected) previouslyFocused.focus();
      // The trigger may be gone by now. The trap around this one was not watching while it was open.
      trapStack.at(-1)?.recoverFocus();
    };
  }, [containerRef, enabled, initialFocus, returnFocus]);
}
