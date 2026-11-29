import { expect, test } from '@playwright/test';

test('mostra estado, perfis e sessões sem expor credenciais administrativas', { tag: ['@regression', '@backoffice', '@usuarios'] }, async ({ page }) => {
  await page.route('**/v1/backoffice/auth/me', route => route.fulfill({
    json: { id: 1, nome: 'Auditoria QA', email: 'auditoria@example.test', perfis: ['AUDITOR'], permissoes: ['usuarios.visualizar'] },
  }));
  await page.route('**/v1/backoffice/usuarios/administradores**', route => route.fulfill({
    json: {
      itens: [{ id: 17, nome: 'Financeiro QA', email: 'financeiro@example.test', perfis: 'Financeiro', ativo: true, bloqueadoTemporariamente: true, falhasLogin: 5, bloqueadoAte: '2026-11-29T20:00:00', ultimoAcesso: '2026-11-28T14:30:00', sessoesAtivas: 0 }],
      pagina: 0, tamanho: 25, totalItens: 1, totalPaginas: 1,
    },
  }));

  await page.goto('/usuarios', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: 'Administradores' })).toBeVisible();
  await expect(page.getByText('financeiro@example.test')).toBeVisible();
  await expect(page.getByText('Bloqueado temporariamente')).toBeVisible();
  await expect(page.getByText('Financeiro', { exact: true })).toBeVisible();
  await expect(page.getByText('5 / 10')).toBeVisible();
  await expect(page.getByText('senha_hash')).toHaveCount(0);
  await expect(page.getByText('segredo_mfa')).toHaveCount(0);
});
