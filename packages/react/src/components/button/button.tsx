import type { ButtonHTMLAttributes, Ref } from 'react';
import { Slot } from '../../primitives/slot.js';
import styles from './button.module.css';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'solid' | 'outline' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  /** Render the child element (for example a link) with button styles instead of a `<button>`. */
  asChild?: boolean;
  ref?: Ref<HTMLButtonElement>;
}

/**
 * WAI-ARIA APG pattern: Button (https://www.w3.org/WAI/ARIA/apg/patterns/button/).
 * Uses the native `<button>`, so keyboard activation and focus come for free. Defaults to `type="button"`.
 */
export function Button({
  variant = 'solid',
  size = 'md',
  asChild = false,
  className,
  type,
  ...props
}: ButtonProps) {
  const shared = {
    ...props,
    className: className ? `${styles.button} ${className}` : styles.button,
    'data-variant': variant,
    'data-size': size,
  };

  if (asChild) return <Slot {...(shared as object)} />;
  return <button type={type ?? 'button'} {...shared} />;
}
