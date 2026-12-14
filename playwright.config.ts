import { defineConfig, devices } from '@playwright/test';

const host = '127.0.0.1';
const port = 4173;
export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  workers: 3,
  reporter: 'list',
  timeout: 35_000,
  expect: { timeout: 7000 },
  use: {
    ...devices['Desktop Chrome'],
    viewport: { width: 1366, height: 768 },
    baseURL: `http://${host}:${port}`,
    trace: 'retain-on-failure',
    launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] },
  },
  webServer: {
    command: `node node_modules/vite/bin/vite.js preview --host ${host} --port ${port} --strictPort`,
    url: `http://${host}:${port}`, reuseExistingServer: false,
  },
});
