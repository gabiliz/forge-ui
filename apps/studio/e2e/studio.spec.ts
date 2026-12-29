import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { test as base, expect, type Locator, type Page } from '@playwright/test';

/** Fails a test when the page logs an error or breaks the content security policy. */
const test = base.extend<{ allowedErrors: RegExp }>({
  // The first request of a signed-out visitor asks who they are, and Chrome logs the 401.
  allowedErrors: [/status of 401/, { option: true }],
  page: async ({ page, allowedErrors }, use) => {
    const errors: string[] = [];
    page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
    page.on('pageerror', (error) => errors.push(error.message));
    await use(page);
    expect(errors.filter((text) => !allowedErrors.test(text))).toEqual([]);
  },
});

async function expectNoViolations(page: Page) {
  await page.evaluate(() => Promise.allSettled(document.getAnimations().map((a) => a.finished)));
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(
    violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`),
  ).toEqual([]);
}

async function signIn(page: Page) {
  await page.goto('/');
  await page.getByRole('link', { name: 'Sign in with GitHub' }).click();
  await expect(page.getByRole('heading', { name: 'Token sets' })).toBeVisible();
}

async function createSet(page: Page, name: string) {
  await signIn(page);
  await page.getByLabel('Name').fill(name);
  await page.getByRole('button', { name: 'Create' }).click();
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
}

const openGroup = (page: Page, name: string) => page.getByLabel('Group').selectOption(name);

async function save(page: Page, message: string) {
  await page.getByRole('button', { name: 'Save version' }).click();
  await page.getByLabel('What changed?').fill(message);
  await page.getByRole('button', { name: 'Save', exact: true }).click();
}

/** Creates a set while pressing the button again, which must not send the request twice. */
async function createSetOnce(page: Page, setName: string) {
  await signIn(page);
  let requests = 0;
  let answer = () => {};
  const answered = new Promise<void>((resolve) => {
    answer = resolve;
  });
  await page.route('**/api/token-sets', async (route) => {
    if (route.request().method() !== 'POST') return route.continue();
    requests++;
    await answered;
    return route.continue();
  });

  const name = page.getByLabel('Name');
  await name.fill(setName);
  await name.press('Enter');
  const button = page.getByRole('button', { name: 'Creating…' });
  await expect(button).toHaveAttribute('aria-busy', 'true');
  await name.press('Enter');
  await button.focus();
  await button.press('Enter');
  await expect(button).toBeFocused();
  answer();
  await expect(page.getByRole('heading', { level: 1, name: setName })).toBeVisible();
  expect(requests).toBe(1);
}

test('edit, preview, save, compare and release', async ({ page }) => {
  // The tests are close to the 20 sign-ins per minute that the API allows, so this shares one.
  await createSetOnce(page, 'Brand refresh');
  const saveButton = page.getByRole('button', { name: 'Save version' });
  await expect(saveButton).toBeDisabled();

  await openGroup(page, 'Palette');
  await page.getByRole('textbox', { name: 'brand.600', exact: true }).fill('#0b5cad');
  // The published Button follows the unsaved token. The Studio's own buttons do not.
  await expect(page.getByTestId('preview').getByRole('button', { name: 'Solid' })).toHaveCSS(
    'background-color',
    'rgb(11, 92, 173)',
  );
  await expect(saveButton).toHaveCSS('background-color', 'rgb(229, 174, 0)');

  await save(page, 'Calmer accent');
  await expect(page.getByText('Version 2 saved.')).toBeVisible();
  await expect(saveButton).toBeDisabled();
  await page.getByRole('link', { name: 'Release it' }).click();

  const row = page.getByRole('row', { name: /brand\.600/ });
  await expect(row).toContainText('#2557d6');
  await expect(row).toContainText('#0b5cad');

  await page.getByRole('button', { name: 'Release version 2' }).click();
  await page.getByLabel('Version bump').selectOption('minor');
  await expect(page.getByLabel('Changelog entry')).toHaveValue('Calmer accent');
  await page.getByRole('button', { name: 'Open pull request' }).click();

  const link = page.getByRole('link', { name: /Pull request for version 2/ });
  await expect(link).toBeVisible();
  const pull = await (await fetch((await link.getAttribute('href')) ?? '')).text();
  expect(pull).toContain('"@gabiliz/forge-tokens": minor');
  expect(pull).toContain('=== packages/tokens/src/core/color.json');
});

test('one brand color themes the preview, and a project that loads the exported CSS', async ({
  page,
  context,
}) => {
  await createSet(page, 'Gold project');
  const solid = page.getByTestId('preview').getByRole('button', { name: 'Solid' });
  const main = page.getByRole('textbox', { name: 'Main color' });

  // A name is converted when the field loses focus.
  await main.fill('tomato');
  await main.blur();
  await expect(main).toHaveValue('#ff6347');
  await expect(solid).toHaveCSS('background-color', 'rgb(255, 99, 71)');

  await page.getByRole('button', { name: 'Pick Main color' }).click();
  await page.getByRole('button', { name: 'Gold' }).click();
  await expect(main).toHaveValue('#e5ae00');
  // Dark text, because white is not readable on gold.
  await expect(solid).toHaveCSS('color', 'rgb(15, 17, 21)');
  await expect(page.getByText('All 63 pairs pass')).toBeVisible();

  const area = page.getByRole('slider', { name: 'Saturation and brightness' });
  await area.press('ArrowDown');
  await expect(main).not.toHaveValue('#e5ae00');
  await page.getByRole('slider', { name: 'Hue' }).fill('120');
  await expect(main).toHaveValue(/^#00[0-9a-f]{2}00$/);
  await page.getByRole('button', { name: 'Gold' }).click();
  await page.keyboard.press('Escape');

  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.getByRole('button', { name: 'Use in a project' }).click();
  await expectNoViolations(page);
  await page.getByRole('button', { name: 'Copy CSS' }).click();
  await expect(page.getByText('Copied.')).toBeVisible();
  const css = await page.evaluate(() => navigator.clipboard.readText());
  await page.getByRole('button', { name: 'Close' }).click();

  // The same cascade as an app: Forge UI's tokens first, then the exported file.
  const app = await context.newPage();
  const tokens = await readFile(
    join(import.meta.dirname, '../../../packages/tokens/dist/css/tokens.css'),
    'utf8',
  );
  await app.setContent('<p style="background: var(--forge-color-accent-default)">App</p>');
  await app.addStyleTag({ content: tokens });
  await app.addStyleTag({ content: css });
  const color = (name: string) =>
    app.evaluate((variable) => getComputedStyle(document.body).getPropertyValue(variable), name);
  expect(await color('--forge-color-accent-default')).toBe('#e5ae00');
  await app.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
  expect(await color('--forge-color-accent-fg')).toBe('#e5ae00');
  expect(await color('--forge-color-bg-canvas')).toBe('#0f1115');
  await app.close();

  await page.getByRole('button', { name: 'Reset style' }).click();
  await expect(main).toHaveValue('#2557d6');
  await expect(page.getByText('Unsaved changes')).toBeHidden();
});

test('corners, font, spacing and text size are one choice each', async ({ page }) => {
  await createSet(page, 'Style');
  const preview = page.getByTestId('preview');
  const solid = preview.getByRole('button', { name: 'Solid' });
  const padding = () => solid.evaluate((e) => Number.parseFloat(getComputedStyle(e).paddingLeft));
  const before = await padding();

  await page.getByRole('radio', { name: 'Square' }).check();
  await expect(solid).toHaveCSS('border-radius', '0px');
  await page.getByRole('radio', { name: 'Compact' }).check();
  await expect.poll(padding).toBe(before * 0.75);
  await page.getByRole('radio', { name: 'Large', exact: true }).check();
  await expect(preview).toHaveCSS('font-size', '18px');
  await page.getByRole('radio', { name: 'Nunito' }).check();
  await expect(preview).toHaveCSS('font-family', /^Nunito/);
  // Loaded for real, and not only named.
  await expect
    .poll(() =>
      page.evaluate(() =>
        [...document.fonts].some((f) => f.family.includes('Nunito') && f.status === 'loaded'),
      ),
    )
    .toBe(true);

  await page.getByRole('button', { name: 'Use in a project' }).click();
  await expect(page.getByText('npm install @fontsource/nunito')).toBeVisible();
  await expect(page.getByText('--forge-radius-md: 0rem')).toBeVisible();
  await expectNoViolations(page);
  await page.getByRole('button', { name: 'Close' }).click();

  // Editing one token by hand leaves the group without a choice.
  await openGroup(page, 'Radius');
  await page.getByRole('textbox', { name: 'radius.md', exact: true }).fill('1rem');
  await expect(page.getByRole('group', { name: 'Corners (custom)' })).toBeVisible();
  await expect(page.getByRole('radio', { name: 'Square' })).not.toBeChecked();

  await page.getByRole('button', { name: 'Reset style' }).click();
  await expect(page.getByText('Unsaved changes')).toBeHidden();
});

test('low contrast and invalid values block saving', async ({ page }) => {
  await createSet(page, 'Contrast');
  const saveButton = page.getByRole('button', { name: 'Save version' });
  await openGroup(page, 'Palette');
  const muted = page.getByRole('textbox', { name: 'gray.600', exact: true });

  await muted.fill('#cccccc');
  await expect(page.getByText('3 of 63 pairs fail.')).toBeVisible();
  await expect(page.getByRole('row', { name: /fg\.muted on bg\.canvas/ })).toContainText('Fail');
  await expect(saveButton).toBeDisabled();

  await muted.fill('grey');
  await expect(muted).toHaveAccessibleDescription(/Use a hex color/);
  await expect(saveButton).toBeDisabled();

  await page.getByRole('button', { name: 'Reset gray.600' }).click();
  await expect(muted).toHaveValue('#525b69');
  await expect(page.getByText('All 63 pairs pass')).toBeVisible();
  await expect(saveButton).toBeDisabled();
});

test('theme colors point to the palette, per theme', async ({ page }) => {
  await createSet(page, 'Themes');
  await page.getByLabel('Preview theme').selectOption('dark');
  const field = page.getByRole('combobox', { name: 'accent.default' });
  await field.fill('brand.700');
  await field.press('Enter');
  await expect(page.getByTestId('preview').getByRole('button', { name: 'Solid' })).toHaveCSS(
    'background-color',
    'rgb(28, 68, 171)',
  );
  await page.getByRole('button', { name: 'Pick accent.default from the palette' }).click();
  await page.getByRole('button', { name: 'red.600 #c8282b' }).click();
  await expect(field).toHaveValue('red.600 #c8282b');
  await page.getByLabel('Preview theme').selectOption('light');
  await expect(page.getByTestId('preview').getByRole('button', { name: 'Solid' })).toHaveCSS(
    'background-color',
    'rgb(37, 87, 214)',
  );
});

test('fields keep half-typed text', async ({ page }) => {
  await createSet(page, 'Typing');
  await openGroup(page, 'Typography');
  const family = page.getByRole('textbox', { name: 'font.family.sans', exact: true });
  await family.fill('');
  await family.pressSequentially('Georgia, serif');
  await expect(family).toHaveValue('Georgia, serif');
  await expect(page.getByTestId('preview')).toHaveCSS('font-family', 'Georgia, serif');
  const lineHeight = page.getByRole('textbox', { name: 'font.line-height.normal', exact: true });
  await lineHeight.fill('');
  await lineHeight.pressSequentially('1.65');
  await expect(lineHeight).toHaveValue('1.65');
  await expect(page.getByText('Unsaved changes: 2.')).toBeVisible();
});

test('a new page starts at the top', async ({ page }) => {
  // Short enough that the form to create a set is below the fold.
  await page.setViewportSize({ width: 1440, height: 300 });
  await createSet(page, 'Scroll');
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
});

test.describe('edits are not lost', () => {
  test.use({ allowedErrors: /status of (401|409)/ });

  test('after a reload, or when another tab saves first', async ({ page, context }) => {
    await createSet(page, 'Drafts');
    await openGroup(page, 'Palette');
    await page.getByRole('textbox', { name: 'red.700', exact: true }).fill('#901a1d');
    await page.reload();
    await expect(page.getByText('Unsaved changes: 1.')).toBeVisible();

    // Another browser profile, so it does not share the draft.
    const other = await context.browser()?.newContext({ viewport: { width: 1440, height: 900 } });
    if (!other) throw new Error('No browser');
    const second = await other.newPage();
    await signIn(second);
    await second.goto(page.url());
    await openGroup(second, 'Palette');
    await second.getByRole('textbox', { name: 'green.700', exact: true }).fill('#0f4d26');
    await save(second, 'Green');
    await expect(second.getByText('Version 2 saved.')).toBeVisible();
    await other.close();

    await save(page, 'Red');
    await expect(page.getByText(/A newer version was saved/)).toBeVisible();
    await openGroup(page, 'Palette');
    await expect(page.getByRole('textbox', { name: 'green.700', exact: true })).toHaveValue(
      '#0f4d26',
    );
    await expect(page.getByRole('textbox', { name: 'red.700', exact: true })).toHaveValue(
      '#901a1d',
    );
    await save(page, 'Red');
    await expect(page.getByText('Version 3 saved.')).toBeVisible();
  });
});

for (const theme of ['light', 'dark', 'high-contrast']) {
  test(`every screen passes axe in the ${theme} theme`, async ({ page }) => {
    await page.addInitScript((value) => localStorage.setItem('forge-theme', value), theme);
    await page.goto('/');
    await expect(page.getByRole('link', { name: 'Sign in with GitHub' })).toBeVisible();
    await expectNoViolations(page);
    await createSet(page, `Axe ${theme}`);
    for (const group of ['Theme colors', 'Palette', 'Typography', 'Spacing', 'Shadows']) {
      await openGroup(page, group);
      await expectNoViolations(page);
    }
    await openGroup(page, 'Theme colors');
    await page.getByRole('button', { name: 'Pick accent.default from the palette' }).click();
    await expectNoViolations(page);
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Pick Main color' }).click();
    await expectNoViolations(page);
    await page.keyboard.press('Escape');
    await openGroup(page, 'Palette');
    await page.getByRole('textbox', { name: 'gray.600', exact: true }).fill('nope');
    await page.getByLabel('Group').focus();
    await expect(page.getByText(/pairs fail/)).toBeVisible();
    await expectNoViolations(page);
    await page.getByRole('button', { name: 'Discard changes' }).click();
    await page.getByRole('textbox', { name: 'brand.600', exact: true }).fill('#0b5cad');
    await page.getByRole('button', { name: 'Save version' }).click();
    await expectNoViolations(page);
    await page.getByLabel('What changed?').fill('Accent');
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await page.getByRole('link', { name: 'Release it' }).click();
    await expect(page.getByRole('row', { name: /brand\.600/ })).toBeVisible();
    await expectNoViolations(page);
    await page.getByRole('button', { name: 'Release version 2' }).click();
    await expectNoViolations(page);
    await page.getByRole('button', { name: 'Cancel' }).click();
    await page.getByRole('link', { name: 'Token Studio' }).click();
    await expect(page.getByRole('link', { name: `Axe ${theme}` })).toBeVisible();
    await expectNoViolations(page);
  });
}

test('no page scrolls sideways on a narrow screen', async ({ page }) => {
  // 320px is the width WCAG 1.4.10 (Reflow) asks for.
  await page.setViewportSize({ width: 320, height: 800 });
  await createSet(page, 'Phone');
  // Fallback fonts are wider on some systems, so check with a wide one everywhere.
  // The preview sets its own font, from the tokens being edited.
  const widen = () =>
    page.evaluate(() => {
      for (const element of document.querySelectorAll<HTMLElement>(':root, .preview'))
        element.style.setProperty('--forge-font-family-sans', '"Courier New", "DejaVu Sans Mono"');
    });
  const overflowing = () =>
    page.evaluate(() => {
      const width = document.documentElement.clientWidth;
      if (document.documentElement.scrollWidth <= width) return [];
      return [...document.querySelectorAll('body *')]
        .filter((element) => element.getBoundingClientRect().right > width + 1)
        .map((element) => `${element.tagName}.${element.className}`);
    });
  await widen();
  for (const group of ['Theme colors', 'Palette', 'Typography', 'Shadows']) {
    await openGroup(page, group);
    expect(await overflowing()).toEqual([]);
  }
  await page.getByRole('link', { name: 'History and releases' }).click();
  await expect(page.getByRole('heading', { name: 'Versions' })).toBeVisible();
  expect(await overflowing()).toEqual([]);
  await page.getByRole('link', { name: 'Token Studio' }).click();
  await expect(page.getByRole('heading', { name: 'New token set' })).toBeVisible();
  expect(await overflowing()).toEqual([]);
});

const field = (page: Page, name: string) => page.getByRole('textbox', { name, exact: true });
const heading = (page: Page, name: string | RegExp) =>
  page.getByRole('heading', { level: 1, name });

test('focus moves to the heading of a new page, and only then', async ({ page }) => {
  await createSet(page, 'Focus');
  await expect(heading(page, /Focus ?: edit/)).toBeFocused();

  await openGroup(page, 'Palette');
  await field(page, 'brand.600').fill('#0b5cad');
  await save(page, 'Accent');
  // The button that opened the dialog is disabled now.
  await expect(page.getByText('Version 2 saved.')).toBeVisible();
  await expect(heading(page, /Focus ?: edit/)).toBeFocused();
  await page.getByRole('link', { name: 'History and releases' }).click();
  await expect(heading(page, /Focus ?: history and releases/)).toBeFocused();

  // Changing what is compared stays on the same page.
  await page.getByLabel('From').focus();
  await page.getByLabel('From').selectOption('2');
  await expect(page.getByText('These versions have the same values.')).toBeVisible();
  await expect(page.getByLabel('From')).toBeFocused();

  await page.getByRole('link', { name: 'Token Studio' }).click();
  await expect(heading(page, 'Token sets')).toBeFocused();

  // The first load is left to the browser, and the skip link still works.
  await page.reload();
  await expect(page.getByRole('link', { name: 'Focus', exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.activeElement === document.body)).toBe(true);
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('main')).toBeFocused();

  // The set is not cached now, so its heading appears after the route has changed.
  await page.getByRole('link', { name: 'Focus', exact: true }).click();
  await expect(heading(page, /Focus ?: edit/)).toBeFocused();
  await page.goBack();
  await expect(heading(page, 'Token sets')).toBeFocused();
});

test('focus stays in place when Reset removes its own button', async ({ page }) => {
  await createSet(page, 'Reset focus');

  await openGroup(page, 'Palette');
  await field(page, 'brand.600').fill('#0b5cad');
  await page.getByRole('button', { name: 'Reset brand.600' }).press('Enter');
  await expect(field(page, 'brand.600')).toBeFocused();
  await expect(field(page, 'brand.600')).toHaveValue('#2557d6');

  await openGroup(page, 'Theme colors');
  const accent = page.getByRole('combobox', { name: 'accent.default' });
  await accent.fill('brand.700');
  await accent.press('Enter');
  await page.getByRole('button', { name: 'Reset accent.default' }).press('Enter');
  await expect(accent).toBeFocused();
  await expect(page.getByRole('listbox')).toBeHidden();

  await page.getByRole('radio', { name: 'Square' }).check();
  await page.getByRole('button', { name: 'Reset style' }).press('Enter');
  await expect(page.getByRole('heading', { name: 'Project style' })).toBeFocused();
});

test('discarded changes can be restored without losing newer ones', async ({ page }) => {
  await createSet(page, 'Undo');
  await openGroup(page, 'Palette');
  const brand = field(page, 'brand.600');
  const red = field(page, 'red.700');
  const green = field(page, 'green.700');
  const discard = page.getByRole('button', { name: 'Discard changes' });
  // The toast that was used is still fading when the next one appears.
  const undo = page.locator('[data-state="open"]').getByRole('button', { name: 'Undo' });
  const green0 = await green.inputValue();

  // A half-typed value comes back exactly as it was.
  await brand.fill('#0b5cad');
  await red.fill('#90');
  await discard.press('Enter');
  await expect(heading(page, /Undo ?: edit/)).toBeFocused();
  await expect(page.getByText('2 changes discarded.')).toBeVisible();
  await expect(brand).toHaveValue('#2557d6');
  await expectNoViolations(page);
  await undo.click();
  await expect(brand).toHaveValue('#0b5cad');
  await expect(red).toHaveValue('#90');
  await expect(page.getByText('Unsaved changes: 2.')).toBeVisible();

  // An edit made after discarding wins over the discarded one, and the person is told.
  await discard.click();
  await brand.fill('#123456');
  await green.fill('#0f4d26');
  await undo.click();
  await expect(brand).toHaveValue('#123456');
  await expect(green).toHaveValue('#0f4d26');
  await expect(red).toHaveValue('#90');
  await expect(page.getByText('Kept your newer edit to 1 token.')).toBeVisible();

  // A new discard replaces the Undo of the one before, so it is the newest edits that come back.
  await discard.click();
  await brand.fill('#7a1fa2');
  await discard.click();
  await expect(undo).toHaveCount(1);
  await undo.click();
  await expect(brand).toHaveValue('#7a1fa2');
  await expect(green).toHaveValue(green0);

  // Saving ends the chance to undo, which would otherwise change what was just saved.
  await discard.click();
  await expect(green).toHaveValue(green0);
  await brand.fill('#0b5cad');
  await expect(undo).toBeVisible();
  await save(page, 'Accent');
  await expect(page.getByText('Version 2 saved.')).toBeVisible();
  await expect(undo).toBeHidden();
});

test.describe('Undo while a save runs', () => {
  test.use({ allowedErrors: /status of (401|500)/ });

  test('keeps the restored edits, whether the save fails or works', async ({ page }) => {
    let fails = true;
    let answer = () => {};
    await page.route('**/api/token-sets/*', async (route) => {
      if (route.request().method() !== 'PUT') return route.continue();
      await new Promise<void>((resolve) => {
        answer = resolve;
      });
      return fails ? route.fulfill({ status: 500, json: {} }) : route.continue();
    });
    await createSet(page, 'Undo and save');
    await openGroup(page, 'Palette');
    const brand = field(page, 'brand.600');
    const green = field(page, 'green.700');
    const saving = page.getByRole('button', { name: 'Saving…' });

    for (fails of [true, false]) {
      await brand.fill('#0b5cad');
      await page.getByRole('button', { name: 'Discard changes' }).click();
      await green.fill('#0f4d26');
      await save(page, 'Green');
      await expect(saving).toBeVisible();
      await page
        .locator('[data-state="open"]')
        .getByRole('button', { name: 'Undo', exact: true })
        .click();
      await expect(page.getByText('Unsaved changes: 2.')).toBeAttached();
      answer();

      if (fails) {
        await expect(page.getByRole('dialog').getByRole('alert')).toBeVisible();
        await page.getByRole('button', { name: 'Cancel' }).click();
        await expect(page.getByText('Unsaved changes: 2.')).toBeVisible();
      } else {
        await expect(page.getByText('Version 2 saved. Unsaved changes: 1.')).toBeVisible();
      }
      await expect(green).toHaveValue('#0f4d26');
      await expect(brand).toHaveValue('#0b5cad');
    }
    await page.reload();
    await openGroup(page, 'Palette');
    await expect(brand).toHaveValue('#0b5cad');
  });
});

test.describe('a session that ended', () => {
  test.use({ allowedErrors: /status of 401/ });

  test('offers to sign in again, and keeps the edits', async ({ page, context }) => {
    await createSet(page, 'Expired');
    const url = page.url();
    await openGroup(page, 'Palette');
    await field(page, 'brand.600').fill('#0b5cad');
    await context.clearCookies();
    await save(page, 'Accent');
    await page.getByRole('dialog').getByRole('link', { name: 'Sign in with GitHub' }).click();
    await expect(heading(page, 'Token sets')).toBeVisible();
    await page.goto(url);
    await openGroup(page, 'Palette');
    await expect(field(page, 'brand.600')).toHaveValue('#0b5cad');
  });
});

test('forced colors keep colors and show what is selected', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active' });
  await createSet(page, 'Forced colors');
  const style = (locator: Locator, property: string) =>
    locator.evaluate((element, name) => getComputedStyle(element).getPropertyValue(name), property);

  const square = page.locator('.option', { hasText: 'Square' });
  const background = await style(square, 'background-color');
  await page.getByRole('radio', { name: 'Square' }).check();
  await expect(square).not.toHaveCSS('background-color', background);

  const current = page.getByRole('link', { name: 'Edit', exact: true });
  const other = page.getByRole('link', { name: 'History and releases' });
  expect(await style(current, 'border-bottom-color')).not.toBe(
    await style(other, 'border-bottom-color'),
  );

  await expect(page.locator('.brand-scale > span').nth(6)).toHaveCSS(
    'background-color',
    'rgb(37, 87, 214)',
  );
  await expect(page.locator('.sample').first()).toHaveCSS('forced-color-adjust', 'none');
  await expect(page.getByTestId('preview').getByRole('button', { name: 'Solid' })).toHaveCSS(
    'background-color',
    'rgb(37, 87, 214)',
  );

  await page.getByRole('button', { name: 'Pick accent.default from the palette' }).click();
  const pressed = page.locator('.swatch-button[aria-pressed="true"]');
  const unpressed = page.locator('.swatch-button[aria-pressed="false"]').first();
  await expect(pressed).toHaveCSS('border-top-width', '4px');
  await expect(unpressed).toHaveCSS('border-top-width', '1px');
  await expect(pressed).toHaveCSS('forced-color-adjust', 'none');
  await expect(page.getByRole('button', { name: /^red\.600/ })).toHaveCSS(
    'background-color',
    'rgb(200, 40, 43)',
  );
});
