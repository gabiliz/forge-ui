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

  // What the component writes, what it announces and what a form would send, against the browser.
  const agrees = async (page: Page, expected: string) => {
    const slider = page.getByRole('slider');
    await expect(slider).toHaveValue(expected);
    await expect(slider).toHaveAttribute('aria-valuetext', `${expected}%`);
    await expect(page.getByText(`${expected}%`, { exact: true })).toBeVisible();
    expect(
      await slider.evaluate((input: HTMLInputElement) => {
        input.name = 'level';
        const form = document.createElement('form');
        input.before(form);
        form.append(input);
        const sent = new FormData(form).get('level');
        form.replaceWith(input);
        return sent;
      }),
    ).toBe(expected);
  };
  const setArgs = (page: Page, updatedArgs: Record<string, unknown>) =>
    page.evaluate((args) => {
      const { __STORYBOOK_ADDONS_CHANNEL__: channel } = globalThis as unknown as {
        __STORYBOOK_ADDONS_CHANNEL__: { emit: (event: string, data: object) => void };
      };
      channel.emit('updateStoryArgs', {
        storyId: 'components-slider--formatted',
        updatedArgs: args,
      });
    }, updatedArgs);

  for (const [args, expected] of [
    ['max:0.3;step:0.1;defaultValue:0.3', '0.3'],
    ['max:0.6;step:0.1;defaultValue:0.6', '0.6'],
    ['max:0.7;step:0.1;defaultValue:0.7', '0.7'],
    ['max:1;step:0.1;defaultValue:0.35', '0.4'],
    ['min:-10;max:10;step:3;defaultValue:100', '8'],
    ['min:0.5;max:2;step:0.4;defaultValue:2', '1.7'],
    ['max:1;step:any;defaultValue:0.256', '0.256'],
    ['min:5;max:1;defaultValue:4', '5'],
  ] as const) {
    test(`text and input agree with ${args}`, async ({ page }) => {
      await open(page, `components-slider--formatted&args=${args}`);
      await agrees(page, expected);
    });
  }

  test('text and input agree while the range changes', async ({ page }) => {
    await open(page, 'components-slider--formatted');
    await agrees(page, '75');
    for (const [args, expected] of [
      [{ max: 20 }, '20'],
      [{ max: 100 }, '75'],
      [{ min: 90 }, '90'],
      [{ min: -100, step: 30 }, '80'],
      [{ min: 0, step: 'any' }, '75'],
      [{ step: 1, max: 50 }, '50'],
    ] as const) {
      await setArgs(page, args);
      await agrees(page, expected);
    }
    await page.getByRole('slider').press('ArrowLeft');
    await agrees(page, '49');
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

test('indeterminate Progress takes system colors between its stripes', async ({ page }) => {
  await open(page, 'components-progress--indeterminate');
  await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
  await page.emulateMedia({ forcedColors: 'active' });
  // The forced palette here is light: its Canvas is white.
  await expect(page.locator('progress')).toHaveCSS('background-color', 'rgb(255, 255, 255)');
});

for (const fieldSizing of ['content', 'fixed']) {
  test(`rows is the least height of an autoGrow Textarea (field-sizing: ${fieldSizing})`, async ({
    page,
  }) => {
    await open(page, 'components-textarea--default&args=rows:10');
    const textarea = page.getByRole('textbox');
    const height = async () => (await textarea.boundingBox())?.height ?? 0;
    const plain = await height();
    await open(page, 'components-textarea--default&args=rows:10;autoGrow:!true');
    // `fixed` is what a browser without field-sizing does.
    await page.addStyleTag({ content: `textarea { field-sizing: ${fieldSizing} !important }` });
    await expect.poll(height).toBeCloseTo(plain, 0);
    await textarea.fill('a\n'.repeat(20));
    if (fieldSizing === 'content') await expect.poll(height).toBeGreaterThan(plain + 100);
    else await expect.poll(height).toBeCloseTo(plain, 0);
  });
}
