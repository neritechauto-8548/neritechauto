import { expect, test } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { codigoTotp } from '../totp';

test('autentica Backoffice DEV com senha e MFA reais', async ({ page, context }) => {
  const email = process.env.PLAYWRIGHT_DEV_BACKOFFICE_USER;
  const password = process.env.PLAYWRIGHT_DEV_BACKOFFICE_PASSWORD;
  const totpSecret = process.env.PLAYWRIGHT_DEV_BACKOFFICE_TOTP_SECRET;
  if (!email || !password || !totpSecret) {
    throw new Error('Configure PLAYWRIGHT_DEV_BACKOFFICE_USER, PLAYWRIGHT_DEV_BACKOFFICE_PASSWORD e PLAYWRIGHT_DEV_BACKOFFICE_TOTP_SECRET.');
  }

  await page.goto('/login', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: 'Acesso administrativo' })).toBeVisible();
  await page.getByLabel('E-mail administrativo').fill(email);
  await page.getByLabel('Senha', { exact: true }).fill(password);
  await page.getByLabel('Código do autenticador').fill(codigoTotp(totpSecret));

  const login = page.waitForResponse(response =>
    response.request().method() === 'POST' && new URL(response.url()).pathname.endsWith('/api/v1/backoffice/auth/login'));
  const dashboard = page.waitForResponse(response =>
    response.request().method() === 'GET' && new URL(response.url()).pathname.endsWith('/api/v1/backoffice/dashboard/metrics'));
  await page.getByRole('button', { name: 'Entrar no Backoffice' }).click();
  const loginResponse = await login;
  expect(loginResponse.status(), 'a senha e o MFA devem ser aceitos pelo backend DEV').toBe(200);

  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('heading', { name: 'Visão geral' })).toBeVisible();
  const dashboardResponse = await dashboard;
  expect(dashboardResponse.status(), 'o Backoffice deve carregar métricas persistidas do PostgreSQL DEV').toBe(200);
  const metrics = await dashboardResponse.json() as { totalOficinas?: number };
  expect(Number.isInteger(metrics.totalOficinas)).toBeTruthy();

  const sessionFile = path.resolve('playwright/.auth/dev-backoffice.json');
  await mkdir(path.dirname(sessionFile), { recursive: true });
  await context.storageState({ path: sessionFile });
});
