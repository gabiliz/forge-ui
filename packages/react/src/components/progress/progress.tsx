import { type ProgressHTMLAttributes, type ReactNode, type Ref, useId } from 'react';
import styles from './progress.module.css';

export interface ProgressProps
  extends Omit<ProgressHTMLAttributes<HTMLProgressElement>, 'value' | 'max'> {
  /** Visible label, which names the progress bar. */
  label: ReactNode;
  /** How much is done, from 0 to `max`. Leave it unset when that is unknown (indeterminate). */
  value?: number | undefined;
  /** @default 100 */
  max?: number;
  ref?: Ref<HTMLProgressElement>;
}

/**
 * How far a task has got, on a native `<progress>`, which has the ARIA `progressbar` role
 * (https://www.w3.org/TR/wai-aria-1.2/#progressbar). The APG has no pattern for it; it follows the
 * HTML element (https://html.spec.whatwg.org/multipage/form-elements.html#the-progress-element).
 */
export function Progress({ label, value, max = 100, id, className, ...props }: ProgressProps) {
  const generatedId = useId();
  const progressId = id ?? generatedId;
  return (
    <div className={className ? `${styles.field} ${className}` : styles.field}>
      <label htmlFor={progressId} className={styles.label}>
        {label}
      </label>
      <progress {...props} id={progressId} value={value} max={max} className={styles.progress} />
    </div>
  );
}
