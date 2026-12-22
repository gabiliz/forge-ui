import { type InputHTMLAttributes, type ReactNode, type Ref, useId } from 'react';
import fieldStyles from '../text-field/text-field.module.css';
import styles from './choice-field.module.css';

export interface ChoiceFieldProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'size'> {
  /** Visible label. Clicking it also changes the value. */
  label: ReactNode;
  /** Help text, linked through `aria-describedby`. */
  description?: ReactNode;
  /** Error message. When set, the input is marked `aria-invalid` and the message is announced with it. */
  error?: ReactNode;
  ref?: Ref<HTMLInputElement>;
}

/** Shared by Checkbox, Switch and Radio: a native input next to its label, description and error. */
export function ChoiceField({
  type,
  label,
  description,
  error,
  id,
  className,
  inputClassName,
  'aria-describedby': describedByProp,
  ...props
}: ChoiceFieldProps & { type: 'checkbox' | 'radio'; inputClassName: string | undefined }) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const descriptionId = description ? `${inputId}-description` : undefined;
  const errorId = error ? `${inputId}-error` : undefined;
  return (
    <div className={className ? `${styles.choice} ${className}` : styles.choice}>
      <input
        {...props}
        type={type}
        id={inputId}
        aria-invalid={error ? true : undefined}
        aria-describedby={
          [describedByProp, descriptionId, errorId].filter(Boolean).join(' ') || undefined
        }
        className={inputClassName}
      />
      <div className={styles.text}>
        <label htmlFor={inputId} className={styles.label}>
          {label}
          {props.required && type === 'checkbox' && (
            <span aria-hidden="true" className={fieldStyles.required}>
              *
            </span>
          )}
        </label>
        {description && (
          <p id={descriptionId} className={fieldStyles.description}>
            {description}
          </p>
        )}
        {error && (
          <p id={errorId} className={fieldStyles.error}>
            {error}
          </p>
        )}
      </div>
    </div>
  );
}
