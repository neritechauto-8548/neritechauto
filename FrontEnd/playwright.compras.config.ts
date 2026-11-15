import { defineConfig, devices } from '@playwright/test';

const baseURL = process.env.PLAYWRIGHT_BASE_URL || 'http://localhost:4200';
const estado = 'playwright/.auth/compras.json';

export default defineConfig({
  testDir: './tests',
  testMatch: /compras\.(setup\.)?spec\.ts/,
  fullyParallel: false,
  workers: 1,
  timeout: 90_000,
  reporter: 'list',
  use: { ...devices['Desktop Chrome'], viewport: { width: 1920, height: 953 }, baseURL, trace: 'off' },
  projects: [
    { name: 'autenticacao-compras', testMatch: /compras\.setup\.spec\.ts/ },
    { name: 'compras-autenticada', testMatch: /compras\.spec\.ts/, dependencies: ['autenticacao-compras'], use: { storageState: estado } },
  ],
});
