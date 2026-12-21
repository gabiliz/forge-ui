import type { ElementType } from 'react';
import type { PolymorphicProps } from './polymorphic.js';
import styles from './text.module.css';

export interface TextOwnProps {
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '3xl';
  weight?: 'regular' | 'medium' | 'semibold' | 'bold';
  tone?: 'default' | 'muted' | 'accent' | 'danger' | 'success' | 'warning';
}

export type TextProps<E extends ElementType = 'span'> = PolymorphicProps<E, TextOwnProps>;

/** Typography primitive. Renders a `span` by default; use `as` for semantics (`p`, `h2`, `label`, ...). */
export function Text<E extends ElementType = 'span'>({
  as,
  size,
  weight,
  tone,
  className,
  ...props
}: TextProps<E>) {
  const Component: ElementType = as ?? 'span';
  return (
    <Component
      {...props}
      className={className ? `${styles.text} ${className}` : styles.text}
      data-size={size}
      data-weight={weight}
      data-tone={tone}
    />
  );
}
