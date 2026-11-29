import { expect, test } from './../../../playwright/fixtures/index';

test('usuário autenticado consegue consultar a tela da assinatura', { tag: ["@regression","@admin","@integration","@security","@readonly"] }, async ({ page }) => {
  test.setTimeout(150_000);
  await page.goto('/configuracoes/assinatura', { waitUntil: 'commit' });

  await expect(page).not.toHaveURL(/\/auth\/login/);
  await expect(page.getByRole('heading', { name: 'Minha assinatura' })).toBeVisible({ timeout: 90_000 });

  const abas = page.getByRole('tablist', { name: 'Seções da assinatura' });
  const inicio = abas.getByRole('tab', { name: 'Início', exact: true });
  const pagamentos = abas.getByRole('tab', { name: 'Pagamentos e faturas', exact: true });
  const planos = abas.getByRole('tab', { name: 'Planos', exact: true });
  await expect(inicio).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('tabpanel', { name: 'Início' }).getByText('Plano atual')).toBeVisible();

  await inicio.press('ArrowRight');
  await expect(pagamentos).toBeFocused();
  await expect(page.getByRole('tabpanel', { name: 'Pagamentos e faturas' })).toBeVisible();
  await expect(page.getByRole('tabpanel', { name: 'Início' })).toHaveCount(0);

  await page.setViewportSize({ width: 320, height: 800 });
  await expect(planos).toBeInViewport();
  await planos.click();
  await expect(page.getByRole('tabpanel', { name: 'Planos' })
    .getByRole('heading', { name: 'Planos disponíveis' })).toBeVisible();
  await expect(page.getByRole('tabpanel', { name: 'Pagamentos e faturas' })).toHaveCount(0);

  await planos.press('Home');
  await expect(inicio).toBeFocused();
  await expect(page.getByRole('tabpanel', { name: 'Início' })).toBeVisible();
});
