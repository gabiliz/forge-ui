import { expect, type Page, test } from '@playwright/test';

const open = (page: Page, id: string) => page.goto(`/iframe?id=${id}&viewMode=story`);
const animation = (page: Page, selector: string) =>
  page
    .locator(selector)
    .first()
    .evaluate((element) => getComputedStyle(element).animationName);

test.describe('Slider', () => {
  test('takes a press on 24px, shows its focus and works with the keyboard', async ({ page }) => {
    await open(page, 'components-slider--default');
    const slider = page.getByRole('slider', { name: 'Volume' });
    const box = await slider.boundingBox();
    expect(box?.height).toBeGreaterThanOrEqual(24);
    await page.keyboard.press('Tab');
    await expect(slider).toBeFocused();
    await expect(slider).toHaveCSS('outline-style', 'solid');
    await page.keyboard.press('ArrowRight');
    await expect(slider).toHaveValue('41');
    await page.mouse.click((box?.x ?? 0) + (box?.width ?? 0) - 2, (box?.y ?? 0) + 2);
    await expect(slider).toHaveValue('100');
  });

  test('runs from the right in right-to-left text', async ({ page }) => {
    await open(page, 'components-slider--right-to-left');
    const slider = page.getByRole('slider');
    await slider.press('ArrowLeft');
    await expect(slider).toHaveValue('26');
  });

  test('shows the value the browser gives the input', async ({ page }) => {
    await open(page, 'components-slider--default');
    const slider = page.getByRole('slider');
    // What the component computes for these is in its unit tests.
    for (const [value, step, expected] of [
      [13, 5, '15'],
      [99, 3, '99'],
      [100, 3, '99'],
    ] as const) {
      expect(
        await slider.evaluate(
          (input: HTMLInputElement, [next, size]) => {
            input.step = String(size);
            input.value = String(next);
            return input.value;
          },
          [value, step] as const,
        ),
      ).toBe(expected);
    }
  });
});

test('indeterminate Progress and Skeleton do not move under reduced motion', async ({ page }) => {
  await open(page, 'components-progress--indeterminate');
  expect(await animation(page, 'progress')).toMatch(/fade/);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  expect(await animation(page, 'progress')).toMatch(/stripes/);

  await open(page, 'components-skeleton--block');
  expect(await animation(page, '[data-shape]')).toMatch(/pulse/);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  expect(await animation(page, '[data-shape]')).toBe('none');
});
