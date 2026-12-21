import type { ComponentPropsWithRef, ElementType } from 'react';

/**
 * Props for a component that renders as any element via `as`.
 *
 * - `Own` props take precedence over the element's props with the same name.
 * - The element's own attributes and `ref` type follow `E`, so `<Box as="a" href>` type-checks
 *   and `<Box as="div" href>` does not.
 *
 * React 19 passes `ref` as a regular prop, so no `forwardRef` is needed and the generic survives.
 */
export type PolymorphicProps<E extends ElementType, Own extends object = object> = Own & {
  as?: E;
} & Omit<ComponentPropsWithRef<E>, keyof Own | 'as'>;
