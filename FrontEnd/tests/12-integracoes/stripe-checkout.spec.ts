import { expect, test } from '@playwright/test';

type TenantSelection = { id?: number; empresaId?: number; tenantId?: number } | number | string | null;
type Plano = { id: number; precoMensal: number | null };

test('cria e relê Checkout de assinatura na Stripe Sandbox para a empresa QA', { tag: ['@write', '@integration', '@stripe', '@qa'] }, async ({ page }) => {
  const expectedCompanyId = Number(process.env.PLAYWRIGHT_DEV_STRIPE_QA_COMPANY_ID);
  expect(Number.isSafeInteger(expectedCompanyId) && expectedCompanyId > 0,
    'configure PLAYWRIGHT_DEV_STRIPE_QA_COMPANY_ID para restringir o fluxo à empresa QA').toBeTruthy();

  await page.goto('/configuracoes/assinatura', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: 'Assinatura', exact: true })).toBeVisible();
  const { token, companyId } = await page.evaluate(() => {
    const access = JSON.parse(localStorage.getItem('ng-matero-token') ?? 'null') as { access_token?: string } | null;
    const tenant = JSON.parse(localStorage.getItem('tenantId') ?? 'null') as TenantSelection;
    const id = typeof tenant === 'object' && tenant !== null
      ? tenant.id ?? tenant.empresaId ?? tenant.tenantId
      : tenant;
    return { token: access?.access_token ?? '', companyId: Number(id) };
  });
  expect(token, 'o fluxo deve usar a sessão obtida pelo login real do DEV').not.toBe('');
  expect(companyId, 'o teste de checkout deve ficar limitado à empresa QA declarada').toBe(expectedCompanyId);

  const apiURL = process.env.E2E_API_URL ?? 'http://127.0.0.1:8080/api';
  const headers = { Authorization: `Bearer ${token}` };
  const plansResponse = await page.request.get(`${apiURL}/v1/assinatura/planos`, { headers });
  expect(plansResponse.status()).toBe(200);
  const plans = await plansResponse.json() as Plano[];
  const plan = plans.find(candidate => candidate.precoMensal !== null && candidate.precoMensal > 0);
  expect(plan, 'a empresa QA precisa de um plano mensal ativo e publicado').toBeDefined();

  const checkoutResponse = await page.request.post(`${apiURL}/v1/assinatura/checkout`, {
    headers,
    data: { planoId: plan!.id, periodicidade: 'MENSAL' },
  });
  expect(checkoutResponse.status(), 'backend DEV deve criar/recuperar uma sessão real de Checkout').toBe(200);
  const checkout = await checkoutResponse.json() as { url?: string; status?: string };
  expect(checkout.status).toBe('PENDENTE');
  expect(checkout.url).toMatch(/^https:\/\/checkout\.stripe\.com\/.*cs_test_/);

  const recoveredCheckout = await page.request.post(`${apiURL}/v1/assinatura/checkout`, {
    headers,
    data: { planoId: plan!.id, periodicidade: 'MENSAL' },
  });
  expect(recoveredCheckout.status(), 'a segunda chamada deve recuperar o checkout persistido no PostgreSQL').toBe(200);
  const recovered = await recoveredCheckout.json() as { url?: string; status?: string };
  expect(recovered.status).toBe('PENDENTE');
  expect(recovered.url, 'a sessão persistida da empresa QA deve ser recuperada sem criar cobrança duplicada').toBe(checkout.url);
});
