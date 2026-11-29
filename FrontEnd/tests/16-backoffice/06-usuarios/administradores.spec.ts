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

test('exige senha, MFA recente e justificativa antes de revogar sessões', { tag: ['@regression', '@backoffice', '@usuarios', '@a11y'] }, async ({ page }) => {
  let ativo = true;
  await page.route('**/v1/backoffice/auth/me', route => route.fulfill({
    json: { id: 1, nome: 'Superadministrador QA', email: 'root@example.test', perfis: ['SUPERADMINISTRADOR'], permissoes: ['usuarios.visualizar', 'usuarios.editar'] },
  }));
  await page.route('**/v1/backoffice/usuarios/administradores**', route => route.fulfill({
    json: {
      itens: [{ id: 17, nome: 'Financeiro QA', email: 'financeiro@example.test', perfis: 'Financeiro', ativo, bloqueadoTemporariamente: false, falhasLogin: 0, bloqueadoAte: null, ultimoAcesso: null, sessoesAtivas: ativo ? 2 : 0 }],
      pagina: 0, tamanho: 25, totalItens: 1, totalPaginas: 1,
    },
  }));
  await page.route('**/v1/backoffice/usuarios/administradores/17/acesso', async route => {
    const payload = route.request().postDataJSON() as { ativo: boolean; senhaAtual: string; codigoMfa: string; justificativa: string };
    expect(payload).toEqual({ ativo: false, senhaAtual: 'SenhaDeTeste!2026', codigoMfa: '123456', justificativa: 'Desligamento aprovado pela gestão da plataforma.' });
    ativo = payload.ativo;
    await route.fulfill({ status: 204 });
  });

  await page.goto('/usuarios', { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: 'Desativar' }).click();
  await page.getByLabel('Sua senha atual').fill('SenhaDeTeste!2026');
  await page.getByLabel('Novo código MFA').fill('123456');
  await page.getByLabel('Justificativa').fill('Desligamento aprovado pela gestão da plataforma.');
  await page.getByRole('button', { name: 'Confirmar desativação' }).click();
  const linha = page.getByRole('row', { name: /Financeiro QA financeiro@example\.test/ });
  await expect(linha).toContainText('Desativado');
  await expect(linha.getByRole('cell').nth(4)).toContainText('0');
});

test('permite revogar uma sessão individual exigindo senha, MFA e motivo', { tag: ['@regression', '@backoffice', '@usuarios', '@security'] }, async ({ page }) => {
  let ativa = true;
  await page.route('**/v1/backoffice/auth/me', route => route.fulfill({
    json: { id: 1, nome: 'Superadministrador QA', email: 'root@example.test', perfis: ['SUPERADMINISTRADOR'], permissoes: ['usuarios.visualizar', 'usuarios.editar'] },
  }));
  await page.route('**/v1/backoffice/usuarios/administradores?**', route => route.fulfill({
    json: {
      itens: [{ id: 17, nome: 'Financeiro QA', email: 'financeiro@example.test', perfis: 'Financeiro', ativo: true, bloqueadoTemporariamente: false, falhasLogin: 0, bloqueadoAte: null, ultimoAcesso: null, sessoesAtivas: ativa ? 1 : 0 }],
      pagina: 0, tamanho: 25, totalItens: 1, totalPaginas: 1,
    },
  }));
  await page.route('**/v1/backoffice/usuarios/administradores/17/sessoes', route => route.fulfill({
    json: [{ id: '9c8b7a6d-5e4f-4321-9876-123456789abc', criadaEm: '2026-11-29T10:00:00', ultimoUsoEm: '2026-11-29T11:00:00', expiraEm: '2099-11-29T12:00:00', ativa }],
  }));
  await page.route('**/v1/backoffice/usuarios/administradores/17/sessoes/*/revogar', async route => {
    const payload = route.request().postDataJSON() as { senhaAtual: string; codigoMfa: string; justificativa: string };
    expect(payload).toEqual({ senhaAtual: 'SenhaDeTeste!2026', codigoMfa: '654321', justificativa: 'Sessão encerrada por solicitação do operador.' });
    ativa = false;
    await route.fulfill({ status: 204 });
  });

  await page.goto('/usuarios', { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: 'Gerenciar' }).click();
  await expect(page.getByRole('dialog', { name: /Sessões/ })).toBeVisible();
  await page.getByRole('button', { name: 'Revogar' }).click();
  await page.getByLabel('Sua senha atual').fill('SenhaDeTeste!2026');
  await page.getByLabel('Novo código MFA').fill('654321');
  await page.getByLabel('Justificativa').fill('Sessão encerrada por solicitação do operador.');
  await page.getByRole('button', { name: 'Confirmar revogação' }).click();

  await expect(page.getByText('Encerrada')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Revogar' })).toHaveCount(0);
});
