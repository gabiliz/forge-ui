'use client';

import { useComposedRefs } from '@gabiliz/forge-hooks';
import {
  cloneElement,
  type FocusEvent,
  type PointerEvent,
  type ReactElement,
  type ReactNode,
  useEffect,
  useId,
  useRef,
  useState,
} from 'react';
import { presenceProps, useLeaving, usePresence } from '../../primitives/presence.js';
import motion from '../../primitives/presence.module.css';
import { Slot } from '../../primitives/slot.js';
import { useAnchoredPosition } from '../../primitives/use-anchored-position.js';
import styles from './tooltip.module.css';

/**
 * What the tooltips of the page share, so that going along a toolbar shows the next one at once.
 * Only effects and event handlers touch it, so nothing carries over between requests on a server.
 */
const group: {
  mounted: number;
  open: number;
  closedAt: number;
  /** Hides the last one the pointer left, without a fade, for when another takes its place. */
  hideLast: (() => void) | undefined;
} = { mounted: 0, open: 0, closedAt: Number.NEGATIVE_INFINITY, hideLast: undefined };

/** One is open, or was a moment ago. Never negative, even if the clock of the system goes back. */
const isGroupActive = () => group.open > 0 || Math.abs(Date.now() - group.closedAt) < 300;

export interface TooltipProps {
  /** Short text. It describes the trigger and does not replace its accessible name. */
  content: ReactNode;
  /** A single focusable element, such as a Button. */
  children: ReactElement<{ 'aria-describedby'?: string | undefined }>;
  /** Preferred side. It flips when there is no room. */
  placement?: 'top' | 'bottom' | 'left' | 'right';
  /**
   * Wait before showing on hover, in milliseconds. Keyboard focus shows it right away, and so does
   * hover while another tooltip is open or has just closed.
   */
  delayMs?: number;
}

/**
 * WAI-ARIA APG pattern: Tooltip (https://www.w3.org/WAI/ARIA/apg/patterns/tooltip/).
 *
 * Shows on hover and keyboard focus, and stays while either remains. The pointer can move onto it, and Escape hides it (WCAG 1.4.13).
 * There is no hover on touch screens, so never put essential information here.
 */
export function Tooltip({ content, children, placement = 'top', delayMs = 500 }: TooltipProps) {
  const id = useId();
  const [isOpen, setOpen] = useState(false);
  const leaving = useLeaving();
  const open = !leaving && isOpen;
  /** It opened without animation, and closes the same way. */
  const [instant, setInstant] = useState(false);
  const popupRef = useRef<HTMLSpanElement>(null);
  const shown = usePresence(open, popupRef, { content });
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  /** What keeps it open. It only hides by itself when neither is left. */
  const hovered = useRef(false);
  const focused = useRef(false);
  const { setAnchor, setPopup, popupStyle, transformOrigin } = useAnchoredPosition({
    open,
    placement,
  });

  const composedRef = useComposedRefs(popupRef, setPopup);

  const schedule = (action: () => void, delay: number) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(action, delay);
  };
  const show = (instantly: boolean, delay: number) =>
    schedule(() => {
      group.hideLast?.();
      group.hideLast = undefined;
      setInstant(instantly);
      setOpen(true);
    }, delay);
  /** Hides it at once. The focus that is still there does not hold it open the next time. */
  const dismiss = () => {
    clearTimeout(timer.current);
    focused.current = false;
    setOpen(false);
  };

  useEffect(() => {
    if (!open) return;
    group.open++;
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      // Escape hides only the tooltip, not a Dialog around it.
      event.stopPropagation();
      clearTimeout(timer.current);
      focused.current = false;
      setOpen(false);
    };
    document.addEventListener('keydown', onKeyDown, true);
    return () => {
      group.open--;
      group.closedAt = Date.now();
      document.removeEventListener('keydown', onKeyDown, true);
    };
  }, [open]);

  // After the effect above, whose cleanup sets `closedAt`. A page, or a test, starts from zero.
  useEffect(() => {
    group.mounted++;
    return () => {
      clearTimeout(timer.current);
      if (--group.mounted > 0) return;
      group.closedAt = Number.NEGATIVE_INFINITY;
      group.hideLast = undefined;
    };
  }, []);

  const describedBy = [children.props['aria-describedby'], open && id].filter(Boolean).join(' ');
  // The short delay on leave gives the pointer time to cross the gap to the tooltip.
  const hover = {
    onPointerEnter: (event: PointerEvent) => {
      if (event.pointerType === 'touch') return;
      hovered.current = true;
      if (open) {
        clearTimeout(timer.current);
        group.hideLast = undefined;
        return;
      }
      const active = isGroupActive();
      // Back on one that is fading: it turns around.
      show(active && !shown, active ? 0 : delayMs);
    },
    onPointerLeave: () => {
      hovered.current = false;
      if (focused.current) return;
      schedule(() => setOpen(false), 100);
      if (!open) return;
      group.hideLast = () => {
        clearTimeout(timer.current);
        setInstant(true);
        setOpen(false);
      };
    },
  };

  return (
    <>
      <Slot
        ref={setAnchor}
        {...hover}
        onFocus={(event: FocusEvent) => {
          if (!event.target.matches(':focus-visible')) return;
          focused.current = true;
          if (open) clearTimeout(timer.current);
          else show(true, 0);
        }}
        onBlur={() => {
          focused.current = false;
          if (!hovered.current) dismiss();
        }}
        // The action answers the question the tooltip would.
        onClick={dismiss}
      >
        {cloneElement(children, { 'aria-describedby': describedBy || undefined })}
      </Slot>
      {/* A leaving Dialog or Popover has a transform, which would move this across the page. */}
      {shown && !leaving && (
        <span
          {...presenceProps(open)}
          ref={composedRef}
          id={id}
          role="tooltip"
          style={{ ...popupStyle, transformOrigin, ...(instant && { transition: 'none' }) }}
          className={`${motion.presence} ${styles.tooltip}`}
          {...hover}
        >
          {shown.content}
        </span>
      )}
    </>
  );
}
