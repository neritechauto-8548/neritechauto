import { expect, test } from '@playwright/test';

test('audita a exportação e neutraliza fórmulas em células textuais do CSV', { tag: ['@regression', '@backoffice', '@relatorios', '@security'] }, async ({ page }) => {
  await page.route('**/v1/backoffice/auth/me', route => route.fulfill({
    json: { id: 42, nome: 'Auditor QA', email: 'auditor@example.test', perfis: ['AUDITOR'], permissoes: ['relatorios.visualizar'] },
  }));
  await page.route('**/v1/backoffice/relatorios/resumo', route => route.fulfill({
    json: {
      empresas: [{ situacao: 'ATIVA', quantidade: 3 }],
      assinaturas: [{ plano: '=2+2', situacao: 'ATIVO', quantidade: 1 }],
      receitaMensal: [], catalogo: [], telemetriaUtilizacaoDisponivel: false,
    },
  }));
  await page.route('**/v1/backoffice/relatorios/exportacoes', async route => {
    expect(route.request().postDataJSON()).toEqual({ secao: 'ASSINATURAS' });
    await route.fulfill({ status: 204 });
  });

  await page.goto('/relatorios', { waitUntil: 'domcontentloaded' });
  await page.getByRole('tab', { name: 'Assinaturas' }).click();
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exportar CSV' }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe('neritech-relatorio-assinaturas.csv');
  const stream = await download.createReadStream();
  let csv = '';
  for await (const chunk of stream ?? []) csv += Buffer.from(chunk).toString('utf8');
  expect(csv).toContain("'=2+2");
});
