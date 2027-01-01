import { defineConfig } from '@playwright/test';

const computer = { width: 1280, height: 800 }, phone = { width: 390, height: 844 };

export default defineConfig({
  testDir: 'tests',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: { baseURL: 'http://localhost:4321' },
  webServer: {
    command: 'pnpm build && pnpm preview --port 4321 --ignore-lock',
    url: 'http://localhost:4321',
    reuseExistingServer: !process.env.CI,
  },
  projects: [
    { name: 'computer', use: { viewport: computer } },
    { name: 'phone', use: { viewport: phone, hasTouch: true, isMobile: true } },
    { name: 'firefox', use: { browserName: 'firefox', viewport: computer } },
    { name: 'safari', timeout: 90_000, use: { browserName: 'webkit', viewport: computer } },
    { name: 'safari phone', timeout: 90_000, use: { browserName: 'webkit', viewport: phone, hasTouch: true, isMobile: true } },
  ],
});
