# 0002 — Runtime theming without a flash

- **Status:** Accepted
- **Date:** 2026-12-21

## Context

The library has to support light, dark and high-contrast themes, switchable at runtime. It also has to be SSR-safe in Next.js, where the server cannot know the user's stored preference, so the first paint must not flash the wrong theme.

## Decision

- Themes are plain CSS: every theme is a `[data-theme="…"]` block of the same custom properties (see ADR 0001). Switching themes changes one attribute, with no React re-render of styled components and no CSS-in-JS runtime.
- `system` is represented by having **no attribute**. A `prefers-color-scheme` media query in the token CSS then applies, so OS changes take effect with zero JS.
- `getThemeScript()` returns a small self-contained IIFE to inline in `<head>`. It reads `localStorage` and sets `data-theme` before first paint. It validates the stored value and survives `localStorage` throwing.
- `ThemeProvider` / `useTheme()` own the preference:
  - `useSyncExternalStore` over `localStorage` gives a server snapshot equal to `defaultTheme`, which avoids hydration mismatches, and keeps tabs in sync through the `storage` event;
  - a second store over `matchMedia` exposes `resolvedTheme` for code that needs to know the actual theme (charts, images).

## Consequences

- Theme switching costs one style recalculation, not a React tree update.
- The provider is optional. Apps that only want OS-driven themes can import the CSS and do nothing else.
- The inline script is serialized with `Function.prototype.toString()`, so it must stay free of outer references. A unit test executes the string to guard against that.
- Not yet handled: mapping `prefers-contrast: more` to `high-contrast` automatically. This can be added to the script and the CSS later.
