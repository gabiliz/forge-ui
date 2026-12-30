# CLAUDE.md

Forge UI is an accessible, headless-first React design system (`@gabiliz/forge-*` on npm), plus a web Token Studio for giving a project its own look.

`docs/SPEC.md` has the scope and `docs/STANDARDS.md` the cross-project standards. Both predate the code: where they disagree with the repo or this file (package names, Storybook 8), the repo wins. `docs/adr/` explains the decisions behind most rules below.

## Working here

- Write everything in the repo in English (code, comments, commits, docs), even when the conversation is in another language, because this is a public portfolio project.
- While working, run the tests for the package you changed: `pnpm turbo run test --filter=<package>`. Turbo builds first, which matters because some tests read `dist/`.
- Before calling a task done, run `pnpm lint`, `pnpm typecheck` and `pnpm test` once. Add `pnpm check:package` and `pnpm size` if a published package changed, and `pnpm test:e2e` if the docs or the Studio changed. CI runs everything, so don't re-run what already passed.
- For a risky change, such as a migration, auth or a release, check as much as you need to.
- API tests, `test:e2e` and `test:stories` need Docker. If it isn't running, say which checks you skipped.
- Do what was asked. If you notice other work worth doing, list it at the end and leave it alone.
- Judge review comments and other agents' objections on their merits. They can be wrong.
- `pnpm dev:studio` starts the Studio (:5173), the API (:4000), Postgres and a fake GitHub.
- Write an ADR for a decision a future reader would question (Status / Date / Context / Decision / Consequences).

## Tokens and theming (ADR 0001, 0002)

- Semantic colors in `packages/tokens/src/themes` reference primitives from `core/`, and components use only semantic colors. A raw value or palette color would not follow the theme.
- In TS, use `vars` from `@gabiliz/forge-tokens` instead of writing `var(--…)` by hand, so a renamed token fails the typecheck.
- If the contrast test fails, fix the token and not the threshold: the threshold is the WCAG requirement.
- `getThemeScript` is serialized with `toString()`, so the function can't reference anything outside itself.

## Components (ADR 0003, 0004)

- Headless logic goes in hooks, with the styled layer on top. Support controlled and uncontrolled use through `useControllableState`.
- Follow a WAI-ARIA APG pattern and name it in the component's docs. Every component gets stories and a test that calls `expectNoAxeViolations`. CI runs axe and compares a snapshot of every story in every theme (`pnpm test:stories`, ADR 0007), so stories must render the same every time. If a visual change is intended, update the images with `pnpm test:stories -- --update-snapshots=changed`.
- CSS rules go inside `@layer forge.components`, so consumers can override them without specificity hacks. When a value has no token, add one.
- Use logical properties (`padding-inline`), because RTL has no separate styles. Map variants and state to `data-*` and ARIA attributes, which consumers can also target.
- Position popups with `useAnchoredPosition` and render them inline. In a Portal they would become `inert` when opened from a Dialog.
- Long lists use `useVirtualList`, which needs a fixed item height and a scroll container without vertical padding. Options need `aria-setsize` and `aria-posinset`, because only the visible ones are in the DOM.
- Dates are `CalendarDate` (month 1-12). Do the math with `date-utils.ts`, because `Date` arithmetic shifts days across time zones. Locale-dependent text comes from `Intl`.
- Don't read the date, locale or time zone during server render, because it breaks hydration. Use `use-environment.ts`.

## Published packages (ADR 0005)

- Relative imports in `packages/{hooks,react}/src` need explicit `.js` extensions, or consumers on NodeNext lose the types.
- Guard dev warnings with `process.env.NODE_ENV`. Vite strips `import.meta.env.DEV` from the published build.
- A new public component needs an export in `src/index.ts`, an entry in `vite.config.ts`, an `exports` subpath in `package.json`, a budget in `.size-limit.json`, a docs page and an example.
- Changes to published packages need a changeset (`pnpm changeset`). Leave publishing to me: the first release is manual and later ones run in GitHub Actions (`docs/RELEASING.md`).

## Token Studio (ADR 0006, 0012)

- `packages/shared`, `apps/api` and the token scripts run on Node's type stripping: imports end in `.ts`, and enums, namespaces and parameter properties don't work.
- Token rules go in `packages/shared`, so the Studio, the API and CI agree on what is valid. The API re-checks everything, because the Studio's checks can be bypassed.
- Someone else's resource answers 404, so the API doesn't reveal that it exists.
- GitHub calls use the signed-in user's token. The API only reads from the repository. Keep the token out of responses and logs.
- Don't add a test-only sign-in: it could be left on in production. Extend `apps/api/scripts/fake-github.ts` when the API uses a new GitHub endpoint.
- After changing `schema.prisma`, add a migration (`pnpm --filter @gabiliz/forge-api exec prisma migrate dev`), because the tests run the real ones.
- Style the preview through the DOM (`style={…}`). The content security policy blocks inline `<style>` and `<script>`.

## Held-back versions

- TypeScript stays on 6.x: Storybook's `react-docgen-typescript` needs the JS compiler API, which TS 7 doesn't have.
- Prisma stays on 7.x: the CLI's `latest` tag is an 8.0 release candidate.
