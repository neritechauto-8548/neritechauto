import { expect, test } from '@playwright/test';

test('consulta preços, limites e referências Stripe dos planos persistidos', { tag: ['@regression', '@backoffice', '@assinaturas'] }, async ({ page }) => {
  test.setTimeout(90_000);
  await page.route('**/v1/backoffice/auth/me', route => route.fulfill({ json: {
    id: 23, nome: 'Financeiro QA', email: 'financeiro@example.test', perfis: ['FINANCEIRO'],
    permissoes: ['dashboard.visualizar', 'assinaturas.visualizar'],
  } }));
  await page.route('**/v1/backoffice/planos', route => route.fulfill({ json: [{
    id: 2, codigo: 'TOPADA_PLUS', nome: 'Topada Plus', descricao: 'Plano para oficinas em crescimento.', ativo: true,
    precoMensal: 189.9, precoAnual: 1899, moeda: 'BRL', stripePrecoMensalId: 'price_month_qa',
    stripePrecoAnualId: 'price_year_qa', limiteUnidades: 2, maxUsuarios: 10, maxClientes: 5000,
    maxVeiculos: 10000, maxOsMes: 1000, storageGb: 20, oficinasAtivas: 42,
  }] }));

  await page.goto('/assinaturas/planos', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: 'Planos e preços' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Topada Plus' })).toBeVisible();
  await expect(page.getByText('price_month_qa')).toBeVisible();
  await expect(page.getByText('42', { exact: true })).toBeVisible();
  await expect(page.getByText(/não altera preços Stripe/i)).toBeVisible();
});
