const CANDIDATES = [
  'a[href]',
  'area[href]',
  'button',
  'input:not([type="hidden"])',
  'select',
  'textarea',
  'iframe',
  'audio[controls]',
  'video[controls]',
  'summary',
  '[contenteditable]:not([contenteditable="false"])',
  '[tabindex]',
].join(',');

/** For browsers without `checkVisibility`. */
function hasHiddenAncestor(element: HTMLElement): boolean {
  // `visibility` is inherited, and a descendant can undo it, so only the element's own value counts.
  if (getComputedStyle(element).visibility !== 'visible') return true;
  let child: Element = element;
  for (let node: Element | null = element; node; child = node, node = node.parentElement) {
    if (getComputedStyle(node).display === 'none') return true;
    // A closed <details> shows only its first <summary>.
    if (
      node !== child &&
      node.matches('details:not([open])') &&
      node.querySelector(':scope > summary') !== child
    ) {
      return true;
    }
  }
  return false;
}

/** `hidden`, `inert`, and CSS on the element or an ancestor all remove it from the tab order. */
export function isHidden(element: HTMLElement): boolean {
  // The attributes are checked apart because jsdom has no layout and does not implement `inert`.
  if (element.closest('[hidden], [inert]')) return true;
  if (!element.checkVisibility) return hasHiddenAncestor(element);
  // `checkVisibilityCSS` is the older name of `visibilityProperty`.
  return !element.checkVisibility({ visibilityProperty: true, checkVisibilityCSS: true });
}

const isRadio = (element: Element | null): element is HTMLInputElement =>
  element instanceof HTMLInputElement && element.type === 'radio';

/**
 * Tab stops once in a radio group: at the checked radio or, with none checked, at the focused one or
 * the first. A group is the radios with the same name and the same form, which may be anywhere in
 * the page. A checked radio that cannot take focus leaves the group without a stop, as in browsers.
 */
function isSkippedRadio(element: HTMLElement, reachable: HTMLElement[]): boolean {
  if (!isRadio(element) || !element.name || element.checked) return false;
  const inGroup = (other: Element | null): other is HTMLInputElement =>
    isRadio(other) && other.name === element.name && other.form === element.form;

  const root = element.getRootNode() as Document | ShadowRoot | Element;
  const radios = Array.from(root.querySelectorAll('input[type="radio"]'));
  if (radios.some((radio) => inGroup(radio) && radio.checked)) return true;
  const active = document.activeElement;
  const stop = inGroup(active) && reachable.includes(active) ? active : reachable.find(inGroup);
  return element !== stop;
}

/** Elements reachable with Tab inside `container`, in DOM order. */
export function getTabbableElements(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(CANDIDATES))
    .filter(
      // `:disabled` also covers the controls of a disabled <fieldset>.
      (element) => element.tabIndex >= 0 && !element.matches(':disabled') && !isHidden(element),
    )
    .filter((element, _, reachable) => !isSkippedRadio(element, reachable));
}
