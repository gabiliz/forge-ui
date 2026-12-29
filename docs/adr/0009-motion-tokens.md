# 0009 — Motion tokens and policy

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

## Alternatives considered

- **A scale such as `duration.fast` and `duration.slow`.** Shorter, but each component would have to choose, which is how the values drifted before.
- **Set the durations to zero for reduced motion.** One rule for everything, but it also removes the fades that help people see what changed.
- **Motion in the Studio, with a migration of the saved sets.** Possible later. It is a lot of work for values that few projects change.
- **An animation library.** Adds weight to every app for effects that CSS already does.

## Consequences

- An app can still change a duration or curve by setting the CSS variable.
- The test that compares the Studio's variables with the built CSS leaves out exactly the tokens in `motion.json`. Any other difference still fails.
- The tokens are public API: renaming one is a breaking change.
- The Switch thumb moves by a distance calculated from the size of the track. An app that overrides that size also needs to override the transform.
- The enter animations of Dialog, Popover and Toast still have their old values. They move to the tokens when they also get exit animations.
