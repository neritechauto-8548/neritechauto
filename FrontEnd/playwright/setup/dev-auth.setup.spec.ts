import { expect, test, type Browser } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';

async function autenticarAdministrador(browser: Browser): Promise<void> {
  const baseURL = process.env.E2E_BASE_URL ?? process.env.PLAYWRIGHT_DEV_URL ?? 'http://127.0.0.1:4200';
  const email = process.env.PLAYWRIGHT_DEV_ADMIN_USER;
  const senha = process.env.PLAYWRIGHT_DEV_ADMIN_PASSWORD;
  if (!email || !senha) throw new Error('Configure as credenciais autorizadas do administrador de QA DEV.');

  const contexto = await browser.newContext({ baseURL });
  try {
    const page = await contexto.newPage();
    await page.goto('/auth/login', { waitUntil: 'domcontentloaded' });
    await page.locator('#email').fill(email);
    await page.locator('#password').fill(senha);
    const login = page.waitForResponse(response =>
      response.request().method() === 'POST' && new URL(response.url()).pathname.endsWith('/api/auth/login'));
    await page.getByRole('button', { name: /acessar/i }).click();
    const resposta = await login;
    expect(resposta.status(), 'o formulário real deve ser autenticado pelo backend DEV').toBe(200);
    await page.waitForURL(url => !url.pathname.includes('/auth/login'), { timeout: 30_000 });
    const tenantId = await page.waitForFunction(() => {
      const token = JSON.parse(localStorage.getItem('ng-matero-token') ?? 'null');
      const tenant = JSON.parse(localStorage.getItem('tenantId') ?? 'null');
      const id = typeof tenant === 'object' ? tenant?.id ?? tenant?.empresaId ?? tenant?.tenantId : tenant;
      return token?.access_token && Number(id) > 0 ? Number(id) : false;
    }, undefined, { timeout: 30_000 });
    expect(await tenantId.jsonValue()).toBeGreaterThan(0);

    await page.goto('/configuracoes/empresa');
    await expect(page.getByText('NERITECH QA 01', { exact: false }).first()).toBeVisible({ timeout: 30_000 });
    await page.goto('/cliente/listar');
    await expect(page.getByRole('heading', { level: 1, name: /Gerenciar clientes/ })).toBeVisible({ timeout: 30_000 });

    const sessionFile = path.resolve('playwright/.auth/dev-admin.json');
    await mkdir(path.dirname(sessionFile), { recursive: true });
    await contexto.storageState({ path: sessionFile });
  } finally {
    await contexto.close();
  }
}

test('autentica DEV admin pelo formulário real', { tag: ['@security', '@authentication'] }, async ({ browser }) => {
  await autenticarAdministrador(browser);
});
