import { defineConfig } from '@playwright/test';
const baseURL = 'http://127.0.0.1:5180';
export default defineConfig({
  workers: 1,
  timeout: 480000,
  expect: { timeout: 20000 },
  retries: 0,
  use: {
    baseURL,
    launchOptions: { executablePath: process.env.CHROMIUM, args: ['--disable-gpu', '--enable-unsafe-swiftshader'] },
    screenshot: 'only-on-failure',
    trace: { mode: 'retain-on-failure', screenshots: false, snapshots: false },
    actionTimeout: 90000,
  },
  projects: [
    [1280, 800, false],
    [1280, 800, true],
    [1024, 768, true],
    [820, 1180, true],
  ].map(([width, height, hasTouch]) => ({ name: hasTouch ? 'touch-' + width : 'desktop', use: { viewport: { width, height }, hasTouch } })),
});
