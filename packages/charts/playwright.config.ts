import { defineConfig } from '@playwright/test';
import pkg from '@playwright/test/package.json' with { type: 'json' };

const image = `mcr.microsoft.com/playwright:v${pkg.version}-noble`;

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  workers: '75%',
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  // One set of images for every machine, because the browser always runs in the same container.
  snapshotPathTemplate: '{testDir}/snapshots/{arg}{ext}',
  updateSnapshots: 'none',
  expect: { toHaveScreenshot: { maxDiffPixels: 20 } },
  use: {
    baseURL: 'http://localhost:6116',
    connectOptions: { wsEndpoint: 'ws://127.0.0.1:6117/', exposeNetwork: '<loopback>' },
    viewport: { width: 640, height: 480 },
    locale: 'en-US',
    timezoneId: 'UTC',
    contextOptions: { reducedMotion: 'reduce' },
  },
  webServer: [
    {
      command: 'serve storybook-static -l 6116 --no-clipboard',
      url: 'http://localhost:6116',
      reuseExistingServer: !process.env.CI,
    },
    {
      // Fonts and antialiasing differ between systems and processors, so both are pinned here.
      command: [
        'docker run --rm --init --platform linux/amd64 --ipc=host -p 127.0.0.1:6117:6117',
        `${image} npx -y playwright@${pkg.version} run-server --port 6117 --host 0.0.0.0`,
      ].join(' '),
      // Not `port`: Docker accepts connections before the browser server is ready.
      url: 'http://127.0.0.1:6117/',
      reuseExistingServer: !process.env.CI,
      timeout: 300_000,
      gracefulShutdown: { signal: 'SIGTERM', timeout: 10_000 },
    },
  ],
});
