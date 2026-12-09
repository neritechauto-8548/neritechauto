import { expect, test } from '@playwright/test';

test('apresenta relatórios agregados reais e exporta a seção selecionada', { tag: ['@regression', '@backoffice', '@relatorios'] }, async ({ page }) => {
  test.setTimeout(90_000);
  await page.route('**/v1/backoffice/auth/me', route => route.fulfill({ json: {
    id: 32, nome: 'Auditoria QA', email: 'reports@example.test', perfis: ['AUDITOR'],
    permissoes: ['dashboard.visualizar', 'relatorios.visualizar'],
  } }));
  await page.route('**/v1/backoffice/relatorios/resumo', route => route.fulfill({ json: {
    empresas: [{ situacao: 'ATIVA', quantidade: 12 }, { situacao: 'INATIVA', quantidade: 2 }],
    assinaturas: [{ plano: 'Topada Plus', situacao: 'ATIVO', quantidade: 8 }],
    receitaMensal: [
      { competencia: '2026-11-01', moeda: 'BRL', pagamentos: 5, recebido: 1250.5 },
      { competencia: '2026-10-01', moeda: 'BRL', pagamentos: 3, recebido: 800 },
    ],
    catalogo: [{ tipoVeiculo: 'Carros e utilitários leves', marcas: 3, modelos: 7, versoes: 10, anosModelo: 12, imagensAprovadas: 1 }],
    telemetriaUtilizacaoDisponivel: false,
  } }));
  await page.route('**/v1/backoffice/relatorios/exportacoes', async route => {
    expect(route.request().postDataJSON()).toEqual({ secao: 'RECEITA' });
    await route.fulfill({
    status: 201,
    json: { id: 1, secao: 'RECEITA', registrada: true },
    });
  });

  await page.goto('/relatorios', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('main h1', { hasText: 'Relatórios' })).toBeVisible();
  await expect(page.getByText(/telemetria confiável/i)).toBeVisible();
  await expect(page.getByRole('cell', { name: 'Ativa', exact: true })).toBeVisible();
  await page.getByRole('tab', { name: 'Receita' }).click();
  await expect(page.getByRole('cell', { name: 'R$ 1.250,50' })).toBeVisible();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exportar CSV' }).click();
  expect((await download).suggestedFilename()).toBe('neritech-relatorio-receita.csv');
});
