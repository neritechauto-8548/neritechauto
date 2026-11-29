import { expect, test } from './../../playwright/fixtures/index';

test('mostra cinco campos, aplica máscaras e confirma o e-mail antes de concluir', { tag: ["@regression","@landing","@forms","@business","@readonly"] }, async ({ page }) => {
  await page.route('**/api/trial/status', route => route.fulfill({
    json: { available: true, legalVersion: 'qa-v1', trialDays: 14 },
  }));
  let cadastroEnviado = false;
  await page.route('**/api/trial/register', async route => {
    const cadastro = route.request().postDataJSON();
    expect(cadastro).toEqual({
      nomeEmpresa: 'Oficina QA',
      nomeCompleto: 'Responsável QA',
      email: 'oficina@neritech.test',
      telefone: '(85) 98765-4321',
      cnpjOuCpf: '12.ABC.345/01DE-35',
      aceiteLegal: true,
      versaoLegal: 'qa-v1',
    });
    cadastroEnviado = true;
    await route.fulfill({ status: 202, json: { pendingId: 'qa-pendente' } });
  });
  await page.route('**/api/trial/verify-email', async route => {
    expect(route.request().postDataJSON()).toEqual({ pendingId: 'qa-pendente', code: '123456' });
    await route.fulfill({ json: { success: true, emailVerificado: true } });
  });
  await page.route('**/api/trial/complete', async route => {
    expect(route.request().postDataJSON()).toEqual({ pendingId: 'qa-pendente' });
    await route.fulfill({ json: { success: true, message: 'Confira o link no e-mail.' } });
  });

  await page.goto('/teste-gratis', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('form .nl-trial-field label')).toHaveText([
    'Nome da oficina', 'Nome do responsável', 'E-mail', 'Telefone / WhatsApp', 'CPF ou CNPJ',
  ]);
  await expect(page.getByText('Teste por 14 dias sem cartão de crédito.')).toBeVisible();
  await page.getByLabel('Nome da oficina').fill('Oficina   QA');
  await page.getByLabel('Nome do responsável').fill('Responsável QA');
  await page.getByLabel('E-mail', { exact: true }).fill('OFICINA@NERITECH.TEST');
  await page.getByLabel('Telefone / WhatsApp').fill('+5585987654321');
  await expect(page.getByLabel('Telefone / WhatsApp')).toHaveValue('(85) 98765-4321');
  await page.getByLabel('CPF ou CNPJ').fill('11111111111');
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Continuar' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'Informe um CPF ou CNPJ válido.' })).toBeVisible();
  expect(cadastroEnviado).toBe(false);
  await page.getByLabel('CPF ou CNPJ').fill('12abc34501de35');
  await page.getByRole('button', { name: 'Continuar' }).click();
  await page.getByLabel('Código do e-mail').fill('123456');
  await page.getByRole('button', { name: 'Confirmar e iniciar teste' }).click();
  await expect(page.getByText('Confira o link no e-mail.')).toBeVisible();
  expect(cadastroEnviado).toBe(true);
});

test('oferta comercial só apresenta contratação mensal', { tag: ["@regression","@landing","@readonly"] }, async ({ page }) => {
  await page.goto('/precos', { waitUntil: 'domcontentloaded' });
  const catalogo = page.locator('.pricing-grid-reference');
  await expect(catalogo.getByRole('heading', { name: 'NeriTech Pro' })).toBeVisible();
  await expect(catalogo.getByRole('heading', { name: 'NeriTech Ultra' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Anual', exact: true })).toHaveCount(0);
  const ofertas = catalogo.getByRole('link', { name: 'Teste grátis' });
  await expect(ofertas).toHaveCount(2);
  for (const oferta of await ofertas.all()) await expect(oferta).toHaveAttribute('href', '/teste-gratis');
});
