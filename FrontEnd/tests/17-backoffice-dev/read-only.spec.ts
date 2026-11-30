import { expect, test } from '@playwright/test';

test('consulta sessão e auditoria do Backoffice no DEV compartilhado', async ({ page }) => {
  const identity = page.waitForResponse(response =>
    response.request().method() === 'GET' && new URL(response.url()).pathname.endsWith('/api/v1/backoffice/auth/me'));
  const audit = page.waitForResponse(response =>
    response.request().method() === 'GET' && new URL(response.url()).pathname.endsWith('/api/v1/backoffice/auditoria'));
  await page.goto('/auditoria', { waitUntil: 'domcontentloaded' });

  await expect(page.getByRole('heading', { name: 'Auditoria' })).toBeVisible();
  expect((await identity).status(), 'a sessão administrativa deve ser validada pelo backend DEV').toBe(200);

  await expect(page.getByRole('region', { name: 'Eventos de auditoria' })).toBeVisible();
  expect((await audit).status(), 'a consulta deve ler eventos persistidos no PostgreSQL DEV').toBe(200);
});
