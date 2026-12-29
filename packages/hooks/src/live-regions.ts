/**
 * Portals that hold a `data-forge-live` element (notifications) stay usable while a dialog is open:
 * `useInertOthers` does not make them inert, and `useFocusTrap` includes them in its Tab cycle.
 */
export const LIVE_REGION = '[data-forge-live]';

/** The live regions outside `container`. */
export const getLiveRegions = (container: HTMLElement): HTMLElement[] =>
  Array.from(document.querySelectorAll<HTMLElement>(LIVE_REGION)).filter(
    (region) => !container.contains(region) && !region.contains(container),
  );
