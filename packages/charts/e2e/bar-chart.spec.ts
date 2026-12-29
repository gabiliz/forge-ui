import { expect, type Locator, type Page, test } from '@playwright/test';

const open = async (page: Page, story: string) => {
  await page.goto(`/iframe?id=charts-barchart--${story}&viewMode=story`);
  await expect(page.getByRole('figure')).toBeVisible();
};
const plot = (page: Page) => page.getByRole('application');
const tooltip = (page: Page) => page.locator('[data-forge-chart-tooltip]');
const point = (page: Page) => plot(page).getByRole('img');
/** The bars of a series, in the order of the categories. */
const bars = (page: Page, series: number) =>
  plot(page).locator('defs + g ~ g, defs + g').nth(series).locator('rect');
const boxOf = async (locator: Locator) => {
  const box = await locator.boundingBox();
  if (!box) throw new Error('Not visible.');
  return box;
};
const middle = ({ x, width }: { x: number; width: number }) => x + width / 2;

const expectOver = async (ring: Locator, bar: Locator) => {
  const [a, b] = [await boxOf(ring), await boxOf(bar)];
  for (const side of ['x', 'y', 'width', 'height'] as const) {
    expect(Math.abs(a[side] - b[side]), side).toBeLessThan(1);
  }
};

test('the focus goes over the bar, and both marks are visible without color', async ({ page }) => {
  await open(page, 'grouped');
  await page.keyboard.press('Tab');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowDown');
  await expect(point(page)).toBeFocused();
  await expect(point(page)).toHaveAccessibleName('Q2, Stores, $166,300, 2 of 4');
  await expect(point(page)).toHaveCSS('outline-style', 'solid');
  await expectOver(point(page), bars(page, 1).nth(1));
  await expect(plot(page).locator('[data-active]')).toBeVisible();

  await page.keyboard.press('Escape');
  await expect(tooltip(page)).toHaveCount(0);
  await expect(point(page)).toBeFocused();
});

test('in a stack, the up arrow and the pointer go to the segment they point at', async ({
  page,
}) => {
  await open(page, 'stacked');
  await page.keyboard.press('Tab');
  await expect(point(page)).toHaveAccessibleName('Q1, Online, $139,100, total $359,800, 1 of 4');
  const first = await boxOf(point(page));
  await page.keyboard.press('ArrowUp');
  await expect(point(page)).toHaveAccessibleName(/^Q1, Stores/);
  const second = await boxOf(point(page));
  // A gap of two pixels separates the segments.
  expect(first.y - (second.y + second.height)).toBeCloseTo(2, 0);
  await expectOver(point(page), bars(page, 1).nth(0));

  const target = await boxOf(bars(page, 2).nth(3));
  await page.mouse.move(middle(target), target.y + target.height / 2);
  await expect(tooltip(page).locator('[data-active]')).toHaveText('Partners$101,600');
  await expect(tooltip(page)).toContainText('Total$535,100');
});

test('from right to left, the first category and the first series are on the right', async ({
  page,
}) => {
  await open(page, 'right-to-left');
  await page.keyboard.press('Tab');
  await expectOver(point(page), bars(page, 0).nth(0));
  const [online, store] = [await boxOf(bars(page, 0).nth(0)), await boxOf(bars(page, 1).nth(0))];
  expect(online.x).toBeGreaterThan(store.x);
  await page.mouse.move(middle(store), store.y + 10);
  await expect(tooltip(page).locator('[data-active]')).toContainText('المتاجر');
});

test('many categories stay apart, and can all be reached', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await open(page, 'many-categories');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  const [a, b] = [await boxOf(bars(page, 0).nth(0)), await boxOf(bars(page, 1).nth(0))];
  expect(a.width).toBeGreaterThan(1);
  expect(a.x + a.width).toBeLessThan(b.x);
  await page.keyboard.press('Tab');
  await page.keyboard.press('End');
  await expect(point(page)).toHaveAccessibleName('Day 60, New, 38, 60 of 60');
});

test.describe('forced colors', () => {
  test.use({ contextOptions: { forcedColors: 'active', reducedMotion: 'reduce' } });

  for (const story of ['stacked-more-than-six-series', 'grouped']) {
    test(`the patterns tell the series apart (${story})`, async ({ page }) => {
      await open(page, story);
      await expect(page).toHaveScreenshot(`forced-colors-bars-${story}.png`, { fullPage: true });
    });
  }

  test('the outline of the active bar is visible on a solid bar', async ({ page }) => {
    await open(page, 'grouped');
    const target = await boxOf(bars(page, 0).nth(3));
    await page.mouse.move(middle(target), target.y + target.height / 2);
    await expect(tooltip(page).locator('[data-active]')).toContainText('Online');
    const stroke = await plot(page)
      .locator('rect[data-active]')
      .evaluate((element) => getComputedStyle(element).stroke);
    const fill = await plot(page)
      .locator('pattern > rect')
      .first()
      .evaluate((element) => getComputedStyle(element).fill);
    expect(stroke).not.toBe(fill);
  });
});
