'use client';

import { useComposedRefs } from '@gabiliz/forge-hooks';
import { useEffect, useRef } from 'react';
import styles from './checkbox.module.css';
import { ChoiceField, type ChoiceFieldProps } from './choice-field.js';

export interface CheckboxProps extends ChoiceFieldProps {
  /** Shows the mixed state, for example when only some of a group is selected. */
  indeterminate?: boolean;
}

/**
 * WAI-ARIA APG pattern: Checkbox (https://www.w3.org/WAI/ARIA/apg/patterns/checkbox/).
 * A native input, so forms, validation and the keyboard work as usual. Controlled (`checked` +
 * `onChange`) and uncontrolled (`defaultChecked`).
 */
export function Checkbox({ indeterminate = false, ref, ...props }: CheckboxProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const composedRef = useComposedRefs(inputRef, ref);
  // There is no HTML attribute for it. No dependencies: the browser clears it on every click.
  useEffect(() => {
    if (inputRef.current) inputRef.current.indeterminate = indeterminate;
  });
  return (
    <ChoiceField {...props} ref={composedRef} type="checkbox" inputClassName={styles.checkbox} />
  );
}
