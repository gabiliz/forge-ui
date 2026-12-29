'use client';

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
import { Slot } from '../../primitives/slot.js';
import { useAnchoredPosition } from '../../primitives/use-anchored-position.js';
import styles from './tooltip.module.css';

export interface TooltipProps {
  /** Short text. It describes the trigger and does not replace its accessible name. */
  content: ReactNode;
  /** A single focusable element, such as a Button. */
  children: ReactElement<{ 'aria-describedby'?: string | undefined }>;
  /** Preferred side. It flips when there is no room. */
  placement?: 'top' | 'bottom' | 'left' | 'right';
  /** Wait before showing on hover, in milliseconds. Keyboard focus shows it right away. */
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
  const [open, setOpen] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  /** What keeps it open. It only hides by itself when neither is left. */
  const hovered = useRef(false);
  const focused = useRef(false);
  const { setAnchor, setPopup, popupStyle } = useAnchoredPosition({ open, placement });

  const schedule = (next: boolean, delay: number) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setOpen(next), delay);
  };
  /** Hides it at once. The focus that is still there does not hold it open the next time. */
  const dismiss = () => {
    clearTimeout(timer.current);
    focused.current = false;
    setOpen(false);
  };
  useEffect(() => () => clearTimeout(timer.current), []);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      // Escape hides only the tooltip, not a Dialog around it.
      event.stopPropagation();
      clearTimeout(timer.current);
      focused.current = false;
      setOpen(false);
    };
    document.addEventListener('keydown', onKeyDown, true);
    return () => document.removeEventListener('keydown', onKeyDown, true);
  }, [open]);

  const describedBy = [children.props['aria-describedby'], open && id].filter(Boolean).join(' ');
  // The short delay on leave gives the pointer time to cross the gap to the tooltip.
  const hover = {
    onPointerEnter: (event: PointerEvent) => {
      if (event.pointerType === 'touch') return;
      hovered.current = true;
      schedule(true, open ? 0 : delayMs);
    },
    onPointerLeave: () => {
      hovered.current = false;
      if (!focused.current) schedule(false, 100);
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
          schedule(true, 0);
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
      {open && (
        <span
          ref={setPopup}
          id={id}
          role="tooltip"
          style={popupStyle}
          className={styles.tooltip}
          {...hover}
        >
          {content}
        </span>
      )}
    </>
  );
}
