import type { HTMLAttributes, ReactNode, Ref } from 'react';
import type { Tone } from '../../primitives/tone.js';
import { VisuallyHidden } from '../../primitives/visually-hidden.js';
import styles from './alert.module.css';

/** Text read before the message, so the tone does not depend on color or on the icon. */
export interface AlertLabels {
  success?: string;
  warning?: string;
  danger?: string;
}

const defaultLabels: Required<AlertLabels> = {
  success: 'Success',
  warning: 'Warning',
  danger: 'Error',
};

export interface AlertProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title'> {
  /** @default 'neutral' */
  tone?: Tone;
  /** Short summary above the message. It may be a heading element. */
  title?: ReactNode;
  /** Buttons or links that act on the message. */
  action?: ReactNode;
  /**
   * Only for messages that appear or change after the page has loaded. `polite` sets
   * `role="status"` and `assertive` sets `role="alert"`. Leave it unset for a message that is there
   * from the start.
   */
  announce?: 'polite' | 'assertive';
  /** Translations of the tone names. */
  labels?: AlertLabels;
  ref?: Ref<HTMLDivElement>;
}

// Each tone has its own shape, so it is not told apart by color alone.
const icons: Record<Tone, ReactNode> = {
  neutral: (
    <>
      <circle cx="10" cy="10" r="8" />
      <path d="M10 9v5M10 6v.01" />
    </>
  ),
  success: (
    <>
      <circle cx="10" cy="10" r="8" />
      <path d="m6.5 10.5 2.5 2.5 4.5-5.5" />
    </>
  ),
  warning: <path d="M10 3 2 17h16zM10 8v4M10 14.5v.01" />,
  danger: <path d="M7 2h6l5 5v6l-5 5H7l-5-5V7zM10 6v5M10 14v.01" />,
};

/**
 * A message that stays on the page. It follows the APG alert pattern
 * (https://www.w3.org/WAI/ARIA/apg/patterns/alert/) when `announce="assertive"`, and the ARIA
 * `status` role when `announce="polite"`. Without `announce` it is a plain `<div>`.
 */
export function Alert({
  tone = 'neutral',
  title,
  action,
  announce,
  labels,
  role,
  className,
  children,
  ...props
}: AlertProps) {
  const label = tone === 'neutral' ? undefined : (labels?.[tone] ?? defaultLabels[tone]);
  const liveRole = announce && (announce === 'assertive' ? 'alert' : 'status');
  return (
    <div
      {...props}
      role={role ?? liveRole}
      className={className ? `${styles.alert} ${className}` : styles.alert}
      data-tone={tone}
    >
      <svg
        className={styles.icon}
        viewBox="0 0 20 20"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        focusable="false"
      >
        {icons[tone]}
      </svg>
      <div className={styles.content}>
        {label && <VisuallyHidden>{label}: </VisuallyHidden>}
        {title && <div className={styles.title}>{title}</div>}
        {children && <div className={styles.body}>{children}</div>}
        {action && <div className={styles.action}>{action}</div>}
      </div>
    </div>
  );
}
