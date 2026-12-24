import { expect, type Page, test } from '@playwright/test';

// These run in a real browser because jsdom lets an element inside an `inert` subtree take focus.

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });

async function openWithKeyboard(page: Page, trigger: string, dialog: string) {
  await button(page, trigger).press('Enter');
  // Focus moves in after the dialog renders, and Escape only works from inside it.
  await expect(page.getByRole('dialog', { name: dialog }).locator(':focus')).toBeVisible();
}

const dismissals: Record<string, (page: Page) => Promise<void>> = {
  Escape: (page) => page.keyboard.press('Escape'),
  DialogClose: (page) => button(page, 'Save').click(),
  'an overlay click': (page) =>
    page.getByTestId('dialog-overlay').click({ position: { x: 5, y: 5 } }),
};

const examples = [
  { kind: 'uncontrolled', story: 'default', trigger: 'Edit profile', title: 'Edit profile' },
  {
    kind: 'controlled',
    story: 'controlled-with-guard',
    trigger: 'Write a note',
    title: 'New note',
  },
];

for (const { kind, story, trigger, title } of examples) {
  for (const [name, dismiss] of Object.entries(dismissals)) {
    test(`${kind} dialog returns focus to its trigger after ${name}`, async ({ page }) => {
      await page.goto(`/iframe?id=components-dialog--${story}&viewMode=story`);
      await openWithKeyboard(page, trigger, title);
      await dismiss(page);
      await expect(page.getByRole('dialog')).toHaveCount(0);
      await expect(button(page, trigger)).toBeFocused();
    });
  }
}

test('nested dialogs return focus one level at a time', async ({ page }) => {
  await page.goto('/iframe?id=components-dialog--nested&viewMode=story');
  await openWithKeyboard(page, 'Open settings', 'Settings');
  await openWithKeyboard(page, 'Delete account…', 'Are you sure?');

  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(1);
  await expect(button(page, 'Delete account…')).toBeFocused();

  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(button(page, 'Open settings')).toBeFocused();
});
