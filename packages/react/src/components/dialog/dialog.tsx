'use client';

import {
  useComposedRefs,
  useControllableState,
  useFocusTrap,
  useInertOthers,
  useScrollLock,
} from '@gabiliz/forge-hooks';
import {
  createContext,
  type HTMLAttributes,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
  type Ref,
  type RefObject,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
} from 'react';
import { Portal } from '../../primitives/portal.js';
import {
  LeavingContext,
  presenceProps,
  useLeaving,
  usePresence,
} from '../../primitives/presence.js';
import motion from '../../primitives/presence.module.css';
import { Button, type ButtonProps } from '../button/button.js';
import styles from './dialog.module.css';

interface DialogContextValue {
  open: boolean;
  setOpen: (open: boolean) => void;
  contentId: string;
  titleId: string;
  descriptionId: string;
  hasDescription: boolean;
  setHasDescription: (value: boolean) => void;
}

const DialogContext = createContext<DialogContextValue | null>(null);

function useDialogContext(component: string): DialogContextValue {
  const context = useContext(DialogContext);
  if (!context) throw new Error(`<${component}> must be used inside <Dialog>.`);
  return context;
}

export interface DialogProps {
  children: ReactNode;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
}

/**
 * Modal dialog. WAI-ARIA APG pattern: Dialog (Modal)
 * (https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/).
 *
 * - Focus moves into the dialog on open, Tab is trapped, and focus returns to the trigger on close.
 * - Escape and a click on the overlay close it.
 * - Toasts stay in the Tab cycle, after the content of the dialog.
 * - Everything outside is made `inert` and page scroll is locked.
 */
export function Dialog({
  children,
  open: openProp,
  defaultOpen = false,
  onOpenChange,
}: DialogProps) {
  const [isOpen, setOpen] = useControllableState({
    value: openProp,
    defaultValue: defaultOpen,
    onChange: onOpenChange,
    name: 'Dialog',
  });
  const open = !useLeaving() && isOpen;
  const id = useId();
  const [hasDescription, setHasDescription] = useState(false);
  const value: DialogContextValue = {
    open,
    setOpen,
    contentId: `${id}-content`,
    titleId: `${id}-title`,
    descriptionId: `${id}-description`,
    hasDescription,
    setHasDescription,
  };
  return <DialogContext.Provider value={value}>{children}</DialogContext.Provider>;
}

export type DialogTriggerProps = ButtonProps;

export function DialogTrigger({ onClick, ...props }: DialogTriggerProps) {
  const { open, setOpen, contentId } = useDialogContext('DialogTrigger');
  return (
    <Button
      aria-haspopup="dialog"
      aria-expanded={open}
      aria-controls={open ? contentId : undefined}
      onClick={(event: MouseEvent<HTMLButtonElement>) => {
        onClick?.(event);
        if (event.defaultPrevented) return;
        // Safari does not focus a button on click, and focus has to come back here.
        event.currentTarget.focus();
        setOpen(true);
      }}
      {...props}
    />
  );
}

export interface DialogContentProps extends HTMLAttributes<HTMLDivElement> {
  /** Called on Escape. Call `event.preventDefault()` to keep the dialog open. */
  onEscapeKeyDown?: (event: KeyboardEvent<HTMLDivElement>) => void;
  /** Called on a click on the overlay. Call `event.preventDefault()` to keep the dialog open. */
  onOverlayClick?: (event: MouseEvent<HTMLDivElement>) => void;
  /** Element to focus on open. Defaults to the first tabbable element. */
  initialFocus?: RefObject<HTMLElement | null>;
  ref?: Ref<HTMLDivElement>;
}

export function DialogContent(props: DialogContentProps) {
  const { open } = useDialogContext('DialogContent');
  const contentRef = useRef<HTMLDivElement>(null);
  const shown = usePresence(open, contentRef, props);
  if (!shown) return null;
  // The hooks live in DialogContentImpl so they run once the portal host exists.
  return (
    <Portal>
      <DialogContentImpl {...shown} contentRef={contentRef} />
    </Portal>
  );
}

function DialogContentImpl({
  contentRef,
  onEscapeKeyDown,
  onOverlayClick,
  initialFocus,
  onKeyDown,
  className,
  children,
  ref,
  ...props
}: DialogContentProps & { contentRef: RefObject<HTMLDivElement | null> }) {
  const { open, setOpen, contentId, titleId, descriptionId, hasDescription } =
    useDialogContext('DialogContent');
  const rootRef = useRef<HTMLDivElement>(null);
  const composedRef = useComposedRefs(contentRef, ref);

  // Before the focus trap: effects clean up in this order, and the trigger can only take focus back
  // once it is no longer inert.
  useInertOthers(rootRef, open);
  useFocusTrap(contentRef, { enabled: open, initialFocus });
  useScrollLock(open);

  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' && !document.getElementById(titleId)) {
      console.warn(
        '[forge-ui] <DialogContent> needs a <DialogTitle> so the dialog has an accessible name.',
      );
    }
  }, [titleId]);

  return (
    // It covers the page, so it has to let clicks through as soon as the dialog closes.
    <div ref={rootRef} inert={!open} className={styles.root}>
      <div
        {...presenceProps(open)}
        aria-hidden="true"
        className={`${motion.presence} ${styles.overlay}`}
        data-testid="dialog-overlay"
        onClick={(event) => {
          onOverlayClick?.(event);
          if (!event.defaultPrevented) setOpen(false);
        }}
      />
      {/* biome-ignore lint/a11y/noNoninteractiveElementInteractions: APG Dialog (Modal) closes on Escape from anywhere inside the dialog. */}
      <div
        {...props}
        {...presenceProps(open)}
        ref={composedRef}
        id={contentId}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={props['aria-describedby'] ?? (hasDescription ? descriptionId : undefined)}
        tabIndex={-1}
        className={`${motion.presence} ${styles.content} ${className ?? ''}`}
        onKeyDown={(event) => {
          onKeyDown?.(event);
          if (event.key !== 'Escape' || event.defaultPrevented) return;
          onEscapeKeyDown?.(event);
          if (event.defaultPrevented) return;
          // Mark it handled so a parent dialog (React events bubble through portals) stays open.
          event.preventDefault();
          setOpen(false);
        }}
      >
        <LeavingContext value={!open}>{children}</LeavingContext>
      </div>
    </div>
  );
}

export interface DialogTitleProps extends HTMLAttributes<HTMLHeadingElement> {
  ref?: Ref<HTMLHeadingElement>;
}

export function DialogTitle({ className, ...props }: DialogTitleProps) {
  const { titleId } = useDialogContext('DialogTitle');
  return (
    <h2
      {...props}
      id={titleId}
      className={className ? `${styles.title} ${className}` : styles.title}
    />
  );
}

export interface DialogDescriptionProps extends HTMLAttributes<HTMLParagraphElement> {
  ref?: Ref<HTMLParagraphElement>;
}

export function DialogDescription({ className, ...props }: DialogDescriptionProps) {
  const { descriptionId, setHasDescription } = useDialogContext('DialogDescription');
  useEffect(() => {
    setHasDescription(true);
    return () => setHasDescription(false);
  }, [setHasDescription]);
  return (
    <p
      {...props}
      id={descriptionId}
      className={className ? `${styles.description} ${className}` : styles.description}
    />
  );
}

export type DialogCloseProps = ButtonProps;

export function DialogClose({ onClick, variant = 'outline', ...props }: DialogCloseProps) {
  const { setOpen } = useDialogContext('DialogClose');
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
