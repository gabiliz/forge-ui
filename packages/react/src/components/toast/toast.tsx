'use client';

import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Portal } from '../../primitives/portal.js';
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

  const dismiss = useCallback((id: number) => {
    setToasts((current) => current.filter((entry) => entry.id !== id));
  }, []);
  const api = useMemo<ToastApi>(
    () => ({
      toast: (options) => {
        const id = nextId.current++;
        setToasts((current) => [...current, { ...options, id }]);
        return id;
      },
      dismiss,
    }),
    [dismiss],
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
          <div aria-live="polite" aria-relevant="additions" className={styles.list}>
            {toasts.slice(0, limit).map((entry) => (
              <Toast
                key={entry.id}
                entry={entry}
                paused={paused || documentHidden}
                dismissLabel={labels?.dismiss ?? 'Dismiss'}
                onClose={() => close(entry.id)}
                onTimeout={() => dismiss(entry.id)}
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
  onClose: () => void;
  onTimeout: () => void;
}

function Toast({ entry, paused, dismissLabel, onClose, onTimeout }: ToastItemProps) {
  const { title, description, tone = 'default', action } = entry;
  const duration = entry.duration === undefined ? (action ? null : 5000) : entry.duration;
  const remaining = useRef(duration);
  const latestTimeout = useRef(onTimeout);
  latestTimeout.current = onTimeout;

  useEffect(() => {
    if (paused || remaining.current === null) return;
    const start = Date.now();
    const timer = setTimeout(() => latestTimeout.current(), remaining.current);
    return () => {
      clearTimeout(timer);
      if (remaining.current !== null) remaining.current -= Date.now() - start;
    };
  }, [paused]);

  return (
    <div className={styles.toast} data-tone={tone}>
      <div className={styles.text}>
        <p className={styles.title}>{title}</p>
        {description && <p className={styles.description}>{description}</p>}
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
