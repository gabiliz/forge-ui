import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';

const app = join(import.meta.dirname, '../app');
const pages = (readdirSync(app, { recursive: true }) as string[])
  .filter((file) => /(^|\/)page\.(mdx|tsx)$/.test(file))
  .map((file) => ({
    route: `/${file.replace(/\/?page\.\w+$/, '')}`,
    heading: /^# (.+)$/m.exec(readFileSync(join(app, file), 'utf8'))?.[1],
  }));

test('every page has a title and a description of its own', async ({ page }) => {
  const titles = new Map<string, string>();
  for (const { route, heading } of pages) {
    await page.goto(route);
    const title = await page.title();
    // The home page has no heading in its source, and is the site itself.
    if (route === '/') expect(title).toBe('Forge UI');
    else expect(title, route).toBe(`${heading} · Forge UI`);
    expect(titles.get(title), `${route} has the title of another page`).toBeUndefined();
    titles.set(title, route);
    await expect(page.locator('meta[name="description"]'), route).toHaveAttribute('content', /\S/);
  }
});

test('every table region is named after what it holds', async ({ page }) => {
  for (const { route } of pages) {
    await page.goto(route);
    const names = await page
      .locator('main section.table-scroll')
      .evaluateAll((regions) => regions.map((region) => region.getAttribute('aria-label')));
    expect(names, route).not.toContain('Table');
    expect(names, route).not.toContain(null);
    expect(new Set(names).size, `${route} repeats a table name`).toBe(names.length);
  }
  await page.goto('/components/select');
  await expect(page.getByRole('region', { name: 'Keyboard' })).toBeVisible();
});

test('color swatches keep their color in forced colors', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active' });
  await page.goto('/tokens');
  await expect(page.locator('.swatch').first()).toHaveCSS('forced-color-adjust', 'none');
});
