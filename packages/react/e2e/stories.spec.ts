import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { themes } from '@gabiliz/forge-tokens';
import { expect, test } from '@playwright/test';

interface StoryIndex {
  entries: Record<string, { id: string; type: 'story' | 'docs' }>;
}

// The built Storybook lists its stories, so a new one is covered without touching this file.
const index = readFileSync(join(import.meta.dirname, '../storybook-static/index.json'), 'utf8');
const stories = Object.values((JSON.parse(index) as StoryIndex).entries).filter(
  (entry) => entry.type === 'story',
);

for (const { id } of stories) {
  test(id, async ({ page }) => {
    // Calendars show today.
    await page.clock.setFixedTime('2027-01-15T12:00:00Z');
    // Without `.html`: the static server would redirect and drop the query.
    await page.goto(`/iframe?id=${id}&viewMode=story`);

    // Storybook only reports the end after the play function, where some stories open a popup.
    const phase = () =>
      page.evaluate(
        () =>
          (globalThis as { __STORYBOOK_PREVIEW__?: { currentRender?: { phase?: string } } })
            .__STORYBOOK_PREVIEW__?.currentRender?.phase ?? 'loading',
      );
    await expect.poll(phase, { timeout: 15_000 }).toMatch(/finished|errored/);
    expect(await phase()).toBe('finished');

    for (const theme of themes) {
      // The same thing the theme button of Storybook does, without loading the page again.
      await page.evaluate(async (value) => {
        document.documentElement.setAttribute('data-theme', value);
        await document.fonts.ready;
        // A loop, such as indeterminate progress, never finishes. The screenshot resets it.
        const ending = document
          .getAnimations()
          .filter((animation) => animation.effect?.getTiming().iterations !== Infinity);
        await Promise.all(ending.map((animation) => animation.finished));
      }, theme);

      // Soft, so one run reports every problem of the story.
      await expect.soft(page).toHaveScreenshot(`${id}-${theme}.png`, { fullPage: true });
      const { violations } = await new AxeBuilder({ page })
        // A story is a piece of a page, so the rules about whole pages do not apply.
        .disableRules(['landmark-one-main', 'page-has-heading-one', 'region'])
        .analyze();
      expect
        .soft(
          violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`),
          `axe, ${theme}`,
        )
        .toEqual([]);
    }
  });
}
