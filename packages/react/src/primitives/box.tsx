import type { ElementType } from 'react';
import type { PolymorphicProps } from './polymorphic.js';

export type BoxProps<E extends ElementType = 'div'> = PolymorphicProps<E>;

/** Unstyled polymorphic element, and the base for other layout primitives. */
export function Box<E extends ElementType = 'div'>({ as, ...props }: BoxProps<E>) {
  const Component: ElementType = as ?? 'div';
  return <Component {...props} />;
}
