'use client';

import type { ButtonHTMLAttributes, MouseEvent, Ref } from 'react';
import { Slot } from '../../primitives/slot.js';
import styles from './button.module.css';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'solid' | 'outline' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  /** Render the child element (for example a link) with button styles instead of a `<button>`. */
  asChild?: boolean;
  /**
   * The action is running. The button ignores clicks and does not submit its form, but keeps the
   * focus, which `disabled` would drop.
   */
  loading?: boolean;
  ref?: Ref<HTMLButtonElement>;
}

const block = (event: MouseEvent) => {
  event.preventDefault();
  event.stopPropagation();
};

/**
 * Enter in a text field submits the form by clicking its button, so clicks are all there is to stop.
 * In the capture phase, this comes before the handlers of an `asChild` child too.
 */
const loadingProps = {
  'aria-disabled': true,
  'aria-busy': true,
  onClickCapture: block,
  // Middle click opens a link.
  onAuxClickCapture: block,
};

/**
 * WAI-ARIA APG pattern: Button (https://www.w3.org/WAI/ARIA/apg/patterns/button/).
 * Uses the native `<button>`, so keyboard activation and focus come for free. Defaults to `type="button"`.
 */
export function Button({
  variant = 'solid',
  size = 'md',
  asChild = false,
  loading = false,
  className,
  type,
  ...props
}: ButtonProps) {
  const shared = {
    ...props,
    ...(loading && loadingProps),
    className: className ? `${styles.button} ${className}` : styles.button,
    'data-variant': variant,
    'data-size': size,
  };

  if (asChild) return <Slot {...(shared as object)} />;
  return <button type={type ?? 'button'} {...shared} />;
}
