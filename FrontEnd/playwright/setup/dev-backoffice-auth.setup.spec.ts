import { expect, test } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { codigoTotp } from '../totp';

test('autentica Backoffice DEV com credenciais reais', async ({ page, context }) => {
  const email = process.env.PLAYWRIGHT_DEV_BACKOFFICE_USER;
  const password = process.env.PLAYWRIGHT_DEV_BACKOFFICE_PASSWORD;
  const totpSecret = process.env.PLAYWRIGHT_DEV_BACKOFFICE_TOTP_SECRET;
  const semMfa = process.env.PLAYWRIGHT_DEV_BACKOFFICE_NO_MFA === 'true';
  if (!email || !password || (!semMfa && !totpSecret)) {
    throw new Error('Configure PLAYWRIGHT_DEV_BACKOFFICE_USER/PASSWORD e TOTP ou a exceção sem MFA restrita ao e-mail em DEV local.');
  }

  await page.goto('/login', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: 'Acesso administrativo' })).toBeVisible();
  await expect(page.locator('form')).toHaveAttribute('data-client-ready', 'true');
  await page.getByLabel('E-mail administrativo').fill(email);
  await page.getByLabel('Senha', { exact: true }).fill(password);
  if (semMfa) {
    await expect(page.getByLabel('Código do autenticador')).toHaveCount(0);
  } else {
    await page.getByLabel('Código do autenticador').fill(codigoTotp(totpSecret!));
  }

  const login = page.waitForResponse(response =>
    response.request().method() === 'POST' && new URL(response.url()).pathname.endsWith('/api/v1/backoffice/auth/login'));
  const dashboard = page.waitForResponse(response =>
    response.request().method() === 'GET' && new URL(response.url()).pathname.endsWith('/api/v1/backoffice/dashboard/metrics'));
  await page.getByRole('button', { name: 'Entrar no Backoffice' }).click();
  const loginResponse = await login;
  expect(loginResponse.status(), semMfa
    ? 'a conta allowlisted deve entrar sem MFA somente no backend DEV local'
    : 'a senha e o MFA devem ser aceitos pelo backend DEV').toBe(200);

  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('heading', { name: 'Visão geral' })).toBeVisible();
  const dashboardResponse = await dashboard;
  expect(dashboardResponse.status(), 'o Backoffice deve carregar métricas persistidas do PostgreSQL DEV').toBe(200);
  const payload = await dashboardResponse.json() as {
    data?: { totalOficinas?: unknown };
    totalOficinas?: unknown;
  };
  const metrics = payload.data ?? payload;
  expect(Number.isInteger(metrics.totalOficinas)).toBeTruthy();

  const sessionFile = path.resolve('playwright/.auth/dev-backoffice.json');
  await mkdir(path.dirname(sessionFile), { recursive: true });
  await context.storageState({ path: sessionFile });
});
