import { test, expect } from './../../../playwright/fixtures/index';
test('abre a área de compras com a sessão de QA configurada', { tag: ["@regression","@readonly","@estoque","@permissions","@security"] }, async ({ page }) => {
  await expect(page).not.toHaveURL(/\/auth\/login/,{ timeout: 20_000 });
  await page.goto('/fornecedor/compras');
  await expect(page).not.toHaveURL(/\/auth\/login/);
  await expect(page.getByRole('heading', { name: /Lançamentos de compras/ })).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole('heading', { name: 'Acesso negado' })).toHaveCount(0);

});
