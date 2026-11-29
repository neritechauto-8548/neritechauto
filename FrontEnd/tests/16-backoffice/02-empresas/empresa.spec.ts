import { expect, test } from '@playwright/test';

const empresa = {
  id: 42, nomeFantasia: 'Oficina QA', razaoSocial: 'Oficina QA Ltda.', documento: '12.345.678/0001-99',
  email: 'financeiro@example.test', telefone: '(85) 3333-1234', cidade: 'Fortaleza', estado: 'CE',
  plano: 'Topada Plus', statusOperacional: 'ATIVA', statusAssinatura: 'ATIVA', acessoLiberado: true,
  bloqueioAdministrativo: false, inicioAvaliacao: null, fimAvaliacao: null, proximaCobranca: '2026-12-15', quantidadeUsuarios: 8,
  ultimoAcessoEm: '2026-11-28T13:45:00', cadastradaEm: '2026-01-10T09:00:00',
};

test('abre o detalhe comercial e consulta as faturas da empresa', { tag: ['@regression', '@backoffice', '@empresas'] }, async ({ page }) => {
  test.setTimeout(60_000);
  await page.route('**/v1/backoffice/auth/me', route => route.fulfill({
    json: { id: 1, nome: 'Administradora de teste', email: 'admin@example.test', perfis: ['ADMINISTRADOR'], permissoes: ['dashboard.visualizar', 'empresas.visualizar', 'assinaturas.visualizar', 'assinaturas.editar', 'empresas.editar'] },
  }));
  await page.route(/\/v1\/backoffice\/empresas(?:\?.*)?$/, route => route.fulfill({
    json: { itens: [empresa], pagina: 0, tamanho: 25, totalItens: 1, totalPaginas: 1 },
  }));
  await page.route('**/v1/backoffice/empresas/42', route => route.fulfill({ json: empresa }));
  let cancelamentoAgendado = false;
  await page.route('**/v1/backoffice/empresas/42/assinatura', route => route.fulfill({
    json: {
      id: 11, plano: 'Topada Plus', statusInterno: 'ATIVO', statusStripe: 'active', periodicidade: 'MENSAL', moeda: 'BRL',
      valorMensal: 199.9, valorAnual: null, descontoPercentual: 0, stripeCustomerId: 'cus_example',
      stripeSubscriptionId: 'sub_example', stripeProductId: 'prod_example', stripePriceId: 'price_example',
      ultimaFaturaId: 'in_example', inicio: '2026-01-10', fim: '2026-12-15', cancelamentoEm: null,
      fimAvaliacao: null, cancelamentoAgendado,
    },
  }));
  await page.route('**/v1/backoffice/empresas/42/assinatura/cancelar-periodo', async route => {
    cancelamentoAgendado = true;
    await route.fulfill({ status: 204 });
  });
  await page.route('**/v1/backoffice/empresas/42/faturas**', route => route.fulfill({
    json: { itens: [{ id: 1, invoiceId: 'in_example', subscriptionId: 'sub_example', status: 'PAGO', valor: 199.9, moeda: 'BRL', urlFatura: null, periodoInicio: null, periodoFim: null, pagoEm: null, atualizadoEm: '2026-11-15T10:00:00' }], pagina: 0, tamanho: 10, totalItens: 1, totalPaginas: 1 },
  }));
  await page.route('**/v1/backoffice/empresas/42/bloquear-acesso', route => route.fulfill({ status: 204 }));

  await page.goto('/empresas/42', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: 'Oficina QA' })).toBeVisible();
  await page.getByRole('tab', { name: 'Assinatura' }).click();
  await expect(page.getByText('sub_example')).toBeVisible();
  await page.getByRole('button', { name: 'Cancelar ao fim do período' }).click();
  await page.getByLabel('Justificativa', { exact: true }).fill('Cancelamento solicitado pelo responsável financeiro.');
  const requisicaoCancelamento = page.waitForRequest(request => request.url().endsWith('/assinatura/cancelar-periodo'));
  await page.getByRole('button', { name: 'Confirmar agendamento' }).click();
  expect(JSON.parse((await requisicaoCancelamento).postData() ?? '{}').justificativa).toBe('Cancelamento solicitado pelo responsável financeiro.');
  await expect(page.getByText('Sim', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Reverter cancelamento' })).toBeVisible();
  await page.getByRole('tab', { name: 'Faturas e pagamentos' }).click();
  await expect(page.getByText('in_example')).toBeVisible();
  await page.getByRole('tab', { name: 'Visão geral' }).click();
  await page.getByRole('button', { name: 'Bloquear acesso' }).click();
  await page.getByLabel('Justificativa').fill('Bloqueio solicitado pela equipe administrativa.');
  const requisicaoBloqueio = page.waitForRequest(request => request.url().endsWith('/bloquear-acesso'));
  await page.getByRole('button', { name: 'Confirmar bloqueio' }).click();
  expect(JSON.parse((await requisicaoBloqueio).postData() ?? '{}').justificativa).toBe('Bloqueio solicitado pela equipe administrativa.');
});
