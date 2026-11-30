import { expect, test } from '@playwright/test';

test('exibe estado vazio do histórico sem inventar uma importação', { tag: ['@regression', '@backoffice', '@catalogo'] }, async ({ page }) => {
  await page.route('**/v1/backoffice/auth/me', route => route.fulfill({
    json: { id: 1, nome: 'Administradora de teste', email: 'admin@example.test', perfis: ['SUPERADMINISTRADOR'], permissoes: ['dashboard.visualizar', 'catalogo.visualizar'] },
  }));
  await page.route('**/v1/backoffice/catalogo/importacoes?**', route => route.fulfill({
    json: { itens: [], pagina: 0, tamanho: 20, totalItens: 0, totalPaginas: 0 },
  }));

  await page.goto('/catalogo/importacoes', { waitUntil: 'domcontentloaded' });

  await expect(page.getByRole('heading', { name: 'Importações do catálogo' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Nenhuma importação registrada' })).toBeVisible();
  await expect(page.getByText('Importações externas desabilitadas')).toBeVisible();
});

test('mostra contadores, checkpoint e itens da execução real', { tag: ['@regression', '@backoffice', '@catalogo'] }, async ({ page }) => {
  await page.route('**/v1/backoffice/auth/me', route => route.fulfill({
    json: { id: 1, nome: 'Administradora de teste', email: 'admin@example.test', perfis: ['SUPERADMINISTRADOR'], permissoes: ['dashboard.visualizar', 'catalogo.visualizar'] },
  }));
  await page.route('**/v1/backoffice/catalogo/importacoes?**', route => route.fulfill({
    json: {
      itens: [{
        id: 'df01f61f-67d5-4ec7-8afb-ac073a2e6f14', fornecedor: 'Importação autorizada', tipoVeiculo: 'Carros e utilitários leves',
        competencia: '2026-11-01', status: 'FALHA', etapa: 'MODELOS', descobertos: 20, processados: 18,
        inseridos: 7, atualizados: 3, ignorados: 6, comErro: 2, iniciadaEm: '2026-11-29T12:00:00Z',
        concluidaEm: '2026-11-29T12:01:30Z', duracaoSegundos: 90, checkpoint: 'marca=123; pagina=4',
        ultimoErro: 'Timeout do arquivo autorizado', criadaPor: 'Administradora de teste',
      }], pagina: 0, tamanho: 20, totalItens: 1, totalPaginas: 1,
    },
  }));
  await page.route('**/v1/backoffice/catalogo/importacoes/*/itens?**', route => route.fulfill({
    json: { itens: [{ numeroLinha: 19, codigoExterno: 'modelo-19', status: 'ERRO', mensagem: 'Campo obrigatório ausente.' }], pagina: 0, tamanho: 50, totalItens: 1, totalPaginas: 1 },
  }));

  await page.goto('/catalogo/importacoes', { waitUntil: 'domcontentloaded' });

  await expect(page.getByText('18 processados')).toBeVisible();
  await expect(page.getByText('marca=123; pagina=4')).toBeVisible();
  await expect(page.getByText('Timeout do arquivo autorizado')).toBeVisible();
  await page.getByRole('button', { name: 'Detalhes' }).click();
  await expect(page.getByText('Campo obrigatório ausente.')).toBeVisible();
});
