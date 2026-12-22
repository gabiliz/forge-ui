import {
  autoUpdate,
  flip,
  offset,
  type Placement,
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
 * Positions a popup next to its anchor: flips and shifts to stay in the viewport, caps the height
 * to the available space, and tracks scroll/resize while open. Uses `fixed` so popups can render
 * inline (inside dialogs) and still escape `overflow: hidden`. See ADR 0004.
 */
export function useAnchoredPosition({
  open,
  placement = 'bottom-start',
  matchWidth = false,
}: UseAnchoredPositionOptions) {
  const { refs, floatingStyles } = useFloating({
    open,
    placement,
    strategy: 'fixed',
    // A transform would make this popup the containing block of popups nested inside it, and its
    // overflow would clip them.
    transform: false,
    whileElementsMounted: autoUpdate,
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
  return { setAnchor: refs.setReference, setPopup: refs.setFloating, popupStyle: floatingStyles };
}
