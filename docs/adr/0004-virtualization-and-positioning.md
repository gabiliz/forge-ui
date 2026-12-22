# 0004 — In-house list virtualization, Floating UI for positioning

- **Status:** Accepted
- **Date:** 2026-12-21

## Context

Milestone 3 adds the Combobox (async options, 10k items) and the DatePicker. Both need:

1. a long, scrollable list that stays fast with thousands of options;
2. a popup anchored to a trigger that stays on screen (flip, shift), follows scroll and resize, and respects RTL.

Every runtime dependency ships to every consumer of `@gabiliz/forge-react`, so each one has to earn its place.

## Decision

### Virtualization: in-house `useVirtualList` (`@gabiliz/forge-hooks`)

- Fixed item height. The hook returns the visible range plus overscan, the total height, and `scrollToIndex`.
- `scrollToIndex` updates the scroll position and the rendered range in the same React update. The Combobox uses this when the active option changes, so the element referenced by `aria-activedescendant` is always in the DOM.
- Options carry `aria-setsize` and `aria-posinset`. Screen readers then announce "5 of 10,000" even though only ~15 options are rendered.

### Positioning: `@floating-ui/react-dom`

- `flip`, `shift`, `offset` and `size` (to match the trigger width) with `autoUpdate`, wrapped in one internal hook (`useAnchoredPosition`). Popover, Tooltip and DropdownMenu will reuse it.
- Popups render **inline with `strategy: 'fixed'`**, not in a portal. This keeps them inside a Dialog's DOM subtree, so they are not made `inert` by `useInertOthers` and stay inside the focus trap and stacking context. `fixed` still escapes `overflow: hidden` ancestors (but not transformed ones). For the same reason popups are positioned with `top`/`left` instead of `transform`, so a popup can open inside another one.

## Consequences

- No virtualization dependency, and the hook is small enough to explain in a post. Variable-height items are not supported. If a component needs them, revisit (measure with ResizeObserver, or adopt `@tanstack/react-virtual`).
- One new runtime dependency that is well maintained and handles the hard cases (nested scroll containers, RTL, virtual elements). It costs 7.4 kB gzipped, measured in milestone 4. This ADR first said ~3 kB, which was an estimate.
- Rendering inline means a popup inside a container with `transform`/`filter`/`contain` can be clipped. If that becomes a real issue, add an opt-in portal.
