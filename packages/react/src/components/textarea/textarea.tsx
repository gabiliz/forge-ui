import type { CSSProperties, Ref, TextareaHTMLAttributes } from 'react';
import { Field, type FieldOwnProps } from '../../primitives/field.js';
import styles from './textarea.module.css';

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement>, FieldOwnProps {
  /**
   * Grows with the text, through CSS `field-sizing`, and is never shorter than `rows`. Browsers
   * without it keep the height of `rows`.
   * @default false
   */
  autoGrow?: boolean;
  ref?: Ref<HTMLTextAreaElement>;
}

/**
 * Labelled multi-line text input, with the label, description and error of TextField. There is no
 * APG pattern; it is a native `<textarea>` following the WAI forms tutorial
 * (https://www.w3.org/WAI/tutorials/forms/).
 */
export function Textarea({
  label,
  description,
  error,
  id,
  className,
  required,
  autoGrow = false,
  rows = 3,
  style,
  'aria-describedby': describedBy,
  'aria-invalid': invalid,
  ...props
}: TextareaProps) {
  return (
    <Field
      label={label}
      description={description}
      error={error}
      id={id}
      className={className}
      required={required}
      aria-describedby={describedBy}
      aria-invalid={invalid}
    >
      {(control) => (
        <textarea
          {...props}
          {...control}
          rows={rows}
          className={`${control.className} ${styles.textarea}`}
          data-auto-grow={autoGrow || undefined}
          // `field-sizing` ignores `rows`, so the CSS needs the number for the minimum height.
          style={autoGrow ? ({ '--textarea-rows': rows, ...style } as CSSProperties) : style}
        />
      )}
    </Field>
  );
}
