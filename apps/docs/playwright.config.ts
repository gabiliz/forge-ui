import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? 'github' : 'list',
  // Uses the installed Chrome (also present on GitHub runners), so there is no browser download.
  // The locale and time zone differ from the build's on purpose, to expose hydration mismatches.
  use: {
    channel: 'chrome',
    baseURL: 'http://localhost:4173',
    locale: 'pt-BR',
    timezoneId: 'Pacific/Kiritimati',
  },
  webServer: {
    command: 'serve out -l 4173 --no-clipboard',
    url: 'http://localhost:4173',
    reuseExistingServer: !process.env.CI,
  },
});
