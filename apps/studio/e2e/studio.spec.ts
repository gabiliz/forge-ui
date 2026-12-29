import { expect, type Locator, type Page } from '@playwright/test';
import {
  createSet,
  expectNoViolations,
  field,
  mainButton,
  newSet,
  openGroup,
  openShared,
  openTab,
  overflowing,
  save,
  signIn,
  test,
} from './helpers.ts';

/** Creates a set while pressing the button again, which must not send the request twice. */
async function createSetOnce(page: Page, setName: string) {
  await page.goto('/');
  let requests = 0;
  let answer = () => {};
  const answered = new Promise<void>((resolve) => {
    answer = resolve;
  });
  await page.route('**/api/token-sets', async (route) => {
    if (route.request().method() !== 'POST') return route.fallback();
    requests++;
    await answered;
    return route.fallback();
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
  await createSetOnce(page, 'Brand refresh');
  const saveButton = page.getByRole('button', { name: 'Save version' });
  await expect(saveButton).toBeDisabled();

  await openGroup(page, 'Palette');
  await page.getByRole('textbox', { name: 'brand.600', exact: true }).fill('#0b5cad');
  // The published Button follows the unsaved token. The Studio's own buttons do not.
  await expect(mainButton(page)).toHaveCSS('background-color', 'rgb(11, 92, 173)');
  await expect(saveButton).toHaveCSS('background-color', 'rgb(229, 174, 0)');

  await saveButton.click();
  const dialog = page.getByRole('dialog');
  const message = dialog.getByLabel('What changed?');
  const list = dialog.getByRole('list', { name: 'Compared with the saved version' });
  await expect(list).toHaveText('Main color: #2557d6 to #0b5cad');
  await expect(message).toBeFocused();
  await expect(message).toHaveValue('Main color #0b5cad');
  await expect(message).toHaveAccessibleDescription(/You can change it/);
  // The list is not part of what is read as the dialog opens.
  await expect(dialog).toHaveAccessibleDescription(
    'Your changes become a new version of this set.',
  );

  // The suggestion follows the changes, and is selected, so typing replaces it.
  await page.keyboard.press('Escape');
  await openTab(page, 'Shape');
  await page.getByRole('radio', { name: 'Round' }).check();
  await saveButton.click();
  await expect(message).toHaveValue('Main color #0b5cad, round corners');
  await expect(list.getByRole('listitem')).toHaveCount(2);
  await expect(message).toBeFocused();
  await page.keyboard.type('Calmer accent');
  await expect(message).toHaveValue('Calmer accent');

  // What was typed is never replaced.
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Reset corners' }).click();
  await saveButton.click();
  await expect(list.getByRole('listitem')).toHaveCount(1);
  await expect(message).toHaveValue('Calmer accent');
  await message.press('Enter');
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

test('corners, font, spacing and text size are one choice each', async ({ page, sharedSet }) => {
  await openShared(page, sharedSet);
  const preview = page.getByTestId('preview');
  const solid = mainButton(page);
  const padding = () => solid.evaluate((e) => Number.parseFloat(getComputedStyle(e).paddingLeft));
  const before = await padding();
  await openTab(page, 'Shape');

  await page.getByRole('radio', { name: 'Square' }).check();
  await expect(solid).toHaveCSS('border-radius', '0px');
  await page.getByRole('radio', { name: 'Compact' }).check();
  await expect.poll(padding).toBe(before * 0.75);
  await page.getByRole('radio', { name: 'Large', exact: true }).check();
  await expect(preview).toHaveCSS('font-size', '18px');
  await openTab(page, 'Font');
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
  await expect(page.getByText('npm install @gabiliz/forge-react @fontsource/nunito')).toBeVisible();
  await expect(page.getByText('--forge-radius-md: 0rem')).toBeVisible();
  await expectNoViolations(page);
  await page.getByRole('button', { name: 'Close' }).click();

  // Editing one token by hand leaves the group without a choice.
  await openGroup(page, 'Radius');
  await page.getByRole('textbox', { name: 'radius.md', exact: true }).fill('1rem');
  await openTab(page, 'Shape');
  await expect(page.getByRole('region', { name: 'Corners' })).toContainText('edited by hand');
  await expect(page.getByRole('group', { name: 'Corners' }).getByRole('radio')).toHaveCount(4);
  for (const option of await page.getByRole('group', { name: 'Corners' }).getByRole('radio').all())
    await expect(option).not.toBeChecked();

  // Each choice goes back on its own.
  await page.getByRole('button', { name: 'Reset corners' }).click();
  await expect(solid).toHaveCSS('border-radius', '8px');
  await expect.poll(padding).toBe(before * 0.75);
  await page.getByRole('button', { name: 'Reset spacing' }).click();
  await page.getByRole('button', { name: 'Reset text size' }).click();
  await openTab(page, 'Font');
  await page.getByRole('button', { name: 'Reset font' }).click();
  await expect(page.getByText('Unsaved changes')).toBeHidden();
});

test('the longest message is fully visible, and Enter saves it in one line', async ({ page }) => {
  await newSet(page, 'Message');
  await openTab(page, 'Shape');
  for (const name of ['Round', 'Compact', 'Larger'])
    await page.getByRole('radio', { name }).check();
  const dialog = page.getByRole('dialog');
  const message = dialog.getByLabel('What changed?');
  const open = () => page.getByRole('button', { name: 'Save version' }).click();
  const longest = 'Warmer brown main color with a wide menu, '.repeat(5).slice(0, 200).trimEnd();
  await open();
  await message.fill(longest);
  for (const width of [1440, 390, 320]) {
    await page.setViewportSize({ width, height: 844 });
    expect(await message.evaluate((e) => e.scrollHeight - e.clientHeight)).toBeLessThanOrEqual(0);
    await expect(message).toBeInViewport({ ratio: 1 });
    expect(await overflowing(page)).toEqual([]);
  }
  // As small as a phone on its side, or a zoomed page: the dialog scrolls to its buttons.
  await page.setViewportSize({ width: 320, height: 256 });
  await message.press('Tab');
  await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeInViewport({ ratio: 1 });
  await page.keyboard.press('Tab');
  await expect(dialog.getByRole('button', { name: 'Save', exact: true })).toBeInViewport({
    ratio: 1,
  });

  // Line breaks become spaces, and the cursor stays after what was pasted.
  await message.fill('Start end');
  await message.evaluate((e: HTMLTextAreaElement) => e.setSelectionRange(6, 6));
  await page.evaluate(() => document.execCommand('insertText', false, 'one\r\n  two\n\nthree '));
  await page.keyboard.type('and ');
  await expect(message).toHaveValue('Start one two three and end');

  // Enter that accepts text of an input method, or that is still held down, does not save.
  await message.dispatchEvent('keydown', { key: 'Enter', isComposing: true });
  await message.dispatchEvent('keydown', { key: 'Enter', keyCode: 229 });
  await message.dispatchEvent('keydown', { key: 'Enter', repeat: true });
  await message.fill('');
  await message.press('Enter');
  await expect(dialog.getByRole('button', { name: 'Save', exact: true })).toBeVisible();
  await expect(message).toHaveValue('');

  let requests = 0;
  await page.route('**/api/token-sets/*', (route) => {
    if (route.request().method() === 'PUT') requests++;
    return route.fallback();
  });
  await message.fill(longest);
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await expect(page.getByText('Version 2 saved.')).toBeVisible();
  expect(requests).toBe(1);
  await page.getByRole('link', { name: 'History and releases' }).click();
  await expect(page.getByText(`2. ${longest}`, { exact: true }).first()).toBeVisible();
});

test('low contrast and invalid values block saving', async ({ page, sharedSet }) => {
  await openShared(page, sharedSet);
  const saveButton = page.getByRole('button', { name: 'Save version' });
  await openGroup(page, 'Palette');
  const muted = page.getByRole('textbox', { name: 'gray.600', exact: true });

  await muted.fill('#cccccc');
  await expect(page.getByText('3 of 63 pairs fail')).toBeVisible();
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

test('theme colors point to the palette, per theme', async ({ page, sharedSet }) => {
  await openShared(page, sharedSet);
  await openGroup(page, 'Theme colors');
  await page.getByLabel('Preview theme').selectOption('dark');
  const accent = page.getByRole('combobox', { name: 'accent.default' });
  await accent.fill('brand.700');
  await accent.press('Enter');
  await expect(mainButton(page)).toHaveCSS('background-color', 'rgb(28, 68, 171)');
  await page.getByRole('button', { name: 'Pick accent.default from the palette' }).click();
  await page.getByRole('button', { name: 'red.600 #c8282b' }).click();
  await expect(accent).toHaveValue('red.600 #c8282b');
  await page.getByLabel('Preview theme').selectOption('light');
  await expect(mainButton(page)).toHaveCSS('background-color', 'rgb(37, 87, 214)');
});

test('fields keep half-typed text', async ({ page, sharedSet }) => {
  await openShared(page, sharedSet);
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
  await expect(family).toHaveValue('Georgia, serif');
  await expect(page.getByText('Unsaved changes')).toBeVisible();
});

test('a new page starts at the top', async ({ page }) => {
  // Short enough that the form to create a set is below the fold.
  await page.setViewportSize({ width: 1440, height: 300 });
  await newSet(page, 'Scroll');
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
});

test.describe('edits are not lost', () => {
  test.use({ allowedErrors: /status of (401|409)/ });

  test('after a reload, or when another tab saves first', async ({ page, context, session }) => {
    await newSet(page, 'Drafts');
    await openGroup(page, 'Palette');
    await page.getByRole('textbox', { name: 'red.700', exact: true }).fill('#901a1d');
    await page.reload();
    await expect(page.getByText('Unsaved changes')).toBeVisible();

    // Another browser profile, so it does not share the draft.
    const other = await context.browser()?.newContext({ viewport: { width: 1440, height: 900 } });
    if (!other) throw new Error('No browser');
    await other.addCookies(session);
    const second = await other.newPage();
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
  test(`every screen passes axe in the ${theme} theme`, async ({ page, context }) => {
    test.slow(); // Around 20 scans.
    await context.clearCookies();
    await page.addInitScript((value) => localStorage.setItem('forge-theme', value), theme);
    await page.goto('/');
    await expect(page.getByRole('link', { name: 'Sign in with GitHub' })).toBeVisible();
    await expectNoViolations(page);
    await signIn(page);
    await createSet(page, `Axe ${theme}`);
    for (const group of ['Theme colors', 'Palette', 'Typography', 'Spacing', 'Shadows']) {
      await openGroup(page, group);
      await expectNoViolations(page);
    }
    await openGroup(page, 'Theme colors');
    await page.getByRole('button', { name: 'Pick accent.default from the palette' }).click();
    await expectNoViolations(page);
    await page.keyboard.press('Escape');
    for (const tab of ['Font', 'Shape', 'Colors', 'Generate']) {
      await openTab(page, tab);
      if (tab === 'Generate')
        await page.getByRole('button', { name: 'Generate', exact: true }).click();
      await expectNoViolations(page);
    }
    for (const view of ['All themes', 'Before and after', 'One theme']) {
      await page.getByRole('radio', { name: view }).check();
      await expectNoViolations(page);
    }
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

test('no page scrolls sideways on a narrow screen', async ({ page, sharedSet }) => {
  // 320px is the width WCAG 1.4.10 (Reflow) asks for.
  await page.setViewportSize({ width: 320, height: 800 });
  await openShared(page, sharedSet);
  // Fallback fonts are wider on some systems, so check with a wide one everywhere.
  // The preview sets its own font, from the tokens being edited.
  const widen = () =>
    page.evaluate(() => {
      for (const element of document.querySelectorAll<HTMLElement>(':root, .preview'))
        element.style.setProperty('--forge-font-family-sans', '"Courier New", "DejaVu Sans Mono"');
    });
  await widen();
  for (const group of ['Theme colors', 'Palette', 'Typography', 'Shadows']) {
    await openGroup(page, group);
    expect(await overflowing(page)).toEqual([]);
  }
  for (const tab of ['Font', 'Shape', 'Colors', 'Generate', 'From a color', 'Paste']) {
    await openTab(page, tab);
    if (tab === 'Generate')
      await page.getByRole('button', { name: 'Generate', exact: true }).click();
    expect(await overflowing(page)).toEqual([]);
  }
  await page.getByRole('link', { name: 'History and releases' }).click();
  await expect(page.getByRole('heading', { name: 'Versions' })).toBeVisible();
  expect(await overflowing(page)).toEqual([]);
  await page.getByRole('link', { name: 'Token Studio' }).click();
  await expect(page.getByRole('heading', { name: 'New token set' })).toBeVisible();
  expect(await overflowing(page)).toEqual([]);
});

const heading = (page: Page, name: string | RegExp) =>
  page.getByRole('heading', { level: 1, name });

test('focus moves to the heading of a new page, and only then', async ({ page }) => {
  await newSet(page, 'Focus');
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

test('focus stays in place when Reset removes its own button', async ({ page, sharedSet }) => {
  await openShared(page, sharedSet);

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

  await openTab(page, 'Shape');
  await page.getByRole('radio', { name: 'Square' }).check();
  await page.getByRole('button', { name: 'Reset corners' }).press('Enter');
  await expect(page.getByRole('heading', { name: 'Corners' })).toBeFocused();
});

test('discarded changes can be restored without losing newer ones', async ({ page }) => {
  await newSet(page, 'Undo');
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
  await expect(page.getByText('Changes discarded.')).toBeVisible();
  await expect(brand).toHaveValue('#2557d6');
  await expectNoViolations(page);
  await undo.click();
  await expect(brand).toHaveValue('#0b5cad');
  await expect(red).toHaveValue('#90');
  await expect(page.getByText('Unsaved changes')).toBeVisible();

  // An edit made after discarding wins over the discarded one, and the person is told.
  await discard.click();
  await brand.fill('#123456');
  await green.fill('#0f4d26');
  await undo.click();
  await expect(brand).toHaveValue('#123456');
  await expect(green).toHaveValue('#0f4d26');
  await expect(red).toHaveValue('#90');
  await expect(page.getByText('Your newer edits were kept.')).toBeVisible();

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
      if (route.request().method() !== 'PUT') return route.fallback();
      await new Promise<void>((resolve) => {
        answer = resolve;
      });
      return fails ? route.fulfill({ status: 500, json: {} }) : route.fallback();
    });
    await newSet(page, 'Undo and save');
    await openGroup(page, 'Palette');
    const brand = field(page, 'brand.600');
    const green = field(page, 'green.700');
    const saving = page.getByRole('dialog').getByRole('button', { name: 'Saving…' });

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
      // By attribute, because the page behind the dialog is inert.
      const restored = page.locator('[data-token="core/color.json#color.brand.600"] input');
      await expect(restored).toHaveValue('#0b5cad');
      answer();

      if (fails) {
        await expect(page.getByRole('dialog').getByRole('alert')).toBeVisible();
        await page.getByRole('button', { name: 'Cancel' }).click();
        // Both are still unsaved.
        await expect(page.getByRole('button', { name: 'Reset green.700' })).toBeVisible();
      } else {
        // Only what was sent is saved.
        await expect(page.getByText('Version 2 saved. Unsaved changes')).toBeVisible();
        await expect(page.getByRole('button', { name: 'Reset green.700' })).toBeHidden();
      }
      await expect(page.getByRole('button', { name: 'Reset brand.600' })).toBeVisible();
      await expect(green).toHaveValue('#0f4d26');
      await expect(brand).toHaveValue('#0b5cad');
    }
    await page.reload();
    await openGroup(page, 'Palette');
    await expect(brand).toHaveValue('#0b5cad');
  });

  test('keeps what was undone, and sends one save at a time', async ({ page }) => {
    let sent = 0;
    let fails = false;
    let answer = () => {};
    await page.route('**/api/token-sets/*', async (route) => {
      if (route.request().method() !== 'PUT') return route.fallback();
      sent++;
      await new Promise<void>((resolve) => {
        answer = resolve;
      });
      return fails ? route.fulfill({ status: 500, json: {} }) : route.fallback();
    });
    await newSet(page, 'Undo while saving');
    const radius = () =>
      mainButton(page).evaluate((element) => getComputedStyle(element).borderTopLeftRadius);
    const corners = (name: string) => page.getByRole('radio', { name, exact: true });
    const toolbar = page.locator('.toolbar');
    const saving = toolbar.getByRole('button', { name: 'Saving…' });
    const unsaved = page.getByText('Unsaved changes');
    /** Saves, and closes the dialog before the answer. */
    const startSave = async () => {
      const before = sent;
      await save(page, 'Corners');
      await expect.poll(() => sent).toBe(before + 1);
      await page.keyboard.press('Escape');
      await expect(saving).toBeFocused();
    };
    await openTab(page, 'Shape');
    const start = await radius();

    // It failed with nobody looking at the dialog, so the page says it.
    await corners('Square').check();
    fails = true;
    await startSave();
    // The button that opens the dialog waits, so there is no second save to refuse.
    await saving.press('Enter');
    await expect(page.getByRole('dialog')).toBeHidden();
    answer();
    await expect(page.getByText('The version was not saved. Try again.')).toBeVisible();
    await expect(unsaved).toBeVisible();
    expect(sent).toBe(1);
    fails = false;

    // Each goes back to the saved corners while Square is on its way.
    const discard = page.getByRole('button', { name: 'Discard changes' });
    const reset = page.getByRole('button', { name: 'Reset corners' });
    let version = 1;
    for (const [name, takeBack] of [
      ['Undo', () => page.getByRole('button', { name: 'Undo corners' }).click()],
      ['Reset', () => reset.click()],
      ['Discard', () => discard.click()],
    ] as const) {
      await corners('Square').check();
      await startSave();
      await takeBack();
      await expect.poll(radius, name).toBe(start);
      answer();
      await expect(page.getByText(`Version ${++version} saved.`), name).toBeVisible();
      await expect(unsaved, name).toBeVisible();
      expect(await radius(), name).toBe(start);
      if (name === 'Discard') {
        // What was discarded comes back, and none of it is newer than that.
        await page
          .locator('[data-state="open"]')
          .getByRole('button', { name: 'Undo', exact: true })
          .click();
        await expect.poll(radius).toBe('0px');
        await expect(page.getByText('Your newer edits were kept.')).toBeHidden();
        await expect(unsaved).toBeHidden();
      } else {
        await startSave();
        answer();
        await expect(page.getByText(`Version ${++version} saved.`), name).toBeVisible();
        await expect(unsaved, name).toBeHidden();
      }
    }

    // Redo takes an edit away too, when it is the one of a Reset.
    await openTab(page, 'Font');
    await page.getByRole('radio', { name: 'Nunito' }).check();
    await page.getByRole('button', { name: 'Reset font' }).click();
    await page.getByRole('button', { name: 'Undo reset of font' }).click();
    await startSave();
    await page.getByRole('button', { name: 'Redo reset of font' }).click();
    answer();
    await expect(page.getByText(`Version ${++version} saved.`)).toBeVisible();
    await expect(page.getByTestId('preview')).toHaveCSS('font-family', /^"?Inter/);
    await expect(unsaved).toBeVisible();
    await page.reload();
    await expect(page.getByTestId('preview')).toHaveCSS('font-family', /^"?Inter/);
  });
});

test.describe('a session that ended', () => {
  test.use({ allowedErrors: /status of 401/ });

  test('offers to sign in again, and keeps the edits', async ({ page, context, sharedSet }) => {
    await openShared(page, sharedSet);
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

test('forced colors keep colors and show what is selected', async ({ page, sharedSet }) => {
  await page.emulateMedia({ forcedColors: 'active' });
  await openShared(page, sharedSet);
  const style = (locator: Locator, property: string) =>
    locator.evaluate((element, name) => getComputedStyle(element).getPropertyValue(name), property);

  await openTab(page, 'Shape');
  const square = page.locator('.choice', { hasText: 'Square' });
  const background = await style(square, 'background-color');
  await page.getByRole('radio', { name: 'Square' }).check();
  await expect(square).not.toHaveCSS('background-color', background);
  // Also with the pointer on it, as here: the same as a chosen card without the pointer.
  const spacing = page.getByRole('group', { name: 'Spacing' }).locator('.choice:has(:checked)');
  expect(await style(square, 'background-color')).toBe(await style(spacing, 'background-color'));
  // The mark is as clear as the name next to it.
  const mark = square
    .locator('.choice-name')
    .evaluate((name) => [getComputedStyle(name, '::after').color, getComputedStyle(name).color]);
  const [markColor, nameColor] = await mark;
  expect(markColor).toBe(nameColor);
  // The pictures of the others still have their parts.
  const picture = page.locator('.choice', { hasText: 'Subtle' }).locator('.shape');
  expect(await style(picture.locator('.shape-button').first(), 'background-color')).not.toBe(
    await style(picture, 'background-color'),
  );

  const current = page.getByRole('link', { name: 'Edit', exact: true });
  const other = page.getByRole('link', { name: 'History and releases' });
  expect(await style(current, 'border-bottom-color')).not.toBe(
    await style(other, 'border-bottom-color'),
  );

  await openTab(page, 'Colors');
  await expect(page.locator('.brand-scale > span').nth(6)).toHaveCSS(
    'background-color',
    'rgb(37, 87, 214)',
  );
  await openGroup(page, 'Theme colors');
  await expect(page.locator('.sample').first()).toHaveCSS('forced-color-adjust', 'none');
  await expect(mainButton(page)).toHaveCSS('background-color', 'rgb(37, 87, 214)');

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
