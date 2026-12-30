import type { HTMLAttributes, Ref } from 'react';
import type { Tone } from '../../primitives/tone.js';
import styles from './badge.module.css';

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  /** Color of the badge. The text must carry the meaning by itself. @default 'neutral' */
  tone?: Tone;
  ref?: Ref<HTMLSpanElement>;
}

/**
 * A short, non-interactive label. ARIA has no pattern for it: it is a plain `<span>` with no role,
 * read as part of the text around it.
 */
export function Badge({ tone = 'neutral', className, ...props }: BadgeProps) {
  return (
    <span
      {...props}
      className={className ? `${styles.badge} ${className}` : styles.badge}
      data-tone={tone}
    />
  );
}
