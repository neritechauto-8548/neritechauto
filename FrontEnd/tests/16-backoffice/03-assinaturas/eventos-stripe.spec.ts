import { expect, test } from '@playwright/test';

test('reprocessa falha Stripe exigindo reautenticação e justificativa', { tag: ['@regression', '@backoffice', '@assinaturas', '@security'] }, async ({ page }) => {
  test.setTimeout(90_000);
  await page.route('**/v1/backoffice/auth/me', route => route.fulfill({ json: {
    id: 17, nome: 'Financeiro QA', email: 'financeiro@example.test', perfis: ['FINANCEIRO'],
    permissoes: ['dashboard.visualizar', 'assinaturas.visualizar', 'assinaturas.editar'],
  } }));
  let evento: object | null = { eventId: 'evt_qa_123', tipoEvento: 'invoice.payment_failed', objetoId: 'in_qa_123', tentativas: 2, codigoErro: 'ERRO_STRIPE', recebidoEm: '2026-11-29T11:00:00' };
  let reprocessamentos = 0;
  await page.route('**/v1/backoffice/assinaturas/eventos-falhos**', async route => {
    if (route.request().method() === 'GET') return route.fulfill({ json: evento ? [evento] : [] });
    expect(route.request().postDataJSON()).toMatchObject({
      justificativa: 'Retry autorizado para validar a sincronização da fatura.', senhaAtual: 'senha-atual', codigoMfa: '123456',
    });
    reprocessamentos += 1;
    evento = null;
    return route.fulfill({ status: 204 });
  });

  await page.goto('/assinaturas/eventos', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: 'Eventos Stripe' })).toBeVisible();
  await expect(page.getByText('evt_qa_123')).toBeVisible();
  await page.getByRole('button', { name: 'Reprocessar' }).click();
  await page.getByLabel('Sua senha atual').fill('senha-atual');
  await page.getByLabel('Novo código MFA').fill('123456');
  await page.getByLabel('Justificativa').fill('Retry autorizado para validar a sincronização da fatura.');
  await page.getByRole('button', { name: 'Confirmar reprocessamento' }).click();
  await expect(page.getByRole('heading', { name: 'Nenhum evento com falha' })).toBeVisible();
  expect(reprocessamentos).toBe(1);
});
