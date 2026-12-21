import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    channel: 'chrome',
    baseURL: 'http://localhost:4190',
    viewport: { width: 1440, height: 900 },
  },
  webServer: {
    command: 'pnpm --filter @gabiliz/forge-api e2e-server',
    url: 'http://localhost:4190/api/health',
    timeout: 180_000,
    gracefulShutdown: { signal: 'SIGTERM', timeout: 15_000 },
    reuseExistingServer: false,
    stdout: 'ignore',
  },
});
