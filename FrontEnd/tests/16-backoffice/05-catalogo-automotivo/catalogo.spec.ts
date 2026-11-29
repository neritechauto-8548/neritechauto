import { expect, test } from '@playwright/test';

test('mostra o estado vazio sem apresentar a fonte FIPE como licenciada', { tag: ['@regression', '@backoffice', '@catalogo'] }, async ({ page }) => {
  await page.route('**/v1/backoffice/auth/me', route => route.fulfill({
    json: { id: 1, nome: 'Administradora de teste', email: 'admin@example.test', perfis: ['SUPERADMINISTRADOR'], permissoes: ['dashboard.visualizar', 'catalogo.visualizar'] },
  }));
  await page.route('**/v1/backoffice/catalogo/resumo', route => route.fulfill({
    json: {
      tiposVeiculo: 3, marcas: 0, modelos: 0, versoes: 0, referenciasFipe: 0,
      imagensAprovadas: 0, importacoesComFalha: 0,
      fontes: [
        { codigo: 'IMPORTACAO_AUTORIZADA', nome: 'Importação autorizada', situacaoLicenca: 'PENDENTE', ativo: true },
        { codigo: 'PARALLELUM', nome: 'Parallelum FIPE (terceiro)', situacaoLicenca: 'PENDENTE', ativo: true },
      ],
    },
  }));
  await page.route('**/v1/backoffice/catalogo/tipos', route => route.fulfill({
    json: [
      { id: 1, codigoFonte: 'cars', nome: 'Carros e utilitários leves', ativo: true },
      { id: 2, codigoFonte: 'motorcycles', nome: 'Motocicletas', ativo: true },
      { id: 3, codigoFonte: 'trucks', nome: 'Caminhões e ônibus', ativo: true },
    ],
  }));
  await page.route('**/v1/backoffice/catalogo/marcas**', route => route.fulfill({
    json: { itens: [], pagina: 0, tamanho: 25, totalItens: 0, totalPaginas: 0 },
  }));

  await page.goto('/catalogo', { waitUntil: 'domcontentloaded' });

  await expect(page.getByRole('heading', { name: 'Catálogo automotivo' })).toBeVisible();
  await expect(page.getByText('Revisão de licença das fontes')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Revisar licença' })).toHaveCount(0);
  await expect(page.getByText('Nenhuma marca importada')).toBeVisible();
});

test('registra avaliação da licença da fonte com confirmação e reautenticação', { tag: ['@regression', '@backoffice', '@catalogo', '@security'] }, async ({ page }) => {
  let avaliada = false;
  await page.route('**/v1/backoffice/auth/me', route => route.fulfill({
    json: { id: 1, nome: 'Gestora de catálogo', email: 'catalogo@example.test', perfis: ['GESTOR_CATALOGO'], permissoes: ['dashboard.visualizar', 'catalogo.visualizar', 'catalogo.editar'] },
  }));
  await page.route('**/v1/backoffice/catalogo/resumo', route => route.fulfill({
    json: {
      tiposVeiculo: 3, marcas: 0, modelos: 0, versoes: 0, referenciasFipe: 0,
      imagensAprovadas: 0, importacoesComFalha: 0,
      fontes: [{ codigo: 'IMPORTACAO_AUTORIZADA', nome: 'Importação autorizada', situacaoLicenca: avaliada ? 'VALIDADA' : 'PENDENTE', ativo: true, termosUrl: avaliada ? 'https://fornecedor.example/termos' : null, avaliadaEm: avaliada ? '2026-11-29T12:00:00' : null, avaliador: avaliada ? 'Gestora de catálogo' : null, observacaoLicenca: avaliada ? 'Termos permitem importação e armazenamento conforme contrato.' : null, versaoLicenca: avaliada ? 1 : 0 }],
    },
  }));
  await page.route('**/v1/backoffice/catalogo/tipos', route => route.fulfill({ json: [] }));
  await page.route('**/v1/backoffice/catalogo/marcas**', route => route.fulfill({ json: { itens: [], pagina: 0, tamanho: 25, totalItens: 0, totalPaginas: 0 } }));
  await page.route('**/v1/backoffice/catalogo/fontes/IMPORTACAO_AUTORIZADA/licenca', async route => {
    const body = route.request().postDataJSON();
    expect(body).toMatchObject({ versao: 0, situacao: 'VALIDADA', termosUrl: 'https://fornecedor.example/termos', senhaAtual: 'senha-de-teste', codigoMfa: '123456' });
    avaliada = true;
    await route.fulfill({ status: 204 });
  });

  await page.goto('/catalogo', { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: 'Revisar licença' }).click();
  await page.getByLabel('URL HTTPS dos termos').fill('https://fornecedor.example/termos');
  await page.getByLabel('Justificativa').fill('Termos permitem importação e armazenamento conforme contrato.');
  await page.getByLabel('Senha atual').fill('senha-de-teste');
  await page.getByLabel('Código MFA').fill('123456');
  await page.getByRole('checkbox', { name: /Confirmo que revisei/ }).check();
  await page.getByRole('button', { name: 'Registrar decisão' }).click();

  await expect(page.getByText('Licença validada')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Ver termos' })).toHaveAttribute('href', 'https://fornecedor.example/termos');
  await expect(page.getByRole('button', { name: 'Atualizar avaliação' })).toBeVisible();
});
