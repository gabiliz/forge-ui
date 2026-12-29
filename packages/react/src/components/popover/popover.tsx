'use client';

import {
  useComposedRefs,
  useControllableState,
  useFocusTrap,
  useOutsidePointerDown,
} from '@gabiliz/forge-hooks';
import {
  createContext,
  type HTMLAttributes,
  type MouseEvent,
  type ReactNode,
  type Ref,
  type RefObject,
  useContext,
  useEffect,
  useId,
  useRef,
} from 'react';
import {
  LeavingContext,
  presenceProps,
  useLeaving,
  usePresence,
} from '../../primitives/presence.js';
import motion from '../../primitives/presence.module.css';
import { useAnchoredPosition } from '../../primitives/use-anchored-position.js';
import { Button, type ButtonProps } from '../button/button.js';
import styles from './popover.module.css';

interface PopoverContextValue {
  open: boolean;
  setOpen: (open: boolean) => void;
  contentId: string;
  triggerRef: RefObject<HTMLButtonElement | null>;
  position: ReturnType<typeof useAnchoredPosition>;
}

const PopoverContext = createContext<PopoverContextValue | null>(null);

function usePopoverContext(component: string): PopoverContextValue {
  const context = useContext(PopoverContext);
  if (!context) throw new Error(`<${component}> must be used inside <Popover>.`);
  return context;
}

export interface PopoverProps {
  children: ReactNode;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Preferred side. It flips when there is no room. */
  placement?: 'top' | 'bottom' | 'left' | 'right';
}

/**
 * Content anchored to a button, for example a small form. WAI-ARIA APG pattern: Dialog
 * (https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/), without making the page inert.
 *
 * - Focus moves into the popover on open, Tab stays inside, and focus returns to the trigger on close.
 * - Escape and a press outside close it.
 */
export function Popover({
  children,
  open: openProp,
  defaultOpen = false,
  onOpenChange,
  placement = 'bottom',
}: PopoverProps) {
  const [isOpen, setOpen] = useControllableState({
    value: openProp,
    defaultValue: defaultOpen,
    onChange: onOpenChange,
    name: 'Popover',
  });
  const open = !useLeaving() && isOpen;
  const contentId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const position = useAnchoredPosition({ open, placement });
  return (
    <PopoverContext.Provider value={{ open, setOpen, contentId, triggerRef, position }}>
      {children}
    </PopoverContext.Provider>
  );
}

export type PopoverTriggerProps = ButtonProps;

export function PopoverTrigger({ onClick, ref, ...props }: PopoverTriggerProps) {
  const { open, setOpen, contentId, triggerRef, position } = usePopoverContext('PopoverTrigger');
  const composedRef = useComposedRefs(triggerRef, position.setAnchor, ref);
  return (
    <Button
      aria-haspopup="dialog"
      aria-expanded={open}
      aria-controls={open ? contentId : undefined}
      ref={composedRef}
      onClick={(event: MouseEvent<HTMLButtonElement>) => {
        onClick?.(event);
        if (event.defaultPrevented) return;
        // Safari does not focus a button on click, and focus has to come back here.
        event.currentTarget.focus();
        setOpen(!open);
      }}
      {...props}
    />
  );
}

export interface PopoverContentProps extends HTMLAttributes<HTMLDivElement> {
  /** Element to focus on open. Defaults to the first tabbable element. */
  initialFocus?: RefObject<HTMLElement | null>;
  ref?: Ref<HTMLDivElement>;
}

/** Needs an accessible name: pass `aria-label` or `aria-labelledby`. */
export function PopoverContent(props: PopoverContentProps) {
  const { open } = usePopoverContext('PopoverContent');
  const contentRef = useRef<HTMLDivElement>(null);
  const leaving = useLeaving();
  const shown = usePresence(open, contentRef, props);
  // A leaving Dialog or Popover has a transform, which would move the popups in it across the page.
  if (!shown || leaving) return null;
  return <PopoverContentImpl {...shown} contentRef={contentRef} />;
}

function PopoverContentImpl({
  contentRef,
  initialFocus,
  onKeyDown,
  className,
  style,
  children,
  ref,
  ...props
}: PopoverContentProps & { contentRef: RefObject<HTMLDivElement | null> }) {
  const { open, setOpen, contentId, triggerRef, position } = usePopoverContext('PopoverContent');
  const composedRef = useComposedRefs(contentRef, position.setPopup, ref);
  useFocusTrap(contentRef, { enabled: open, initialFocus });
  useOutsidePointerDown([contentRef, triggerRef], () => setOpen(false), open);

  const named = Boolean(props['aria-label'] ?? props['aria-labelledby']);
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' && !named) {
      console.warn('[forge-ui] <PopoverContent> needs an aria-label or aria-labelledby.');
    }
  }, [named]);

  return (
    // biome-ignore lint/a11y/noNoninteractiveElementInteractions: a dialog closes on Escape (APG).
    <div
      {...props}
      {...presenceProps(open)}
      ref={composedRef}
      id={contentId}
      role="dialog"
      tabIndex={-1}
      style={{ ...position.popupStyle, transformOrigin: position.transformOrigin, ...style }}
      className={`${motion.presence} ${styles.popover} ${className ?? ''}`}
      onKeyDown={(event) => {
        onKeyDown?.(event);
        if (event.key !== 'Escape' || event.defaultPrevented) return;
        event.preventDefault();
        // Keep an enclosing Dialog open.
        event.stopPropagation();
        setOpen(false);
      }}
    >
      <LeavingContext value={!open}>{children}</LeavingContext>
    </div>
  );
}

export type PopoverCloseProps = ButtonProps;

export function PopoverClose({ onClick, variant = 'outline', ...props }: PopoverCloseProps) {
  const { setOpen } = usePopoverContext('PopoverClose');
  return (
    <Button
      variant={variant}
      onClick={(event: MouseEvent<HTMLButtonElement>) => {
        onClick?.(event);
        if (!event.defaultPrevented) setOpen(false);
      }}
      {...props}
    />
  );
}
