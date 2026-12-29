import {
  autoUpdate,
  flip,
  offset,
  type Placement,
  type Side,
  shift,
  size,
  useFloating,
} from '@floating-ui/react-dom';

export interface UseAnchoredPositionOptions {
  open: boolean;
  placement?: Placement;
  /** Make the popup at least as wide as the anchor (listboxes). */
  matchWidth?: boolean;
}

/**
 * A transform makes its element the containing block of the popups inside it. A popup that opens
 * while its Dialog or Popover still grows would be clipped, and out of place once the growth ends, so
 * the growth ends now.
 */
function settleAncestors(popup: HTMLElement) {
  const next = (from: Element) => from.parentElement?.closest('[data-state="open"]');
  for (let element = next(popup); element; element = next(element)) {
    for (const animation of element.getAnimations?.() ?? []) {
      if ((animation as CSSTransition).transitionProperty === 'transform') animation.finish();
    }
  }
}

/**
 * Positions a popup next to its anchor: flips and shifts to stay in the viewport, caps the height
 * to the available space, and tracks scroll/resize while open. Uses `fixed` so popups can render
 * inline (inside dialogs) and still escape `overflow: hidden`. See ADR 0004.
 */
export function useAnchoredPosition({
  open,
  placement = 'bottom-start',
  matchWidth = false,
}: UseAnchoredPositionOptions) {
  const {
    refs,
    floatingStyles,
    placement: resolved,
    middlewareData,
  } = useFloating({
    open,
    placement,
    strategy: 'fixed',
    // A transform would make this popup the containing block of popups nested inside it, and its
    // overflow would clip them.
    transform: false,
    whileElementsMounted: (anchor, popup, update) => {
      settleAncestors(popup);
      return autoUpdate(anchor, popup, update);
    },
    middleware: [
      offset(4),
      flip({ padding: 8 }),
      shift({ padding: 8 }),
      size({
        padding: 8,
        apply({ rects, availableHeight, elements }) {
          Object.assign(elements.floating.style, {
            maxHeight: `${Math.max(160, availableHeight)}px`,
            ...(matchWidth ? { minWidth: `${rects.reference.width}px` } : {}),
          });
        },
      }),
    ],
  });
  // The middle of the edge next to the anchor, following the anchor when the popup had to shift.
  // Physical, like the resolved side, so it is the same in RTL. Only for placements without an
  // alignment, the ones that animate.
  const { x = 0, y = 0 } = middlewareData.shift ?? {};
  const transformOrigin = {
    top: `calc(50% - ${x}px) 100%`,
    bottom: `calc(50% - ${x}px) 0`,
    left: `100% calc(50% - ${y}px)`,
    right: `0 calc(50% - ${y}px)`,
  }[resolved.split('-')[0] as Side];
  return {
    setAnchor: refs.setReference,
    setPopup: refs.setFloating,
    popupStyle: floatingStyles,
    transformOrigin,
  };
}
