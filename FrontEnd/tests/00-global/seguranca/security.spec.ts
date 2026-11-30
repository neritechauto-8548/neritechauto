import { expect, test } from '@playwright/test';

test('senha incorreta é recusada pelo endpoint de login real', { tag: ['@security'] }, async ({ browser }) => {
  const contexto = await browser.newContext({ baseURL: process.env.E2E_BASE_URL ?? 'http://127.0.0.1:4200' });
  try {
    const page = await contexto.newPage();
    await page.goto('/auth/login', { waitUntil: 'domcontentloaded' });
    await page.locator('#email').fill(process.env.PLAYWRIGHT_DEV_ADMIN_USER ?? 'qa.admin@neritech.test');
    await page.locator('#password').fill('senha-incorreta-dev');
    const login = page.waitForResponse(response =>
      response.request().method() === 'POST' && new URL(response.url()).pathname.endsWith('/api/auth/login'));
    await page.getByRole('button', { name: /acessar/i }).click();
    const resposta = await login;
    expect([400, 401, 403]).toContain(resposta.status());
    await expect(page).toHaveURL(/\/auth\/login/);
    await expect(page.locator('#password')).toBeVisible();
  } finally {
    await contexto.close();
  }
});

test('API e rota protegida bloqueiam acesso sem sessão', { tag: ['@security'] }, async ({ browser }) => {
  const baseURL = process.env.E2E_BASE_URL ?? 'http://127.0.0.1:4200';
  const contexto = await browser.newContext({ baseURL });
  try {
    const page = await contexto.newPage();
    await page.goto('/cliente/listar', { waitUntil: 'domcontentloaded' });
    await expect(page).toHaveURL(/\/auth\/login/);
    const resposta = await contexto.request.get(`${baseURL}/api/v1/clientes`);
    expect([401, 403]).toContain(resposta.status());
  } finally {
    await contexto.close();
  }
});
