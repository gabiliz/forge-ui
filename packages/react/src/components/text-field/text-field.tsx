import { type InputHTMLAttributes, type ReactNode, type Ref, useId } from 'react';
import styles from './text-field.module.css';

export interface TextFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'size'> {
  /** Visible label. Required: placeholders are not labels. */
  label: ReactNode;
  /** Help text, linked through `aria-describedby`. */
  description?: ReactNode;
  /** Error message. When set, the input is marked `aria-invalid` and the message is announced with it. */
  error?: ReactNode;
  ref?: Ref<HTMLInputElement>;
}

/**
 * Labelled text input with description and error wiring. There is no dedicated APG pattern;
 * it follows the WAI forms tutorial (https://www.w3.org/WAI/tutorials/forms/).
 * Controlled (`value` + `onChange`) and uncontrolled (`defaultValue`) both work, as on a native input.
 */
export function TextField({
  label,
  description,
  error,
  id,
  className,
  required,
  'aria-describedby': describedByProp,
  ...props
}: TextFieldProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const descriptionId = description ? `${inputId}-description` : undefined;
  const errorId = error ? `${inputId}-error` : undefined;
  const describedBy =
    [describedByProp, descriptionId, errorId].filter(Boolean).join(' ') || undefined;

  return (
    <div className={className ? `${styles.field} ${className}` : styles.field}>
      <label htmlFor={inputId} className={styles.label}>
        {label}
        {required && (
          <span aria-hidden="true" className={styles.required}>
            *
          </span>
        )}
      </label>
      {description && (
        <p id={descriptionId} className={styles.description}>
          {description}
        </p>
      )}
      <input
        {...props}
        id={inputId}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={styles.input}
      />
      {error && (
        <p id={errorId} className={styles.error}>
          {error}
        </p>
      )}
    </div>
  );
}
