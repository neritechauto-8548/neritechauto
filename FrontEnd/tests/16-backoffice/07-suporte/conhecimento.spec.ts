import { expect, test } from '@playwright/test';

test('cria, edita e desativa artigos da base interna de conhecimento', { tag: ['@regression', '@backoffice', '@suporte', '@knowledge'] }, async ({ page }) => {
  test.setTimeout(60_000);
  await page.route('**/v1/backoffice/auth/me', route => route.fulfill({ json: {
    id: 17, nome: 'Administradora QA', email: 'support@example.test', perfis: ['SUPORTE'],
    permissoes: ['dashboard.visualizar', 'suporte.visualizar', 'suporte.editar'],
  } }));
  let article: { id: number; titulo: string; categoria: string; conteudo: string; ativo: boolean; versao: number; criadoEm: string; atualizadoEm: string } | null = null;
  await page.route('**/v1/backoffice/suporte/conhecimento**', async route => {
    const method = route.request().method();
    if (method === 'GET') {
      const filtro = new URL(route.request().url()).searchParams.get('ativo');
      const itens = article && (filtro === null || filtro === '' || String(article.ativo) === filtro) ? [article] : [];
      return route.fulfill({ json: { itens, pagina: 0, tamanho: 25, totalItens: itens.length, totalPaginas: Number(itens.length > 0) } });
    }
    if (method === 'POST') {
      const body = route.request().postDataJSON();
      article = { id: 801, ...body, ativo: true, versao: 0, criadoEm: '2026-11-29T10:00:00', atualizadoEm: '2026-11-29T10:00:00' };
      return route.fulfill({ status: 201, json: 801 });
    }
    const body = route.request().postDataJSON();
    if (route.request().url().endsWith('/ativacao')) {
      if (article) article = { ...article, ativo: body.ativo, versao: article.versao + 1, atualizadoEm: '2026-11-29T11:00:00' };
    } else if (article) {
      article = { ...article, ...body, versao: article.versao + 1, atualizadoEm: '2026-11-29T11:00:00' };
    }
    return route.fulfill({ status: 204 });
  });

  await page.goto('/suporte/conhecimento', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: 'Base de conhecimento' })).toBeVisible();
  await page.getByRole('button', { name: 'Novo artigo' }).click();
  await page.getByLabel('Título', { exact: true }).fill('Orientação para recuperar acesso');
  await page.getByLabel('Categoria do artigo', { exact: true }).selectOption('ACESSO');
  await page.getByLabel('Conteúdo', { exact: true }).fill('Confirme o e-mail cadastrado e encaminhe o fluxo seguro de recuperação de senha.');
  await page.getByRole('button', { name: 'Criar artigo' }).click();
  await expect(page.getByRole('button', { name: 'Orientação para recuperar acesso' })).toBeVisible();

  await page.getByRole('button', { name: 'Orientação para recuperar acesso' }).click();
  await page.getByLabel('Título', { exact: true }).fill('Orientação atualizada para recuperar acesso');
  await page.getByRole('button', { name: 'Salvar alterações' }).click();
  await expect(page.getByRole('button', { name: 'Orientação atualizada para recuperar acesso' })).toBeVisible();
  await page.getByRole('button', { name: 'Desativar' }).click();
  await expect(page.getByRole('heading', { name: 'Nenhum artigo encontrado' })).toBeVisible();
  await page.getByLabel('Filtrar situação dos artigos').selectOption('false');
  await expect(page.getByRole('button', { name: 'Reativar' })).toBeVisible();
});
