# 0003 — Styling with CSS Modules

- **Status:** Accepted
- **Date:** 2026-12-21

## Context

Components need a styled layer on top of headless logic. The spec allowed CSS Modules or vanilla-extract. Requirements:

- no runtime cost for consumers (static CSS);
- works the same in Vite apps and in Next.js (App Router, RSC);
- easy for consumers to override;
- consumes the theme through the `--forge-*` CSS variables (ADR 0001), so theme switching stays a single attribute change (ADR 0002).

## Decision

- Each styled component has a co-located `*.module.css` file that uses only `--forge-*` variables. Raw colors or magic numbers are not allowed where a token exists.
- Every module wraps its rules in `@layer forge.components`. The global stylesheet declares the layer order `forge.base, forge.components` first. Any unlayered consumer CSS therefore wins over library styles without specificity hacks or `!important`.
- CSS uses logical properties (`padding-inline`, `inset-inline-start`, ...), so RTL works without separate styles.
- State styling hooks onto ARIA and data attributes (`[aria-invalid="true"]`, `[data-variant="outline"]`, `:disabled`). This keeps the styled layer aligned with the accessible state, and consumers can target the same attributes.
- Vite library mode extracts all modules into `dist/components.css`. `dist/styles.css` (the public `@forge-ui/react/styles.css`) imports the tokens and that file.
- A test scans `src/**/*.css` and fails if any `var(--forge-*)` does not exist in the built tokens. This makes up for CSS Modules having no type checking of variable names.

## Consequences

- The only build dependency is Vite, which already ships CSS Modules support. Storybook needs no extra plugin.
- Consumers import one stylesheet. Unused components' CSS is not tree-shaken. Revisit with numbers in milestone 4 (size-limit), for example by emitting per-component CSS entry points.
- Variant props are not type-linked to CSS classes. Variants are mapped to `data-*` attributes, and component tests cover them.
- Trade-off vs vanilla-extract: no typed `recipes`, but the CSS stays plain and familiar for anyone customizing it.
