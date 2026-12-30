import { expect, type Locator, type Page } from '@playwright/test';
import { readPalettes } from '../src/editor/palette-storage.ts';
import {
  expectNoViolations,
  field,
  mainButton,
  newSet,
  openGroup,
  openShared,
  openTab,
  overflowing,
  save,
  test,
} from './helpers.ts';

const mainColor = (page: Page) => field(page, 'Main color');
const tint = (page: Page) => field(page, 'Tint of the grays');
const yourColors = (page: Page) => page.getByRole('region', { name: 'Your colors' });
const undoIn = (page: Page) => page.getByRole('button', { name: /^Undo/ });
const button = (page: Page, name: string | RegExp) =>
  page.getByRole('button', { name, exact: true });
const generate = (page: Page) => button(page, 'Generate');
const generated = (page: Page) => page.locator('.generated code').allTextContents();
const live = (page: Page) => page.locator('.editor-page > [role="status"]');
const token = (page: Page, id: string) => page.locator(`[data-token="${id}"] input`);
/** The element with the focus, or null while the focus is lost. */
const focusedToken = (page: Page) =>
  page.evaluate(
    () => document.activeElement?.closest('[data-token]')?.getAttribute('data-token') ?? null,
  );
const isFullyVisible = (cell: Locator) =>
  cell.evaluate((element) => {
    const range = document.createRange();
    range.selectNodeContents(element);
    const text = range.getBoundingClientRect();
    const frame = element.closest('table')?.parentElement?.getBoundingClientRect();
    return frame !== undefined && text.left >= frame.left + 4 && text.right <= frame.right - 4;
  });

test('a suggested palette applies at once, and its roles can change', async ({
  page,
  sharedSet,
}) => {
  await openShared(page, sharedSet);
  await expect(page.getByRole('radio', { name: /haze|oven/ })).toHaveCount(2);
  await page.getByRole('radio', { name: /^Lilac haze/ }).check();
  await expect(mainButton(page)).toHaveCSS('background-color', 'rgb(167, 127, 208)');
  await expect(mainColor(page)).toHaveValue('#a77fd0');
  await expect(tint(page)).toHaveValue('#f0e8f6');
  await expect(yourColors(page)).toContainText('From Lilac haze');

  // Another color of the palette as the main one.
  await yourColors(page)
    .getByRole('group', { name: 'Main color' })
    .getByRole('button', { name: /#f2c9d6/ })
    .click();
  await expect(mainColor(page)).toHaveValue('#f2c9d6');
  await expect(tint(page)).toHaveValue('#f0e8f6');
  await expect(page.getByRole('radio', { name: /^Lilac haze/ })).not.toBeChecked();

  await button(page, 'No tint').click();
  await expect(button(page, 'No tint')).toHaveAttribute('aria-pressed', 'true');
  await expect(tint(page)).toHaveValue('');
  await expect(yourColors(page)).toContainText('From Lilac haze');

  // Text that is not a color goes away with the next change, wherever that comes from.
  await mainColor(page).fill('blu');
  await expect(mainColor(page)).toHaveAttribute('aria-invalid', 'true');
  await page.getByRole('radio', { name: /^Harbor/ }).check();
  await expect(mainColor(page)).toHaveValue(/^#/);
  await expect(mainColor(page)).not.toHaveAttribute('aria-invalid', 'true');
  await undoIn(page).click();
  await expect(mainColor(page)).toHaveValue('#f2c9d6');
  // Also when the color is the same after it.
  await mainColor(page).fill('blu');
  await undoIn(page).click();
  await expect(tint(page)).toHaveValue('#f0e8f6');
  await expect(mainColor(page)).toHaveValue('#f2c9d6');
  await page.getByRole('button', { name: /^Redo/ }).click();
  await expect(tint(page)).toHaveValue('');

  // A color of one's own keeps the others within reach, but this is no longer that palette.
  await mainColor(page).fill('#0b5cad');
  await expect(yourColors(page)).toContainText('Changed from Lilac haze');
  await expect(yourColors(page).getByRole('button', { name: /#f2c9d6/ })).toHaveCount(2);

  await button(page, 'Use the default colors').click();
  await expect(mainColor(page)).toHaveValue('#2557d6');
  await expect(yourColors(page)).not.toContainText('Lilac haze');
  await expect(page.getByText('Unsaved changes')).toBeHidden();
  // Pressed again it changes nothing, but it says so again, now and not after a later change.
  const said = await live(page).textContent();
  expect(said).toContain('Default colors in use.');
  await button(page, 'Use the default colors').click();
  await expect.poll(() => live(page).textContent()).not.toBe(said);
  await expect(live(page)).toHaveText('Default colors in use.');
});

test('a value that is not a color does not break the Colors tab', async ({ page, sharedSet }) => {
  await openShared(page, sharedSet);
  await openTab(page, 'From a color');
  const palettes = page.getByRole('group', { name: 'Palettes from your main color' });
  const sorry = page.getByText(/^The main color is not a solid color now\./);
  const draft = (values: object) =>
    page.evaluate((edits) => {
      const id = location.pathname.split('/').at(-1);
      localStorage.setItem(`forge-studio-draft:${id}`, JSON.stringify(edits));
    }, values);

  await openGroup(page, 'Palette');
  await field(page, 'brand.600').press('End');
  await field(page, 'brand.600').press('Backspace');
  for (const value of ['#2557d', '#2557d680']) {
    await field(page, 'brand.600').fill(value);
    await openTab(page, 'Colors');
    await expect(sorry).toBeVisible();
    await expect(mainColor(page)).toHaveValue('');
    await expect(mainColor(page)).toHaveAttribute('aria-invalid', 'true');
    await expectNoViolations(page, { exclude: ['.preview'] });
    // The tint does not need it.
    await tint(page).fill('#f3e0ec');
    await expect(button(page, 'No tint')).toHaveAttribute('aria-pressed', 'false');
    await button(page, 'No tint').click();
    await expect(button(page, 'No tint')).toHaveAttribute('aria-pressed', 'true');
    await openGroup(page, 'Palette');
    await expect(field(page, 'brand.600')).toHaveValue(value);
  }
  await openTab(page, 'Colors');
  await mainColor(page).fill('#0b5cad');
  await expect(palettes).toBeVisible();
  await expect(mainButton(page)).toHaveCSS('background-color', 'rgb(11, 92, 173)');

  // The same from an earlier visit, and with grays or a theme that point nowhere.
  for (const [id, value, works] of [
    ['core/color.json#color.brand.600', '#2557d', false],
    ['core/color.json#color.brand.600', 12, false],
    ['themes/light.json#color.accent.default', '{color.brand.999}', false],
    ['core/color.json#color.gray.600', '#8', true],
    ['themes/light.json#color.bg.canvas', 'nope', true],
  ] as const) {
    await draft({ [id]: value });
    await page.reload();
    await openTab(page, 'From a color');
    await expect(works ? palettes : sorry).toBeVisible();
    await button(page, 'No tint').click();
    await expect(button(page, 'No tint')).toHaveAttribute('aria-pressed', 'true');
  }
});

test('a palette can come from a color or from pasted text', async ({ page, sharedSet }) => {
  await openShared(page, sharedSet);
  await openTab(page, 'From a color');
  await page.getByRole('radio', { name: /^Triadic/ }).check();
  await expect(mainColor(page)).toHaveValue('#2557d6');
  await expect(tint(page)).toHaveValue(/^#[0-9a-f]{6}$/);

  await openTab(page, 'Paste');
  const text = page.getByLabel('Your palette');
  await text.fill('#f3e0ec, #ca9ce');
  await button(page, 'Use these colors').click();
  await expect(text).toBeFocused();
  await expect(text).toHaveAccessibleDescription(/"ca9ce" is not a hex color/);
  await expectNoViolations(page);
  await expect(mainColor(page)).toHaveValue('#2557d6');

  await text.fill('https://coolors.co/f3e0ec-ead5e6-f2befc-ca9ce1-685f74');
  await expect(text).not.toHaveAccessibleDescription(/not a hex color/);
  await button(page, 'Use these colors').click();
  await expect(mainColor(page)).toHaveValue('#ca9ce1');
  await expect(tint(page)).toHaveValue('#f3e0ec');
  await expect(live(page)).toContainText('5 colors found and in use.');
});

test('the generator keeps locked colors, and goes back and forward', async ({
  page,
  context,
  sharedSet,
}) => {
  await openShared(page, sharedSet);
  await openTab(page, 'Generate');
  await generate(page).focus();
  await page.keyboard.press('Space');
  await expect(page.locator('.generated > li')).toHaveCount(5);
  const first = await generated(page);
  expect(first).toContain(await mainColor(page).inputValue());

  const locks = page.getByRole('button', { name: /^Lock / });
  await locks.nth(1).click();
  await locks.nth(3).click();
  await expect(locks.nth(1)).toHaveAttribute('aria-pressed', 'true');
  await generate(page).focus();
  await page.keyboard.press('Space');
  await expect.poll(() => generated(page)).not.toEqual(first);
  const second = await generated(page);
  expect([second[1], second[3]]).toEqual([first[1], first[3]]);
  await page.keyboard.press('Space');
  await expect.poll(() => generated(page)).not.toEqual(second);
  await expect(generate(page)).toBeFocused();
  const third = await generated(page);
  expect([third[1], third[3]]).toEqual([first[1], first[3]]);

  // The preview goes along.
  const back = button(page, 'Back to the previous palette');
  await back.click();
  expect(await generated(page)).toEqual(second);
  expect(second).toContain(await mainColor(page).inputValue());
  await back.click();
  expect(await generated(page)).toEqual(first);
  await expect(back).toHaveAttribute('aria-disabled', 'true');
  await button(page, 'Forward to the next palette').click();
  expect(await generated(page)).toEqual(second);

  // The results are still there after a look elsewhere.
  await openTab(page, 'Shape');
  await openTab(page, 'Colors');
  expect(await generated(page)).toEqual(second);

  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const clipboard = () => page.evaluate(() => navigator.clipboard.readText());
  await button(page, 'Copy as a list').click();
  await expect(page.getByText('List copied.')).toBeVisible();
  expect(await clipboard()).toBe(second.join(', '));
  // A second copy is read again, so the text has to go away first.
  await page.evaluate(() => {
    const texts: string[] = [];
    Object.assign(window, { texts });
    const status = document.querySelector('.generator [role="status"]');
    if (status)
      new MutationObserver(() => texts.push(status.textContent ?? '')).observe(status, {
        childList: true,
        characterData: true,
        subtree: true,
      });
  });
  await button(page, 'Copy as a list').click();
  await expect
    .poll(() => page.evaluate(() => (window as unknown as { texts: string[] }).texts))
    .toEqual(['', 'List copied.']);
  await button(page, 'Copy Coolors link').click();
  await expect(page.getByText('Coolors link copied.')).toBeVisible();
  expect(await clipboard()).toBe(
    `https://coolors.co/${second.map((color) => color.slice(1)).join('-')}`,
  );

  // With every color locked there is nothing to generate.
  for (const lock of await locks.all())
    if ((await lock.getAttribute('aria-pressed')) === 'false') await lock.click();
  await expect(generate(page)).toHaveAttribute('aria-disabled', 'true');
  await generate(page).press('Space');
  expect(await generated(page)).toEqual(second);

  // Undo takes the tokens back, and then this palette is no longer the one in the preview.
  await expect(page.getByText('In the preview', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: /^Undo/ }).click();
  await expect(page.getByText('In the preview', { exact: true })).toBeHidden();
  // The button goes away, and the focus stays close.
  await button(page, 'Use this palette').press('Enter');
  await expect(page.getByText('In the preview', { exact: true })).toBeVisible();
  await expect(page.locator('.generator h3')).toBeFocused();
});

test('a palette with the same two colors in use is announced and undone too', async ({
  page,
  sharedSet,
}) => {
  // The same palettes in every run, because not every pair of locked colors stays in use.
  await page.addInitScript(() => {
    let seed = 0;
    crypto.getRandomValues = (array) => {
      if (array instanceof Uint32Array) array.fill(++seed);
      return array;
    };
  });
  await openShared(page, sharedSet);
  await openTab(page, 'Generate');
  const name = page.locator('.generator h3');
  const roles = async () => [await mainColor(page).inputValue(), await tint(page).inputValue()];
  // Not every palette has a tint to lock.
  await expect(async () => {
    await generate(page).click();
    expect((await roles())[1]).not.toBe('');
  }).toPass();
  const [main, soft] = await roles();
  for (const color of new Set([main, soft]))
    await page.getByRole('button', { name: new RegExp(`^Lock .* ${color}$`) }).click();

  let same = false;
  let before: string[] = [];
  for (let i = 0; i < 20 && !same; i++) {
    before = await generated(page);
    const [oldMain, oldTint] = await roles();
    await generate(page).click();
    await expect.poll(() => generated(page)).not.toEqual(before);
    // The colors have their names in the message, so it cannot be the one from before.
    await expect(live(page)).toContainText(
      (await page.locator('.generated strong').allTextContents()).join(', '),
    );
    const [newMain, newTint] = await roles();
    same = oldMain === newMain && oldTint === newTint;
  }
  expect(same, 'no palette kept both colors').toBe(true);

  // Only the colors that are not in use change back, and that is said.
  const swatches = yourColors(page).getByRole('group', { name: 'Main color' }).getByRole('button');
  const palette = (await name.textContent()) ?? '';
  await undoIn(page).click();
  await expect(live(page)).toHaveText(`Undid ${palette}.`);
  for (const color of before)
    await expect(swatches.and(page.getByRole('button', { name: new RegExp(color) }))).toBeVisible();
  await openTab(page, 'Shape');
  await page.getByRole('radio', { name: 'Square' }).check();
  await expect(live(page)).toHaveText(`Undid ${palette}.`);
});

test('one step undoes and redoes each choice', async ({ page, sharedSet }) => {
  await openShared(page, sharedSet);
  const undo = page.getByRole('button', { name: /^Undo/ });
  const redo = page.getByRole('button', { name: /^Redo/ });
  await expect(undo).toHaveAttribute('aria-disabled', 'true');

  await page.getByRole('radio', { name: /^Harbor/ }).check();
  await page.getByRole('radio', { name: /^Fig jam/ }).check();
  await openTab(page, 'Shape');
  await page.getByRole('radio', { name: 'Square' }).check();
  await openTab(page, 'Colors');
  // Typing is one step, however many of its values were colors.
  await mainColor(page).fill('');
  await mainColor(page).pressSequentially('#a11d5c');
  await mainColor(page).press('Backspace');
  await mainColor(page).pressSequentially('d');
  await expect(mainColor(page)).toHaveValue('#a11d5d');

  await undo.press('Enter');
  await expect(undo).toBeFocused();
  await expect(live(page)).toContainText('Undid main color.');
  await expect(mainColor(page)).toHaveValue('#8c2f51');
  await expect(yourColors(page)).toContainText('From Fig jam');
  await expect(mainButton(page)).toHaveCSS('border-radius', '0px');
  await undo.press('Enter');
  await expect(mainButton(page)).toHaveCSS('border-radius', '8px');
  await undo.press('Enter');
  await expect(yourColors(page)).toContainText('From Harbor');
  await undo.press('Enter');
  await expect(mainColor(page)).toHaveValue('#2557d6');
  await expect(yourColors(page)).not.toContainText('Harbor');
  await expect(page.getByText('Unsaved changes')).toBeHidden();
  await expect(undo).toBeFocused();

  for (let i = 0; i < 4; i++) await redo.press('Enter');
  await expect(redo).toHaveAttribute('aria-disabled', 'true');
  await expect(mainColor(page)).toHaveValue('#a11d5d');
  await expect(yourColors(page)).toContainText('Changed from Fig jam');
});

test('contrast problems come with a fix that can be undone', async ({ page }) => {
  await newSet(page, 'Fixes');
  const saveButton = button(page, 'Save version');
  await openGroup(page, 'Palette');
  await field(page, 'gray.600').fill('#cccccc');
  await field(page, 'red.600').fill('#ff9999');
  await expect(saveButton).toBeDisabled();
  await expect(saveButton).toHaveAccessibleDescription(/2 contrast problems\. Fix them to save\./);

  await page.getByRole('button', { name: /^2 contrast problems/ }).press('Enter');
  const heading = page.locator('#problems-title');
  await expect(heading).toBeFocused();
  const problems = page.getByRole('region', { name: /contrast problems?$/ });
  await expect(problems).toContainText('Muted text is too light for');
  await expect(problems).toContainText('Error text is too light for');
  // The samples and the preview show the failing colors on purpose.
  await expectNoViolations(page, { exclude: ['.problem-sample', '.sample', '.preview'] });

  await problems
    .getByRole('button', { name: 'Fix this: muted text in the light theme' })
    .press('Enter');
  await expect(heading).toBeFocused();
  await expect(heading).toHaveText('1 contrast problem');
  await expect(live(page)).toContainText('Fixed. 1 contrast problem.');
  await expect(saveButton).toBeDisabled();
  await button(page, 'Undo contrast fix').click();
  await expect(heading).toHaveText('2 contrast problems');

  await button(page, 'Fix everything').press('Enter');
  await expect(heading).toBeFocused();
  await expect(heading).toHaveText('Contrast is good');
  await expect(saveButton).toBeEnabled();
  await button(page, 'Undo contrast fix').click();
  await expect(heading).toHaveText('2 contrast problems');
  await button(page, 'Fix everything').click();
  await button(page, 'Close contrast problems').press('Enter');
  await expect(page.getByRole('tab', { name: 'Advanced' })).toBeFocused();
  await save(page, 'Readable');
  await expect(page.getByText('Version 2 saved.')).toBeVisible();
  // The steps go with the save, because they began at the version before.
  await expect(button(page, 'Undo')).toHaveAttribute('aria-disabled', 'true');
});

test('a problem without a fix leads to its color, and so does an invalid value', async ({
  page,
  sharedSet,
}) => {
  await openShared(page, sharedSet);
  await openGroup(page, 'Palette');
  // Text and page end up with the same few grays, so no reference can help.
  await page.evaluate(() => {
    const id = location.pathname.split('/').at(-1);
    const names = [...document.querySelectorAll('[data-token^="core/color.json#"]')].map(
      (row) => row.getAttribute('data-token') ?? '',
    );
    localStorage.setItem(
      `forge-studio-draft:${id}`,
      JSON.stringify(Object.fromEntries(names.map((name) => [name, '#888888']))),
    );
  });
  await page.reload();
  await page.getByRole('button', { name: /contrast problems/ }).click();
  await expect(button(page, 'Fix everything')).toBeHidden();
  await expect(
    page.getByText(/^No two colors in the palette are far enough apart/).first(),
  ).toBeVisible();
  await button(page, 'Show the color').first().click();
  await expect.poll(() => focusedToken(page)).toMatch(/^core\/color\.json#color\.gray\./);

  await token(page, 'core/color.json#color.gray.900').fill('nope');
  await openTab(page, 'Shape');
  await page.getByRole('button', { name: /^1 value is not valid/ }).click();
  await expect.poll(() => focusedToken(page)).toBe('core/color.json#color.gray.900');
});

test('the chosen palette is kept after a reload, a save and Undo', async ({ page }) => {
  await newSet(page, 'Kept');
  const alternatives = yourColors(page).getByRole('group', { name: 'Main color' });
  const paste = async (colors: string) => {
    await openTab(page, 'Paste');
    await page.getByLabel('Your palette').fill(colors);
    await button(page, 'Use these colors').click();
  };
  await paste('#f3e0ec, #f2befc, #ca9ce1, #685f74');
  await expect(yourColors(page)).toContainText(/From \w+/);
  const name = await yourColors(page).locator('.hint').first().textContent();
  await page.reload();
  await expect(alternatives.getByRole('button')).toHaveCount(4);
  await expect(yourColors(page).locator('.hint').first()).toHaveText(name ?? '');
  await expect(tint(page)).toHaveValue('#f3e0ec');

  // Saved with the suggested message, as it is.
  await button(page, 'Save version').click();
  const message = page.getByLabel('What changed?');
  await expect(message).toHaveValue(/ palette$/);
  const suggested = await message.inputValue();
  expect(name).toContain(suggested.replace(/ palette$/, ''));
  await expect(page.getByRole('dialog').getByRole('listitem')).toHaveCount(2);
  await button(page, 'Save').click();
  await expect(page.getByText('Version 2 saved.')).toBeVisible();
  // The next version starts with a message of its own.
  await openTab(page, 'Font');
  await page.getByRole('radio', { name: 'Nunito' }).check();
  await button(page, 'Save version').click();
  await expect(message).toHaveValue('Font Nunito');
  await page.keyboard.press('Escape');
  await button(page, 'Undo font').click();
  await page.reload();
  await expect(alternatives.getByRole('button')).toHaveCount(4);

  // Discarding goes back to the palette of the saved version, and Undo to the newer one.
  await page.getByRole('radio', { name: /^Arcade/ }).check();
  await expect(alternatives.getByRole('button')).toHaveCount(5);
  await button(page, 'Discard changes').click();
  await expect(alternatives.getByRole('button')).toHaveCount(4);
  await page
    .locator('[data-state="open"]')
    .getByRole('button', { name: 'Undo', exact: true })
    .click();
  await expect(yourColors(page)).toContainText('From Arcade');
  await button(page, 'Reset your colors').click();
  await expect(alternatives.getByRole('button')).toHaveCount(4);
  await button(page, 'Undo reset of colors').click();
  await expect(yourColors(page)).toContainText('From Arcade');
  await page.reload();
  await expect(yourColors(page)).toContainText('From Arcade');

  // Another main color set by hand is not that palette, now or after a reload.
  await openGroup(page, 'Palette');
  await field(page, 'brand.600').fill('#0b5cad');
  await openTab(page, 'Colors');
  await expect(yourColors(page)).not.toContainText('From Arcade');
  await page.reload();
  await expect(yourColors(page)).toBeVisible();
  await expect(yourColors(page)).not.toContainText('From Arcade');
});

const STORED = {
  name: 'Stored',
  mood: '',
  colors: ['#a77fd0', '#112233'],
  roles: { main: '#a77fd0', tint: '#f0e8f6' },
};

test('stored palettes are checked before use', async ({ page, sharedSet }) => {
  await openShared(page, sharedSet);
  await page.getByRole('radio', { name: /^Lilac haze/ }).check();
  const reloadWith = async (palette: object) => {
    await page.evaluate((current) => {
      const key = `forge-studio-palette:${location.pathname.split('/').at(-1)}`;
      localStorage.setItem(key, JSON.stringify({ current, saved: null }));
    }, palette);
    await page.reload();
    await expect(mainColor(page)).toHaveValue('#a77fd0');
  };
  await reloadWith(STORED);
  await expect(yourColors(page)).toContainText('Stored');
  await reloadWith({ ...STORED, colors: ['#a77fd0', 'url(https://example.com/x)'] });
  await expect(yourColors(page)).not.toContainText('Stored');
});

// Outside the browser: a page load for each case would run into the API's rate limit.
test('a stored palette with any unexpected value is dropped', () => {
  const read = (text: string) => {
    const storage = { getItem: () => text };
    Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true });
    try {
      return readPalettes('set').current;
    } finally {
      Reflect.deleteProperty(globalThis, 'localStorage');
    }
  };
  const readWith = (change: object) =>
    read(JSON.stringify({ current: { ...STORED, ...change }, saved: null }));

  expect(readWith({ extra: 1 })).toEqual(STORED);
  for (const change of [
    { colors: ['#a77fd0', 'url(https://example.com/x)'] },
    { colors: '#a77fd0' },
    { colors: Array(11).fill('#a77fd0') },
    { name: { a: 1 } },
    { name: 'x'.repeat(101) },
    { mood: null },
    { roles: { main: '#a77fd0', tint: 'red' } },
    { roles: { main: 'red', tint: null } },
    { roles: null },
  ])
    expect(readWith(change), JSON.stringify(change)).toBeNull();
  for (const text of ['{"current":', 'null', '[]', '1']) expect(read(text), text).toBeNull();
});

test('the editor works when storage is blocked', async ({ page, sharedSet }) => {
  await openShared(page, sharedSet);
  await page.addInitScript(() => {
    for (const method of ['getItem', 'setItem', 'removeItem'] as const)
      Storage.prototype[method] = () => {
        throw new DOMException('Blocked', 'QuotaExceededError');
      };
  });
  await page.reload();
  await page.getByRole('radio', { name: /^Lilac haze/ }).check();
  await expect(yourColors(page)).toContainText('From Lilac haze');
  await button(page, 'Undo Lilac haze').click();
  await expect(mainColor(page)).toHaveValue('#2557d6');
  await button(page, 'Redo Lilac haze').click();
  await expect(mainColor(page)).toHaveValue('#a77fd0');
  await expect(button(page, 'Save version')).toBeEnabled();
});

test('the preview starts in the theme of the Studio, until one is chosen', async ({
  page,
  sharedSet,
}) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await openShared(page, sharedSet);
  const preview = page.getByTestId('preview');
  const studioTheme = page.getByLabel('Theme', { exact: true });
  await expect(preview).toHaveAttribute('data-theme', 'dark');
  await page.emulateMedia({ colorScheme: 'light' });
  await expect(preview).toHaveAttribute('data-theme', 'light');
  await studioTheme.selectOption('high-contrast');
  await expect(preview).toHaveAttribute('data-theme', 'high-contrast');

  await page.getByRole('radio', { name: 'Dark' }).check();
  await studioTheme.selectOption('light');
  await expect(preview).toHaveAttribute('data-theme', 'dark');
});

test('the preview can be skipped, and its pictures take no focus', async ({ page, sharedSet }) => {
  await openShared(page, sharedSet);
  await page.getByRole('radio', { name: 'Light', exact: true }).focus();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Skip the preview' })).toBeFocused();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Made by gabiliz.dev' })).toBeFocused();

  for (const [view, count] of [
    ['All themes', 3],
    ['Before and after', 2],
  ] as const) {
    await page.getByRole('radio', { name: view }).check();
    await expect(page.getByTestId('preview')).toHaveCount(count);
    await page.getByRole('region', { name: 'Sample app' }).focus();
    await page.keyboard.press('Tab');
    await expect(page.getByRole('link', { name: 'Made by gabiliz.dev' })).toBeFocused();
  }
  await page.getByRole('radio', { name: /^Lilac haze/ }).check();
  const buttons = page.getByTestId('preview').locator('button', { hasText: 'New order' });
  await expect(buttons.first()).toHaveCSS('background-color', 'rgb(37, 87, 214)');
  await expect(buttons.last()).toHaveCSS('background-color', 'rgb(167, 127, 208)');
});

for (const width of [320, 390]) {
  test(`at ${width}px the preview is one press away and shows everything`, async ({
    page,
    sharedSet,
  }) => {
    await page.setViewportSize({ width, height: 800 });
    await openShared(page, sharedSet);
    await expect(page.getByTestId('preview')).toBeHidden();
    const toggle = page.locator('.preview-toggle');
    await page.evaluate(() => window.scrollTo(0, 600));
    // Not `click()`, which can scroll the page first.
    await toggle.focus();
    const before = await page.evaluate(() => window.scrollY);
    expect(before).toBeGreaterThan(500);
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('preview')).toBeInViewport();
    await expect(toggle).toBeFocused();
    await expectNoViolations(page);

    for (const view of ['One theme', 'All themes', 'Before and after']) {
      await page.getByRole('radio', { name: view }).check();
      expect(await overflowing(page)).toEqual([]);
      const cells = page.getByTestId('preview').locator('table :is(th, td):visible');
      await expect(cells.first()).toBeAttached();
      for (const cell of await cells.all()) expect(await isFullyVisible(cell)).toBe(true);
    }

    await toggle.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('preview').first()).toBeHidden();
    expect(await page.evaluate(() => window.scrollY)).toBe(before);
  });
}
