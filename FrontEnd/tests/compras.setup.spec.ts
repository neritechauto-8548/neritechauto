import { test, expect } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';

const arquivoSessao = resolve('playwright/.auth/compras.json');

test('autentica pelo login real e guarda a sessão localmente', async ({ page }) => {
  const usuario = process.env.PLAYWRIGHT_USER;
  const senha = process.env.PLAYWRIGHT_PASSWORD;
  test.skip(!usuario || !senha, 'Defina PLAYWRIGHT_USER e PLAYWRIGHT_PASSWORD no ambiente local de teste.');

  await page.goto('/auth/login');
  await page.locator('#email').fill(usuario!);
  await page.locator('#password').fill(senha!);
  await page.getByRole('button', { name: /acessar/i }).click();
  await expect(page).not.toHaveURL(/\/auth\/login/,{ timeout: 20_000 });
  await page.goto('/fornecedor/compras');
  await expect(page).not.toHaveURL(/\/auth\/login/);
  await expect(page.getByRole('heading', { name: /Lançamentos de compras/ })).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole('heading', { name: 'Acesso negado' })).toHaveCount(0);

  await mkdir(dirname(arquivoSessao), { recursive: true });
  await page.context().storageState({ path: arquivoSessao });
});
