'use client';

import { type ReactNode, useLayoutEffect, useState } from 'react';
import { createPortal } from 'react-dom';

export interface PortalProps {
  children: ReactNode;
  /** Where to mount the portal. Defaults to `document.body`. */
  container?: HTMLElement | null;
}

/**
 * Renders children into a dedicated element appended to `container`. Renders nothing during SSR
 * and the first client render, so hydration output matches the server.
 */
export function Portal({ children, container }: PortalProps) {
  const [host, setHost] = useState<HTMLElement | null>(null);

  useLayoutEffect(() => {
    const element = document.createElement('div');
    element.setAttribute('data-forge-portal', '');
    (container ?? document.body).appendChild(element);
    setHost(element);
    return () => element.remove();
  }, [container]);

  return host ? createPortal(children, host) : null;
}
