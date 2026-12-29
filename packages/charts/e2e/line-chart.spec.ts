import { expect, type Page, test } from '@playwright/test';

// jsdom has no layout, and does not say what really takes the focus.

const open = async (page: Page, story: string) => {
  await page.goto(`/iframe?id=charts-linechart--${story}&viewMode=story`);
  await expect(page.getByRole('figure')).toBeVisible();
};
const plot = (page: Page) => page.getByRole('application');
const tooltip = (page: Page) => page.locator('[data-forge-chart-tooltip]');
const point = (page: Page, name: string | RegExp) => plot(page).getByRole('img', { name });

const boxOf = async (page: Page, selector: ReturnType<typeof plot>) => {
  const box = await selector.boundingBox();
  if (!box) throw new Error(`Not visible: ${page.url()}`);
  return box;
};

test('the arrow keys move the focus, and the point is marked', async ({ page }) => {
  const messages: string[] = [];
  page.on('console', (message) => messages.push(message.text()));
  await open(page, 'multiple-series');

  await page.keyboard.press('Tab');
  await expect(point(page, 'Jan 1, 2026, Online, $42,100, 1 of 12')).toBeFocused();
  await expect(tooltip(page)).toContainText('Jan 1, 2026');

  await page.keyboard.press('ArrowRight');
  const february = point(page, 'Feb 1, 2026, Online, $45,800, 2 of 12');
  await expect(february).toBeFocused();
  await expect(february).toHaveCSS('outline-style', 'solid');

  await page.keyboard.press('ArrowDown');
  await expect(point(page, 'Feb 1, 2026, Stores, $58,900, 2 of 12')).toBeFocused();
  await page.keyboard.press('End');
  const december = point(page, 'Dec 1, 2026, Stores, $59,600, 12 of 12');
  await expect(december).toBeFocused();

  // The ring is around the marker of the point: 59,600 on an axis from 0 to 100,000.
  const [ring, area] = [await boxOf(page, december), await boxOf(page, plot(page))];
  expect(ring.x + ring.width / 2).toBeCloseTo(area.x + area.width, 0);
  expect(ring.y + ring.height / 2).toBeCloseTo(area.y + area.height * (1 - 0.596), 0);

  await page.keyboard.press('Home');
  await expect(point(page, /^Jan 1, 2026, Stores/)).toBeFocused();
  // Chrome reports an element that gets `aria-hidden` while it has the focus.
  expect(messages.filter((message) => message.includes('aria-hidden'))).toEqual([]);
});

test('Escape hides the tooltip and keeps the focus on the point', async ({ page }) => {
  await open(page, 'multiple-series');
  await page.keyboard.press('Tab');
  await page.keyboard.press('ArrowRight');
  await expect(tooltip(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(tooltip(page)).toHaveCount(0);
  const focused = point(page, /^Feb 1, 2026/);
  await expect(focused).toBeFocused();
  await expect(focused).toHaveCSS('outline-style', 'solid');
  await page.keyboard.press('ArrowRight');
  await expect(tooltip(page)).toContainText('Mar 1, 2026');
});

test('the plot is one tab stop', async ({ page }) => {
  await open(page, 'multiple-series');
  await page.keyboard.press('Tab');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Tab');
  const button = page.getByRole('button', { name: 'Data table' });
  await expect(button).toBeFocused();
  await expect(tooltip(page)).toHaveCount(0);

  await page.keyboard.press('Enter');
  const table = page.getByRole('table', { name: 'Revenue by channel' });
  await expect(table.getByRole('row')).toHaveCount(13);
  // Twelve rows do not fit, so the keyboard can scroll them.
  await page.keyboard.press('Tab');
  await expect(page.getByRole('region', { name: 'Revenue by channel' })).toBeFocused();

  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Shift+Tab');
  await expect(point(page, /^Feb 1, 2026/)).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(plot(page).locator(':focus')).toHaveCount(0);
});

test('from right to left, the arrow keys go where they point', async ({ page }) => {
  await open(page, 'right-to-left');
  await page.keyboard.press('Tab');
  const first = await boxOf(page, plot(page).getByRole('img'));
  await page.keyboard.press('ArrowLeft');
  await expect(plot(page).getByRole('img')).toHaveAccessibleName(/2 of 12$/);
  const second = await boxOf(page, plot(page).getByRole('img'));
  expect(second.x).toBeLessThan(first.x);

  // The pointer agrees with the keyboard, and so do the lines.
  const area = await boxOf(page, plot(page));
  await page.mouse.move(area.x + 2, area.y + 5);
  const marker = plot(page).locator('path[data-active]');
  // December, between invisible direction marks.
  await expect(tooltip(page)).toContainText('١٢');
  expect((await boxOf(page, marker)).x).toBeLessThan(area.x + 2);
});

test('the pointer can reach the tooltip', async ({ page }) => {
  await open(page, 'multiple-series');
  const area = await boxOf(page, plot(page));
  const x = area.x + area.width * 0.4;
  await page.mouse.move(x, area.y + area.height / 2);
  await expect(tooltip(page)).toContainText('May 1, 2026');

  // Straight to it, slowly, on whichever side it is.
  const box = await boxOf(page, tooltip(page));
  const above = box.y < area.y;
  await page.mouse.move(x, above ? box.y + box.height - 5 : box.y + 5, { steps: 20 });
  await page.waitForTimeout(300);
  await expect(tooltip(page)).toContainText('May 1, 2026');

  await page.keyboard.press('Escape');
  await expect(tooltip(page)).toHaveCount(0);

  await page.mouse.move(area.x + area.width - 3, area.y + 20);
  await expect(tooltip(page)).toContainText('Dec 1, 2026');
  // It stays inside the window.
  const last = await boxOf(page, tooltip(page));
  expect(last.x + last.width).toBeLessThanOrEqual(640);
  await page.mouse.move(2, 2);
  await expect(tooltip(page)).toHaveCount(0);
});

test.describe('touch', () => {
  test.use({ hasTouch: true });

  test('a tap shows the tooltip until another tap outside', async ({ page }) => {
    await open(page, 'multiple-series');
    const area = await boxOf(page, plot(page));
    await page.touchscreen.tap(area.x + area.width - 5, area.y + area.height / 2);
    await expect(tooltip(page)).toContainText('Dec 1, 2026');
    await page.waitForTimeout(300);
    await expect(tooltip(page)).toBeVisible();
    await page.touchscreen.tap(20, 20);
    await expect(tooltip(page)).toHaveCount(0);
  });
});

test('the size does not depend on JavaScript', async ({ page }) => {
  await open(page, 'multiple-series');
  // What a server sends: markup made without knowing the width.
  await page.evaluate(() => {
    const live = document.querySelector('figure') as HTMLElement;
    live.parentElement?.append(live.cloneNode(true));
  });
  for (const width of [640, 320]) {
    await page.setViewportSize({ width, height: 900 });
    const sizes = await page.getByRole('figure').evaluateAll((figures) =>
      figures.map((figure) =>
        [figure, figure.querySelector('[role="application"]')].map((element) => {
          const box = element?.getBoundingClientRect();
          return [box?.width, box?.height];
        }),
      ),
    );
    expect(sizes[1]).toEqual(sizes[0]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  }
});

test.describe('forced colors', () => {
  test.use({ contextOptions: { forcedColors: 'active', reducedMotion: 'reduce' } });

  test('the lines differ by dash and by marker', async ({ page }) => {
    await open(page, 'six-series');
    const lines = plot(page).locator('svg[viewBox="0 0 100 100"] path');
    const styles = await lines.evaluateAll((paths) =>
      paths.map((path) => {
        const { stroke, strokeDasharray } = getComputedStyle(path);
        return { stroke, strokeDasharray };
      }),
    );
    expect(new Set(styles.map(({ stroke }) => stroke)).size).toBe(1);
    expect(new Set(styles.map(({ strokeDasharray }) => strokeDasharray)).size).toBe(6);
    await expect(page).toHaveScreenshot('forced-colors.png', { fullPage: true });
  });
});
