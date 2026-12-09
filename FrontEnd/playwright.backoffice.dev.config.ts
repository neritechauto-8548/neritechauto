import { defineConfig, devices } from '@playwright/test';
import path from 'node:path';

const baseURL = process.env.PLAYWRIGHT_DEV_BACKOFFICE_URL ?? 'http://localhost:3002';
const authName = 'dev-backoffice-auth';
const authPath = path.resolve('playwright/.auth/dev-backoffice.json');

export default defineConfig({
  testDir: './tests/17-backoffice-dev',
  testMatch: '**/*.spec.ts',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 90_000,
  expect: { timeout: 20_000 },
  forbidOnly: !!process.env.CI,
  outputDir: 'test-results/backoffice-dev',
  reporter: [
    ['list'],
    ['html', { outputFolder: 'playwright-report/backoffice-dev', open: 'never' }],
    ['json', { outputFile: 'test-results/backoffice-dev/results.json' }],
  ],
  use: {
    ...devices['Desktop Chrome'],
    baseURL,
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
    video: 'retain-on-failure',
  },
  projects: [
    {
      name: authName,
      testDir: './playwright/setup',
      testMatch: '**/dev-backoffice-auth.setup.spec.ts',
      metadata: { environment: 'dev', application: 'backoffice', authentication: 'real' },
      use: { ...devices['Desktop Chrome'], baseURL },
    },
    {
      name: 'dev-backoffice-chromium',
      testDir: './tests/17-backoffice-dev',
      testMatch: '**/*.spec.ts',
      dependencies: [authName],
      metadata: { environment: 'dev', application: 'backoffice', authentication: 'real' },
      use: { ...devices['Desktop Chrome'], baseURL, storageState: authPath, locale: 'pt-BR' },
    },
  ],
});
