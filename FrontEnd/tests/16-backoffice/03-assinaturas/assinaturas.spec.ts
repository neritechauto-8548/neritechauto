import { expect, test } from '@playwright/test';

test('pesquisa e filtra assinaturas atuais por estado registrado', { tag: ['@regression', '@backoffice', '@assinaturas'] }, async ({ page }) => {
  test.setTimeout(90_000);
  await page.route('**/v1/backoffice/auth/me', route => route.fulfill({ json: {
    id: 17, nome: 'Financeira QA', email: 'financeiro@example.test', perfis: ['FINANCEIRO'],
    permissoes: ['dashboard.visualizar', 'assinaturas.visualizar'],
  } }));
  const assinatura = { id: 71, empresaId: 42, empresa: 'Oficina QA', documento: '12.345.678/0001-99', email: 'contato@example.test', plano: 'Topada Plus', statusInterno: 'ATIVO', statusStripe: 'active', situacao: 'ATIVA', periodicidade: 'MENSAL', moeda: 'BRL', valorMensal: 189.9, proximaCobranca: '2026-12-15', stripeSubscriptionId: 'sub_qa_71', cancelamentoAgendado: false };
  let filtro = 'TODAS';
  await page.route('**/v1/backoffice/assinaturas**', async route => {
    filtro = new URL(route.request().url()).searchParams.get('situacao') ?? 'TODAS';
    const itens = filtro === 'TODAS' || filtro === 'ATIVA' ? [assinatura] : [];
    await route.fulfill({ json: { itens, pagina: 0, tamanho: 25, totalItens: itens.length, totalPaginas: Number(itens.length > 0) } });
  });

  await page.goto('/assinaturas', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('main h1', { hasText: 'Assinaturas' })).toBeVisible();
  await expect(page.getByText('sub_qa_71')).toBeVisible();
  await expect(page.getByText('R$ 189,90')).toBeVisible();
  await page.getByLabel('Filtrar situação das assinaturas').selectOption('ATIVA');
  await expect.poll(() => filtro).toBe('ATIVA');
  await expect(page.getByRole('link', { name: 'Oficina QA', exact: true })).toHaveAttribute('href', '/empresas/42');
});
