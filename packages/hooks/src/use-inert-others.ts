import { type RefObject, useEffect } from 'react';
import { LIVE_REGION } from './live-regions.js';

/**
 * Makes everything outside `ref` inert (unfocusable, hidden from assistive tech) while enabled.
 * It walks up from the element and marks each ancestor's siblings, so it works for portals and
 * for nested content. Only attributes it added are removed on cleanup, which keeps nested
 * overlays correct when they close in reverse order.
 *
 * Portals that hold a `data-forge-live` element (notifications) stay reachable, so a message caused by
 * a dialog can still be announced and dismissed. `useFocusTrap` lets the keyboard reach them.
 */
export function useInertOthers(ref: RefObject<HTMLElement | null>, enabled = true) {
  useEffect(() => {
    const element = ref.current;
    if (!enabled || !element) return;

    const changed: Element[] = [];
    let node: Element | null = element;
    while (node && node !== document.body && node.parentElement) {
      for (const sibling of Array.from(node.parentElement.children)) {
        if (sibling === node || sibling.hasAttribute('inert') || sibling.tagName === 'SCRIPT') {
          continue;
        }
        if (sibling.querySelector(`:scope > ${LIVE_REGION}`)) continue;
        sibling.setAttribute('inert', '');
        changed.push(sibling);
      }
      node = node.parentElement;
    }

    return () => {
      for (const sibling of changed) sibling.removeAttribute('inert');
    };
  }, [ref, enabled]);
}
