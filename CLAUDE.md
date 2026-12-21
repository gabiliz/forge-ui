# CLAUDE.md

Forge UI is an accessible, headless-first React design system (`@gabiliz/forge-*` on npm), plus a web Token Studio for editing tokens and releasing versions.

- Full scope and milestones: `docs/SPEC.md`
- Cross-project standards: `docs/STANDARDS.md`
- Decisions: `docs/adr/` (read the relevant ADR before changing tokens or theming)

When the spec and this file disagree on a version, this file wins. Deviations are listed under "Versions".

## Commands

Run from the repo root (pnpm workspaces + Turborepo):

| Command                                     | What it does                                                      |
| ------------------------------------------- | ----------------------------------------------------------------- |
| `pnpm i`                                    | Install (Node 24, pnpm 10)                                        |
| `pnpm build`                                | Build all packages (tokens first, via `^build`)                   |
| `pnpm test`                                 | Vitest in every package (builds first; API tests need Docker)     |
| `pnpm typecheck`                            | `tsc --noEmit` per package                                        |
| `pnpm lint` / `pnpm lint:fix`               | `biome check` / `biome check --write` across the repo             |
| `pnpm storybook`                            | Storybook dev server on :6006 (`packages/react`)                  |
| `pnpm build-storybook`                      | Static Storybook build                                            |
| `pnpm test:e2e`                             | Playwright + axe over the docs and the Studio (Chrome and Docker) |
| `pnpm dev:studio`                           | Token Studio on :5173, API on :4000, Postgres, and a fake GitHub  |
| `pnpm check:package`                        | publint and attw on the published packages                        |
| `pnpm size`                                 | Bundle budgets (`packages/react/.size-limit.json`)                |
| `pnpm changeset`                            | Describe a change to a published package                          |
| `pnpm --filter @gabiliz/forge-docs dev`     | Docs dev server on :3000                                          |
| `pnpm --filter @gabiliz/forge-tokens build` | Rebuild tokens only                                               |

CI (`.github/workflows/ci.yml`) runs `biome ci`, build, typecheck, test, check:package, size, test:e2e and build-storybook. Run the same set before calling a task done.

## Layout

```
packages/
  config/   shared tsconfig presets (base, react-library, node)
  shared/   private. Token rules (validation, contrast, CSS, diff, JSON format) and Zod API schemas, used by studio, api and the tokens tests
  tokens/   DTCG JSON in src/{core,themes}, Style Dictionary build in scripts/build.ts
  hooks/    @gabiliz/forge-hooks: headless logic (useControllableState, useFocusTrap, useInertOthers, useScrollLock, useVirtualList, useOutsidePointerDown, composeRefs)
  react/    @gabiliz/forge-react: primitives (Slot, Box, Text, Portal, VisuallyHidden), components, theme runtime. Storybook lives here
apps/
  docs/     Next.js static export: MDX pages in app/, live examples in examples/, props tables generated from types
  studio/   Token Studio (Vite, React Router, TanStack Query)
  api/      Fastify, Prisma, Postgres. Serves the built Studio in production
docs/adr/   NNNN-kebab-title.md
```

Planned packages that do not exist yet: `icons/`. Create it when it is needed, not before.

Inside `packages/react/src`: `primitives/` for unstyled building blocks, `components/<name>/` for each component (`<name>.tsx`, `<name>.module.css`, `<name>.stories.tsx`), and `test/` for shared test helpers (`expectNoAxeViolations`).

## Conventions

- **Language:** everything in English (code, comments, commits, docs, ADRs).
- **TypeScript:** `strict`, `noUncheckedIndexedAccess` and `exactOptionalPropertyTypes` are on. No `any` without a comment saying why. Use `import type` for types (Biome enforces it).
- **Lint/format:** Biome only. There is no ESLint or Prettier, so don't add them. Config is in the root `biome.json`: single quotes, semicolons, trailing commas, 100 cols.
- **Commits:** Conventional Commits, enforced by commitlint on `commit-msg`. lint-staged runs `biome check --write` on pre-commit.
- **Tokens:**
  - Edit the JSON in `packages/tokens/src`, never `dist/`.
  - Primitives go in `core/`. Semantic colors go in `themes/*.json` and must only reference primitives.
  - Every theme must define the same keys (enforced by a test).
  - CSS variables are `--forge-<path>` (for example `--forge-color-bg-canvas`).
  - Components use semantic color tokens, never palette colors.
  - In TS, reference tokens through `vars` from `@gabiliz/forge-tokens` instead of hand-writing `var(--…)`.
  - If you change a color and `test/contrast.test.ts` fails, fix the token. Don't lower the threshold.
- **Theming:** `data-theme` on `<html>`. No attribute means system (CSS media query). See ADR 0002 before touching `getThemeScript` (the serialized function must stay free of outer references).
- **Components (M2+):**
  - Put headless logic in hooks and the styled layer on top.
  - Follow a WAI-ARIA APG pattern and name it in the component's docs.
  - Support controlled and uncontrolled use via `useControllableState`.
  - Use `asChild` / polymorphic typing where it makes sense.
  - Every component gets stories, and axe must pass (Storybook `a11y.test: 'error'` is already set).
- **Packaging:** ESM only, `preserveModules` (one file per module, tree-shakeable), `sideEffects` limited to CSS, React as a peer dependency.
- **Tests:** Vitest + Testing Library (jsdom) next to the source as `*.test.ts(x)`. Test behavior through roles, not implementation.
- **ADRs:** write one for every non-obvious decision. Format: Status / Date / Context / Decision / Consequences.

## Packaging (ADR 0005)

- Relative imports in `packages/*/src` need explicit extensions (`./slot.js`, `./calendar/index.js`), or consumers on NodeNext lose the types.
- Modules that use client-only React APIs start with `'use client'`. `index.ts` and `theme-script.ts` must not.
- Guard dev warnings with `process.env.NODE_ENV !== 'production'`. Vite removes `import.meta.env.DEV` from the published build.
- A new public component needs an entry in `vite.config.ts`, a matching `exports` subpath in `package.json`, a size budget, a docs page and an example.
- Never read the date, locale or time zone during server render. Use `use-environment.ts`.
- Keep the `@layer` order at the top of `dist/components.css` (written by `scripts/bundle-css.ts`). Bundlers can hoist that file.
- `src/test/package-exports.test.ts` checks `dist/`, which unit tests on source cannot see.
- Changes to published packages need a changeset. Releasing: `docs/RELEASING.md`.

## Token Studio (ADR 0006)

- `packages/shared`, `apps/api` and the token scripts run as TypeScript on Node's type stripping: imports end in `.ts`, and no enums, namespaces or parameter properties.
- A rule about tokens goes in `packages/shared`, never in only one of Studio, API or tests. `cssVariables` must match the Style Dictionary build (tested in `packages/tokens`).
- The API checks everything again: the Studio's checks are for people, not for safety. Someone else's resource answers 404.
- GitHub calls use the signed-in user's token, which never goes to the client or the logs.
- There is no test-only sign-in. Dev and tests run against `apps/api/scripts/fake-github.ts`; extend it when the API uses a new GitHub endpoint.
- After changing `schema.prisma`, add a migration (`pnpm --filter @gabiliz/forge-api exec prisma migrate dev`). The tests run the real migrations.
- Prisma stays on 7.x: the `latest` tag of the CLI is an 8.0 release candidate.
- Style previews through the DOM (`style={…}`). The content security policy blocks inline `<style>` and `<script>`.

## Versions

These differ from the spec, which predates current releases:

- **Storybook 11** (spec says 8). 8.x doesn't support Vite 7/8.
- **TypeScript 6.0**: TS 7 (the native compiler) is out, but tools built on the JS compiler API, like Storybook's `react-docgen-typescript`, still expect 6.x. Revisit once they support 7.
- **Biome** replaces ESLint + Prettier (see STANDARDS.md).

## Styling (ADR 0003)

- Use CSS Modules co-located with the component, with every rule inside `@layer forge.components`.
- Only use `--forge-*` variables. Add a token instead of a raw value. `src/test/css-tokens.test.ts` fails on unknown variables.
- Use logical properties (`padding-inline`, `margin-inline-start`) for RTL.
- Map variants and state to `data-*` and ARIA attributes, not to extra class names.
- New public exports go in `packages/react/src/index.ts`.

## Popups, lists and dates (ADR 0004)

- Position popups with the internal `useAnchoredPosition` (Floating UI, `strategy: 'fixed'`). Render them inline, not in a Portal, so they keep working inside a Dialog.
- Virtualize long lists with `useVirtualList` (fixed item height). The scroll container must have no vertical padding. Give options `aria-setsize`/`aria-posinset`.
- Dates are `CalendarDate` (`{ year, month, day }`, month 1-12). Never use `Date` arithmetic. Use `date-utils.ts`, which does the math in UTC and formats with `timeZone: 'UTC'`.
- Locale-dependent text (month and weekday names, numerals, first day of the week) comes from `Intl`. Don't hard-code it.
