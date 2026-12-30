# Forge UI

An accessible, headless-first React design system, with a web Token Studio for editing design tokens and shipping new versions.

**Documentation and live examples: [forge.gabiliz.dev](https://forge.gabiliz.dev)**

**Token Studio: [studio.gabiliz.dev](https://studio.gabiliz.dev)**

```bash
npm install @gabiliz/forge-react
```

```tsx
import '@gabiliz/forge-react/styles.css';
import { Button } from '@gabiliz/forge-react';

export const Save = () => <Button>Save</Button>;
```

It needs React 19. The packages are at 0.x, so a minor version can still change the API.

## Packages

| Package                                    | Description                                                        |
| ------------------------------------------ | ------------------------------------------------------------------ |
| [`@gabiliz/forge-tokens`](packages/tokens) | DTCG design tokens compiled to CSS variables and TypeScript        |
| [`@gabiliz/forge-hooks`](packages/hooks)   | Headless hooks: controllable state, focus trap, inert, scroll lock |
| [`@gabiliz/forge-react`](packages/react)   | React components and the theme runtime                             |
| [`@gabiliz/forge-charts`](packages/charts) | Line chart, bar chart and sparkline. **Not on npm yet**            |

| App                          | Description                                                         |
| ---------------------------- | ------------------------------------------------------------------- |
| [`apps/docs`](apps/docs)     | [Docs site](https://forge.gabiliz.dev): Next.js, MDX, live examples |
| [`apps/studio`](apps/studio) | [Token Studio](https://studio.gabiliz.dev): edit, preview, compare  |
| [`apps/api`](apps/api)       | API for the Studio: Fastify, Prisma, Postgres                       |

## Token Studio

Edit the design tokens in the browser and release them as a pull request. It runs at [studio.gabiliz.dev](https://studio.gabiliz.dev), where you sign in with GitHub.

To give a project its own look, use "Project style": main color, corners, font, spacing and text size, one choice each. The main color generates a palette with shades that pass the contrast checks in every theme. "Use in a project" then gives you a stylesheet for that one app, without a release.

- The published components update as you type, in the light, dark and high-contrast themes.
- 63 color pairs are checked against WCAG. A failing pair blocks saving, in the browser and in the API.
- Every save is a version, and any two versions can be compared.
- Releasing opens a pull request from your GitHub account, with the changed token files and a changeset.

Run it locally with only Docker. No GitHub setup is needed, because development uses a stand-in for GitHub:

```bash
pnpm i
pnpm dev:studio   # starts Postgres, then http://localhost:5173
```

How it fits together: [docs/architecture.md](docs/architecture.md). Running it with the real GitHub, and hosting it: [docs/token-studio.md](docs/token-studio.md).

## Bundle size

Minified and gzipped, with every dependency except React. CI fails if an entry goes over its budget (`pnpm size`).

| Import           |     Size |  Budget |
| ---------------- | -------: | ------: |
| `Badge`          |    144 B |   200 B |
| `Card`           |    166 B |   220 B |
| `Stack`          |    208 B |   250 B |
| `Skeleton`       |    236 B |   290 B |
| `Progress`       |    271 B |   330 B |
| `TextField`      |    484 B |   530 B |
| `Switch`         |    545 B |   600 B |
| `Textarea`       |    578 B |   600 B |
| `Button`         |    621 B |   650 B |
| `ThemeProvider`  |    630 B |   700 B |
| `Checkbox`       |    716 B |   800 B |
| `Alert`          |    763 B |   850 B |
| `Accordion`      |    854 B |   950 B |
| `Pagination`     |    938 B |  1.1 kB |
| `Slider`         |  1.12 kB | 1.18 kB |
| `Tabs`           |  1.13 kB |  1.3 kB |
| `RadioGroup`     |  1.15 kB |  1.3 kB |
| `Table`          |  1.88 kB |  2.1 kB |
| `Toast`          |  2.45 kB |  2.5 kB |
| `Calendar`       |  3.19 kB |  3.3 kB |
| `Dialog`         |   3.5 kB |  3.6 kB |
| `Tooltip`        |  9.04 kB |  9.1 kB |
| `Select`         | 10.03 kB | 10.6 kB |
| `Popover`        | 10.46 kB | 10.5 kB |
| `Combobox`       | 10.51 kB | 11.2 kB |
| `DropdownMenu`   | 10.64 kB | 11.3 kB |
| `DatePicker`     | 13.02 kB | 13.1 kB |
| Everything       | 28.73 kB | 29.2 kB |
| Component styles |  6.08 kB |  6.2 kB |

The charts are a separate package, so an app without them does not pay for them. It is not on npm yet.

| Import from `@gabiliz/forge-charts` |     Size |  Budget |
| ----------------------------------- | -------: | ------: |
| `Sparkline`                         |   2.7 kB |  2.8 kB |
| `LineChart`                         | 20.16 kB | 20.6 kB |
| `BarChart`                          | 20.65 kB | 21.1 kB |
| Everything                          | 22.07 kB | 22.5 kB |
| Chart styles                        |  2.25 kB |  2.3 kB |

## Development

```bash
pnpm i
pnpm build
pnpm storybook   # http://localhost:6006
pnpm --filter @gabiliz/forge-docs dev   # http://localhost:3000
```

### Theming

```tsx
import '@gabiliz/forge-react/styles.css';
import { ThemeProvider, getThemeScript, useTheme } from '@gabiliz/forge-react';

// In <head>, before paint (Next.js layout, index.html, …):
<script dangerouslySetInnerHTML={{ __html: getThemeScript() }} />

// At the root:
<ThemeProvider defaultTheme="system">
  <App />
</ThemeProvider>

// Anywhere:
const { theme, resolvedTheme, setTheme } = useTheme(); // 'system' | 'light' | 'dark' | 'high-contrast'
```

## Testing

```bash
pnpm test        # Vitest (WCAG contrast in every theme; API tests on a real Postgres, needs Docker)
pnpm typecheck
pnpm lint        # Biome
pnpm test:e2e    # Docs and Token Studio in Chrome (needs Docker)
pnpm test:stories # Snapshots and axe on every story (needs Docker)
pnpm lighthouse  # Lighthouse scores of the docs
pnpm size        # Bundle budgets
```

## Accessibility

- Every docs page is checked with axe in the light, dark and high-contrast themes, along with the open popups, such as Dialog, Select and DropdownMenu. The screens and dialogs of Token Studio get the same check. CI fails on any violation.
- Every story is checked with axe in the three themes, with 0 violations. The same run compares 468 snapshots, one per story and theme.
- Lighthouse gives the docs 100 in accessibility, best practices, SEO and performance (median of 3 runs on 4 pages, with a simulated phone and slow 4G). CI fails below 100, or below 90 in performance.
- Not done yet: testing with real screen readers, Safari or Firefox. Automated checks do not replace that.

## Architecture decisions

- [0001: Token format and build pipeline](docs/adr/0001-token-format-and-pipeline.md)
- [0002: Runtime theming without a flash](docs/adr/0002-runtime-theming.md)
- [0003: Styling with CSS Modules](docs/adr/0003-styling-with-css-modules.md)
- [0004: In-house virtualization, Floating UI for positioning](docs/adr/0004-virtualization-and-positioning.md)
- [0005: Packaging and publishing](docs/adr/0005-packaging-and-publishing.md)
- [0006: Token Studio architecture](docs/adr/0006-token-studio.md)
- [0007: Visual and accessibility tests on the stories](docs/adr/0007-visual-and-accessibility-tests.md)
- [0008: Brand color and themes per project](docs/adr/0008-brand-color.md)
- [0009: Motion tokens](docs/adr/0009-motion-tokens.md)
- [0010: Charts](docs/adr/0010-charts.md)

## Roadmap

1. ✅ **Foundations**: monorepo, tokens with Style Dictionary, CSS-variable theming, Storybook, CI
2. ✅ **Primitives & hooks**: Slot/asChild, polymorphic typing, useControllableState, focus utilities, Button/TextField/Dialog
3. ✅ **Complex components**: Combobox (virtualized, async), DatePicker, DropdownMenu (nested), Table, Toast and the rest of the [component list](https://forge.gabiliz.dev)
4. ✅ **Docs + publishing**: Next.js docs, Changesets, package checks, size budgets. [How a release works](docs/RELEASING.md)
5. ✅ **Token Studio + API**: editor with live preview, contrast checks, versions and diff, release to pull request

The full spec is in [docs/SPEC.md](docs/SPEC.md).

## License

[MIT](LICENSE)
