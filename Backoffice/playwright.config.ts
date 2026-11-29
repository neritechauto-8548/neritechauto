import { defineConfig, devices } from '@playwright/test';
import { resolve } from 'node:path';

const backofficePort = Number(process.env.BACKOFFICE_TEST_PORT || 3101);
const backofficeUrl = `http://localhost:${backofficePort}`;

export default defineConfig({
  testDir: '../FrontEnd/tests/16-backoffice',
  testMatch: '**/*.spec.ts',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 30_000,
  expect: { timeout: 8_000 },
  outputDir: '../FrontEnd/playwright/results/backoffice',
  reporter: [['list'], ['html', { outputFolder: '../FrontEnd/playwright/reports/backoffice', open: 'never' }]],
  use: {
    ...devices['Desktop Chrome'],
    baseURL: backofficeUrl,
    locale: 'pt-BR',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  webServer: {
    command: `npx next dev --hostname localhost --port ${backofficePort}`,
    cwd: resolve(__dirname),
    url: backofficeUrl,
    env: {
      NEXT_PUBLIC_BACKOFFICE_API_URL: 'http://127.0.0.1:1',
      NEXT_TELEMETRY_DISABLED: '1',
    },
    timeout: 120_000,
    reuseExistingServer: !process.env.CI,
  },
});
