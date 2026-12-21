import type { CSSProperties, HTMLAttributes, Ref } from 'react';

const hiddenStyle: CSSProperties = {
  position: 'absolute',
  width: 1,
  height: 1,
  padding: 0,
  margin: -1,
  overflow: 'hidden',
  clip: 'rect(0, 0, 0, 0)',
  whiteSpace: 'nowrap',
  border: 0,
};

export interface VisuallyHiddenProps extends HTMLAttributes<HTMLSpanElement> {
  ref?: Ref<HTMLSpanElement>;
}

/** Hides content visually while keeping it available to screen readers. */
export function VisuallyHidden({ style, ...props }: VisuallyHiddenProps) {
  return <span {...props} style={{ ...hiddenStyle, ...style }} />;
}
