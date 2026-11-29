import { expect, test } from '@playwright/test';

test('mostra recebimentos reais agrupados por moeda e consulta faturas', { tag: ['@regression', '@backoffice', '@financeiro'] }, async ({ page }) => {
  await page.route('**/v1/backoffice/auth/me', route => route.fulfill({
    json: { id: 23, nome: 'Financeiro QA', email: 'financeiro@example.test', perfis: ['FINANCEIRO'], permissoes: ['dashboard.visualizar', 'financeiro.visualizar'] },
  }));
  await page.route('**/v1/backoffice/financeiro/resumo**', route => route.fulfill({
    json: { quantidade: 1, porMoeda: [{ moeda: 'BRL', pagos: 1, recebido: 199.9, pendentes: 0, pendente: 0, recusados: 0, recusado: 0 }] },
  }));
  await page.route('**/v1/backoffice/financeiro/pagamentos**', route => route.fulfill({
    json: {
      itens: [{ id: 4, empresaId: 42, empresa: 'Oficina QA', invoiceId: 'in_test_finance', subscriptionId: 'sub_test_finance', status: 'PAGO', valor: 199.9, moeda: 'BRL', urlFatura: 'https://invoice.stripe.com/i/test', pagoEm: '2026-11-20T10:00:00', atualizadoEm: '2026-11-20T10:01:00' }],
      pagina: 0, tamanho: 25, totalItens: 1, totalPaginas: 1,
    },
  }));

  await page.goto('/financeiro', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: 'Financeiro SaaS' })).toBeVisible();
  await expect(page.locator('.finance-currency-card > strong')).toHaveText('R$ 199,90');
  await expect(page.getByText('in_test_finance')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Abrir fatura' })).toHaveAttribute('href', 'https://invoice.stripe.com/i/test');
});
