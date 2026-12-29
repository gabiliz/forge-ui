# 0009 — Motion tokens, policy and exit animations

- **Status:** Accepted
- **Date:** 2026-12-29

## Context

Durations and curves were written by hand in each component's CSS, so nothing kept them consistent. Some state changes jumped, such as the thumb of the Switch, and hover styles stayed on after a tap on a touch screen.

The values and most of the rules here follow Emil Kowalski's guidance on interface animation ([emilkowalski/skills](https://github.com/emilkowalski/skills), `emil-design-eng`).

## Decision

- **A small set of tokens, named by purpose.** They live in `packages/tokens/src/core/motion.json` and reach the CSS, `vars` and the JS constants like any other token. Everything is under 300ms, and leaving is faster than entering.

  | Token                                          | Value                              | For                                        |
  | ---------------------------------------------- | ---------------------------------- | ------------------------------------------ |
  | `motion.duration.press`                        | 120ms                              | Press feedback                             |
  | `motion.duration.color`                        | 120ms                              | Hover, color and opacity in place          |
  | `motion.duration.move`                         | 200ms                              | Movement of something that stays on screen |
  | `motion.duration.popup-enter` / `popup-exit`   | 160ms / 120ms                      | Tooltips, popovers, menus, listboxes       |
  | `motion.duration.dialog-enter` / `dialog-exit` | 240ms / 180ms                      | Dialogs                                    |
  | `motion.duration.toast-enter` / `toast-exit`   | 280ms / 200ms                      | Toasts                                     |
  | `motion.easing.enter-exit`                     | `cubic-bezier(0.23, 1, 0.32, 1)`   | Entering, leaving and press feedback       |
  | `motion.easing.move`                           | `cubic-bezier(0.77, 0, 0.175, 1)`  | Movement on screen                         |
  | `motion.easing.color`                          | `cubic-bezier(0.25, 0.1, 0.25, 1)` | Hover and color (the CSS `ease`)           |

  There is no ease-in token. It starts slowly, which feels like a delay.
- **Motion stays out of the Token Studio.** `motion.json` is not in `TOKEN_FILES`. A new file there changes the shape of the token document, so every saved set would be refused as outdated. The Studio also has no editor, validation or preview for curves.
- **Transitions before keyframes.** A transition can turn around halfway when the user changes their mind, while a keyframe animation starts over. Animate `transform` and `opacity`, which do not cause layout. Colors may also change with a short transition.
- **No animation for keyboard-driven lists.** The active option of a listbox or menu moves at once. People press the arrow keys many times in a row, and an animation would lag behind them.
- **Reduced motion means gentler, not nothing.** Under `prefers-reduced-motion: reduce` nothing moves or scales, but short color and opacity changes stay. Movement goes inside `@media (prefers-reduced-motion: no-preference)`.
- **Hover only where there is a real pointer.** Hover styles go inside `@media (hover: hover) and (pointer: fine)`. Focus, active and selected styles stay outside it.

### Leaving

React removes an element as soon as it stops rendering, so an exit animation needs something to keep it. That is `usePresence` in `packages/react/src/primitives/presence.ts`, used by Dialog, Popover and Tooltip. Toast uses `useExit`, the part of it that waits.

- **Only the pixels stay.** On close, the element gets `data-state="closed"` and `inert`, and in the same update the component turns off its focus trap, scroll lock, `inert` on the page, and its Escape and outside-press handlers. The focus is back on the trigger while the content still fades. `onOpenChange` runs when it always did.
- **CSS decides how long.** After the update, `useExit` asks the element for its running transitions (`getAnimations()`) and unmounts it when they end or are canceled. If there are none, it unmounts before the next paint. That covers jsdom, `display: none`, a missing stylesheet and `transition: none`, without a timer that could disagree with the CSS.
- **Reopening keeps the element.** The transition turns around from where it is, and what was typed in the content is still there.
- **The content does not change while it leaves.** It renders with the last props it had when open, so a dialog controlled by `open={item !== null}` does not go blank.
- **What is open inside closes too.** `LeavingContext` tells it that the content around it is leaving. A nested Dialog fades with its parent. Popovers and tooltips go at once, because the transform of the leaving parent would become their containing block and move them across the page.
- **At rest there is no `transform`.** A transform makes an element the containing block of the `fixed` popups inside it (ADR 0004). When a popup opens inside a Dialog or Popover that is still growing, `useAnchoredPosition` ends the growth first.
- **Popovers and tooltips grow from their trigger.** The origin comes from the side Floating UI chose and from how far it had to shift the popup. Both are physical, so RTL needs nothing else.
- **Toasts glide.** A toast that leaves is taken out of the flow, and the others start from their old place with an additive animation, so several changes in a row add up. This is the one place that uses the Web Animations API, because the distance is only known at run time. The duration and the curve still come from the CSS.
- **DropdownMenu, Select, Combobox and the date popups do not animate.** People open them often, mostly to pick something at once.
- **Tooltips next to each other share a small module-level state**, instead of a provider that every app would have to add. Only effects and event handlers write to it, and it resets when the last tooltip unmounts.

## Alternatives considered

- **A scale such as `duration.fast` and `duration.slow`.** Shorter, but each component would have to choose, which is how the values drifted before.
- **Set the durations to zero for reduced motion.** One rule for everything, but it also removes the fades that help people see what changed.
- **Motion in the Studio, with a migration of the saved sets.** Possible later. It is a lot of work for values that few projects change.
- **Wait for `transitionend`.** The event does not come when the transition never starts or is canceled, so it needs a timer as a fallback, and the two can disagree.
- **`allow-discrete` with the popover attribute or `<dialog>`.** The browser keeps the element, but React still removes it, and the top layer would put dialogs above the toasts.
- **An animation library.** Adds weight to every app for effects that CSS already does.

## Consequences

- An app can still change a duration or curve by setting the CSS variable.
- The test that compares the Studio's variables with the built CSS leaves out exactly the tokens in `motion.json`. Any other difference still fails.
- The tokens are public API: renaming one is a breaking change.
- The Switch thumb moves by a distance calculated from the size of the track. An app that overrides that size also needs to override the transform.
- In a browser without `@starting-style`, content appears without its enter animation and still fades out.
- Content stays in the DOM for a moment after closing. A test in a real browser has to wait for it to go, or ask whether it is still accessible. Tests in jsdom see it go at once.
- A dialog, popover or toast that is unmounted together with its owner disappears without an exit animation.
