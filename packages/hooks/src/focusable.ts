const CANDIDATES = [
  'a[href]',
  'area[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  'iframe',
  'audio[controls]',
  'video[controls]',
  'summary',
  '[contenteditable]:not([contenteditable="false"])',
  '[tabindex]',
].join(',');

function isHidden(element: HTMLElement): boolean {
  // `hidden`, `inert` and `display: none` ancestors all remove an element from the tab order.
  // Layout-based checks (offsetParent) are avoided on purpose: they are unreliable in jsdom and SSR.
  return (
    Boolean(element.closest('[hidden], [inert]')) || getComputedStyle(element).display === 'none'
  );
}

/** Elements reachable with Tab inside `container`, in DOM order. */
export function getTabbableElements(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(CANDIDATES)).filter(
    (element) => element.tabIndex >= 0 && !isHidden(element),
  );
}
