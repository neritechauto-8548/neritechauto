import { defineConfig, devices } from '@playwright/test';
import { resolve } from 'node:path';

const backofficePort = Number(process.env.BACKOFFICE_TEST_PORT || 3101);
const backofficeUrl = `http://localhost:${backofficePort}`;
const backofficeRoot = resolve(__dirname, '../Backoffice');

export default defineConfig({
  testDir: './tests/16-backoffice',
  testMatch: '**/*.spec.ts',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 90_000,
  expect: { timeout: 20_000 },
  outputDir: './playwright/results/backoffice',
  reporter: [['list'], ['html', { outputFolder: './playwright/reports/backoffice', open: 'never' }]],
  use: {
    ...devices['Desktop Chrome'],
    baseURL: backofficeUrl,
    locale: 'pt-BR',
    headless: process.env.PLAYWRIGHT_HEADLESS !== 'false',
    launchOptions: {
      ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE
        ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE }
        : {}),
      args: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE ? ['--no-sandbox'] : [],
    },
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  webServer: {
    command: `npx next dev --webpack --hostname localhost --port ${backofficePort}`,
    cwd: backofficeRoot,
    url: `${backofficeUrl}/login`,
    env: {
      NEXT_PUBLIC_BACKOFFICE_API_URL: 'http://127.0.0.1:1',
      NEXT_TELEMETRY_DISABLED: '1',
      BACKOFFICE_NEXT_DIST_DIR: '.next-playwright',
    },
    timeout: 120_000,
    reuseExistingServer: false,
  },
});
