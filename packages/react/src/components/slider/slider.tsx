'use client';

import { useComposedRefs, useControllableState } from '@gabiliz/forge-hooks';
import {
  type InputHTMLAttributes,
  type ReactNode,
  type Ref,
  useEffect,
  useId,
  useRef,
  useState,
} from 'react';
import styles from './slider.module.css';

export interface SliderProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'value' | 'defaultValue'> {
  /** Visible label, which names the slider. */
  label: ReactNode;
  /** Help text, linked through `aria-describedby`. */
  description?: ReactNode;
  /** The value, when controlled. */
  value?: number;
  /** The starting value, when uncontrolled. Defaults to the middle of the range. */
  defaultValue?: number;
  /** Called with the number while the thumb moves. */
  onValueChange?: (value: number) => void;
  /** Writes the value next to the label and in `aria-valuetext`, such as `50%`. */
  formatValue?: (value: number) => string;
  ref?: Ref<HTMLInputElement>;
}

const decimals = (value: number) => {
  const [digits = '', exponent = '0'] = String(value).split('e');
  return Math.max(0, (digits.split('.')[1]?.length ?? 0) - Number(exponent));
};

/** The nearest value inside the range and on a step counted from `min`, as a range input has it. */
function onStep(value: number, min: number, max: number, step: number | 'any') {
  const clamped = Math.min(Math.max(value, min), Math.max(min, max));
  if (step === 'any') return clamped;
  // Rounded, so 0.35 / 0.1 is 3.5 and three steps of 0.1 are 0.3, without floating point noise.
  const places = Math.min(100, Math.max(decimals(min), decimals(step)));
  const at = (steps: number) => Number((min + steps * step).toFixed(places));
  const steps = Math.round(Number(((clamped - min) / step).toFixed(9)));
  return at(steps > 0 && at(steps) > max ? steps - 1 : steps);
}

/**
 * One value from a range, on a native `<input type="range">`, which has the role and keys of the
 * WAI-ARIA APG Slider pattern (https://www.w3.org/WAI/ARIA/apg/patterns/slider/). Controlled
 * (`value` + `onValueChange`) and uncontrolled (`defaultValue`).
 */
export function Slider({
  label,
  description,
  value,
  defaultValue,
  onValueChange,
  onChange,
  formatValue,
  min = 0,
  max = 100,
  step = 1,
  id,
  className,
  ref,
  'aria-describedby': describedBy,
  ...props
}: SliderProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const descriptionId = description ? `${inputId}-description` : undefined;
  const [low, high] = [Number(min), Number(max)];
  // Kept from the first render, so a range that changes does not move the starting value.
  const [initial] = useState(() => defaultValue ?? low + Math.max(0, high - low) / 2);
  const [current, setCurrent] = useControllableState({
    value,
    defaultValue: initial,
    onChange: onValueChange,
    name: 'Slider',
  });
  // The browser takes 1 for a step that is not a positive number.
  const shown = onStep(current, low, high, step === 'any' ? step : Number(step) > 0 ? +step : 1);
  const text = formatValue?.(shown);
  const inputRef = useRef<HTMLInputElement>(null);
  const composedRef = useComposedRefs(ref, inputRef);

  // A form reset moves the thumb back without any event on the input.
  useEffect(() => {
    const form = inputRef.current?.form;
    if (!form || value !== undefined) return;
    const onReset = (event: Event) =>
      setTimeout(() => !event.defaultPrevented && setCurrent(initial));
    form.addEventListener('reset', onReset);
    return () => form.removeEventListener('reset', onReset);
  }, [value, initial, setCurrent]);

  return (
    <div className={className ? `${styles.slider} ${className}` : styles.slider}>
      <div className={styles.header}>
        <label htmlFor={inputId} className={styles.label}>
          {label}
        </label>
        {/* Screen readers already get the value from the slider. */}
        <span aria-hidden="true" className={styles.value}>
          {text ?? shown}
        </span>
      </div>
      {description && (
        <p id={descriptionId} className={styles.description}>
          {description}
        </p>
      )}
      <input
        aria-valuetext={text}
        {...props}
        // Always the number in the text, so what shows, is announced and is sent cannot differ.
        value={shown}
        ref={composedRef}
        type="range"
        id={inputId}
        min={min}
        max={max}
        step={step}
        className={styles.input}
        aria-describedby={[describedBy, descriptionId].filter(Boolean).join(' ') || undefined}
        onChange={(event) => {
          setCurrent(event.target.valueAsNumber);
          onChange?.(event);
        }}
      />
    </div>
  );
}
