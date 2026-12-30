import type { InputHTMLAttributes, Ref } from 'react';
import { Field, type FieldOwnProps } from '../../primitives/field.js';

export interface TextFieldProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, 'size'>,
    FieldOwnProps {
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
  'aria-describedby': describedBy,
  'aria-invalid': invalid,
  ...props
}: TextFieldProps) {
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
      {(control) => <input {...props} {...control} />}
    </Field>
  );
}
