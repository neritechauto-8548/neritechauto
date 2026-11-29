import { defineConfig } from '@playwright/test';
import { resolve } from 'node:path';

const port = 3138;
const servicoExistente = process.env.PLAYWRIGHT_TRIAL_URL;
const url = servicoExistente || `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: '.',
  testMatch: 'trial-landing.spec.ts',
  timeout: 90_000,
  expect: { timeout: 20_000 },
  reporter: 'list',
  use: { baseURL: url, browserName: 'chromium' },
  webServer: servicoExistente ? undefined : {
    command: `node --preserve-symlinks --preserve-symlinks-main node_modules/next/dist/bin/next dev --hostname 127.0.0.1 --port ${port}`,
    cwd: resolve(__dirname, '../../landpage'),
    url,
    env: {
      BACKEND_API_URL: 'http://127.0.0.1:1/api',
      NERITECH_TRIAL_UI_TEST: 'true',
      NEXT_TELEMETRY_DISABLED: '1',
    },
    timeout: 120_000,
  },
});
