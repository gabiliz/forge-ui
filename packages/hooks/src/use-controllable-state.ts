import { useCallback, useEffect, useRef, useState } from 'react';

export interface UseControllableStateParams<T> {
  /** Controlled value. When defined, the hook only reports changes through `onChange`. */
  value?: T | undefined;
  /** Initial value when uncontrolled. */
  defaultValue: T;
  onChange?: ((value: T) => void) | undefined;
  /** Used in the controlled/uncontrolled switch warning. */
  name?: string;
}

type SetState<T> = (next: T | ((previous: T) => T)) => void;

/**
 * One state API for controlled (`value` + `onChange`) and uncontrolled (`defaultValue`) components.
 * `onChange` only fires when the value actually changes.
 */
export function useControllableState<T>({
  value,
  defaultValue,
  onChange,
  name = 'component',
}: UseControllableStateParams<T>): [T, SetState<T>] {
  const [internal, setInternal] = useState(defaultValue);
  const isControlled = value !== undefined;
  const current = isControlled ? value : internal;

  const wasControlled = useRef(isControlled);
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' && wasControlled.current !== isControlled) {
      const [from, to] = wasControlled.current
        ? ['controlled', 'uncontrolled']
        : ['uncontrolled', 'controlled'];
      console.warn(
        `[forge-ui] A ${name} is changing from ${from} to ${to}. Decide between using a controlled or uncontrolled value for the lifetime of the component.`,
      );
    }
    wasControlled.current = isControlled;
  }, [isControlled, name]);

  const setValue = useCallback<SetState<T>>(
    (next) => {
      const resolved = typeof next === 'function' ? (next as (previous: T) => T)(current) : next;
      if (Object.is(resolved, current)) return;
      if (!isControlled) setInternal(resolved);
      onChange?.(resolved);
    },
    [current, isControlled, onChange],
  );

  return [current, setValue];
}
