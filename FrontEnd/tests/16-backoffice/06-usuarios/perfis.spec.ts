import { expect, test } from '@playwright/test';

test('consulta matriz de perfis e permissões sem permitir edição', { tag: ['@regression', '@backoffice', '@usuarios', '@security'] }, async ({ page }) => {
  await page.route('**/v1/backoffice/auth/me', route => route.fulfill({ json: {
    id: 55, nome: 'Auditoria QA', email: 'auditor@example.test', perfis: ['AUDITOR'], permissoes: ['usuarios.visualizar'],
  } }));
  await page.route('**/v1/backoffice/usuarios/perfis', route => route.fulfill({ json: [
    { codigo: 'AUDITOR', nome: 'Auditor somente leitura', permissoes: [
      { codigo: 'auditoria.visualizar', descricao: 'Consultar auditoria administrativa' },
      { codigo: 'relatorios.visualizar', descricao: 'Consultar relatórios administrativos' },
    ] },
    { codigo: 'FINANCEIRO', nome: 'Financeiro', permissoes: [
      { codigo: 'financeiro.visualizar', descricao: 'Consultar o financeiro da plataforma' },
    ] },
  ] }));

  await page.goto('/usuarios/perfis', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: 'Perfis de acesso' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Auditor somente leitura' })).toBeVisible();
  await expect(page.getByText('auditoria.visualizar')).toBeVisible();
  await expect(page.getByText('financeiro.visualizar')).toBeVisible();
  await expect(page.getByRole('button', { name: /editar|alterar|salvar/i })).toHaveCount(0);
  await expect(page.getByRole('note')).toContainText('não altera acessos');
});
