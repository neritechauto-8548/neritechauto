import { expect, test } from '@playwright/test';

test('consulta eventos administrativos e informa a origem de forma protegida', { tag: ['@regression', '@backoffice', '@auditoria'] }, async ({ page }) => {
  await page.route('**/v1/backoffice/auth/me', route => route.fulfill({
    json: { id: 17, nome: 'Administradora QA', email: 'audit@example.test', perfis: ['AUDITOR'], permissoes: ['dashboard.visualizar', 'auditoria.visualizar'] },
  }));
  await page.route('**/v1/backoffice/auditoria**', route => route.fulfill({
    json: {
      itens: [{
        id: 501, administradorId: 17, administrador: 'Administradora QA', acao: 'AGENDAR_CANCELAMENTO_ASSINATURA',
        recurso: 'ASSINATURA', recursoId: '42', resultado: 'SUCESSO',
        justificativa: 'Cancelamento solicitado pela responsável financeira.', ipProtegido: true,
        userAgent: 'Playwright QA', criadoEm: '2026-11-29T18:00:00',
      }],
      pagina: 0, tamanho: 25, totalItens: 1, totalPaginas: 1,
    },
  }));

  await page.goto('/auditoria', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: 'Auditoria' })).toBeVisible();
  await expect(page.getByText('AGENDAR_CANCELAMENTO_ASSINATURA')).toBeVisible();
  await expect(page.getByText('Cancelamento solicitado pela responsável financeira.')).toBeVisible();
  await expect(page.getByText('IP protegido')).toBeVisible();
  await expect(page.getByText('Playwright QA')).toBeVisible();
});
