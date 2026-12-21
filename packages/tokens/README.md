# @gabiliz/forge-tokens

The design tokens of [Forge UI](https://github.com/gabiliz/forge-ui), with light, dark and high-contrast themes.

```bash
npm install @gabiliz/forge-tokens
```

```css
@import "@gabiliz/forge-tokens/css";

.card {
  background: var(--forge-color-bg-surface);
}
```

```ts
import { vars } from '@gabiliz/forge-tokens';

vars.color.bg.surface; // 'var(--forge-color-bg-surface)'
```
