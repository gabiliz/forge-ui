'use client';

import { useComposedRefs, useControllableState } from '@gabiliz/forge-hooks';
import {
  type InputHTMLAttributes,
  type ReactNode,
  type Ref,
  useEffect,
  useId,
  useRef,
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

/** The value the browser gives a range input: inside the range, on a step counted from `min`. */
function onStep(value: number, min: number, max: number, step: number) {
  const clamped = Math.min(Math.max(value, min), Math.max(min, max));
  if (!(step > 0)) return clamped;
  let snapped = min + Math.round((clamped - min) / step) * step;
  if (snapped > max) snapped -= step;
  // Drops the noise of floating point math, as in 0.1 + 0.2.
  return Number(snapped.toFixed(10));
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
  const initial = defaultValue ?? low + (high - low) / 2;
  const [current, setCurrent] = useControllableState({
    value,
    defaultValue: initial,
    onChange: onValueChange,
    name: 'Slider',
  });
  const shown = onStep(current, low, high, step === 'any' ? 0 : Number(step));
  const text = formatValue?.(shown);
  const inputRef = useRef<HTMLInputElement>(null);
  const composedRef = useComposedRefs(ref, inputRef);

  // A form reset moves the thumb back without any event on the input.
  useEffect(() => {
    const input = inputRef.current;
    const form = input?.form;
    if (!input || !form) return;
    const onReset = () => setTimeout(() => setCurrent(input.valueAsNumber));
    form.addEventListener('reset', onReset);
    return () => form.removeEventListener('reset', onReset);
  }, [setCurrent]);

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
        {...(value === undefined ? { defaultValue: initial } : { value })}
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
