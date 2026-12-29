import type { CSSProperties, RefObject } from 'react';

/** Has the size of the field, because the browser points its message at this input. */
const coverStyle: CSSProperties = {
  position: 'absolute',
  inset: 0,
  boxSizing: 'border-box',
  inlineSize: '100%',
  blockSize: '100%',
  margin: 0,
  padding: 0,
  border: 0,
  opacity: 0,
  pointerEvents: 'none',
};

export interface RequiredInputProps {
  value: string | null;
  disabled?: boolean | undefined;
  /** What gets the focus when the browser reports the empty value. */
  fieldRef: RefObject<HTMLElement | null>;
}

/**
 * Makes a field built from a button take part in native form validation: browsers do not validate
 * buttons or hidden inputs. The browser focuses this input to show its "fill out this field"
 * message, and the focus goes on to the visible field.
 *
 * It has no name, so it is not submitted, and it is out of the tab order and of the accessibility
 * tree. Render it inside a positioned element together with the field.
 */
export function RequiredInput({ value, disabled, fieldRef }: RequiredInputProps) {
  return (
    <input
      required
      // Not `readOnly`: the browser does not validate read-only inputs.
      value={value ?? ''}
      onChange={() => {}}
      disabled={disabled}
      tabIndex={-1}
      aria-hidden="true"
      autoComplete="off"
      style={coverStyle}
      onFocus={() => fieldRef.current?.focus()}
    />
  );
}
