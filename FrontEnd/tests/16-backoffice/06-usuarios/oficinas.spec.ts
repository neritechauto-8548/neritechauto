import { expect, test } from '@playwright/test';

test('consulta usuários por oficina sem expor credenciais e permite filtrar a situação', { tag: ['@regression', '@backoffice', '@usuarios'] }, async ({ page }) => {
  test.setTimeout(90_000);
  await page.route('**/v1/backoffice/auth/me', route => route.fulfill({ json: {
    id: 55, nome: 'Auditoria QA', email: 'auditor@example.test', perfis: ['AUDITOR'],
    permissoes: ['dashboard.visualizar', 'usuarios.visualizar'],
  } }));
  await page.route('**/v1/backoffice/usuarios/oficinas**', route => {
    const filtro = new URL(route.request().url()).searchParams.get('situacao');
    const todos = [
      { id: 71, empresaId: 9, empresa: 'Oficina QA', nome: 'Usuária QA', email: 'user@example.test', login: 'user.qa', grupo: 'Atendimento', situacao: 'ATIVO', sessoesAtivas: 1, ultimoAcesso: '2026-11-29T16:00:00', cadastradoEm: '2026-11-20T10:00:00' },
      { id: 72, empresaId: 9, empresa: 'Oficina QA', nome: 'Convite QA', email: 'invite@example.test', login: 'invite.qa', grupo: 'Operação', situacao: 'CONVITE_PENDENTE', sessoesAtivas: 0, ultimoAcesso: null, cadastradoEm: '2026-11-25T10:00:00' },
    ];
    const itens = filtro ? todos.filter(user => user.situacao === filtro) : todos;
    return route.fulfill({ json: { itens, pagina: 0, tamanho: 25, totalItens: itens.length, totalPaginas: itens.length ? 1 : 0 } });
  });

  await page.goto('/usuarios/oficinas', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: 'Usuários das oficinas' })).toBeVisible();
  await expect(page.getByRole('cell', { name: 'Usuária QA', exact: false })).toBeVisible();
  await expect(page.getByText(/senhas, tokens e dados de clientes não são exibidos/i)).toBeVisible();
  await page.getByRole('combobox', { name: 'Filtrar situação do usuário' }).selectOption('CONVITE_PENDENTE');
  await expect(page.getByText('Convite QA')).toBeVisible();
  await expect(page.getByText('Usuária QA')).toHaveCount(0);
  await expect(page.locator('body')).not.toContainText(/password|refresh_token|token_sessao/i);
});
