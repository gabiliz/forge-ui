# 01 — Forge UI: Design System + Token Studio

> An accessible, headless-first React design system published to npm, with a web-based Token Studio for editing design tokens and releasing new versions.

## Goal

Show platform-level frontend thinking: component API design, accessibility (WAI-ARIA), theming, packaging, versioning, and visual regression testing. Every later portfolio project consumes this library.

## Stack

| Layer              | Choice                                                                    |
| ------------------ | ------------------------------------------------------------------------- |
| Component library  | React 19, TypeScript, Vite (library mode), CSS Modules or vanilla-extract |
| Docs site          | Next.js (App Router) + MDX                                                |
| Playground         | Storybook 8                                                               |
| Tokens             | Style Dictionary → CSS variables + TS constants                           |
| Token Studio (web) | React + Vite                                                              |
| Backend            | Fastify, Prisma, Postgres, GitHub API (Octokit)                           |
| Release            | Changesets + GitHub Actions → npm                                         |
| Testing            | Vitest, Testing Library, axe-core, Playwright visual snapshots            |

## Monorepo layout

```
apps/
  docs/            # Next.js docs site
  studio/          # Token Studio frontend (Vite)
  api/             # Fastify backend for Token Studio
packages/
  tokens/          # Raw tokens (JSON) + Style Dictionary build
  react/           # @forge-ui/react — components
  hooks/           # @forge-ui/hooks — useControllableState, useFocusTrap, etc.
  icons/           # @forge-ui/icons — SVG → React components
  config/
docs/adr/
```

## Frontend scope (advanced)

### Components (headless logic + styled layer)

Build the logic as hooks, then styled components on top.

- **Primitives:** Box, Stack, Text, VisuallyHidden, Portal, Slot (`asChild` pattern)
- **Forms:** Button, TextField, Checkbox, RadioGroup, Switch, Select, **Combobox** (async options, virtualization for 10k items)
- **Overlays:** Dialog, Popover, Tooltip, DropdownMenu (nested submenus), Toast (queue)
- **Data:** Tabs, Accordion, Table (sortable, selectable), Pagination
- **Complex:** **DatePicker / DateRangePicker** (keyboard grid navigation, i18n via `Intl`)

### Requirements

- Each component follows its WAI-ARIA Authoring Practices pattern (document which one).
- Controlled + uncontrolled APIs via `useControllableState`.
- Polymorphic components (`as` prop or `asChild`) with correct TS typing.
- Focus management: focus trap, return focus, roving tabindex.
- Theming: light, dark, high-contrast; theme switching without flash (SSR-safe in Next).
- RTL support.
- Tree-shakeable ESM, `"sideEffects"` set correctly, per-component entry points.
- Bundle size budget enforced in CI (size-limit).

### Token Studio (web app)

- Visual editor for color, spacing, typography, radius, shadow tokens.
- Live preview of real components as tokens change (CSS variables injected at runtime).
- Contrast checker (WCAG AA/AAA) on every color pair; blocks saving failing pairs.
- Diff view between token versions.
- "Release" button → backend opens a PR with the changeset.

## Backend scope (Fastify)

- Auth: GitHub OAuth (only for the studio).
- REST endpoints:
  - `GET/PUT /token-sets/:id` — versioned token sets
  - `GET /token-sets/:id/versions` + `GET /versions/:a/diff/:b`
  - `POST /releases` — creates branch + commit + PR via Octokit, with a Changeset file
- JSON Schema / Zod validation for tokens (fastify-type-provider-zod).
- OpenAPI docs via @fastify/swagger.
- Rate limiting, request logging with pino.

### Data model (Prisma)

- `User(id, githubId, name)`
- `TokenSet(id, name, ownerId)`
- `TokenVersion(id, tokenSetId, json, createdById, createdAt, message)`
- `Release(id, tokenVersionId, prUrl, status)`

## Quality & metrics to capture

- axe: 0 violations across all stories.
- Visual regression snapshots for every component × theme.
- Bundle size per component (table in README).
- Lighthouse score of docs site.

## Milestones (1 milestone ≈ 1 week ≈ 1 LinkedIn post)

1. **Foundations** — monorepo, tokens package with Style Dictionary, theming with CSS variables, Storybook, CI. _Post: "Why design tokens before components."_
2. **Primitives & hooks** — Slot/asChild, polymorphic typing, useControllableState, focus utilities, Button/TextField/Dialog. _Post: typing polymorphic components in TS._
3. **Complex components** — Combobox (virtualized, async), DatePicker with keyboard grid. _Post: building an accessible Combobox._
4. **Docs + publishing** — Next.js docs with MDX and live examples, Changesets, npm publish, size-limit. _Post: shipping a library: tree-shaking & bundle budgets (before/after numbers)._
5. **Token Studio + API** — editor, contrast checker, versions/diff, release-to-PR. _Post: the full architecture (diagram)._

## Stretch goals

- Figma tokens sync (import Tokens Studio JSON).
- Codemods for breaking changes.
- React Native target from the same tokens.

## Definition of done

- Published on npm, docs deployed, studio deployed.
- README follows the shared template with bundle-size and a11y numbers.
- At least 3 ADRs (styling solution, headless architecture, token format).
