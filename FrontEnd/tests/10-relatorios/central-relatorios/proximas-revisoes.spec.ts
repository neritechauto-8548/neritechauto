import { test, expect } from '../../../playwright/fixtures/index';
import fs from 'node:fs';
import path from 'node:path';
test('Próximas revisões carrega opções reais isoladas pela empresa autenticada', { tag: ["@regression","@write","@legacy-auth","@relatorios","@multiempresa","@security"] }, async ({ page }) => {
  test.setTimeout(120_000);
  const username = process.env.NERITECH_TEST_USERNAME;
  const password = process.env.NERITECH_TEST_PASSWORD;
  expect(username).toBeTruthy();
  expect(password).toBeTruthy();

  let identidade: { id?: number; empresaId?: number } | undefined;
  const erros: string[] = [];
  page.on('pageerror', erro => erros.push(erro.message));
  page.on('response', async resposta => {
    if (!new URL(resposta.url()).pathname.includes('/usuarios/me')) return;
    const corpo = await resposta.json().catch(() => ({}));
    const usuario = corpo?.data ?? corpo?.usuario ?? corpo;
    identidade = { id: usuario?.id, empresaId: usuario?.empresaId ?? usuario?.empresa?.id };
  });

  await page.goto('/auth/login', { waitUntil: 'domcontentloaded' });
  await page.locator('#email').fill(username!);
  await page.locator('#password').fill(password!);
  await page.getByRole('button', { name: /Acessar/ }).click();
  await expect(page).not.toHaveURL(/\/auth\/login/, { timeout: 45_000 });
  await expect.poll(() => identidade?.empresaId, { timeout: 20_000 }).toBeTruthy();

  await page.goto('/relatorios/curva-abc', { waitUntil: 'domcontentloaded' });
  await page.locator('.report-category').filter({ hasText: 'Agendamentos' }).click();
  const opcoesResponse = page.waitForResponse(resposta =>
    new URL(resposta.url()).pathname.endsWith('/v1/relatorios/proximas-revisoes/opcoes'));
  await page.locator('.report-nav-item').getByText('Próximas revisões', { exact: true }).click();
  await expect(page).toHaveURL(/\/relatorios\/proximas-revisoes$/);
  const resposta = await opcoesResponse;
  expect(resposta.status()).toBe(200);
  const corpo = await resposta.json();
  const dados = corpo?.data ?? corpo;
  expect(dados.empresaId).toBe(identidade?.empresaId);
  expect(dados.empresaNome).toBeTruthy();
  expect(Array.isArray(dados.clientes)).toBe(true);
  expect(Array.isArray(dados.montadoras)).toBe(true);
  expect(Array.isArray(dados.modelos)).toBe(true);

  await expect(page.getByRole('heading', { name: 'Próximas revisões', exact: true })).toBeVisible();
  await expect(page.locator('p-multiselect').nth(0)).toBeVisible();
  await expect(page.getByLabel('Placa')).toBeVisible();
  await expect(page.locator('p-multiselect').nth(1)).toBeVisible();
  await expect(page.locator('p-multiselect').nth(2)).toBeVisible();
  await expect(page.getByRole('dialog', { name: 'Relatórios' }).getByText(dados.empresaNome, { exact: true })).toBeVisible();
  await expect(page.getByRole('radio', { name: 'Ambos' })).toBeVisible();
  await expect(page.getByRole('checkbox', { name: /Exibir contatos/ })).toBeVisible();

  const artifacts = path.resolve(process.cwd(), 'playwright/results/evidence');
  fs.mkdirSync(artifacts, { recursive: true });
  await page.screenshot({ path: path.join(artifacts, 'revisoes-07-filtros.png'), fullPage: true });
  await page.locator('.abc-page').evaluate((element: HTMLElement) => element.scrollTo({ top: element.scrollHeight, behavior: 'instant' }));
  await page.screenshot({ path: path.join(artifacts, 'revisoes-07-filtros-inferiores.png'), fullPage: true });
  expect(erros).toEqual([]);
});
