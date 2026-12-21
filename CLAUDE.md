# CLAUDE.md

Forge UI is an accessible, headless-first React design system (`@forge-ui/*` on npm), plus a web Token Studio for editing tokens and releasing versions.

- Full scope and milestones: `docs/SPEC.md`
- Cross-project standards: `docs/STANDARDS.md`
- Decisions: `docs/adr/` (read the relevant ADR before changing tokens or theming)

When the spec and this file disagree on a version, this file wins. Deviations are listed under "Versions".

## Commands

Run from the repo root (pnpm workspaces + Turborepo):

| Command                                | What it does                                                      |
| -------------------------------------- | ----------------------------------------------------------------- |
| `pnpm i`                               | Install (Node 24, pnpm 10)                                        |
| `pnpm build`                           | Build all packages (tokens first, via `^build`)                   |
| `pnpm test`                            | Vitest in every package (builds first; tokens tests read `dist/`) |
| `pnpm typecheck`                       | `tsc --noEmit` per package                                        |
| `pnpm lint` / `pnpm lint:fix`          | `biome check` / `biome check --write` across the repo             |
| `pnpm storybook`                       | Storybook dev server on :6006 (`packages/react`)                  |
| `pnpm build-storybook`                 | Static Storybook build                                            |
| `pnpm --filter @forge-ui/tokens build` | Rebuild tokens only                                               |

CI (`.github/workflows/ci.yml`) runs `biome ci`, build, typecheck, test and build-storybook. Run the same set before calling a task done.

## Layout

```
packages/
  config/   shared tsconfig presets (base, react-library, node)
  tokens/   DTCG JSON in src/{core,themes}, Style Dictionary build in scripts/build.ts
  react/    @forge-ui/react: theme runtime now, components from milestone 2. Storybook lives here
apps/       (milestone 4+) docs (Next.js), studio (Vite), api (Fastify)
docs/adr/   NNNN-kebab-title.md
```

Planned packages that do not exist yet: `hooks/` (M2), `icons/`. Create them when their milestone starts, not before.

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
  - In TS, reference tokens through `vars` from `@forge-ui/tokens` instead of hand-writing `var(--…)`.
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

## Versions

These differ from the spec, which predates current releases:

- **Storybook 11** (spec says 8). 8.x doesn't support Vite 7/8.
- **TypeScript 6.0**: TS 7 (the native compiler) is out, but tools built on the JS compiler API, like Storybook's `react-docgen-typescript`, still expect 6.x. Revisit once they support 7.
- **Biome** replaces ESLint + Prettier (see STANDARDS.md).

## Open decisions

- Styling solution for components (CSS Modules vs vanilla-extract). Needed before milestone 2's first styled component. Record it as ADR 0003. Both work with the current token output: CSS Modules use the `--forge-*` variables, vanilla-extract uses `vars`.
