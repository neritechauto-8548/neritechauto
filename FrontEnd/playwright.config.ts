import { defineConfig, devices, type Project } from '@playwright/test';
import { resolve } from 'node:path';
import { arquivoSessao, ambientes, perfisPorAmbiente, type Ambiente, type Perfil } from './playwright/config/ambientes';

const ambienteConfigurado = (process.env.E2E_ENVIRONMENT ?? 'dev').toLowerCase() as Ambiente;
if (!['dev', 'hml', 'prd'].includes(ambienteConfigurado)) {
  throw new Error('E2E_ENVIRONMENT deve ser dev, hml ou prd.');
}

const ambiente = ambientes[ambienteConfigurado];
const perfilPadrao: Perfil = ambienteConfigurado === 'prd' ? 'readonly' : 'admin';
const perfilConfigurado = (process.env.E2E_PROFILE ?? perfilPadrao) as Perfil;
if (!perfisPorAmbiente[ambienteConfigurado].includes(perfilConfigurado)) {
  throw new Error(`O perfil ${perfilConfigurado} não está habilitado para ${ambienteConfigurado.toUpperCase()}.`);
}
if (ambienteConfigurado === 'hml' && process.env.PLAYWRIGHT_HML_CONFIRMED !== '1') {
  throw new Error('HML exige PLAYWRIGHT_HML_CONFIRMED=1 após confirmar o ambiente segregado.');
}
if (ambienteConfigurado === 'prd' && process.env.PLAYWRIGHT_PRD_CONFIRMED !== '1') {
  throw new Error('PRD exige PLAYWRIGHT_PRD_CONFIRMED=1 e será somente leitura.');
}

const authName = `${ambienteConfigurado}-${perfilConfigurado}-auth`;
const authPath = arquivoSessao(ambienteConfigurado, perfilConfigurado);
const baseURL = process.env.E2E_BASE_URL ?? ambiente.baseURL;
const apiURL = process.env.E2E_API_URL ?? ambiente.apiURL;
const projects: Project[] = [
  {
    name: authName,
    testDir: './playwright/setup',
    testMatch: ambienteConfigurado === 'dev' ? '**/dev-auth.setup.spec.ts' : '**/auth.setup.spec.ts',
    grep: new RegExp(`autentica ${ambienteConfigurado.toUpperCase()} ${perfilConfigurado}`),
    metadata: { ambiente: ambienteConfigurado, perfil: perfilConfigurado, apiURL },
    use: { ...devices['Desktop Chrome'], baseURL },
  },
  {
    name: `${ambienteConfigurado}-${perfilConfigurado}-chromium`,
    testDir: './tests',
    testMatch: '**/*.spec.ts',
    testIgnore: ['**/15-landing-page/**', '**/16-backoffice/**', '**/17-backoffice-dev/**', '**/00-global/seguranca/protecao-ambientes.spec.ts'],
    dependencies: [authName],
    grep: ambienteConfigurado === 'prd' ? /@readonly/ : perfilConfigurado === 'operador' ? /@permissions/ :
      perfilConfigurado === 'empresa-a' || perfilConfigurado === 'empresa-b' ? /@multiempresa/ : undefined,
    grepInvert: ambienteConfigurado === 'prd' ? /@write|@legacy-auth/ :
      ambienteConfigurado === 'hml' && !ambiente.writes ? /@write|@legacy-auth/ : undefined,
    metadata: { ambiente: ambienteConfigurado, perfil: perfilConfigurado, apiURL },
    use: {
      ...devices['Desktop Chrome'],
      baseURL,
      storageState: authPath,
      locale: 'pt-BR',
      trace: 'retain-on-failure',
      screenshot: 'only-on-failure',
      video: 'retain-on-failure',
    },
  },
];

if (ambienteConfigurado === 'dev') {
  projects.push({
    name: 'landing-dev-chromium',
    testDir: './tests/15-landing-page',
    testMatch: '**/*.spec.ts',
    metadata: { ambiente: 'dev', perfil: 'readonly', apiURL: '' },
    use: { ...devices['Desktop Chrome'], baseURL: process.env.PLAYWRIGHT_TRIAL_URL ?? 'http://127.0.0.1:3138' },
  });
}

if (ambienteConfigurado === 'prd') {
  projects.push({
    name: 'prd-protection-check',
    testDir: './tests/00-global/seguranca',
    testMatch: '**/protecao-ambientes.spec.ts',
    metadata: { ambiente: 'prd', perfil: 'readonly', apiURL: '' },
    grep: /@readonly/,
    use: { ...devices['Desktop Chrome'], storageState: undefined },
  });
}

const landingServer = process.env.PLAYWRIGHT_START_LANDING === '1';

export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.ts',
  testIgnore: ['**/15-landing-page/**', '**/16-backoffice/**', '**/17-backoffice-dev/**'],
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 90_000,
  expect: { timeout: 20_000 },
  forbidOnly: !!process.env.CI,
  outputDir: 'test-results',
  reporter: [
    ['list'],
    ['html', { outputFolder: 'playwright-report', open: 'never' }],
    ['json', { outputFile: 'test-results/results.json' }],
    ['junit', { outputFile: 'test-results/results.xml' }],
  ],
  use: {
    headless: process.env.PLAYWRIGHT_HEADLESS !== 'false',
    launchOptions: {
      ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE
        ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE }
        : {}),
      args: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE ? ['--no-sandbox'] : [],
    },
  },
  projects,
  webServer: landingServer && ambienteConfigurado === 'dev' ? {
    command: 'node --preserve-symlinks --preserve-symlinks-main node_modules/next/dist/bin/next dev --hostname 127.0.0.1 --port 3138',
    cwd: resolve(__dirname, '../landpage'),
    url: process.env.PLAYWRIGHT_TRIAL_URL ?? 'http://127.0.0.1:3138',
    env: { BACKEND_API_URL: 'http://127.0.0.1:1/api', NERITECH_TRIAL_UI_TEST: 'true', NEXT_TELEMETRY_DISABLED: '1' },
    timeout: 120_000,
    reuseExistingServer: !process.env.CI,
  } : undefined,
});
