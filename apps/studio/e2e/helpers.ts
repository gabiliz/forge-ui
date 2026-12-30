import AxeBuilder from '@axe-core/playwright';
import {
  type BrowserContext,
  test as base,
  type Cookie,
  expect,
  type Page,
  type WorkerInfo,
} from '@playwright/test';

interface TestFixtures {
  /** Null allows none. */
  allowedErrors: RegExp | null;
}

interface WorkerFixtures {
  session: Cookie[];
  /**
   * Address of a set with the default tokens. A user can have 20 sets, so the tests that do not save
   * share one per worker. Their edits stay in the browser of each test.
   */
  sharedSet: string;
}

/**
 * Gives a context the address of its worker, because the API allows 300 requests per minute for each
 * one. The `context` fixture has it already. Only for a context made with `browser.newContext()`.
 */
export async function useWorkerAddress(
  context: BrowserContext,
  { project, workerIndex }: Pick<WorkerInfo, 'project' | 'workerIndex'>,
) {
  const { origin } = new URL(project.use.baseURL ?? '');
  await context.route(
    // Only the Studio gets the header. Signing in redirects to GitHub, which would get it too, and
    // the static files have no limit.
    (url) => url.origin === origin && !/^\/(api\/auth\/github|assets\/)/.test(url.pathname),
    async (route, request) =>
      route.continue({
        headers: {
          ...(await request.allHeaders()),
          'x-forwarded-for': `10.0.0.${workerIndex + 1}`,
        },
      }),
  );
}

/** Fails a test when the page logs an error or breaks the content security policy. */
export const test = base.extend<TestFixtures, WorkerFixtures>({
  // The first request of a signed-out visitor asks who they are, and Chrome logs the 401.
  allowedErrors: [/status of 401/, { option: true }],
  // The API allows 20 sign-ins per minute, so each worker signs in once and its tests share that.
  session: [
    async ({ browser }, use, worker) => {
      const context = await browser.newContext({ baseURL: worker.project.use.baseURL ?? '' });
      await useWorkerAddress(context, worker);
      await signIn(await context.newPage());
      await use(await context.cookies());
      await context.close();
    },
    { scope: 'worker' },
  ],
  sharedSet: [
    async ({ browser, session }, use, worker) => {
      const context = await browser.newContext({ baseURL: worker.project.use.baseURL ?? '' });
      await useWorkerAddress(context, worker);
      await context.addCookies(session);
      const page = await context.newPage();
      await newSet(page, 'Shared');
      await use(page.url());
      await context.close();
    },
    { scope: 'worker' },
  ],
  // A test about signing in clears the cookies first.
  context: async ({ context, session }, use, testInfo) => {
    await useWorkerAddress(context, testInfo);
    await context.addCookies(session);
    await use(context);
  },
  page: async ({ page, allowedErrors }, use) => {
    const errors: string[] = [];
    page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
    page.on('pageerror', (error) => errors.push(error.message));
    await use(page);
    expect(errors.filter((text) => !allowedErrors?.test(text))).toEqual([]);
  },
});

/**
 * `exclude` is only for samples that show failing contrast on purpose. `preload: false` is for a page
 * with a stylesheet from Google: axe would fetch it itself, which the security policy refuses.
 */
export async function expectNoViolations(
  page: Page,
  { exclude = [] as string[], preload = true } = {},
) {
  await page.evaluate(() => Promise.allSettled(document.getAnimations().map((a) => a.finished)));
  const builder = exclude.reduce(
    (axe, selector) => axe.exclude(selector),
    new AxeBuilder({ page }).options({ preload }),
  );
  const { violations } = await builder.analyze();
  expect(
    violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`),
  ).toEqual([]);
}

/** For real, through the fake GitHub. */
export async function signIn(page: Page) {
  await page.goto('/');
  await page.getByRole('link', { name: 'Sign in with GitHub' }).click();
  await expect(page.getByRole('heading', { name: 'Token sets' })).toBeVisible();
}

/** Starts at the list of sets, signed in. */
export async function createSet(page: Page, name: string) {
  await page.getByLabel('Name').fill(name);
  await page.getByRole('button', { name: 'Create' }).click();
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
}

export async function newSet(page: Page, name: string) {
  await page.goto('/');
  await createSet(page, name);
}

/** For tests that never save. */
export async function openShared(page: Page, sharedSet: string) {
  await page.goto(sharedSet);
  await expect(page.getByRole('heading', { level: 1, name: 'Shared' })).toBeVisible();
}

export const openTab = (page: Page, name: string) => page.getByRole('tab', { name }).click();

export async function openGroup(page: Page, name: string) {
  await openTab(page, 'Advanced');
  await page.getByLabel('Group').selectOption(name);
}

export async function save(page: Page, message: string) {
  await page.getByRole('button', { name: 'Save version' }).click();
  await page.getByLabel('What changed?').fill(message);
  await page.getByRole('button', { name: 'Save', exact: true }).click();
}

export const field = (page: Page, name: string) => page.getByRole('textbox', { name, exact: true });
/** The main button of the sample app, which shows the main color. */
export const mainButton = (page: Page) =>
  page.getByTestId('preview').getByRole('button', { name: 'New order' });
/** What the page offers for sideways scrolling, which should be nothing. */
export const overflowing = (page: Page) =>
  page.evaluate(() => {
    const width = document.documentElement.clientWidth;
    if (document.documentElement.scrollWidth <= width) return [];
    return [...document.querySelectorAll('body *')]
      .filter((element) => element.getBoundingClientRect().right > width + 1)
      .map((element) => `${element.tagName}.${element.className}`);
  });
