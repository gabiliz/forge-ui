import type { HTMLAttributes, Ref } from 'react';
import styles from './skeleton.module.css';

export interface SkeletonProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  /** Lines of text, or a block such as an image or a button. @default 'text' */
  shape?: 'text' | 'block';
  /** Number of text lines. The last of several is shorter. @default 1 */
  lines?: number;
  ref?: Ref<HTMLDivElement>;
}

/**
 * A placeholder in the place of content that is loading. ARIA has no pattern or role for it: it is
 * hidden from assistive technology, and the container announces the loading with `aria-busy`
 * (https://www.w3.org/TR/wai-aria-1.2/#aria-busy) and a `status`.
 */
export function Skeleton({ shape = 'text', lines = 1, className, ...props }: SkeletonProps) {
  return (
    <div
      {...props}
      aria-hidden="true"
      className={className ? `${styles.skeleton} ${className}` : styles.skeleton}
      data-shape={shape}
    >
      {shape === 'text' &&
        Array.from({ length: lines }, (_, line) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: identical lines with no state.
          <span key={line} className={styles.line} />
        ))}
    </div>
  );
}
