import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const app = join(import.meta.dirname, '../app');
const routes = (readdirSync(app, { recursive: true }) as string[])
  .filter((file) => file.endsWith('page.mdx'))
  .map((file) => `/${file.replace(/\/?page\.mdx$/, '')}`);

const themes = ['light', 'dark', 'high-contrast'] as const;

/** Collects console errors, uncaught exceptions and failed requests while a page is used. */
function watchErrors(page: import('@playwright/test').Page) {
  const errors: string[] = [];
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('response', (response) => {
    if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`);
  });
  return errors;
}

for (const route of routes) {
  for (const theme of themes) {
    test(`${route} (${theme}) has no axe violations or errors`, async ({ page }) => {
      const errors = watchErrors(page);
      await page.addInitScript((value) => localStorage.setItem('forge-theme', value), theme);
      await page.goto(route);
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
      // Open every code block so its contrast is checked too.
      for (const summary of await page.locator('summary').all()) await summary.click();

      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(
        violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`),
      ).toEqual([]);
      expect(errors).toEqual([]);
    });
  }
}

test('no page scrolls sideways on a 320px screen', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  for (const route of routes) {
    await page.goto(route);
    // Calendars render after hydration, once the visitor's date is known.
    if (/^\/$|calendar/.test(route)) await expect(page.getByRole('grid').first()).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, route).toBe(0);
  }
});

test('open popups have no axe violations', async ({ page }) => {
  await page.goto('/components/dialog');
  await page.getByRole('button', { name: 'Edit profile' }).click();
  await expect(page.getByRole('dialog', { name: 'Edit profile' })).toBeVisible();
  // Contrast is only meaningful once the entry animation has finished.
  await page.evaluate(() => Promise.allSettled(document.getAnimations().map((a) => a.finished)));
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

  await page.goto('/components/combobox');
  await page.getByRole('combobox', { name: 'City' }).press('ArrowDown');
  await expect(page.getByRole('listbox')).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

  await page.goto('/components/date-picker');
  await page.getByRole('button', { name: /Appointment/ }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test('the popups of the other components have no axe violations either', async ({ page }) => {
  const check = async () => {
    await page.evaluate(() => Promise.allSettled(document.getAnimations().map((a) => a.finished)));
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  };
  await page.goto('/components/select');
  await page.getByRole('combobox', { name: 'Role' }).click();
  await expect(page.getByRole('listbox')).toBeVisible();
  await check();

  await page.goto('/components/popover');
  await page.getByRole('button', { name: 'Share' }).click();
  await expect(page.getByLabel('Email')).toBeFocused();
  await check();

  await page.goto('/components/tooltip');
  await page.getByRole('button', { name: 'Publish' }).first().hover();
  await expect(page.getByRole('tooltip')).toBeVisible();
  await check();

  await page.goto('/components/toast');
  await page.getByRole('button', { name: 'Archive' }).click();
  await expect(page.getByRole('button', { name: 'Undo' })).toBeVisible();
  await check();
});

test('nested menus open with the mouse, fit on the screen and run the action', async ({ page }) => {
  await page.goto('/components/dropdown-menu');
  await page.getByRole('button', { name: 'Actions' }).click();
  await page.getByRole('menuitem', { name: 'Export as' }).hover();
  await page.getByRole('menuitem', { name: 'Image' }).hover();
  const svg = page.getByRole('menuitem', { name: 'SVG' });
  await expect(svg).toBeInViewport({ ratio: 1 });
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await svg.click();
  await expect(page.getByText('Last action: SVG')).toBeVisible();
  await expect(page.getByRole('menu')).toHaveCount(0);
});

test('menus, selects and popovers work by touch on a phone', async ({ browser }) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  const page = await context.newPage();
  await page.goto('/components/dropdown-menu');
  await page.getByRole('button', { name: 'Actions' }).tap();
  await page.getByRole('menuitem', { name: 'Export as' }).tap();
  await page.getByRole('menuitem', { name: 'PDF' }).tap();
  await expect(page.getByText('Last action: PDF')).toBeVisible();

  await page.goto('/components/select');
  await page.getByRole('combobox', { name: 'Role' }).tap();
  await page.getByRole('option', { name: 'Editor' }).tap();
  await expect(page.getByRole('combobox', { name: 'Role' })).toHaveText('Editor');

  await page.goto('/components/tooltip');
  await page.getByRole('button', { name: 'About publishing' }).tap();
  await expect(page.getByRole('dialog', { name: 'About publishing' })).toBeInViewport({ ratio: 1 });
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await context.close();
});

test('the theme choice survives a reload', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Theme').selectOption('dark');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.getByLabel('Theme')).toHaveValue('dark');
});

test('the calendar uses the visitor’s date and locale', async ({ page }) => {
  await page.goto('/components/calendar');
  const today = await page.evaluate(() => {
    const now = new Date();
    return [now.getFullYear(), now.getMonth() + 1, now.getDate()]
      .map((n) => String(n).padStart(2, '0'))
      .join('-');
  });
  const calendar = page.getByRole('grid').first();
  await expect(calendar.locator('[aria-current="date"]')).toHaveAttribute('data-date', today);
  await expect(calendar.getByRole('columnheader').first()).toHaveText('dom.');
});

test('virtualized options stay visible while paging with the keyboard', async ({ page }) => {
  await page.goto('/components/combobox');
  const input = page.getByRole('combobox', { name: 'Part number' });
  await input.press('ArrowDown');
  for (let i = 0; i < 30; i++) await input.press('PageDown');
  const id = await input.getAttribute('aria-activedescendant');
  await expect(page.locator(`[id="${id}"]`)).toHaveText('Part 00300');
  await expect(page.locator(`[id="${id}"]`)).toBeInViewport({ ratio: 1 });
  expect(await page.getByRole('option').count()).toBeLessThan(40);
});

test('the menu is collapsed on small screens and works from the keyboard', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const link = page.getByRole('link', { name: 'TextField' });
  await expect(link).toBeHidden();
  await page.getByRole('button', { name: 'Menu' }).press('Enter');
  await expect(link).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await link.press('Enter');
  await expect(page.getByRole('heading', { level: 1, name: 'TextField' })).toBeVisible();
  await expect(link).toBeHidden();
});

test('the menu stays reachable at the end of a page on small screens', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/components/combobox');
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  const menu = page.getByRole('button', { name: 'Menu' });
  await expect(menu).toBeInViewport({ ratio: 1 });

  const links = page.locator('#nav-links');
  await menu.click();
  await expect(links).toBeInViewport();
  await page.keyboard.press('Escape');
  await expect(links).toBeHidden();
  await expect(menu).toBeFocused();

  await menu.click();
  await page.getByRole('contentinfo').click({ position: { x: 2, y: 2 } });
  await expect(links).toBeHidden();

  await menu.click();
  await page.getByRole('link', { name: 'DatePicker', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'DatePicker' })).toBeInViewport();
});

test('the home page showcase changes its own theme and books a review', async ({ page }) => {
  await page.goto('/');
  const box = page.getByRole('region', { name: 'Components in use' });
  const pageTheme = await page.locator('html').getAttribute('data-theme');
  for (const name of ['Dark', 'High contrast', 'Light']) {
    await box.getByRole('radio', { name }).check();
    await expect(box).toHaveAttribute('data-theme', name.toLowerCase().replace(' ', '-'));
    // Colors fade in; measure contrast once they settle.
    await page.evaluate(() => Promise.allSettled(document.getAnimations().map((a) => a.finished)));
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  }
  expect(await page.locator('html').getAttribute('data-theme')).toBe(pageTheme);

  await box.getByRole('button', { name: 'Book review' }).click();
  await expect(box.getByText('Choose a day first.')).toBeVisible();
  await box.getByRole('gridcell').getByRole('button', { disabled: false }).first().click();
  await box.getByRole('button', { name: 'Book review' }).click();
  await expect(box.getByText(/^Booked with Ada Lovelace on /)).toBeVisible();
});

test('a Button rendered as a link looks like a button', async ({ page }) => {
  await page.goto('/components/button');
  const color = await page
    .getByRole('button', { name: 'Outline' })
    .evaluate((element) => getComputedStyle(element).color);
  await expect(page.getByRole('link', { name: 'Get started' })).toHaveCSS('color', color);
});

test('the menu marks the current page', async ({ page }) => {
  const current = page.locator('nav [aria-current="page"]');
  await page.goto('/');
  await expect(current).toHaveText('Overview');
  await page.getByRole('link', { name: 'Theming' }).click();
  await expect(current).toHaveText('Theming');
  await page.reload();
  await expect(current).toHaveText('Theming');
});
