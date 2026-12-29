'use client';

import {
  createContext,
  type ReactNode,
  type RefObject,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Portal } from '../../primitives/portal.js';
import { LeavingContext, presenceProps, useExit } from '../../primitives/presence.js';
import motion from '../../primitives/presence.module.css';
import { useDocumentHidden } from '../../primitives/use-environment.js';
import { Button } from '../button/button.js';
import styles from './toast.module.css';

export interface ToastOptions {
  title: ReactNode;
  description?: ReactNode;
  tone?: 'default' | 'success' | 'warning' | 'danger';
  /** A button inside the toast. The toast closes when it is used. */
  action?: { label: string; onClick: () => void };
  /**
   * Milliseconds on screen. `null` keeps it until dismissed, which is the default for a toast with an
   * action, so nobody loses the button while reaching for it. Otherwise 5000. The time stops while
   * the toasts have the pointer or the focus, and while the page is in the background.
   */
  duration?: number | null;
}

interface ToastEntry extends ToastOptions {
  id: number;
  /** Dismissed, and still fading. */
  leaving?: boolean;
}

/** Puts on screen the first `limit` toasts, and the ones that are leaving, which do not count. */
function getVisible(toasts: ToastEntry[], limit: number) {
  let count = 0;
  return toasts.filter((entry) => entry.leaving || count++ < limit);
}

/** From the bottom of the region, which does not move, to the bottom of the toast. */
const getPlace = (toast: HTMLElement) => {
  const region = toast.offsetParent as HTMLElement | null;
  return (region?.offsetHeight ?? 0) - toast.offsetTop - toast.offsetHeight;
};

/**
 * Lets the toasts that stay glide to their new place. Call `before` ahead of a change of the list.
 * Each change adds an animation on top of the ones that run, so nothing jumps when several follow.
 */
function useGlide(listRef: RefObject<HTMLElement | null>) {
  const places = useRef(new Map<HTMLElement, number>());

  useLayoutEffect(() => {
    if (!listRef.current || !places.current.size) return;
    // The list only has a transition to tell the duration and the curve. It has none with reduced
    // motion.
    const { transitionDuration, transitionTimingFunction: easing } = getComputedStyle(
      listRef.current,
    );
    const duration = Number.parseFloat(transitionDuration) * 1000;
    for (const [toast, place] of places.current) {
      // It is out of the flow now, so it needs to be told where it was.
      if (toast.dataset.state === 'closed') toast.style.insetBlockEnd = `${place}px`;
      else {
        const distance = getPlace(toast) - place;
        if (distance && duration) {
          toast.animate(
            { transform: [`translateY(${distance}px)`, 'none'] },
            { duration, easing, composite: 'add' },
          );
        }
      }
    }
    places.current.clear();
  });

  return useCallback(() => {
    for (const toast of listRef.current?.querySelectorAll<HTMLElement>(':scope > :not([inert])') ??
      []) {
      places.current.set(toast, getPlace(toast));
    }
  }, [listRef]);
}

export interface ToastApi {
  /** Shows a toast, or queues it when the limit is on screen. Returns an id for `dismiss`. */
  toast: (options: ToastOptions) => number;
  dismiss: (id: number) => void;
}

const ToastContext = createContext<ToastApi | null>(null);

/** Shows and dismisses toasts. Must be used inside `<ToastProvider>`. */
export function useToast(): ToastApi {
  const context = useContext(ToastContext);
  if (!context) throw new Error('useToast must be used inside <ToastProvider>.');
  return context;
}

export interface ToastProviderProps {
  children: ReactNode;
  /** How many toasts are on screen at once. The others wait in a queue. */
  limit?: number;
  /** Text of the parts that people using a screen reader hear. */
  labels?: { region?: string; dismiss?: string };
}

/**
 * Short messages about something that just happened. They are announced through a polite live region
 * and never take the focus, following the WAI-ARIA APG advice for alerts
 * (https://www.w3.org/WAI/ARIA/apg/patterns/alert/).
 */
export function ToastProvider({ children, limit = 3, labels }: ToastProviderProps) {
  const [toasts, setToasts] = useState<ToastEntry[]>([]);
  const nextId = useRef(1);
  const [paused, setPaused] = useState(false);
  const documentHidden = useDocumentHidden();
  const regionRef = useRef<HTMLElement>(null);
  /** What had the focus before it moved into the toasts. */
  const returnFocus = useRef<HTMLElement | null>(null);

  const listRef = useRef<HTMLDivElement>(null);
  const beforeChange = useGlide(listRef);

  const dismiss = useCallback(
    (id: number) => {
      beforeChange();
      setToasts((current) => {
        const visible = getVisible(current, limit);
        return current.flatMap((entry) => {
          if (entry.id !== id) return entry;
          // One that still waits in the queue has nothing to fade.
          return visible.includes(entry) ? { ...entry, leaving: true } : [];
        });
      });
    },
    [beforeChange, limit],
  );
  const remove = (id: number) => setToasts((current) => current.filter((entry) => entry.id !== id));
  const api = useMemo<ToastApi>(
    () => ({
      toast: (options) => {
        const id = nextId.current++;
        beforeChange();
        setToasts((current) => [...current, { ...options, id }]);
        return id;
      },
      dismiss,
    }),
    [beforeChange, dismiss],
  );

  const close = (id: number) => {
    dismiss(id);
    // The button that has the focus is about to go away.
    if (regionRef.current?.contains(document.activeElement)) returnFocus.current?.focus();
    // Removing the element under the pointer does not fire pointerleave.
    setPaused(false);
  };

  return (
    <ToastContext.Provider value={api}>
      {children}
      <Portal>
        {/* biome-ignore lint/a11y/noNoninteractiveElementInteractions: these only pause the timers. */}
        <section
          // Dialogs leave this portal reachable (see useInertOthers).
          data-forge-live=""
          ref={regionRef}
          aria-label={labels?.region ?? 'Notifications'}
          className={styles.region}
          onPointerEnter={() => setPaused(true)}
          onPointerLeave={() => setPaused(false)}
          onFocus={(event) => {
            setPaused(true);
            if (!event.currentTarget.contains(event.relatedTarget)) {
              returnFocus.current = event.relatedTarget as HTMLElement | null;
            }
          }}
          onBlur={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget)) setPaused(false);
          }}
        >
          {/* Always in the page: screen readers only announce changes to regions they already know. */}
          <div ref={listRef} aria-live="polite" aria-relevant="additions" className={styles.list}>
            {getVisible(toasts, limit).map((entry) => (
              <Toast
                key={entry.id}
                entry={entry}
                paused={paused || documentHidden}
                dismissLabel={labels?.dismiss ?? 'Dismiss'}
                returnFocus={returnFocus}
                onClose={() => close(entry.id)}
                onTimeout={() => dismiss(entry.id)}
                onExited={() => remove(entry.id)}
              />
            ))}
          </div>
        </section>
      </Portal>
    </ToastContext.Provider>
  );
}

interface ToastItemProps {
  entry: ToastEntry;
  paused: boolean;
  dismissLabel: string;
  returnFocus: RefObject<HTMLElement | null>;
  onClose: () => void;
  onTimeout: () => void;
  onExited: () => void;
}

function Toast({
  entry,
  paused,
  dismissLabel,
  returnFocus,
  onClose,
  onTimeout,
  onExited,
}: ToastItemProps) {
  const { title, description, tone = 'default', action, leaving = false } = entry;
  const duration = entry.duration === undefined ? (action ? null : 5000) : entry.duration;
  const remaining = useRef(duration);
  const latestTimeout = useRef(onTimeout);
  latestTimeout.current = onTimeout;
  const ref = useRef<HTMLDivElement>(null);
  // Before the exit, which may remove it at once.
  useLayoutEffect(() => {
    if (leaving && ref.current?.contains(document.activeElement)) returnFocus.current?.focus();
  }, [leaving, returnFocus]);
  useExit(leaving, ref, onExited);

  useEffect(() => {
    if (paused || leaving || remaining.current === null) return;
    const start = Date.now();
    const timer = setTimeout(() => latestTimeout.current(), remaining.current);
    return () => {
      clearTimeout(timer);
      if (remaining.current !== null) remaining.current -= Date.now() - start;
    };
  }, [paused, leaving]);

  return (
    <div
      {...presenceProps(!leaving)}
      ref={ref}
      className={`${motion.presence} ${styles.toast}`}
      data-tone={tone}
    >
      <div className={styles.text}>
        <LeavingContext value={leaving}>
          <p className={styles.title}>{title}</p>
          {description && <p className={styles.description}>{description}</p>}
        </LeavingContext>
      </div>
      {action && (
        <Button
          size="sm"
          variant="outline"
          onClick={() => {
            onClose();
            action.onClick();
          }}
        >
          {action.label}
        </Button>
      )}
      <Button size="sm" variant="ghost" aria-label={dismissLabel} onClick={onClose}>
        <svg aria-hidden="true" viewBox="0 0 16 16" width="16" height="16">
          <path d="M4 4l8 8M12 4l-8 8" fill="none" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      </Button>
    </div>
  );
}
