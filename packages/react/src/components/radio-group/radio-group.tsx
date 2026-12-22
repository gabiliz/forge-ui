'use client';

import { useControllableState } from '@gabiliz/forge-hooks';
import { createContext, type ReactNode, useContext, useId } from 'react';
import { ChoiceField, type ChoiceFieldProps } from '../checkbox/choice-field.js';
import fieldStyles from '../text-field/text-field.module.css';
import styles from './radio-group.module.css';

interface RadioGroupContextValue {
  name: string;
  value: string | null;
  setValue: (value: string) => void;
  required: boolean;
  invalid: boolean;
}

const RadioGroupContext = createContext<RadioGroupContextValue | null>(null);

export interface RadioGroupProps {
  /** Visible label of the group. */
  label: ReactNode;
  description?: ReactNode;
  error?: ReactNode;
  children: ReactNode;
  /** Name used to submit the value with a form. */
  name?: string;
  value?: string | null;
  defaultValue?: string | null;
  onValueChange?: (value: string) => void;
  required?: boolean;
  disabled?: boolean;
  orientation?: 'vertical' | 'horizontal';
  className?: string;
}

/**
 * WAI-ARIA APG pattern: Radio Group (https://www.w3.org/WAI/ARIA/apg/patterns/radio/).
 * Native radio buttons share a name, so the browser handles the arrow keys and form submission.
 */
export function RadioGroup({
  label,
  description,
  error,
  children,
  name,
  value: valueProp,
  defaultValue = null,
  onValueChange,
  required = false,
  disabled = false,
  orientation = 'vertical',
  className,
}: RadioGroupProps) {
  const id = useId();
  const [value, setValue] = useControllableState<string | null>({
    value: valueProp,
    defaultValue,
    onChange: (next) => next !== null && onValueChange?.(next),
    name: 'RadioGroup',
  });
  const descriptionId = description ? `${id}-description` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  return (
    <fieldset
      // biome-ignore lint/a11y/noNoninteractiveElementToInteractiveRole: ARIA in HTML allows it, and `disabled` and `<legend>` come for free.
      role="radiogroup"
      aria-labelledby={`${id}-label`}
      aria-describedby={[descriptionId, errorId].filter(Boolean).join(' ') || undefined}
      aria-required={required || undefined}
      aria-invalid={error ? true : undefined}
      disabled={disabled}
      className={className ? `${styles.group} ${className}` : styles.group}
    >
      <legend id={`${id}-label`} className={fieldStyles.label}>
        {label}
        {required && (
          <span aria-hidden="true" className={fieldStyles.required}>
            *
          </span>
        )}
      </legend>
      {description && (
        <p id={descriptionId} className={fieldStyles.description}>
          {description}
        </p>
      )}
      <div className={styles.options} data-orientation={orientation}>
        <RadioGroupContext.Provider
          value={{ name: name ?? id, value, setValue, required, invalid: Boolean(error) }}
        >
          {children}
        </RadioGroupContext.Provider>
      </div>
      {error && (
        <p id={errorId} className={fieldStyles.error}>
          {error}
        </p>
      )}
    </fieldset>
  );
}

export interface RadioProps
  extends Omit<
    ChoiceFieldProps,
    'value' | 'error' | 'name' | 'checked' | 'defaultChecked' | 'required'
  > {
  value: string;
}

export function Radio({ value, onChange, ...props }: RadioProps) {
  const group = useContext(RadioGroupContext);
  if (!group) throw new Error('<Radio> must be used inside <RadioGroup>.');
  return (
    <ChoiceField
      {...props}
      type="radio"
      name={group.name}
      value={value}
      checked={group.value === value}
      required={group.required}
      data-invalid={group.invalid || undefined}
      onChange={(event) => {
        onChange?.(event);
        group.setValue(value);
      }}
      inputClassName={styles.radio}
    />
  );
}
