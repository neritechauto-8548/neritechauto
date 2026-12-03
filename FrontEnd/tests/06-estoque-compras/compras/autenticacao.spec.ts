import { test, expect } from './../../../playwright/fixtures/index';
import AxeBuilder from '@axe-core/playwright';
test('abre a área de compras com a sessão de QA configurada', { tag: ["@regression","@readonly","@estoque","@permissions","@security"] }, async ({ page }) => {
  await expect(page).not.toHaveURL(/\/auth\/login/,{ timeout: 20_000 });
  await page.goto('/fornecedor/compras');
  await expect(page).not.toHaveURL(/\/auth\/login/);
  await expect(page.getByRole('heading', { name: /Lançamentos de compras/ })).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole('heading', { name: 'Acesso negado' })).toHaveCount(0);

});

test('API de compras rejeita empresaId diferente do tenant autenticado', { tag: ["@regression","@readonly","@estoque","@security"] }, async ({ page }) => {
  await page.goto('/fornecedor/compras');
  await expect(page.getByRole('heading', { name: /Lançamentos de compras/ })).toBeVisible({ timeout: 30_000 });

  const status = await page.evaluate(async () => {
    const session = JSON.parse(localStorage.getItem('ng-matero-token') ?? 'null');
    const tenantValue = JSON.parse(localStorage.getItem('tenantId') ?? 'null');
    const tenantId = Number(typeof tenantValue === 'object'
      ? tenantValue?.id ?? tenantValue?.empresaId ?? tenantValue?.tenantId
      : tenantValue);
    if (!session?.access_token || !Number.isSafeInteger(tenantId) || tenantId < 1) {
      throw new Error('Sessão autenticada ou tenant DEV indisponível para o controle de isolamento.');
    }

    const resposta = await fetch(`/api/v1/compras?empresaId=${tenantId + 1}`, {
      headers: {
        Authorization: `Bearer ${session.access_token}`,
        'X-Tenant-Id': String(tenantId),
      },
    });
    return resposta.status;
  });

  expect(status).toBe(403);
});

test('listagem é utilizável em larguras móveis e passa auditoria WCAG automatizada', { tag: ["@regression","@readonly","@estoque","@accessibility","@responsive"] }, async ({ page }) => {
  await page.goto('/fornecedor/compras');
  await expect(page.getByRole('heading', { name: /Lançamentos de compras/ })).toBeVisible({ timeout: 30_000 });

  for (const width of [320, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(page.getByRole('heading', { name: /Lançamentos de compras/ })).toBeVisible();
    await expect(page.getByRole('button', { name: /nova compra/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /importar compra/i })).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, `overflow horizontal indevido em ${width}px`).toBeLessThanOrEqual(2);
  }

  const auditoria = await new AxeBuilder({ page })
    .include('.compras-pagina')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  const falhasContraste = auditoria.violations.flatMap(v => v.nodes.map(node => ({
    regra: v.id,
    seletores: node.target,
    resumo: node.failureSummary,
    medidas: node.any.map(item => item.data),
  })));
  expect(auditoria.violations.map(v => v.id), JSON.stringify(falhasContraste, null, 2)).toEqual([]);
});
