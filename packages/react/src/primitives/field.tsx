import { type InputHTMLAttributes, type ReactNode, useId } from 'react';
import styles from './field.module.css';

export interface FieldOwnProps {
  /** Visible label. Required: placeholders are not labels. */
  label: ReactNode;
  /** Help text, linked through `aria-describedby`. */
  description?: ReactNode;
  /** Error message. When set, the control is marked `aria-invalid` and the message is announced with it. */
  error?: ReactNode;
}

interface FieldProps extends FieldOwnProps {
  id: string | undefined;
  className: string | undefined;
  required: boolean | undefined;
  'aria-describedby': string | undefined;
  /** Kept when there is no `error`, for forms that show their errors elsewhere. */
  'aria-invalid': InputHTMLAttributes<HTMLInputElement>['aria-invalid'];
  children: (control: {
    id: string;
    required: boolean | undefined;
    'aria-invalid': InputHTMLAttributes<HTMLInputElement>['aria-invalid'];
    'aria-describedby': string | undefined;
    className: string | undefined;
  }) => ReactNode;
}

/** Label, description and error around a text control. Internal: TextField and Textarea are the API. */
export function Field({
  label,
  description,
  error,
  id,
  className,
  required,
  'aria-describedby': describedByProp,
  'aria-invalid': invalid,
  children,
}: FieldProps) {
  const generatedId = useId();
  const controlId = id ?? generatedId;
  const descriptionId = description ? `${controlId}-description` : undefined;
  const errorId = error ? `${controlId}-error` : undefined;
  const describedBy =
    [describedByProp, descriptionId, errorId].filter(Boolean).join(' ') || undefined;

  return (
    <div className={className ? `${styles.field} ${className}` : styles.field}>
      <label htmlFor={controlId} className={styles.label}>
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
      {children({
        id: controlId,
        required,
        'aria-invalid': error ? true : invalid,
        'aria-describedby': describedBy,
        className: styles.control,
      })}
      {error && (
        <p id={errorId} className={styles.error}>
          {error}
        </p>
      )}
    </div>
  );
}
