import { type RefObject, useEffect } from 'react';

/**
 * Makes everything outside `ref` inert (unfocusable, hidden from assistive tech) while enabled.
 * It walks up from the element and marks each ancestor's siblings, so it works for portals and
 * for nested content. Only attributes it added are removed on cleanup, which keeps nested
 * overlays correct when they close in reverse order.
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
