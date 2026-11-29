import { defineConfig, devices, type Project } from '@playwright/test';
import { resolve } from 'node:path';
import { arquivoSessao, ambientes, perfisPorAmbiente, type Ambiente } from './playwright/config/ambientes';

const browsers = [
  { key: 'chromium', device: devices['Desktop Chrome'] },
  { key: 'firefox', device: devices['Desktop Firefox'] },
  { key: 'webkit', device: devices['Desktop Safari'] },
];
const projects: Project[] = [];

for (const ambiente of ['dev', 'hml', 'prd'] as const) {
  for (const perfil of perfisPorAmbiente[ambiente]) {
    const authName = `${ambiente}-${perfil}-auth`;
    const authPath = arquivoSessao(ambiente, perfil);
    projects.push({
      name: authName,
      testDir: './playwright/setup',
      testMatch: '**/auth.setup.spec.ts',
      grep: new RegExp(`autentica ${ambiente.toUpperCase()} ${perfil}`),
      metadata: { ambiente, perfil, apiURL: ambientes[ambiente].apiURL },
      use: { ...devices['Desktop Chrome'], baseURL: ambientes[ambiente].baseURL || undefined },
    });
    for (const browser of browsers) {
      const nome = `${ambiente}-${perfil}-${browser.key}`;
      projects.push({
        name: nome,
        testDir: './tests',
        testMatch: '**/*.spec.ts',
        testIgnore: ['**/15-landing-page/**', '**/00-global/seguranca/protecao-ambientes.spec.ts'],
        dependencies: [authName],
        grep: ambiente === 'prd' ? /@readonly/ : perfil === 'operador' ? /@permissions/ : perfil === 'empresa-a' || perfil === 'empresa-b' ? /@multiempresa/ : undefined,
        grepInvert: ambiente === 'prd' ? /@write|@legacy-auth/ : ambiente === 'hml' && !ambientes.hml.writes ? /@write|@legacy-auth/ : undefined,
        metadata: { ambiente, perfil, apiURL: ambientes[ambiente].apiURL },
        use: {
          ...browser.device,
          baseURL: ambientes[ambiente].baseURL || undefined,
          storageState: authPath,
          locale: 'pt-BR',
          trace: 'retain-on-failure',
          screenshot: 'only-on-failure',
          video: 'retain-on-failure',
        },
      });
    }
  }
}

projects.push({
  name: 'landing-dev-chromium',
  testDir: './tests/15-landing-page',
  testMatch: '**/*.spec.ts',
  testIgnore: [],
  metadata: { ambiente: 'dev', perfil: 'readonly', apiURL: '' },
  use: { ...devices['Desktop Chrome'], baseURL: process.env.PLAYWRIGHT_TRIAL_URL ?? 'http://127.0.0.1:3138' },
});

projects.push({
  name: 'prd-protection-check',
  testDir: './tests/00-global/seguranca',
  testMatch: '**/protecao-ambientes.spec.ts',
  metadata: { ambiente: 'prd', perfil: 'readonly', apiURL: '' },
  grep: /@readonly/,
  use: { ...devices['Desktop Chrome'], storageState: undefined },
});

const landingServer = process.env.PLAYWRIGHT_START_LANDING === '1';

export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.ts',
  testIgnore: ['**/15-landing-page/**'],
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 90_000,
  expect: { timeout: 20_000 },
  forbidOnly: !!process.env.CI,
  outputDir: 'playwright/results',
  reporter: [
    ['list'],
    ['html', { outputFolder: 'playwright/reports/html', open: 'never' }],
    ['json', { outputFile: 'playwright/reports/results.json' }],
    ['junit', { outputFile: 'playwright/reports/results.xml' }],
  ],
  projects,
  webServer: landingServer ? {
    command: 'node --preserve-symlinks --preserve-symlinks-main node_modules/next/dist/bin/next dev --hostname 127.0.0.1 --port 3138',
    cwd: resolve(__dirname, '../landpage'),
    url: process.env.PLAYWRIGHT_TRIAL_URL ?? 'http://127.0.0.1:3138',
    env: { BACKEND_API_URL: 'http://127.0.0.1:1/api', NERITECH_TRIAL_UI_TEST: 'true', NEXT_TELEMETRY_DISABLED: '1' },
    timeout: 120_000,
    reuseExistingServer: !process.env.CI,
  } : undefined,
});
