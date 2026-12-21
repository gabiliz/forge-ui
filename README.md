# Forge UI

An accessible, headless-first React design system, with a web Token Studio for editing design tokens and shipping new versions.

> 🚧 Work in progress. Milestones 1–3 are done; see [roadmap](#roadmap).

## Packages

| Package                               | Description                                                        |
| ------------------------------------- | ------------------------------------------------------------------ |
| [`@forge-ui/tokens`](packages/tokens) | DTCG design tokens compiled to CSS variables and TypeScript        |
| [`@forge-ui/hooks`](packages/hooks)   | Headless hooks: controllable state, focus trap, inert, scroll lock |
| [`@forge-ui/react`](packages/react)   | React components and the theme runtime                             |

## Getting started

```bash
pnpm i
pnpm build
pnpm storybook   # http://localhost:6006
```

### Theming

```tsx
import '@forge-ui/react/styles.css';
import { ThemeProvider, getThemeScript, useTheme } from '@forge-ui/react';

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
```

## Architecture decisions

- [0001: Token format and build pipeline](docs/adr/0001-token-format-and-pipeline.md)
- [0002: Runtime theming without a flash](docs/adr/0002-runtime-theming.md)
- [0003: Styling with CSS Modules](docs/adr/0003-styling-with-css-modules.md)
- [0004: In-house virtualization, Floating UI for positioning](docs/adr/0004-virtualization-and-positioning.md)

## Roadmap

1. ✅ **Foundations**: monorepo, tokens with Style Dictionary, CSS-variable theming, Storybook, CI
2. ✅ **Primitives & hooks**: Slot/asChild, polymorphic typing, useControllableState, focus utilities, Button/TextField/Dialog
3. ✅ **Complex components**: Combobox (virtualized, async), DatePicker
4. Docs + publishing: Next.js docs, Changesets, npm, size-limit
5. Token Studio + API

The full spec is in [docs/SPEC.md](docs/SPEC.md).
