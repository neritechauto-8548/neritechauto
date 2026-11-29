import { test, expect } from '../../../playwright/fixtures/index';
import fs from 'node:fs';
import path from 'node:path';
test('Ordens de serviço consulta opções e dados reais no tenant autenticado e gera PDF', { tag: ["@regression","@write","@legacy-auth","@relatorios","@integration","@api","@multiempresa","@security"] }, async ({ page }) => {
  test.setTimeout(120_000);
  const username = process.env.NERITECH_TEST_USERNAME;
  const password = process.env.NERITECH_TEST_PASSWORD;
  expect(username).toBeTruthy();
  expect(password).toBeTruthy();
  let empresaId: number | undefined;
  const erros: string[] = [];
  page.on('pageerror', erro => erros.push(erro.message));
  page.on('response', async response => {
    if (!new URL(response.url()).pathname.endsWith('/usuarios/me')) return;
    const json = await response.json().catch(() => ({}));
    const user = json?.data ?? json?.usuario ?? json;
    empresaId = user?.empresaId ?? user?.empresa?.id;
  });

  await page.goto('/auth/login', { waitUntil: 'domcontentloaded' });
  await page.locator('#email').fill(username!);
  await page.locator('#password').fill(password!);
  await page.getByRole('button', { name: /Acessar/ }).click();
  await expect(page).not.toHaveURL(/\/auth\/login/, { timeout: 45_000 });
  await expect.poll(() => empresaId, { timeout: 20_000 }).toBeTruthy();
  await page.goto('/relatorios/ordens-servico', { waitUntil: 'domcontentloaded' });
  const opcoesEsperadas = page.waitForResponse(r => new URL(r.url()).pathname.endsWith('/v1/relatorios/ordens-servico/opcoes'));
  const opcoesResponse = await opcoesEsperadas;
  expect(opcoesResponse.status()).toBe(200);
  const raw = await opcoesResponse.json();
  const opcoes = raw?.data ?? raw;
  expect(opcoes.empresaId).toBe(empresaId);
  expect(opcoes.empresaNome).toBeTruthy();
  for (const chave of ['seguradoras', 'orcamentistas', 'montadoras', 'modelos', 'clientes', 'veiculos', 'etiquetas', 'status']) expect(Array.isArray(opcoes[chave])).toBe(true);
  await expect(page.getByRole('heading', { name: 'Ordens de serviço', exact: true })).toBeVisible();
  await expect(page.getByRole('checkbox', { name: 'Cortesia' })).toBeVisible();
  await expect(page.getByRole('checkbox', { name: 'Perda total' })).toBeVisible();

  await page.getByLabel('Data inicial').fill('2026-10-01');
  await page.getByLabel('Data final').fill('2026-10-31');
  const consulta = page.waitForResponse(r => {
    const url = new URL(r.url());
    return url.pathname.endsWith('/v1/relatorios/ordens-servico') && r.request().method() === 'GET';
  });
  await page.getByRole('button', { name: /Visualizar/ }).click();
  const consultaResponse = await consulta;
  expect(consultaResponse.status()).toBe(200);
  const resultadoRaw = await consultaResponse.json();
  const resultado = resultadoRaw?.data ?? resultadoRaw;
  expect(Array.isArray(resultado.linhas)).toBe(true);
  console.log(`Consulta real retornou ${resultado.linhas.length} linhas para empresa ${empresaId}.`);
  await expect(page.getByRole('heading', { name: 'Resultado' })).toBeVisible();

  const pdfWait = page.waitForResponse(r => new URL(r.url()).pathname.endsWith('/v1/relatorios/ordens-servico/pdf'));
  await page.getByRole('button', { name: /Baixar PDF/ }).click();
  const pdfResponse = await pdfWait;
  expect(pdfResponse.status()).toBe(200);
  expect(pdfResponse.headers()['content-type']).toContain('application/pdf');
  const pdf = await pdfResponse.body();
  expect(pdf.subarray(0, 4).toString()).toBe('%PDF');

  const artifacts = path.resolve(process.cwd(), 'playwright/results/evidence');
  fs.mkdirSync(artifacts, { recursive: true });
  fs.writeFileSync(path.join(artifacts, 'ordens-servico-08.pdf'), pdf);
  await page.screenshot({ path: path.join(artifacts, 'ordens-servico-08-results.png'), fullPage: true });
  expect(erros).toEqual([]);
});
