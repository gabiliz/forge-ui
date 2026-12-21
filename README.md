# Forge UI

An accessible, headless-first React design system, with a web Token Studio for editing design tokens and shipping new versions.

> 🚧 Work in progress. Milestones 1–4 are built; see [roadmap](#roadmap). The packages are not on npm yet and the docs are not deployed yet.

## Packages

| Package                                    | Description                                                        |
| ------------------------------------------ | ------------------------------------------------------------------ |
| [`@gabiliz/forge-tokens`](packages/tokens) | DTCG design tokens compiled to CSS variables and TypeScript        |
| [`@gabiliz/forge-hooks`](packages/hooks)   | Headless hooks: controllable state, focus trap, inert, scroll lock |
| [`@gabiliz/forge-react`](packages/react)   | React components and the theme runtime                             |

The docs site (Next.js, MDX, live examples) is in [`apps/docs`](apps/docs).

## Bundle size

Minified and gzipped, with every dependency except React. CI fails if an entry goes over its budget (`pnpm size`).

| Import           |     Size |  Budget |
| ---------------- | -------: | ------: |
| `TextField`      |    423 B |   500 B |
| `Button`         |    541 B |   650 B |
| `ThemeProvider`  |    630 B |   700 B |
| `Dialog`         |  2.51 kB |  2.8 kB |
| `Calendar`       |  2.66 kB |    3 kB |
| `Combobox`       | 10.23 kB | 11.2 kB |
| `DatePicker`     | 11.45 kB | 12.5 kB |
| Everything       | 16.97 kB | 18.5 kB |
| Component styles |  2.42 kB |  2.7 kB |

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
pnpm test        # Vitest (includes the WCAG contrast check for every theme)
pnpm typecheck
pnpm lint        # Biome
pnpm test:e2e    # Docs site in Chrome
pnpm size        # Bundle budgets
```

## Accessibility

- Every docs page is checked with axe in the light, dark and high-contrast themes, along with the open Dialog, Combobox and DatePicker popups. CI fails on any violation.
- Storybook runs axe on each story you open and reports violations as errors. This is not part of CI.
- Not done yet: testing with real screen readers, Safari or Firefox. Automated checks do not replace that.

## Architecture decisions

- [0001: Token format and build pipeline](docs/adr/0001-token-format-and-pipeline.md)
- [0002: Runtime theming without a flash](docs/adr/0002-runtime-theming.md)
- [0003: Styling with CSS Modules](docs/adr/0003-styling-with-css-modules.md)
- [0004: In-house virtualization, Floating UI for positioning](docs/adr/0004-virtualization-and-positioning.md)
- [0005: Packaging and publishing](docs/adr/0005-packaging-and-publishing.md)

## Roadmap

1. ✅ **Foundations**: monorepo, tokens with Style Dictionary, CSS-variable theming, Storybook, CI
2. ✅ **Primitives & hooks**: Slot/asChild, polymorphic typing, useControllableState, focus utilities, Button/TextField/Dialog
3. ✅ **Complex components**: Combobox (virtualized, async), DatePicker
4. ✅ **Docs + publishing**: Next.js docs, Changesets, package checks, size budgets. The first npm release is a [manual step](docs/RELEASING.md)
5. Token Studio + API

The full spec is in [docs/SPEC.md](docs/SPEC.md).

## License

[MIT](LICENSE)
