import { expect, type Locator, type Page, test } from '@playwright/test';

// jsdom has no transitions. Here they last minutes, and each test moves them on by itself, so nothing
// depends on how fast the machine is.
test.use({ contextOptions: { reducedMotion: 'no-preference' } });

const open = async (page: Page, id: string) => {
  await page.addInitScript(() => {
    const slow = () => {
      for (const name of ['popup', 'dialog', 'toast']) {
        for (const phase of ['enter', 'exit']) {
          document.documentElement.style.setProperty(
            `--forge-motion-duration-${name}-${phase}`,
            '600s',
          );
        }
      }
      document.documentElement.style.setProperty('--forge-motion-duration-move', '600s');
    };
    document.addEventListener('DOMContentLoaded', slow);
  });
  await page.goto(`/iframe?id=${id}&viewMode=story`);
};
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });

/** Ends every animation, as if the time had passed. */
const finish = (page: Page) =>
  page.evaluate(async () => {
    for (const animation of document.getAnimations()) animation.finish();
    await new Promise(requestAnimationFrame);
  });
/** Moves every animation to a part of its duration. */
const seek = (page: Page, progress: number) =>
  page.evaluate((value) => {
    for (const animation of document.getAnimations()) {
      const { delay = 0, duration } = animation.effect?.getTiming() ?? {};
      animation.currentTime = delay + Number(duration) * value;
    }
  }, progress);
const css = (locator: Locator, property: string) =>
  locator.evaluate((element, name) => getComputedStyle(element).getPropertyValue(name), property);
const opacity = async (locator: Locator) => Number(await css(locator, 'opacity'));

const leaving = (page: Page, role: string) =>
  page.locator(`[role="${role}"][data-state="closed"][inert]`);
const dialogs = (page: Page) => page.locator('[role="dialog"]');

async function openDialog(page: Page) {
  await open(page, 'components-dialog--default');
  await button(page, 'Edit profile').click();
  await expect(page.getByRole('textbox')).toBeFocused();
}

test.describe('Dialog', () => {
  test('gives everything back while it fades, and then unmounts', async ({ page }) => {
    await openDialog(page);
    const content = dialogs(page);
    expect(await css(content, 'transform')).toContain('0.97');
    expect(await opacity(content)).toBeLessThan(0.1);
    await finish(page);
    expect(await css(content, 'transform')).toBe('none');
    expect(await css(content, 'will-change')).toBe('auto');

    await page.keyboard.press('Escape');
    await expect(leaving(page, 'dialog')).toHaveCount(1);
    await expect(button(page, 'Edit profile')).toBeFocused();
    expect(await page.evaluate(() => document.body.style.overflow)).toBe('');
    await expect(
      page.locator('#storybook-root').locator('xpath=ancestor-or-self::*[@inert]'),
    ).toHaveCount(0);
    // The overlay still covers the page, and lets the click through.
    await seek(page, 0.5);
    expect(await opacity(page.getByTestId('dialog-overlay'))).toBeGreaterThan(0);
    expect(
      await button(page, 'Edit profile').evaluate((element) => {
        const { x, y } = element.getBoundingClientRect();
        return document.elementFromPoint(x + 5, y + 5) === element;
      }),
    ).toBe(true);
    await page.keyboard.press('Tab');
    await expect(dialogs(page).locator(':focus')).toHaveCount(0);

    await finish(page);
    await expect(dialogs(page)).toHaveCount(0);
    await expect(page.getByTestId('dialog-overlay')).toHaveCount(0);
  });

  test('turns around when it opens again halfway', async ({ page }) => {
    await openDialog(page);
    await finish(page);
    await page.getByRole('textbox').fill('Grace Hopper');
    await page.keyboard.press('Escape');
    await expect(leaving(page, 'dialog')).toHaveCount(1);
    await seek(page, 0.05);
    const halfway = await opacity(dialogs(page));
    expect(halfway).toBeGreaterThan(0.1);
    expect(halfway).toBeLessThan(0.9);

    await page.keyboard.press('Enter');
    await expect(page.getByRole('textbox')).toBeFocused();
    expect(await opacity(dialogs(page))).toBeGreaterThanOrEqual(halfway - 0.01);
    await finish(page);
    // Once more, to know that the first exit does not unmount it.
    await expect(dialogs(page)).toHaveAttribute('data-state', 'open');
    await expect(page.getByRole('textbox')).toHaveValue('Grace Hopper');
    expect(await opacity(dialogs(page))).toBe(1);
    await expect(page.locator('#storybook-root')).toHaveJSProperty('inert', true);
  });

  test('nested ones close in order, without waiting for the fade', async ({ page }) => {
    await open(page, 'components-dialog--nested');
    await button(page, 'Open settings').press('Enter');
    await expect(button(page, 'Delete account…')).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(button(page, 'Keep account')).toBeFocused();
    // One that has barely appeared has nothing to fade, and would be gone at once.
    await finish(page);

    // The Escape that closes the inner one does not reach the outer one.
    await page.keyboard.press('Escape');
    await expect(leaving(page, 'dialog')).toHaveCount(1);
    await expect(page.locator('[role="dialog"][data-state="open"]')).toHaveCount(1);
    await expect(button(page, 'Delete account…')).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(button(page, 'Done')).toBeFocused();

    // The next one does, although the inner one is still on screen.
    await page.keyboard.press('Escape');
    await expect(leaving(page, 'dialog')).toHaveCount(2);
    await expect(button(page, 'Open settings')).toBeFocused();
    await finish(page);
    await expect(dialogs(page)).toHaveCount(0);
  });

  test('fades without moving under reduced motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openDialog(page);
    expect(await css(dialogs(page), 'transform')).toBe('none');
    expect(await opacity(dialogs(page))).toBeLessThan(0.1);
    await finish(page);
    await page.keyboard.press('Escape');
    await expect(leaving(page, 'dialog')).toHaveCount(1);
    await seek(page, 0.05);
    expect(await css(dialogs(page), 'transform')).toBe('none');
    expect(await opacity(dialogs(page))).toBeLessThan(1);
    await finish(page);
    await expect(dialogs(page)).toHaveCount(0);
  });

  for (const rule of ['transition: none', 'display: none']) {
    test(`unmounts at once with ${rule}`, async ({ page }) => {
      await openDialog(page);
      await page.addStyleTag({ content: `[role="dialog"] { ${rule} !important }` });
      await page.getByTestId('dialog-overlay').click({ position: { x: 5, y: 5 } });
      await expect(dialogs(page)).toHaveCount(0);
    });
  }

  test('unmounts when something hides it halfway', async ({ page }) => {
    await openDialog(page);
    await finish(page);
    await page.keyboard.press('Escape');
    await expect(leaving(page, 'dialog')).toHaveCount(1);
    await page.addStyleTag({ content: '[role="dialog"] { display: none !important }' });
    await expect(dialogs(page)).toHaveCount(0);
  });
});

test('popups inside a dialog go at once when it closes', async ({ page }) => {
  await open(page, 'components-dialog--with-popups');
  await button(page, 'Edit image').click();
  await expect(button(page, 'Size')).toBeFocused();
  await finish(page);
  await button(page, 'Size').click();
  await expect(page.getByRole('textbox', { name: 'Width' })).toBeFocused();
  await finish(page);
  await page.getByTestId('dialog-overlay').click({ position: { x: 5, y: 5 } });
  await expect(leaving(page, 'dialog')).toHaveAccessibleName('Edit image');
  await expect(dialogs(page)).toHaveCount(1);
  await finish(page);

  await button(page, 'Edit image').click();
  await expect(button(page, 'Size')).toBeFocused();
  await finish(page);
  await button(page, 'Close').hover();
  await expect(page.getByRole('tooltip')).toBeVisible();
  await finish(page);
  await button(page, 'Close').click();
  await expect(leaving(page, 'dialog')).toHaveCount(1);
  await expect(page.locator('[role="tooltip"]')).toHaveCount(0);
});

test.describe('Popover', () => {
  /** Where it grows from, and the middle of its trigger, both from the corner of the popover. */
  const origin = async (page: Page, trigger: string) => {
    const [x = 0, y = 0] = (await css(dialogs(page), 'transform-origin'))
      .split(' ')
      .map(Number.parseFloat);
    await finish(page);
    const popup = await dialogs(page).boundingBox();
    const anchor = await button(page, trigger).boundingBox();
    if (!popup || !anchor) throw new Error('Not visible.');
    return {
      x,
      y,
      popup,
      anchor,
      middle: anchor.x + anchor.width / 2 - popup.x,
    };
  };

  test('grows from its trigger, also when it flips', async ({ page }) => {
    await open(page, 'components-popover--default');
    await page.addStyleTag({ content: '#storybook-root { padding-inline-start: 250px }' });
    await button(page, 'Share').click();
    const below = await origin(page, 'Share');
    expect(below.popup.y).toBeGreaterThan(below.anchor.y);
    expect(below.y).toBe(0);
    expect(below.x).toBeCloseTo(below.middle, 0);
    expect(below.x).toBeCloseTo(below.popup.width / 2, 0);

    await page.keyboard.press('Escape');
    await finish(page);
    await expect(dialogs(page)).toHaveCount(0);
    await page.addStyleTag({ content: '#storybook-root { padding-block-start: 380px }' });
    await button(page, 'Share').click();
    const above = await origin(page, 'Share');
    expect(above.popup.y).toBeLessThan(above.anchor.y);
    expect(above.y).toBeCloseTo(above.popup.height, 0);
    expect(above.x).toBeCloseTo(above.middle, 0);
  });

  for (const dir of ['ltr', 'rtl']) {
    test(`grows from its trigger at the edge of the page in ${dir}`, async ({ page }) => {
      await open(page, 'components-popover--default');
      await page.evaluate((value) => {
        document.documentElement.dir = value;
      }, dir);
      await button(page, 'Share').click();
      const { x, middle, popup } = await origin(page, 'Share');
      expect(x).toBeCloseTo(middle, 0);
      // It had to shift, so the middle of the popover would be wrong.
      expect(Math.abs(x - popup.width / 2)).toBeGreaterThan(20);
      expect(x < popup.width / 2).toBe(dir === 'ltr');
    });
  }

  test('keeps the focus on what was pressed while it leaves', async ({ page }) => {
    await open(page, 'components-popover--open');
    await expect(page.getByRole('textbox')).toBeFocused();
    await finish(page);
    await page.keyboard.press('Escape');
    await expect(leaving(page, 'dialog')).toHaveCount(1);
    await expect(button(page, 'Share')).toBeFocused();
    await finish(page);
    await expect(dialogs(page)).toHaveCount(0);
  });

  test('a popup opened inside right away is in place and not clipped', async ({ page }) => {
    // The play function opens both without waiting for the first to grow.
    await open(page, 'components-popover--with-nested-popup');
    const calendar = page.getByRole('dialog', { name: 'Choose date' });
    await expect(calendar).toBeVisible();
    const parent = page.getByRole('dialog', { name: 'Filter by date' });
    expect(await css(parent, 'transform')).toBe('none');
    // The rest of the popover still fades.
    expect(await opacity(parent)).toBeLessThan(1);

    const place = async () => {
      const popup = await calendar.boundingBox();
      const trigger = await page.locator('[aria-haspopup="dialog"]').nth(1).boundingBox();
      if (!popup || !trigger) throw new Error('Not visible.');
      return { x: popup.x - trigger.x, y: popup.y - trigger.y - trigger.height };
    };
    const before = await place();
    expect(before.x).toBeCloseTo(0, 0);
    expect(before.y).toBeCloseTo(4, 0);
    await finish(page);
    expect(await place()).toEqual(before);
  });
});

test.describe('Tooltip', () => {
  const tooltip = (page: Page, text: string) =>
    page.locator('[role="tooltip"]').filter({ hasText: text });

  test('shows the neighbours at once', async ({ page }) => {
    await open(page, 'components-tooltip--toolbar');
    await button(page, 'Bold').hover();
    await expect(tooltip(page, 'Bold text')).toBeVisible();
    expect(await opacity(tooltip(page, 'Bold text'))).toBeLessThan(0.1);
    await finish(page);

    await button(page, 'Italic').hover();
    // The first one would still be fading.
    await expect(page.locator('[role="tooltip"]')).toHaveText(['Italic text']);
    expect(await opacity(tooltip(page, 'Italic text'))).toBe(1);
  });

  test('shows at once on keyboard focus', async ({ page }) => {
    await open(page, 'components-tooltip--toolbar');
    await expect(button(page, 'Bold')).toBeVisible();
    await page.keyboard.press('Tab');
    await expect(button(page, 'Bold')).toHaveAccessibleDescription('Bold text');
    expect(await opacity(tooltip(page, 'Bold text'))).toBe(1);
    await page.keyboard.press('Tab');
    await expect(page.locator('[role="tooltip"]')).toHaveText(['Italic text']);
  });

  test('fades out, and turns around when the pointer comes back', async ({ page }) => {
    await open(page, 'components-tooltip--toolbar');
    await button(page, 'Bold').hover();
    await expect(tooltip(page, 'Bold text')).toBeVisible();
    await finish(page);
    await page.mouse.move(600, 400);
    await expect(leaving(page, 'tooltip')).toHaveCount(1);
    await seek(page, 0.05);
    const halfway = await opacity(tooltip(page, 'Bold text'));
    expect(halfway).toBeGreaterThan(0.1);
    expect(halfway).toBeLessThan(0.9);
    await button(page, 'Bold').hover();
    await expect(tooltip(page, 'Bold text')).toHaveAttribute('data-state', 'open');
    expect(await opacity(tooltip(page, 'Bold text'))).toBeGreaterThanOrEqual(halfway - 0.01);

    await page.mouse.move(600, 400);
    await expect(leaving(page, 'tooltip')).toHaveCount(1);
    await finish(page);
    await expect(tooltip(page, 'Bold text')).toHaveCount(0);
  });
});

test.describe('Toast', () => {
  const toast = (page: Page, title: string) =>
    page.locator('[data-tone]').filter({ hasText: title });
  const top = async (locator: Locator) => (await locator.boundingBox())?.y ?? Number.NaN;

  async function openTones(page: Page) {
    await open(page, 'components-toast--tones');
    await expect(page.locator('[data-tone]')).toHaveCount(4);
    await finish(page);
  }

  test('enters from the bottom', async ({ page }) => {
    await open(page, 'components-toast--default');
    await button(page, 'Show toast').click();
    const entering = await top(toast(page, 'Changes saved'));
    await finish(page);
    expect(await top(toast(page, 'Changes saved'))).toBeLessThan(entering - 20);
  });

  test('leaves to the bottom while the others move from where they were', async ({ page }) => {
    await openTones(page);
    const first = toast(page, 'Draft created');
    const removed = toast(page, 'Storage is almost full');
    const last = toast(page, 'Could not send');
    const before = [await top(first), await top(removed), await top(last)] as const;

    await removed.getByRole('button', { name: 'Dismiss' }).click();
    await expect(removed).toHaveAttribute('data-state', 'closed');
    await expect(removed).toHaveJSProperty('inert', true);
    expect(await top(first)).toBeCloseTo(before[0], 0);
    expect(await top(removed)).toBeCloseTo(before[1], 0);
    expect(await top(last)).toBeCloseTo(before[2], 0);

    // Another one goes while they move. What is already moving goes on from there.
    await seek(page, 0.5);
    const moving = await top(first);
    expect(moving).toBeGreaterThan(before[0] + 5);
    await last.getByRole('button', { name: 'Dismiss' }).click();
    await expect(last).toHaveAttribute('data-state', 'closed');
    expect(await top(first)).toBeCloseTo(moving, 0);
    expect(await top(removed)).toBeGreaterThan(before[1]);

    await finish(page);
    await expect(page.locator('[data-tone]')).toHaveCount(2);
    expect(await top(first)).toBeCloseTo(before[1], 0);
  });

  test('turns around when it is dismissed while it enters', async ({ page }) => {
    await open(page, 'components-toast--default');
    await button(page, 'Show toast').click();
    const entering = toast(page, 'Changes saved');
    await expect(entering).toBeVisible();
    await seek(page, 0.05);
    const halfway = await opacity(entering);
    expect(halfway).toBeGreaterThan(0.1);
    await entering
      .getByRole('button', { name: 'Dismiss' })
      .evaluate((element: HTMLElement) => element.click());
    await expect(entering).toHaveAttribute('data-state', 'closed');
    const after = await opacity(entering);
    expect(after).toBeLessThanOrEqual(halfway + 0.01);
    expect(after).toBeGreaterThan(halfway - 0.05);
    await finish(page);
    await expect(entering).toHaveCount(0);
  });

  test('does not move anything under reduced motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openTones(page);
    const removed = toast(page, 'Could not send');
    const place = await top(removed);
    await removed.getByRole('button', { name: 'Dismiss' }).click();
    await expect(removed).toHaveAttribute('data-state', 'closed');
    await seek(page, 0.05);
    expect(await top(removed)).toBeCloseTo(place, 0);
    expect(await opacity(removed)).toBeLessThan(1);
    // The others are already in their new place.
    expect(await top(toast(page, 'Storage is almost full'))).toBeCloseTo(place, 0);
    await finish(page);
    await expect(page.locator('[data-tone]')).toHaveCount(3);
  });
});
