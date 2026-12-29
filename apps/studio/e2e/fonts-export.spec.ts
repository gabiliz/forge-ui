import { readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import {
  type BrowserContext,
  test as base,
  expect,
  type Locator,
  type Page,
} from '@playwright/test';

type Session = Awaited<ReturnType<BrowserContext['storageState']>>;

const require = createRequire(import.meta.url);
/** Real fonts from the Studio's dependencies, so nothing is downloaded. The second one is variable. */
const STATIC_FONT = readFileSync(
  require.resolve('@fontsource/dm-mono/files/dm-mono-latin-400-normal.woff2'),
);
const VARIABLE_FONT = readFileSync(
  require.resolve('@fontsource-variable/dm-sans/files/dm-sans-latin-wght-normal.woff2'),
);

/** What the server answered when the editor loaded, by URL. */
type Answers = Map<string, { status: number; headers: Record<string, string>; body: Buffer }>;
interface Shared {
  session: Session;
  setUrl: string;
  answers: Answers;
}

/**
 * One sign-in and one token set for the whole file. Every spec shares one user and one address, and
 * the API limits both: 20 sign-ins and 300 requests per minute, and 20 sets per user. So the page and
 * its data are recorded once, from the real server and with its headers, and replayed to each test.
 * Unsaved edits stay in the browser, and each test has a browser of its own, so each one starts from
 * the same set. A test also fails when the page logs an error or breaks the content security policy.
 */
const test = base.extend<{ allowedErrors: RegExp | null }, { shared: Shared }>({
  shared: [
    async ({ browser }, use, workerInfo) => {
      const context = await browser.newContext({ baseURL: workerInfo.project.use.baseURL ?? '' });
      const page = await context.newPage();
      await page.goto('/');
      await page.getByRole('link', { name: 'Sign in with GitHub' }).click();
      await expect(page.getByRole('heading', { name: 'Token sets' })).toBeVisible();
      await page.getByLabel('Name').fill('Fonts and export');
      await page.getByRole('button', { name: 'Create' }).click();
      const heading = page.getByRole('heading', { level: 1, name: /^Fonts and export/ });
      await expect(heading).toBeVisible();
      const setUrl = page.url();

      // A page of its own, so that no answer to the page before it is read after it is gone.
      await page.close();
      const recorder = await context.newPage();
      const answers: Answers = new Map();
      const recording: Promise<void>[] = [];
      recorder.on('response', (response) => {
        if (response.url().includes('/assets/')) return;
        recording.push(
          response.body().then((body) => {
            answers.set(response.url(), {
              status: response.status(),
              headers: response.headers(),
              body,
            });
          }),
        );
      });
      await recorder.goto(setUrl);
      await expect(
        recorder.getByRole('heading', { level: 1, name: /^Fonts and export/ }),
      ).toBeVisible();
      await recorder.waitForLoadState('networkidle');
      await Promise.all(recording);
      const session = await context.storageState();
      await context.close();
      await use({ session, setUrl, answers });
    },
    { scope: 'worker' },
  ],
  storageState: async ({ shared }, use) => use(shared.session),
  allowedErrors: [null, { option: true }],
  page: async ({ page, allowedErrors, shared }, use) => {
    const errors: string[] = [];
    page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
    page.on('pageerror', (error) => errors.push(error.message));
    await page.route(
      (url) => shared.answers.has(url.href),
      (route) => route.fulfill(shared.answers.get(route.request().url()) ?? {}),
    );
    await page.goto(shared.setUrl);
    await expect(page.getByRole('heading', { level: 1, name: /^Fonts and export/ })).toBeVisible();
    await use(page);
    expect(errors.filter((text) => !allowedErrors?.test(text))).toEqual([]);
  },
});

// In order and in one worker, so the file signs in once.
test.describe.configure({ mode: 'default' });

/** Answers as Google Fonts would, and returns what was asked for. `Missing Font` does not exist. */
async function fakeGoogle(page: Page) {
  const requests: string[] = [];
  await page.route('https://fonts.googleapis.com/**', (route) => {
    const url = new URL(route.request().url());
    requests.push(url.href);
    const family = url.searchParams.get('family')?.split(':')[0] ?? '';
    if (family === 'Missing Font') return route.fulfill({ status: 400, body: 'Unknown family' });
    return route.fulfill({
      contentType: 'text/css',
      body: `@font-face { font-family: '${family}'; src: url(https://fonts.gstatic.com/fake.woff2); }`,
    });
  });
  await page.route('https://fonts.gstatic.com/**', (route) =>
    route.fulfill({
      contentType: 'font/woff2',
      headers: { 'access-control-allow-origin': '*' },
      body: STATIC_FONT,
    }),
  );
  return requests;
}

async function expectNoViolations(page: Page) {
  await page.evaluate(() => Promise.allSettled(document.getAnimations().map((a) => a.finished)));
  // With `preload`, axe fetches the stylesheets of other hosts itself, which the policy refuses.
  const { violations } = await new AxeBuilder({ page }).options({ preload: false }).analyze();
  expect(
    violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`),
  ).toEqual([]);
}

const panelOf = (page: Page) => page.getByRole('region', { name: 'Font', exact: true });
const section = (panel: Locator, name: 'Google Fonts' | 'Your own file') =>
  panel.locator('details', { has: panel.page().getByRole('heading', { name }) });
const summary = (panel: Locator, name: 'Google Fonts' | 'Your own file') =>
  section(panel, name).locator('summary');
const linkField = (panel: Locator) =>
  panel.getByRole('textbox', { name: 'Link or name of a font' });
const nameField = (panel: Locator) => panel.getByRole('textbox', { name: 'Name of this font' });
const fontFile = (name: string, buffer: Buffer = STATIC_FONT) => ({
  name,
  mimeType: 'font/woff2',
  buffer,
});

async function addFile(panel: Locator, fileName: string, buffer?: Buffer) {
  await summary(panel, 'Your own file').click();
  await panel.getByLabel('Choose a font file').setInputFiles(fontFile(fileName, buffer));
  await panel.getByRole('button', { name: 'Use this font' }).click();
}

/** Types a font by hand, the way the token list allows. */
async function typeFamily(page: Page, value: string) {
  await page.getByLabel('Group').selectOption('Typography');
  await page.getByRole('textbox', { name: 'font.family.sans', exact: true }).fill(value);
}

const openExport = (page: Page) => page.getByRole('button', { name: 'Use in a project' }).click();
const dialog = (page: Page) => page.getByRole('dialog');

test('one brand color themes the preview, and a project that loads the exported CSS', async ({
  page,
  context,
}) => {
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
  await openExport(page);
  await expectNoViolations(page);
  await page.getByRole('button', { name: 'Copy: Your theme' }).click();
  await expect(page.getByText('Copied: Your theme.')).toBeVisible();
  const css = await page.evaluate(() => navigator.clipboard.readText());

  await page.getByRole('tab', { name: 'For your AI agent' }).click();
  await expectNoViolations(page);
  await page.getByRole('button', { name: 'Copy instructions' }).click();
  await expect(page.getByText('Copied: the instructions.')).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain(css.trim());
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download as Markdown' }).click();
  expect((await download).suggestedFilename()).toBe('forge-ui-setup.md');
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

test('the export says when no theme is needed, and why a look is blocked', async ({
  page,
  context,
}) => {
  await openExport(page);
  await expect(dialog(page).getByText('No theme file is needed.')).toBeVisible();
  await expect(dialog(page).getByText('npm install @gabiliz/forge-react')).toBeVisible();
  // Without clipboard access the text is selected, so it can be copied by hand.
  await context.clearPermissions();
  await page.evaluate(() => {
    navigator.clipboard.writeText = () => Promise.reject(new Error('blocked'));
  });
  await page.getByRole('button', { name: 'Copy: Install' }).click();
  await expect(dialog(page).getByRole('status')).toContainText('blocked the copy of Install');
  expect(await page.evaluate(() => String(window.getSelection()))).toContain('npm install');
  await page.getByRole('button', { name: 'Close' }).click();

  await page.getByLabel('Group').selectOption('Palette');
  await page.getByRole('textbox', { name: 'gray.600', exact: true }).fill('#cccccc');
  await openExport(page);
  // Three backgrounds fail for one color: each is listed, and the reason is given once.
  await expect(dialog(page).getByText(/^In the light theme: Muted text/)).toHaveCount(3);
  await expect(dialog(page).getByText('People with low vision')).toHaveCount(1);
  for (const background of ['page', 'card', 'highlight'])
    await expect(
      dialog(page).getByText(new RegExp(`the ${background} background.*needs 4.5`)),
    ).toBeVisible();
  await expect(page.getByRole('tab')).toHaveCount(0);
  await expectNoViolations(page);
  await page.getByRole('button', { name: 'Back to the editor' }).click();
  await expect(page.getByRole('button', { name: 'Use in a project' })).toBeFocused();
});

test.describe('Google Fonts', () => {
  // The answer for a font that does not exist is a 400, which Chrome logs.
  test.use({ allowedErrors: /status of 400/ });

  test('loads only when asked, and shows what failed next to the request', async ({ page }) => {
    const requests = await fakeGoogle(page);
    const panel = panelOf(page);
    await expect(linkField(panel)).toBeHidden();
    await summary(panel, 'Google Fonts').press('Enter');
    await expect(linkField(panel)).toBeVisible();
    await linkField(panel).fill('Missing Font');
    expect(requests).toEqual([]);

    await linkField(panel).press('Enter');
    const alert = panel.getByRole('alert');
    await expect(alert).toContainText('Could not load "Missing Font"');
    await expect(alert).toHaveCount(1);
    await expect(linkField(panel)).toHaveAttribute('aria-invalid', 'true');
    await expect(linkField(panel)).toHaveAccessibleDescription(/Could not load "Missing Font"/);
    // A second try without weights, for a font that has none of them.
    expect(requests).toHaveLength(2);
    expect(requests[1]).not.toContain('wght');
    await expectNoViolations(page);
    // Closing the section puts the error away.
    await summary(panel, 'Google Fonts').click();
    await summary(panel, 'Google Fonts').click();
    await expect(panel.getByRole('alert')).toHaveCount(0);

    await linkField(panel).fill(
      'https://fonts.googleapis.com/css2?family=Lora&family=Roboto+Slab&display=swap',
    );
    await linkField(panel).press('Enter');
    await expect(panel.getByRole('group', { name: 'Which font?' })).toBeVisible();
    await panel.getByRole('button', { name: 'Use Lora' }).press('Enter');
    await expect(panel.getByRole('status').filter({ hasText: 'now Lora' })).toBeVisible();
    // The button went away, and the focus did not get lost.
    await expect(panel.getByRole('heading', { name: 'Font', exact: true })).toBeFocused();
    await expect(panel.getByRole('radio', { name: 'Lora' })).toBeChecked();
    await expect(linkField(panel)).toHaveValue('');
    await expect(page.getByTestId('preview')).toHaveCSS('font-family', /^Lora/);
    await expect(panel.getByRole('combobox', { name: 'Looks like' })).toHaveValue('serif');
    await expectNoViolations(page);

    await openExport(page);
    await expect(dialog(page).getByText('family=Lora:wght@400;500;600;700')).toBeVisible();
    await page.getByRole('button', { name: 'Close' }).click();

    // It comes back after a reload.
    await page.reload();
    await expect(panel.getByRole('radio', { name: 'Lora' })).toBeChecked();
    await expect
      .poll(() =>
        page.evaluate(() =>
          [...document.fonts].some(
            (face) => face.family.includes('Lora') && face.status === 'loaded',
          ),
        ),
      )
      .toBe(true);
    await panel.getByRole('button', { name: 'Remove Lora' }).click();
    await expect(page.locator('link[href*="fonts.googleapis.com"]')).toHaveCount(0);
  });

  test('a failure from a notice or a card stays there', async ({ page }) => {
    await fakeGoogle(page);
    const panel = panelOf(page);
    await typeFamily(page, 'Missing Font, sans-serif');
    await panel.getByRole('button', { name: 'Get it from Google Fonts' }).click();
    await expect(panel.getByRole('alert')).toContainText('Could not load "Missing Font"');
    await expect(section(panel, 'Google Fonts')).not.toHaveAttribute('open');

    // A font added on an earlier visit that Google no longer has.
    await page.evaluate(() =>
      localStorage.setItem('forge-studio-fonts', '{"Missing Font":{"source":"google"}}'),
    );
    await page.reload();
    await expect(panel.getByText('Missing Font did not load from Google Fonts')).toBeVisible();
    await panel.getByRole('button', { name: 'Try again' }).click();
    await expect(panel.getByRole('alert')).toContainText('Could not load');
    await expect(panel.getByRole('button', { name: 'Try again' })).toBeVisible();

    await panel.getByRole('radio', { name: 'Inter' }).check();
    await panel.getByRole('radio', { name: 'Missing Font' }).click();
    const card = panel.locator('.font-card', { hasText: 'did not load' });
    await expect(card.getByRole('alert')).toContainText('Could not load');
    await expect(panel.getByRole('alert')).toHaveCount(1);
  });
});

test('your own file is named, kept, replaced and exported', async ({ page }) => {
  const panel = panelOf(page);
  const input = panel.getByLabel('Choose a font file');
  await expect(input).toBeHidden();
  await summary(panel, 'Your own file').press('Enter');
  await input.setInputFiles(fontFile('broken.woff2', Buffer.from('not a font')));
  await expect(panel.getByRole('alert')).toContainText('it is not a font');
  await input.setInputFiles(fontFile('Brand_Sans-Regular.woff2', VARIABLE_FONT));
  await expect(panel.getByRole('alert')).toHaveCount(0);
  await expect(nameField(panel)).toBeFocused();
  await expect(nameField(panel)).toHaveValue('Brand Sans');
  await nameField(panel).fill('Inter');
  await nameField(panel).press('Enter');
  await expect(nameField(panel)).toHaveAccessibleDescription(/one of the ready fonts/);
  // Closing the section drops the file, instead of hiding it.
  await summary(panel, 'Your own file').click();
  await expect(panel.getByRole('status').filter({ hasText: 'was not added' })).toBeVisible();
  await summary(panel, 'Your own file').click();
  await expect(nameField(panel)).toBeHidden();

  await input.setInputFiles(fontFile('Brand_Sans-Regular.woff2', VARIABLE_FONT));
  await nameField(panel).press('Enter');
  await expect(panel.getByRole('radio', { name: 'Brand Sans' })).toBeChecked();
  await expect(input).toBeFocused();
  // A variable font needs its range of weights, or bold is faked.
  const weight = () =>
    page.evaluate(
      () => [...document.fonts].find((face) => face.family.includes('Brand Sans'))?.weight,
    );
  expect(await weight()).toBe('1 1000');
  await expectNoViolations(page);

  await page.reload();
  await expect(panel.getByRole('radio', { name: 'Brand Sans' })).toBeChecked();
  await expect.poll(weight).toBe('1 1000');
  // Read from the restored bytes, for the project that copies the CSS.
  await openExport(page);
  await expect(dialog(page).getByText('font-weight: 1 1000;').first()).toBeVisible();
  await page.getByRole('button', { name: 'Close' }).click();

  // With the section closed, replacing opens it and then the file chooser.
  await expect(input).toBeHidden();
  const chooser = page.waitForEvent('filechooser');
  await panel.getByRole('button', { name: 'Replace file of Brand Sans' }).press('Enter');
  await (await chooser).setFiles(fontFile('other.woff2'));
  await expect(input).toBeVisible();
  await expect(nameField(panel)).toHaveValue('Brand Sans');
  await panel.getByRole('button', { name: 'Replace and use' }).click();
  await expect.poll(weight).toBe('normal');

  await openExport(page);
  await expect(dialog(page).getByText('as brand-sans.woff2')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Download forge-font.css' })).toBeVisible();
  // The new file is not variable, so there is nothing to say about weights.
  await expect(dialog(page).getByText(/font-weight|variable font/)).toHaveCount(0);
});

test('warns about a font that is missing, not one that is installed', async ({ page }) => {
  const panel = panelOf(page);
  const warning = panel.getByText(/This browser does not have/);
  // Every system the tests run on has one of the two, and `monospace` differs from both.
  const installed = await page.evaluate(() => {
    const context = document.createElement('canvas').getContext('2d');
    const width = (family: string) => {
      if (!context) return 0;
      context.font = `72px ${family}`;
      return context.measureText('mmmmmlli0123').width;
    };
    return ['Arial', 'DejaVu Sans'].find((name) => width(`"${name}", serif`) !== width('serif'));
  });
  await typeFamily(page, `${installed}, sans-serif`);
  await expect(panel.getByText(`In use: ${installed}`)).toBeVisible();
  await expect(warning).toBeHidden();

  await typeFamily(page, 'Nope Sans, sans-serif');
  await expect(warning).toHaveText('This browser does not have Nope Sans');
  const chooser = page.waitForEvent('filechooser');
  await panel.getByRole('button', { name: 'Add the font file' }).press('Enter');
  await (await chooser).setFiles(fontFile('anything.woff2'));
  await expect(nameField(panel)).toBeVisible();
  await expect(nameField(panel)).toHaveValue('Nope Sans');
  await nameField(panel).press('Enter');
  await expect(warning).toBeHidden();

  // Removed, it is missing again, and choosing it from a set elsewhere asks for the file.
  await panel.getByRole('button', { name: 'Remove Nope Sans' }).click();
  await expect(warning).toBeVisible();
});

test('a file can be dropped, and full storage does not stop it', async ({ page }) => {
  await page.addInitScript(() => {
    const full = () => {
      throw new DOMException('Full', 'QuotaExceededError');
    };
    IDBObjectStore.prototype.put = full;
    const set = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key === 'forge-studio-fonts') full();
      set.call(this, key, value);
    };
  });
  await page.reload();
  const panel = panelOf(page);
  const data = await page.evaluateHandle(
    (bytes) => {
      const transfer = new DataTransfer();
      transfer.items.add(new File([new Uint8Array(bytes)], 'Dropped.woff2'));
      return transfer;
    },
    [...STATIC_FONT],
  );
  // Dragging over the closed section opens it.
  await summary(panel, 'Your own file').dispatchEvent('dragenter', { dataTransfer: data });
  const zone = panel.locator('.font-drop');
  await expect(zone).toBeVisible();
  await zone.dispatchEvent('dragover', { dataTransfer: data });
  await expect(zone).toHaveAttribute('data-over');
  await zone.dispatchEvent('drop', { dataTransfer: data });
  await nameField(panel).press('Enter');
  await expect(panel.getByText('This browser could not keep the file.')).toBeVisible();
  await expect(panel.getByRole('radio', { name: 'Dropped' })).toBeChecked();
});

test('fits a narrow screen with everything open', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await fakeGoogle(page);
  const panel = panelOf(page);
  await addFile(panel, 'A_rather_long_name_for_a_brand_font.woff2');
  await summary(panel, 'Google Fonts').click();
  const overflow = () =>
    page.evaluate(() => {
      const inside = document.querySelector('[role=dialog]');
      return [
        document.documentElement.scrollWidth - document.documentElement.clientWidth,
        inside ? inside.scrollWidth - inside.clientWidth : 0,
      ];
    });
  expect(await overflow()).toEqual([0, 0]);
  await openExport(page);
  expect(await overflow()).toEqual([0, 0]);
  await page.getByRole('tab', { name: 'For your AI agent' }).click();
  expect(await overflow()).toEqual([0, 0]);
});
