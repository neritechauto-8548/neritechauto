import { expect, test } from '@playwright/test';

async function preencherLogin(page: import('@playwright/test').Page): Promise<void> {
  await page.locator('#email').fill(process.env.PLAYWRIGHT_DEV_ADMIN_USER ?? 'qa.admin@neritech.test');
  await page.locator('#password').fill(process.env.PLAYWRIGHT_DEV_ADMIN_PASSWORD ?? '');
  const login = page.waitForResponse(response =>
    response.request().method() === 'POST' && new URL(response.url()).pathname.endsWith('/api/auth/login'));
  await page.getByRole('button', { name: /acessar/i }).click();
  expect((await login).status()).toBe(200);
  await page.waitForURL(url => !url.pathname.includes('/auth/login'), { timeout: 30_000 });
}

test('reutiliza sessão, encerra a sessão e autentica novamente', { tag: ['@security'] }, async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, storageState: { cookies: [], origins: [] } });
  try {
    const page = await context.newPage();
    await page.goto('/cliente/listar');
    await expect(page).toHaveURL(/\/auth\/login/);
    await preencherLogin(page);
    await page.goto('/cliente/listar');
    await expect(page.getByRole('heading', { level: 1, name: /Gerenciar clientes/ })).toBeVisible();
    await expect.poll(() => page.evaluate(() => {
      const token = JSON.parse(localStorage.getItem('ng-matero-token') ?? 'null');
      return !!token?.access_token;
    })).toBe(true);

    await page.getByRole('button', { name: /Abrir menu do usuário/ }).click();
    await page.getByRole('menuitem', { name: /Sair da conta/ }).click();
    await page.waitForURL(/\/auth\/login/, { timeout: 20_000 });
    await expect.poll(() => page.evaluate(() => localStorage.getItem('ng-matero-token'))).toBeNull();

    await page.goto('/cliente/listar');
    await expect(page).toHaveURL(/\/auth\/login/);
    await preencherLogin(page);
    await page.goto('/cliente/listar');
    await expect(page.getByRole('heading', { level: 1, name: /Gerenciar clientes/ })).toBeVisible();
  } finally {
    await context.close();
  }
});
