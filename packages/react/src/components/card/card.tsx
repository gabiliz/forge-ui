import type { ElementType } from 'react';
import type { PolymorphicProps } from '../../primitives/polymorphic.js';
import styles from './card.module.css';

export interface CardOwnProps {
  /** A border, or a surface with a shadow. @default 'outline' */
  variant?: 'outline' | 'elevated';
  /** Space inside the card, from the spacing tokens. @default 4 */
  padding?: 0 | 2 | 3 | 4 | 5 | 6 | 8;
}

export type CardProps<E extends ElementType = 'div'> = PolymorphicProps<E, CardOwnProps>;

/**
 * A surface that groups related content. ARIA has no pattern for it: it adds no role, so choose the
 * element with `as`, such as `li` in a list or `article` for content that stands on its own.
 */
export function Card<E extends ElementType = 'div'>({
  as,
  variant = 'outline',
  padding = 4,
  className,
  ...props
}: CardProps<E>) {
  const Component: ElementType = as ?? 'div';
  return (
    <Component
      {...props}
      className={className ? `${styles.card} ${className}` : styles.card}
      data-variant={variant}
      data-padding={padding}
    />
  );
}
