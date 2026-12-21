'use client';

import { useComposedRefs } from '@gabiliz/forge-hooks';
import {
  Children,
  type CSSProperties,
  cloneElement,
  type HTMLAttributes,
  isValidElement,
  type ReactElement,
  type ReactNode,
  type Ref,
} from 'react';

type AnyProps = Record<string, unknown>;

export interface SlotProps extends HTMLAttributes<HTMLElement> {
  children?: ReactNode;
  ref?: Ref<HTMLElement>;
}

const isHandler = (key: string) => /^on[A-Z]/.test(key);

/**
 * Merges slot props into the child's props. The child wins for plain props.
 * Event handlers are chained: the child's runs first, and the slot's is skipped if the child calls `preventDefault()`.
 */
export function mergeProps(slotProps: AnyProps, childProps: AnyProps): AnyProps {
  const merged: AnyProps = { ...slotProps, ...childProps };
  for (const key of Object.keys(slotProps)) {
    const slotValue = slotProps[key];
    const childValue = childProps[key];
    if (isHandler(key) && typeof slotValue === 'function' && typeof childValue === 'function') {
      merged[key] = (event: { defaultPrevented?: boolean }, ...rest: unknown[]) => {
        childValue(event, ...rest);
        if (!event?.defaultPrevented) slotValue(event, ...rest);
      };
    } else if (key === 'className' && slotValue && childValue) {
      merged[key] = `${slotValue} ${childValue}`;
    } else if (key === 'style' && slotValue && childValue) {
      merged[key] = { ...(slotValue as CSSProperties), ...(childValue as CSSProperties) };
    }
  }
  return merged;
}

/**
 * Renders its only child instead of its own element and forwards props and ref to it.
 * This powers the `asChild` pattern: `<Button asChild><a href="/">Home</a></Button>`.
 */
export function Slot({ children, ref, ...slotProps }: SlotProps) {
  const child = isValidElement<AnyProps>(children) ? (children as ReactElement<AnyProps>) : null;
  const composedRef = useComposedRefs(ref, child?.props.ref as Ref<HTMLElement> | undefined);

  if (!child) {
    if (process.env.NODE_ENV !== 'production' && Children.count(children) > 0) {
      console.error('[forge-ui] `asChild` expects a single React element as its child.');
    }
    return null;
  }

  return cloneElement(child, { ...mergeProps(slotProps, child.props), ref: composedRef });
}
