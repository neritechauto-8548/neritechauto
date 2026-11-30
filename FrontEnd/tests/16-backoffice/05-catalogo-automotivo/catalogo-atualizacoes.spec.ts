import { expect, test } from '@playwright/test';

const identidade = { id: 1, nome: 'Administradora de teste', email: 'admin@example.test', perfis: ['SUPERADMINISTRADOR'], permissoes: ['dashboard.visualizar', 'catalogo.visualizar', 'catalogo.editar'] };

test('bloqueia upload enquanto a licença da fonte permanecer pendente', { tag: ['@regression', '@backoffice', '@catalogo', '@security'] }, async ({ page }) => {
  await page.route('**/v1/backoffice/auth/me', route => route.fulfill({ json: identidade }));
  await page.route('**/v1/backoffice/catalogo/resumo', route => route.fulfill({ json: resumo('PENDENTE') }));
  await page.route('**/v1/backoffice/catalogo/importacoes?**', route => route.fulfill({ json: paginaVazia() }));

  await page.goto('/catalogo/atualizacoes', { waitUntil: 'domcontentloaded' });

  await expect(page.getByRole('heading', { name: 'Atualizações da carga de veículos' })).toBeVisible();
  await expect(page.getByText('Fonte bloqueada até a revisão da licença')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Validar e iniciar atualização' })).toBeDisabled();
});

test('envia CSV autorizado como multipart e registra a execução sem código MFA', { tag: ['@regression', '@backoffice', '@catalogo'] }, async ({ page }) => {
  await page.route('**/v1/backoffice/auth/me', route => route.fulfill({ json: identidade }));
  await page.route('**/v1/backoffice/catalogo/resumo', route => route.fulfill({ json: resumo('VALIDADA') }));
  await page.route('**/v1/backoffice/catalogo/importacoes?**', route => route.fulfill({ json: paginaVazia() }));
  await page.route('**/v1/backoffice/catalogo/importacoes/arquivo', async route => {
    expect(route.request().headers()['content-type']).toContain('multipart/form-data');
    const body = route.request().postDataBuffer()?.toString('utf8') ?? '';
    expect(body).toContain('senha-de-teste');
    expect(body).toContain('veiculos.csv');
    expect(body).not.toContain('codigoMfa');
    await route.fulfill({ status: 202, json: { id: 'df01f61f-67d5-4ec7-8afb-ac073a2e6f14', arquivoNome: 'veiculos.csv', arquivoSha256: 'a'.repeat(64), descobertos: 1, publicarNoCadastro: false, status: 'AGUARDANDO' } });
  });

  await page.goto('/catalogo/atualizacoes', { waitUntil: 'domcontentloaded' });
  await page.getByLabel('Arquivo CSV').setInputFiles({ name: 'veiculos.csv', mimeType: 'text/csv', buffer: Buffer.from('tipo_codigo,tipo_nome,marca_codigo,marca_nome,modelo_codigo,modelo_nome,versao_codigo,versao_nome,combustivel_codigo,combustivel_nome,ano_codigo,codigo_fipe,descricao,ano_modelo,competencia,preco\ncarros,Carros,fiat,Fiat,uno,Uno,,,,,ano-2020,,Uno,2020,,') });
  await page.getByLabel('Senha atual').fill('senha-de-teste');
  await page.getByRole('button', { name: 'Validar e iniciar atualização' }).click();

  await expect(page.getByText('Carga validada e enfileirada')).toBeVisible();
  await expect(page.getByText(/1 linhas/)).toBeVisible();
  await expect(page.getByRole('link', { name: 'Acompanhar execução' })).toBeVisible();
});

function resumo(situacaoLicenca: 'PENDENTE' | 'VALIDADA') {
  return {
    tiposVeiculo: 3, marcas: 0, modelos: 0, versoes: 0, referenciasFipe: 0, imagensAprovadas: 0, importacoesComFalha: 0,
    fontes: [{ codigo: 'IMPORTACAO_AUTORIZADA', nome: 'Importação autorizada', situacaoLicenca, ativo: true, termosUrl: situacaoLicenca === 'VALIDADA' ? 'https://fornecedor.example/termos' : null, avaliadaEm: null, avaliador: null, observacaoLicenca: null, versaoLicenca: situacaoLicenca === 'VALIDADA' ? 1 : 0 }],
  };
}

function paginaVazia() { return { itens: [], pagina: 0, tamanho: 5, totalItens: 0, totalPaginas: 0 }; }
