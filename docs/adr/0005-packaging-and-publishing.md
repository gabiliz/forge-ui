# 0005 — Packaging and publishing

- **Status:** Accepted
- **Date:** 2026-12-21

## Context

Milestone 4 makes the packages publishable. Consumers use Vite, Next.js (App Router) and plain TypeScript with NodeNext resolution. They should pay only for what they import, and a release should not depend on one laptop or a long-lived npm token.

## Decision

### Names

The packages are `@gabiliz/forge-tokens`, `@gabiliz/forge-hooks` and `@gabiliz/forge-react`. The `@forge-ui` npm scope and the unscoped `forge-ui` name were already taken. The project is still called Forge UI.

### Output

- ESM only, one file per module, not minified. The consumer's bundler minifies, and readable output keeps stack traces useful.
- One entry point per component (`@gabiliz/forge-react/button`) next to the root entry. Both give the same size with a tree-shaking bundler.
- `'use client'` is set per module, so `getThemeScript` stays callable from Server Components.
- Development warnings are guarded by `process.env.NODE_ENV`, which the consumer's bundler resolves.
- One stylesheet for all components. It is 2.42 kB gzipped, so per-component CSS files are not worth the extra imports.
- The cascade layer order is declared at the top of `components.css` as well as in `styles.css`. Turbopack moves imported CSS above the statement in `styles.css`, which reversed the order.

### Checks

- `publint` and `attw` validate the packed packages.
- `size-limit` holds a gzip budget per component, about 10–20% above the current size.
- Tests on `dist/` cover entry points, dev warnings, `'use client'` and the layer order.
- The docs site consumes the built packages, and Playwright runs axe on every page and theme.

### Releases

- Changesets for versions and changelogs. The packages are versioned independently.
- GitHub Actions publishes with npm trusted publishing (OIDC), so no npm token is stored.
- The release workflow does nothing until the `RELEASE_ENABLED` repository variable is `true`, because the first publish is manual. See [RELEASING.md](../RELEASING.md).

## Consequences

- No CommonJS build. Node 22.12+ can `require()` ES modules; older setups need a bundler.
- Floating UI is most of the cost of Combobox and DatePicker (7.4 kB of about 11 kB). Replacing it with CSS anchor positioning is worth another look when browser support allows.
- If the component CSS grows well past its budget, revisit splitting it.
