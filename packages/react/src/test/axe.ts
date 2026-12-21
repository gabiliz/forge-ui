import axe from 'axe-core';
import { expect } from 'vitest';

/**
 * Runs axe-core against rendered output. Color contrast is skipped because jsdom has no layout
 * or computed colors; contrast is enforced at the token level instead (packages/tokens/test).
 */
export async function expectNoAxeViolations(container: Element = document.body) {
  const { violations } = await axe.run(container, {
    rules: { 'color-contrast': { enabled: false }, region: { enabled: false } },
  });
  expect(violations.map((v) => `${v.id}: ${v.help} (${v.nodes.length})`)).toEqual([]);
}
