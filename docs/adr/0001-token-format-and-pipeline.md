# 0001 — Token format and build pipeline

- **Status:** Accepted
- **Date:** 2026-12-21

## Context

Tokens are the contract between design, the component library, the docs site and the Token Studio. They need to:

- be editable by a web app (Token Studio) and diffable between versions;
- compile to CSS variables (runtime theming) and to TypeScript (typed references, raw values for tooling);
- support several themes that share the same names but have different values.

## Decision

1. **Source format: W3C Design Tokens (DTCG)** JSON (`$value`, `$type`), in `packages/tokens/src`.
2. **Two tiers:**
   - `core/` holds primitives (palette, space, radius, typography, shadow). Values are raw.
   - `themes/<name>.json` holds semantic color tokens (`color.bg.canvas`, `color.fg.muted`, ...). These only reference primitives.
   - Components may only consume semantic tokens and the non-color primitives (space, radius, type, shadow).
3. **Build: Style Dictionary v5**, driven by `scripts/build.ts` (run with Node's native type stripping, so no build step for the build):
   - `dist/css/core.css` puts primitives on `:root`;
   - `dist/css/themes/*.css` holds one block per theme, with semantic variables that point to primitive variables (`outputReferences`), plus `color-scheme`;
   - `dist/css/tokens.css` bundles all of the above;
   - `dist/js` contains raw core constants plus `vars` (a typed object of `var(--forge-*)` references) and the `themes` tuple.
4. **Theme selection** uses `data-theme` on `<html>`. `light` is the default on `:root`. When no attribute is set, `prefers-color-scheme: dark` applies the dark values.
5. **Contrast as a test.** `test/contrast.test.ts` checks the semantic fg/bg pairs: WCAG AA (4.5:1) for text in light and dark, AAA (7:1) for high-contrast, and 3:1 for UI and focus indicators. It also checks that every theme defines the same set of keys.

## Consequences

- Token Studio can read and write the same JSON that the build consumes. DTCG is also what Figma and Tokens Studio export, which helps the stretch goal.
- Because semantic variables reference primitives, re-theming means swapping references, and DevTools shows where each value comes from.
- `vars` keeps TS consumers off hard-coded variable names. Renaming a token breaks the typecheck instead of failing silently.
- A palette change that breaks contrast fails CI before any component ships. This already caught one real failure: dark `accent.hover` with white text measured 4.46:1.
- Trade-off: a theme cannot change non-color tokens (for example denser spacing). If that is needed later, it means adding semantic dimension tokens per theme.
