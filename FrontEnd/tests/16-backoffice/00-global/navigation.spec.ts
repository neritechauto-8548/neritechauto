import { expect, test } from '@playwright/test';

test('segue os 11 módulos aprovados, separa telas futuras e abre a navegação móvel', { tag: ['@regression', '@backoffice', '@a11y'] }, async ({ page }) => {
  await page.route('**/v1/backoffice/auth/me', route => route.fulfill({ json: {
    id: 1,
    nome: 'Administradora de teste',
    email: 'admin@example.test',
    perfis: ['SUPERADMINISTRADOR'],
    permissoes: [
      'dashboard.visualizar', 'empresas.visualizar', 'empresas.editar', 'assinaturas.visualizar',
      'assinaturas.editar', 'financeiro.visualizar', 'catalogo.visualizar', 'catalogo.editar',
      'usuarios.visualizar', 'usuarios.editar', 'suporte.visualizar', 'comunicacao.editar',
      'integracoes.visualizar', 'monitoramento.visualizar', 'relatorios.visualizar',
      'administracao.editar', 'auditoria.visualizar',
    ],
  } }));
  await page.route('**/v1/backoffice/auditoria?**', route => route.fulfill({ json: {
    itens: [], pagina: 0, tamanho: 25, totalItens: 0, totalPaginas: 0,
  } }));
  await page.route('**/v1/backoffice/comunicacao/modelos-email?**', route => route.fulfill({ json: {
    itens: [], pagina: 0, tamanho: 25, totalItens: 0, totalPaginas: 0,
  } }));

  await page.goto('/auditoria', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('.main-nav > .nav-group')).toHaveCount(11);
  await expect(page.locator('.main-nav .nav-item')).toHaveCount(34);
  await expect(page.getByRole('link', { name: 'Suporte' })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Modelos de mensagens' })).toBeVisible();

  await page.getByRole('link', { name: 'Modelos de mensagens' }).click();
  await expect(page).toHaveURL(/\/comunicacao\/modelos$/);
  await expect(page.getByRole('tab', { name: 'Modelos de e-mail' })).toHaveAttribute('aria-selected', 'true');

  await page.setViewportSize({ width: 320, height: 800 });
  await page.getByRole('button', { name: 'Abrir menu' }).click();
  await expect(page.getByRole('button', { name: 'Fechar menu', exact: true })).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('#backoffice-sidebar')).toBeVisible();
  await expect(page.getByText('Escopo pendente')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Abrir menu' })).toHaveAttribute('aria-expanded', 'false');
});
