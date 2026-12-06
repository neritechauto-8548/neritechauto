import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '../../../playwright/fixtures/index';

type Params = Record<string, string | string[] | number | boolean | undefined>;
type Linha = {
  produtoId: number; descricao: string; codigo: string; codigoFabricante: string; fabricante: string;
  localizacao: string; saldo: number; precoCusto: number; custoReal: number; precoVenda: number;
  aplicacao: string; cfop: string; ativo: boolean;
};
type Resultado = { empresa: string; linhas: Linha[] };
type Opcoes = { empresaId: number; empresaNome: string; fabricantes: string[]; subgrupos: { id: number; nome: string }[] };

const apiPath = '/v1/relatorios/pecas';
const artifactDir = path.resolve(process.cwd(), 'playwright/artifacts');
const base: Params = { empresaIds: ['1'], ordenarPor: 'DESCRICAO' };
test.use({ video: 'off' });

async function token(page: Page): Promise<string> {
  return page.evaluate(() => {
    const session = JSON.parse(localStorage.getItem('ng-matero-token') ?? 'null');
    return String(session?.access_token ?? '');
  });
}

async function apiGet(page: Page, apiURL: string, params: Params = {}, tenant = '1', suffix = '') {
  const query = new URLSearchParams();
  for (const [name, value] of Object.entries(params)) {
    if (value === undefined) continue;
    for (const item of Array.isArray(value) ? value : [value]) query.append(name, String(item));
  }
  const search = query.toString();
  return page.request.get(`${apiURL.replace(/\/$/, '')}${apiPath}${suffix}${search ? `?${search}` : ''}`, {
    headers: { Authorization: `Bearer ${await token(page)}`, 'X-Tenant-Id': tenant },
  });
}

async function json<T>(response: { status(): number; text(): Promise<string> }): Promise<T> {
  const body = await response.text();
  expect(response.status(), body).toBe(200);
  const envelope = JSON.parse(body);
  return (envelope?.data ?? envelope) as T;
}

async function login(page: Page, email: string, password: string): Promise<void> {
  await page.goto('/auth/login', { waitUntil: 'domcontentloaded' });
  await page.locator('#email').fill(email);
  await page.locator('#password').fill(password);
  const response = page.waitForResponse(item => item.request().method() === 'POST'
    && new URL(item.url()).pathname.endsWith('/api/auth/login'));
  await page.getByRole('button', { name: /acessar/i }).click();
  expect((await response).status()).toBe(200);
  await page.waitForURL(url => !url.pathname.includes('/auth/login'));
}

async function pdfText(response: { status(): number; body(): Promise<Buffer> }, fileName: string): Promise<string> {
  expect(response.status()).toBe(200);
  const bytes = await response.body();
  expect(bytes.subarray(0, 4).toString()).toBe('%PDF');
  fs.mkdirSync(artifactDir, { recursive: true });
  const filePath = path.join(artifactDir, fileName);
  fs.writeFileSync(filePath, bytes);
  return execFileSync('pdftotext', ['-layout', filePath, '-'], { encoding: 'utf8' });
}

test('REL-37 API — filtros, detalhes, tenant e permissão', {
  tag: ['@write', '@relatorios', '@integration', '@security'],
}, async ({ page, browser, apiURL }) => {
  test.setTimeout(90_000);
  await page.goto('/relatorios/pecas', { waitUntil: 'domcontentloaded' });
  const options = await json<Opcoes>(await apiGet(page, apiURL, {}, '1', '/opcoes'));
  expect(options.empresaId).toBe(1);
  expect(options.fabricantes).toContain('QA37_Ford');
  expect(options.fabricantes).toContain('QA37_CSV');

  const catalog = await json<Resultado>(await apiGet(page, apiURL, { ...base, descricao: 'QA37 Produto' }));
  expect(catalog.linhas).toHaveLength(4);
  expect(catalog.linhas.map(row => row.codigo)).toEqual(['QA37_PROD_A', 'QA37_PROD_B', 'QA37_PROD_C', 'QA37_PROD_N']);
  const manufacturer = await json<Resultado>(await apiGet(page, apiURL, {
    ...base, descricao: 'QA37 Produto', fabricantes: ['QA37_Ford'], ordenarPor: 'CODIGO',
  }));
  expect(manufacturer.linhas.map(row => row.codigo)).toEqual(['QA37_PROD_A', 'QA37_PROD_B', 'QA37_PROD_N']);

  const hideZero = await json<Resultado>(await apiGet(page, apiURL, {
    ...base, descricao: 'QA37 Produto', ocultarEstoqueZerado: true,
  }));
  expect(hideZero.linhas.map(row => row.codigo).sort()).toEqual(['QA37_PROD_A', 'QA37_PROD_C']);
  const locationRange = await json<Resultado>(await apiGet(page, apiURL, {
    ...base, descricao: 'QA37 Produto', localizacaoDe: 'A1', localizacaoAte: 'C1', ordenarPor: 'LOCALIZACAO',
  }));
  expect(locationRange.linhas.map(row => row.localizacao)).toEqual(['A1', 'B2', 'C1']);
  const detail = await json<Resultado>(await apiGet(page, apiURL, {
    ...base, descricao: 'QA37 Produto Alfa', detalharPecas: true,
    exibirAplicacao: true, exibirCustoReal: true, exibirCfop: true,
  }));
  expect(detail.linhas).toHaveLength(1);
  expect(detail.linhas[0]).toMatchObject({
    codigoFabricante: 'FORD-37-A', fabricante: 'QA37_Ford', saldo: 5,
    precoCusto: 101.25, custoReal: 112.75, precoVenda: 150,
    aplicacao: 'Aplicação QA37 Hatch 2018', cfop: '5102', ativo: true,
  });

  expect((await apiGet(page, apiURL, { ...base, ordenarPor: 'OUTRO' })).status()).toBe(400);
  expect((await apiGet(page, apiURL, { ...base, subgrupoIds: ['1'] })).status()).toBe(400);
  expect((await apiGet(page, apiURL, { ...base, empresaIds: ['2'] })).status()).toBe(400);
  const injection = await json<Resultado>(await apiGet(page, apiURL, { ...base, descricao: "' OR '1'='1" }));
  expect(injection.linhas).toHaveLength(0);

  const companyB = await browser.newContext({ baseURL: new URL(page.url()).origin, storageState: { cookies: [], origins: [] } });
  const pageB = await companyB.newPage();
  await login(pageB, process.env.PLAYWRIGHT_DEV_EMPRESA_B_USER!, process.env.PLAYWRIGHT_DEV_EMPRESA_B_PASSWORD!);
  const optionsB = await json<Opcoes>(await apiGet(pageB, apiURL, {}, '2', '/opcoes'));
  expect(optionsB.empresaId).toBe(2);
  const resultB = await json<Resultado>(await apiGet(pageB, apiURL, { ...base, empresaIds: ['2'], descricao: 'QA37 ' }, '2'));
  expect(resultB.linhas.map(row => row.codigo)).toEqual(['QA37_TENANT_B']);
  expect((await apiGet(pageB, apiURL, { ...base, empresaIds: ['1'] }, '2')).status()).toBe(400);
  await companyB.close();

  const anonymous = await browser.newContext({ baseURL: new URL(page.url()).origin, storageState: { cookies: [], origins: [] } });
  expect((await anonymous.request.get(`${apiURL}${apiPath}/opcoes`)).status()).toBe(403);
  await anonymous.close();

  const noAccess = await browser.newContext({ baseURL: new URL(page.url()).origin, storageState: { cookies: [], origins: [] } });
  const noAccessPage = await noAccess.newPage();
  await login(noAccessPage, 'qa.rel24.noaccess@neritech.test', process.env.PLAYWRIGHT_DEV_REPORT_ACTOR_PASSWORD!);
  expect((await apiGet(noAccessPage, apiURL, {}, '1', '/opcoes')).status()).toBe(403);
  await noAccess.close();
});

test('REL-37 interface — detalhes, CSV seguro, PDF, acessibilidade e larguras', {
  tag: ['@write', '@relatorios', '@integration'],
}, async ({ page, apiURL }) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/relatorios/pecas', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('button', { name: /Visualizar/ })).toBeEnabled();
  await page.getByRole('textbox', { name: 'Descrição' }).fill('QA37 Produto');
  await page.getByRole('checkbox', { name: /Detalhar peças/ }).check();
  await page.getByRole('checkbox', { name: /Exibir aplicação da peça/ }).check();
  await page.getByRole('checkbox', { name: /Exibir custo real/ }).check();
  await page.getByRole('checkbox', { name: /Exibir CFOP/ }).check();
  const response = page.waitForResponse(item => new URL(item.url()).pathname.endsWith(apiPath));
  await page.getByRole('button', { name: /Visualizar/ }).click();
  const uiResponse = await response;
  expect(uiResponse.status()).toBe(200);
  expect(uiResponse.url()).not.toContain('undefined');
  await expect(page.locator('.rp-result tbody tr')).toHaveCount(4);
  for (const column of ['Cód. fabricante', 'Aplicação', 'Custo real', 'CFOP', 'Situação']) {
    await expect(page.locator('.rp-result thead')).toContainText(column);
  }
  await expect(page.locator('.rp-result tbody')).toContainText('FORD-37-A');
  await expect(page.locator('.rp-result tbody')).toContainText('Aplicação QA37 Hatch 2018');
  await expect(page.getByRole('region', { name: 'Tabela de resultados' })).toBeVisible();
  const region = page.getByRole('region', { name: 'Tabela de resultados' });
  await region.focus();
  await expect(region).toBeFocused();
  const axe = await new AxeBuilder({ page }).include('.rp-page').analyze();
  expect(axe.violations, JSON.stringify(axe.violations, null, 2)).toEqual([]);

  for (const width of [320, 375, 390, 768, 1024, 1280, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    const fits = await page.locator('.rp-page').evaluate(element => element.scrollWidth <= element.clientWidth);
    expect(fits, `overflow em ${width}px`).toBe(true);
    if (width === 390 || width === 1440) {
      fs.mkdirSync(artifactDir, { recursive: true });
      await page.screenshot({ path: path.join(artifactDir, `relatorio-pecas-37-${width}.png`), fullPage: true });
    }
  }

  const fullPdfResponse = apiGet(page, apiURL, {
    ...base, descricao: 'QA37 Produto Alfa', detalharPecas: true,
    exibirAplicacao: true, exibirCustoReal: true, exibirCfop: true,
  }, '1', '/pdf');
  const fullPdfText = await pdfText(await fullPdfResponse, 'relatorio-pecas-37-detalhado.pdf');
  expect.soft(fullPdfText).toContain('Peças - detalhado');
  for (const value of ['QA37 Produto Alfa', 'FORD-37-A', '5102', 'Código fabricante:', 'Aplicação QA37 Hatch 2018', 'Custo real', 'Ativo']) {
    expect(fullPdfText).toContain(value);
  }
  expect(fullPdfText).toMatch(/112[,.]75/);

  const compactPdfText = await pdfText(await apiGet(page, apiURL, {
    ...base, descricao: 'QA37 Produto Alfa', detalharPecas: false,
    exibirAplicacao: false, exibirCustoReal: false, exibirCfop: false,
  }, '1', '/pdf'), 'relatorio-pecas-37-resumido.pdf');
  expect(compactPdfText).toContain('QA37 Produto Alfa');
  for (const optionalColumn of ['Custo real', 'CFOP', 'Código fabricante:', 'Aplicação:']) {
    expect(compactPdfText).not.toContain(optionalColumn);
  }

  const csvFormulaSelect = page.getByLabel('Fabricantes');
  await page.getByRole('textbox', { name: 'Descrição' }).fill('');
  await csvFormulaSelect.selectOption('QA37_CSV');
  const csvResults = page.waitForResponse(item => new URL(item.url()).pathname.endsWith(apiPath));
  await page.getByRole('button', { name: /Visualizar/ }).click();
  expect((await csvResults).status()).toBe(200);
  await expect(page.locator('.rp-result tbody tr')).toHaveCount(4);
  const downloadStarted = page.waitForEvent('download');
  await page.getByRole('button', { name: /Exportar CSV/ }).click();
  const download = await downloadStarted;
  const csvPath = path.join(artifactDir, 'relatorio-pecas-37.csv');
  await download.saveAs(csvPath);
  const csvBytes = fs.readFileSync(csvPath);
  expect(csvBytes.subarray(0, 3)).toEqual(Buffer.from([0xef, 0xbb, 0xbf]));
  const csv = csvBytes.toString('utf8');
  for (const prefix of ["'=QA37_FORMULA", "'+QA37_FORMULA", "'-QA37_FORMULA", "'@QA37_FORMULA"]) expect(csv).toContain(prefix);

  const emptyFilter = page.getByRole('textbox', { name: 'Descrição' });
  await emptyFilter.fill('QA37_NAO_EXISTE');
  await csvFormulaSelect.selectOption([]);
  const emptyResponse = page.waitForResponse(item => new URL(item.url()).pathname.endsWith(apiPath));
  await page.getByRole('button', { name: /Visualizar/ }).click();
  expect((await emptyResponse).status()).toBe(200);
  await expect(page.getByText('Nenhuma peça encontrada.')).toBeVisible();
  const emptyAxe = await new AxeBuilder({ page }).include('.rp-page').analyze();
  expect.soft(emptyAxe.violations, JSON.stringify(emptyAxe.violations, null, 2)).toEqual([]);
  const emptyPdfText = await pdfText(await apiGet(page, apiURL, {
    ...base, descricao: 'QA37_NAO_EXISTE',
  }, '1', '/pdf'), 'relatorio-pecas-37-vazio.pdf');
  expect(emptyPdfText).toContain('Nenhuma peça encontrada.');

  await page.route('**/api/v1/relatorios/pecas?*', route => route.fulfill({
    status: 500, contentType: 'application/json', body: '{"status":500,"message":"erro de fixture"}',
  }));
  const errorResponse = page.waitForResponse(item => new URL(item.url()).pathname.endsWith(apiPath));
  await page.getByRole('button', { name: /Visualizar/ }).click();
  expect((await errorResponse).status()).toBe(500);
  await expect(page.locator('.rp-error')).toHaveText('erro de fixture');
  await page.unroute('**/api/v1/relatorios/pecas?*');
  await page.getByRole('button', { name: /Resetar filtros/ }).click();
  await expect(page.getByRole('textbox', { name: 'Descrição' })).toHaveValue('');
  await expect(page.locator('.rp-result')).toHaveCount(0);
  await expect(page.locator('.rp-error')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('REL-37 performance — consulta e renderização de 1.000 peças', {
  tag: ['@write', '@relatorios', '@performance', '@integration'],
}, async ({ page, apiURL }) => {
  test.setTimeout(90_000);
  await page.goto('/relatorios/pecas', { waitUntil: 'domcontentloaded' });
  const apiStarted = performance.now();
  const result = await json<Resultado>(await apiGet(page, apiURL, {
    ...base, descricao: 'QA37 Performance', ordenarPor: 'CODIGO',
  }));
  const apiMs = Math.round(performance.now() - apiStarted);
  expect(result.linhas).toHaveLength(1000);
  expect(result.linhas.every(row => row.codigo.startsWith('QA37_PERF_'))).toBe(true);
  expect(apiMs).toBeLessThan(2000);

  await page.getByRole('textbox', { name: 'Descrição' }).fill('QA37 Performance');
  const response = page.waitForResponse(item => new URL(item.url()).pathname.endsWith(apiPath));
  const renderStarted = performance.now();
  await page.getByRole('button', { name: /Visualizar/ }).click();
  const performanceResponse = await response;
  expect(performanceResponse.status()).toBe(200);
  expect(performanceResponse.url()).not.toContain('undefined');
  await expect(page.locator('.rp-result tbody tr')).toHaveCount(1000);
  const renderMs = Math.round(performance.now() - renderStarted);
  expect(renderMs).toBeLessThan(5000);

  fs.mkdirSync(artifactDir, { recursive: true });
  fs.writeFileSync(path.join(artifactDir, 'relatorio-pecas-37-performance.json'), JSON.stringify({
    linhas: result.linhas.length, apiMs, renderMs, limiteApiMs: 2000, limiteRenderMs: 5000,
  }, null, 2));
});
