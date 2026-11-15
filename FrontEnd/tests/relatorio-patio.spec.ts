import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

test.use({ baseURL: 'http://localhost:4200', locale: 'pt-BR' });

test('Gestão de pátio autenticada filtra, lista, exporta CSV e pré-visualiza PDF Jasper', async ({ page }) => {
  test.setTimeout(120_000);
  const username = process.env.NERITECH_TEST_USERNAME;
  const password = process.env.NERITECH_TEST_PASSWORD;
  expect(username).toBeTruthy(); expect(password).toBeTruthy();
  const identity: Array<{ status: number; id?: number; empresaId?: number }> = [];
  const apiStatuses: Array<{ path: string; status: number }> = [];
  let optionPayload: any;
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('response', async response => {
    const url = new URL(response.url());
    if (/\/usuarios\/me(?:\/|$)/.test(url.pathname)) {
      let body: any = {};
      try { body = await response.json(); } catch { }
      const user = body?.data ?? body?.usuario ?? body;
      identity.push({ status: response.status(), id: user?.id, empresaId: user?.empresaId ?? user?.empresa?.id });
    }
    if (url.pathname.includes('/v1/relatorios/patio')) apiStatuses.push({ path: url.pathname, status: response.status() });
    if (url.pathname.endsWith('/v1/relatorios/patio/opcoes') && response.ok()) { try { optionPayload = await response.json(); } catch { } }
  });
  await page.goto('/auth/login', { waitUntil: 'domcontentloaded' });
  await page.locator('#email').fill(username!);
  await page.locator('#password').fill(password!);
  await page.getByRole('button', { name: /Acessar/ }).click();
  await expect(page).not.toHaveURL(/\/auth\/login/, { timeout: 45_000 });
  await page.goto('/relatorios/curva-abc', { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: /Gestão de pátio/ }).first().click();
  await expect(page).toHaveURL(/\/relatorios\/patio$/);
  await expect(page.getByRole('heading', { name: 'Gestão de pátio', exact: true })).toBeVisible();
  await expect.poll(() => identity.some(x => x.status === 200 && x.id && x.empresaId), { timeout: 20_000 }).toBe(true);
  expect(identity.find(x => x.status === 200)?.empresaId).toBe(12);
  await expect.poll(() => optionPayload, { timeout: 20_000 }).toBeTruthy();
  const optionResp = apiStatuses.find(x => x.path.endsWith('/v1/relatorios/patio/opcoes'));
  expect(optionResp?.status).toBe(200);
  await page.getByLabel('Data inicial').fill('2026-11-14');
  await page.getByLabel('Data final').fill('2026-11-14');
  const artifacts = path.join(__dirname, '../playwright/artifacts');
  fs.mkdirSync(artifacts, { recursive: true });
  await page.screenshot({ path: path.join(artifacts, 'patio-05-top.png'), fullPage: true });
  const optionByGroup = async (group: string, label: string) => {
    const field = page.locator('.multi-field').filter({ has: page.getByText(group, { exact: true }) });
    await field.locator('summary').click();
    const checkbox = field.locator('.multi-menu label').filter({ hasText: label }).locator('input[type="checkbox"]');
    await expect(checkbox).toBeVisible();
    await checkbox.check();
  };
  const options = optionPayload?.data ?? optionPayload;
  const clientName = options.clientes.find((x: any) => x.id === 6)?.nome;
  const situationName = options.situacoes.find((x: any) => x.id === 1)?.nome;
  const statusName = options.status.find((x: any) => x.id === 10)?.nome;
  const staffName = options.funcionarios.find((x: any) => x.id === 13)?.nome;
  expect(clientName).toBeTruthy(); expect(situationName).toContain('TESTE_MVP'); expect(statusName).toContain('TESTE_MVP'); expect(staffName).toBeTruthy();
  await optionByGroup('Clientes', clientName);
  await optionByGroup('Veículos', 'POE1442');
  await optionByGroup('Situações', situationName);
  await optionByGroup('Status', statusName);
  await optionByGroup('Orçamentistas', staffName);
  await optionByGroup('Funcionários', staffName);
  await page.locator('input[name="refPatio"]').nth(1).check();
  await page.locator('input[name="ordenarPatio"]').nth(3).check();
  await page.screenshot({ path: path.join(artifacts, 'patio-05-filters.png'), fullPage: true });
  const listResponse = page.waitForResponse(r => new URL(r.url()).pathname.endsWith('/v1/relatorios/patio'));
  await page.getByRole('button', { name: /Visualizar/ }).click();
  const resultResponse = await listResponse;
  expect(resultResponse.status()).toBe(200);
  const payload = await resultResponse.json();
  const result = payload?.data ?? payload;
  expect(result.linhas).toHaveLength(1);
  expect(result.linhas[0]).toMatchObject({ numeroOrcamento: 'TESTE_MVP_P05', placa: 'POE1442', cliente: clientName });
  expect(result.linhas[0].servicos).toContain('TESTE_MVP_P05 serviço');
  expect(result.linhas[0].pecas).toContain('TESTE_MVP_P05 peça');
  expect(result.linhas[0].duracao).toBe('01:15:00');
  await expect(page.getByText('TESTE_MVP_P05 serviço', { exact: true })).toBeVisible();
  await page.screenshot({ path: path.join(artifacts, 'patio-05-list.png'), fullPage: true });
  const csvDownload = page.waitForEvent('download');
  await page.getByRole('button', { name: /Exportar CSV/ }).click();
  expect((await csvDownload).suggestedFilename()).toBe('relatorio-gestao-patio.csv');
  const pdfResponse = page.waitForResponse(r => new URL(r.url()).pathname.endsWith('/v1/relatorios/patio/pdf'));
  await page.getByRole('button', { name: /Baixar PDF/ }).click();
  const pdf = await pdfResponse;
  expect(pdf.status()).toBe(200);
  expect(pdf.headers()['content-type']).toContain('application/pdf');
  const bytes = await pdf.body();
  expect(bytes.subarray(0, 4).toString()).toBe('%PDF');
  fs.writeFileSync(path.join(artifacts, 'patio-05-report.pdf'), bytes);
  await expect(page.getByRole('dialog', { name: 'Visualização da Gestão de Pátio' })).toBeVisible();
  await expect(page.locator('.patio-pdf-page')).toBeVisible();
  await expect(page.locator('.patio-pdf-page').getByText('TESTE_MVP_P05 serviço', { exact: true })).toBeVisible();
  await page.screenshot({ path: path.join(artifacts, 'patio-05-pdf-preview.png'), fullPage: true });
  expect(apiStatuses.length).toBeGreaterThanOrEqual(3);
  expect(apiStatuses.every(x => x.status === 200)).toBe(true);
  expect(errors).toEqual([]);
  console.log(JSON.stringify({ empresaId: identity.find(x => x.status === 200)?.empresaId, apiStatuses, pdfBytes: bytes.length }));
});



