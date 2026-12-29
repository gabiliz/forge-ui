import { expect, type Page, test } from '@playwright/test';

// jsdom has no `inert`, does not take the focus from a disabled button and does not move it natively.

const open = async (page: Page, id: string) => {
  await page.goto(`/iframe?id=${id}&viewMode=story`);
};
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const disableFocused = (page: Page) =>
  page.evaluate(() => (document.activeElement as HTMLButtonElement).toggleAttribute('disabled'));

test('Tab leaves a radio group at the end of a popover', async ({ page }) => {
  await open(page, 'components-popover--with-radio-group');
  const name = page.getByRole('textbox', { name: 'File name' });
  await expect(name).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('radio', { name: 'CSV' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(name).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(page.getByRole('radio', { name: 'CSV' })).toBeFocused();
});

test.describe('a toast over a dialog', () => {
  test.beforeEach(async ({ page }) => {
    await open(page, 'components-toast--over-dialog');
    await expect(button(page, 'Undo')).toBeVisible();
    await expect(button(page, 'Archive')).toBeFocused();
  });

  test('is in the Tab cycle in both directions', async ({ page }) => {
    const cycle = ['Archive', 'Close', 'Undo', 'Dismiss'];
    for (const name of [...cycle.slice(1), ...cycle]) {
      await page.keyboard.press('Tab');
      await expect(button(page, name)).toBeFocused();
    }
    for (const name of ['Undo', 'Close', 'Archive', 'Dismiss']) {
      await page.keyboard.press('Shift+Tab');
      await expect(button(page, name)).toBeFocused();
    }
  });

  for (const name of ['Undo', 'Dismiss']) {
    test(`returns focus to the dialog after ${name}`, async ({ page }) => {
      await page.keyboard.press('Shift+Tab');
      if (name === 'Undo') await page.keyboard.press('Shift+Tab');
      await expect(button(page, name)).toBeFocused();
      await page.keyboard.press('Enter');
      await expect(button(page, 'Undo')).toHaveCount(0);
      await expect(
        page.getByText(name === 'Undo' ? 'In the inbox.' : 'In the archive.'),
      ).toBeVisible();
      await expect(button(page, 'Archive')).toBeFocused();
      await page.keyboard.press('Escape');
      await expect(page.getByRole('dialog')).toHaveCount(0);
    });
  }
});

test.describe('when the focused button is disabled', () => {
  test('Escape still closes the dialog', async ({ page }) => {
    await open(page, 'components-dialog--open');
    await button(page, 'Save').focus();
    await disableFocused(page);
    await expect(page.getByRole('dialog')).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(button(page, 'Edit profile')).toBeFocused();
  });

  test('Escape still closes the popover', async ({ page }) => {
    await open(page, 'components-popover--open');
    await button(page, 'Send invite').focus();
    await disableFocused(page);
    await expect(page.getByRole('dialog')).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(button(page, 'Share')).toBeFocused();
  });
});

test('the month buttons keep the focus at the last month', async ({ page }) => {
  await page.clock.setFixedTime('2027-01-15T12:00:00Z');
  await open(page, 'components-calendar--min-max-and-unavailable');
  const next = button(page, 'Next month');
  await next.focus();
  // max is March 1.
  for (let i = 0; i < 3; i++) await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'March 2027' })).toBeVisible();
  // The browser takes the focus from a disabled button in the next frame.
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => setTimeout(done))));
  await expect(next).toBeFocused();
});

test('the date popup stays inside a short window, and its last button can be reached', async ({
  page,
}) => {
  await page.setViewportSize({ width: 640, height: 400 });
  await open(page, 'components-datepicker--open');
  const popup = page.getByRole('dialog', { name: 'Choose date' });
  await expect(popup.locator(':focus')).toBeVisible();
  const box = await popup.boundingBox();
  if (!box) throw new Error('Not visible.');
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.y + box.height).toBeLessThanOrEqual(400);
  // The vertical scroll does not make it scroll sideways too.
  expect(await popup.evaluate((e) => e.scrollWidth - e.clientWidth)).toBe(0);

  await page.keyboard.press('Tab');
  await expect(button(page, 'Clear')).toBeFocused();
  await expect(button(page, 'Clear')).toBeInViewport({ ratio: 1 });
  await page.keyboard.press('Enter');
  await expect(popup).toHaveCount(0);
  await expect(button(page, 'Due date Select a date')).toBeFocused();
});

test('required fields stop the form one by one and take the focus', async ({ page }) => {
  await open(page, 'components-datepicker--required-in-form');
  const form = page.getByRole('form', { name: 'Trip' });
  await form.evaluate((element) => {
    element.addEventListener('submit', () => element.setAttribute('data-submitted', ''));
  });
  const trigger = {
    class: page.getByRole('combobox', { name: 'Class' }),
    departure: button(page, 'Departure Select a date'),
    hotel: button(page, 'Hotel Select dates'),
  };

  await button(page, 'Search').click();
  await expect(trigger.class).toBeFocused();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');

  await button(page, 'Search').click();
  await expect(trigger.departure).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Enter');

  await button(page, 'Search').click();
  await expect(trigger.hotel).toBeFocused();
  await expect(form).not.toHaveAttribute('data-submitted');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');

  await button(page, 'Search').click();
  await expect(form).toHaveAttribute('data-submitted');
  const names = await form.evaluate((element) => [
    ...new FormData(element as HTMLFormElement).keys(),
  ]);
  expect(names).toEqual(['class', 'departure', 'from', 'to']);
});
