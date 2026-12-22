import type { ElementType } from 'react';
import type { PolymorphicProps } from './polymorphic.js';
import styles from './stack.module.css';

export interface StackOwnProps {
  direction?: 'column' | 'row';
  /** Space between items, from the spacing tokens. */
  gap?: 0 | 1 | 2 | 3 | 4 | 5 | 6 | 8 | 10 | 12 | 16;
  align?: 'start' | 'center' | 'end' | 'stretch' | 'baseline';
  justify?: 'start' | 'center' | 'end' | 'between';
  /** Lets items move to a new line. */
  wrap?: boolean;
}

export type StackProps<E extends ElementType = 'div'> = PolymorphicProps<E, StackOwnProps>;

/** Lays out its children in a column or a row, with a gap from the spacing tokens. */
export function Stack<E extends ElementType = 'div'>({
  as,
  direction = 'column',
  gap = 4,
  align,
  justify,
  wrap = false,
  className,
  ...props
}: StackProps<E>) {
  const Component: ElementType = as ?? 'div';
  return (
    <Component
      {...props}
      className={className ? `${styles.stack} ${className}` : styles.stack}
      data-direction={direction}
      data-gap={gap}
      data-align={align}
      data-justify={justify}
      data-wrap={wrap || undefined}
    />
  );
}
