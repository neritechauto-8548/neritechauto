import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '../../../playwright/fixtures/index';

type Params = Record<string, string | string[] | number | boolean | undefined>;
type Linha = {
  id: number; data: string; movimento: string; produtoId: number; descricao: string; codigo: string;
  tipoProduto: string; quantidadeAtual: number; precoCusto: number; precoVenda: number;
  quantidadeMovimento: number; valorMovimento: number; ativo: boolean;
};
type Resultado = { empresa: string; nivel: string; linhas: Linha[] };
type Opcoes = { empresaId: number; empresaNome: string };

const apiPath = '/v1/relatorios/estoque-consolidado';
const artifactDir = path.resolve(process.cwd(), 'playwright/artifacts');
const reportDate = relativeDate(30);
const performanceDate = relativeDate(365);
const base: Params = { dataInicio: reportDate, dataFim: reportDate, empresaIds: ['1'] };

test.use({ video: 'off' });

function relativeDate(days: number): string {
  const value = new Date();
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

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

test('REL-35 API — saldo, movimentos, filtros, sintético e tenant', {
  tag: ['@write', '@relatorios', '@integration', '@security'],
}, async ({ page, browser, apiURL }) => {
  test.setTimeout(90_000);
  await page.goto('/relatorios/estoque-consolidado', { waitUntil: 'domcontentloaded' });
  const options = await json<Opcoes>(await apiGet(page, apiURL, {}, '1', '/opcoes'));
  expect(options.empresaId).toBe(1);

  const analytic = await json<Resultado>(await apiGet(page, apiURL, base));
  const pieceA = analytic.linhas.filter(row => row.codigo === 'QA35_PECA_A');
  expect(pieceA).toHaveLength(1);
  expect(pieceA[0]).toMatchObject({ movimento: 'SAIDA', quantidadeAtual: 7, quantidadeMovimento: 3, valorMovimento: 36, ativo: true });
  expect(analytic.linhas.some(row => row.codigo === 'QA35_INSUMO_B')).toBe(false);
  expect(analytic.linhas.some(row => row.codigo === 'QA35_TENANT_B')).toBe(false);

  const withInsumos = await json<Resultado>(await apiGet(page, apiURL, { ...base, incluirInsumos: true }));
  expect(withInsumos.linhas.find(row => row.codigo === 'QA35_INSUMO_B')).toMatchObject({
    movimento: 'ENTRADA', quantidadeAtual: 0, quantidadeMovimento: 5,
  });
  const onlyInsumos = await json<Resultado>(await apiGet(page, apiURL, {
    ...base, incluirPecas: false, incluirInsumos: true,
  }));
  expect(onlyInsumos.linhas.some(row => row.codigo === 'QA35_INSUMO_B')).toBe(true);
  expect(onlyInsumos.linhas.some(row => row.codigo === 'QA35_PECA_A')).toBe(false);
  const onlyPecas = await json<Resultado>(await apiGet(page, apiURL, {
    ...base, incluirPecas: true, incluirInsumos: false,
  }));
  expect(onlyPecas.linhas.some(row => row.codigo === 'QA35_PECA_A')).toBe(true);
  expect(onlyPecas.linhas.some(row => row.codigo === 'QA35_INSUMO_B')).toBe(false);
  const withoutZero = await json<Resultado>(await apiGet(page, apiURL, { ...base, incluirInsumos: true, ocultarEstoqueZero: true }));
  expect(withoutZero.linhas.some(row => row.codigo === 'QA35_INSUMO_B')).toBe(false);
  const withoutInactive = await json<Resultado>(await apiGet(page, apiURL, { ...base, ocultarInativos: true }));
  expect(withoutInactive.linhas.some(row => row.codigo === 'QA35_PECA_INATIVA')).toBe(false);

  const includingInventory = await json<Resultado>(await apiGet(page, apiURL, { ...base, ocultarInventarioCorrecao: false }));
  const inventoryMovements = includingInventory.linhas.filter(row => row.codigo === 'QA35_PECA_A').map(row => row.movimento);
  expect(inventoryMovements).toHaveLength(2);
  expect(inventoryMovements).toEqual(expect.arrayContaining(['SAIDA', 'AJUSTE']));
  const synthetic = await json<Resultado>(await apiGet(page, apiURL, { ...base, nivel: 'SINTETICO' }));
  expect(synthetic.nivel).toBe('SINTETICO');
  expect(synthetic.linhas.find(row => row.codigo === 'QA35_PECA_A')).toMatchObject({
    movimento: 'CONSOLIDADO', quantidadeAtual: 7, quantidadeMovimento: 3, valorMovimento: 36,
  });
  const codeRange = await json<Resultado>(await apiGet(page, apiURL, {
    ...base, filtrarPor: 'CODIGO', valorInicial: 'QA35_PECA_A', valorFinal: 'QA35_PECA_A',
  }));
  expect(codeRange.linhas.map(row => row.codigo)).toEqual(['QA35_PECA_A']);
  const descriptionRange = await json<Resultado>(await apiGet(page, apiURL, {
    ...base, filtrarPor: 'DESCRICAO', valorInicial: 'QA35 Peça A', valorFinal: 'QA35 Peça A',
  }));
  expect(descriptionRange.linhas.map(row => row.codigo)).toEqual(['QA35_PECA_A']);
  const noMovementInPeriod = await json<Resultado>(await apiGet(page, apiURL, {
    ...base, dataInicio: relativeDate(29), dataFim: relativeDate(29),
  }));
  expect(noMovementInPeriod.linhas.find(row => row.codigo === 'QA35_PECA_A')?.movimento).toBe('');

  expect((await apiGet(page, apiURL, { ...base, dataInicio: reportDate, dataFim: relativeDate(29) })).status()).toBe(400);
  expect((await apiGet(page, apiURL, { ...base, nivel: 'RESUMIDO' })).status()).toBe(400);
  expect((await apiGet(page, apiURL, { ...base, incluirPecas: false, incluirInsumos: false })).status()).toBe(400);
  expect((await apiGet(page, apiURL, { ...base, filtrarPor: 'FORNECEDOR' })).status()).toBe(400);
  expect((await apiGet(page, apiURL, { ...base, empresaIds: ['2'] })).status()).toBe(400);

  const tenantB = await browser.newContext({ baseURL: new URL(page.url()).origin, storageState: { cookies: [], origins: [] } });
  try {
    const pageB = await tenantB.newPage();
    await login(pageB, process.env.PLAYWRIGHT_DEV_EMPRESA_B_USER ?? '', process.env.PLAYWRIGHT_DEV_EMPRESA_B_PASSWORD ?? '');
    const optionsB = await json<Opcoes>(await apiGet(pageB, apiURL, {}, '2', '/opcoes'));
    expect(optionsB.empresaId).toBe(2);
    const resultB = await json<Resultado>(await apiGet(pageB, apiURL, {
      ...base, empresaIds: ['2'], dataInicio: reportDate, dataFim: reportDate,
    }, '2'));
    expect(resultB.linhas.map(row => row.codigo)).toEqual(['QA35_TENANT_B']);
  } finally {
    await tenantB.close();
  }

  const anonymous = await browser.newContext({ baseURL: new URL(page.url()).origin, storageState: { cookies: [], origins: [] } });
  try {
    expect((await anonymous.request.get(`${apiURL}${apiPath}/opcoes`)).status()).toBe(403);
  } finally {
    await anonymous.close();
  }
  const noAccessPassword = process.env.PLAYWRIGHT_DEV_REPORT_ACTOR_PASSWORD;
  expect(noAccessPassword).toBeTruthy();
  const noAccess = await browser.newContext({ baseURL: new URL(page.url()).origin, storageState: { cookies: [], origins: [] } });
  try {
    const noAccessPage = await noAccess.newPage();
    await login(noAccessPage, 'qa.rel24.noaccess@neritech.test', noAccessPassword ?? '');
    expect((await apiGet(noAccessPage, apiURL, base, '1', '/opcoes')).status()).toBe(403);
  } finally {
    await noAccess.close();
  }
});

test('REL-35 UI — filtros, CSV seguro, PDF, acessibilidade e responsividade', {
  tag: ['@write', '@relatorios', '@integration', '@a11y', '@responsive'],
}, async ({ page, apiURL }) => {
  test.setTimeout(90_000);
  page.setDefaultTimeout(12_000);
  await page.goto('/relatorios/estoque-consolidado', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: 'Estoque consolidado' })).toBeVisible();
  await expect(page.locator('.ec-company select')).toBeDisabled();
  await expect(page.getByRole('radio', { name: 'Analítico' })).toBeChecked();
  await page.locator('input[type="date"]').nth(0).fill(reportDate);
  await page.locator('input[type="date"]').nth(1).fill(reportDate);
  const response = page.waitForResponse(item => new URL(item.url()).pathname.endsWith(apiPath));
  await page.getByRole('button', { name: /Visualizar/ }).click();
  const report = await response;
  expect(report.status()).toBe(200);
  expect(report.url()).not.toMatch(/(?:valorInicial|valorFinal)=undefined(?:&|$)/);
  await expect(page.getByRole('cell', { name: '=QA35_FORMULA' })).toBeVisible();
  const resultRegion = page.getByRole('region', { name: 'Tabela de resultados' });
  await expect(resultRegion).toBeVisible();
  await resultRegion.focus();
  await expect(resultRegion).toBeFocused();
  const axe = await new AxeBuilder({ page }).include('.ec-page').analyze();
  expect(axe.violations, JSON.stringify(axe.violations, null, 2)).toEqual([]);

  const csvDownload = page.waitForEvent('download');
  await page.getByRole('button', { name: /Exportar CSV/ }).click();
  const csv = await csvDownload;
  fs.mkdirSync(artifactDir, { recursive: true });
  const csvPath = path.join(artifactDir, 'relatorio-estoque-consolidado-35.csv');
  await csv.saveAs(csvPath);
  const csvBytes = fs.readFileSync(csvPath);
  const csvText = csvBytes.toString('utf8');
  expect(csvBytes.subarray(0, 3)).toEqual(Buffer.from([0xef, 0xbb, 0xbf]));
  expect(csvText).toContain("'=QA35_FORMULA");
  expect(csvText).toContain("'+QA35_FORMULA");
  expect(csvText).toContain("'-QA35_FORMULA");
  expect(csvText).toContain("'@QA35_FORMULA");
  expect(csvText).toContain('"Data";"Movimento";"Tipo"');

  const pdfResponse = page.waitForResponse(item => new URL(item.url()).pathname.endsWith(`${apiPath}/pdf`));
  const pdfDownload = page.waitForEvent('download');
  await page.getByRole('button', { name: /Baixar PDF/ }).click();
  const [pdf, pdfHttpResponse] = await Promise.all([pdfDownload, pdfResponse]);
  expect(pdfHttpResponse.status()).toBe(200);
  expect(pdfHttpResponse.headers()['content-type']).toContain('application/pdf');
  const pdfPath = path.join(artifactDir, 'relatorio-estoque-consolidado-35-ui.pdf');
  await pdf.saveAs(pdfPath);
  expect(fs.readFileSync(pdfPath).subarray(0, 4).toString()).toBe('%PDF');

  for (const width of [320, 375, 390, 768, 1024, 1280, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    const fits = await page.locator('.ec-page').evaluate(element => element.scrollWidth <= element.clientWidth);
    expect(fits, `overflow em ${width}px`).toBe(true);
    if (width === 390 || width === 1440) {
      await page.screenshot({ path: path.join(artifactDir, `relatorio-estoque-consolidado-35-${width}.png`), fullPage: true });
    }
  }

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByLabel('Filtrar por').selectOption('CODIGO');
  await page.locator('.ec-ranges input').nth(0).fill('QA35_ZZ_SEM_PRODUTO');
  await page.locator('.ec-ranges input').nth(1).fill('QA35_ZZ_SEM_PRODUTO');
  const emptyResponse = page.waitForResponse(item => new URL(item.url()).pathname.endsWith(apiPath));
  await page.getByRole('button', { name: /Visualizar/ }).click();
  expect((await emptyResponse).status()).toBe(200);
  await expect(page.getByText('Nenhum produto ou movimento encontrado.')).toBeVisible();
  const emptyAxe = await new AxeBuilder({ page }).include('.ec-page').analyze();
  expect(emptyAxe.violations, JSON.stringify(emptyAxe.violations, null, 2)).toEqual([]);

  await page.route(/\/v1\/relatorios\/estoque-consolidado\?/, route => route.fulfill({
    status: 500, contentType: 'application/json', body: '{"status":500,"message":"erro de fixture"}',
  }));
  const errorResponse = page.waitForResponse(item => new URL(item.url()).pathname.endsWith(apiPath));
  await page.getByRole('button', { name: /Visualizar/ }).click();
  expect((await errorResponse).status()).toBe(500);
  await expect(page.locator('.ec-error')).toHaveText('erro de fixture');
  await page.unroute(/\/v1\/relatorios\/estoque-consolidado\?/);

  await page.getByRole('button', { name: /Resetar filtros/ }).click();
  await expect(page.getByLabel('Filtrar por')).toHaveValue('DESCRICAO');
  await expect(page.locator('.ec-ranges input').nth(0)).toHaveValue('');
  await expect(page.locator('.ec-result')).toHaveCount(0);
  await expect(page.locator('.ec-error')).toHaveCount(0);
});

test('REL-35 performance — consulta e renderização de 1.000 produtos', {
  tag: ['@write', '@relatorios', '@performance', '@integration'],
}, async ({ page, apiURL }) => {
  test.setTimeout(90_000);
  await page.goto('/relatorios/estoque-consolidado', { waitUntil: 'domcontentloaded' });
  const params: Params = {
    dataInicio: performanceDate, dataFim: performanceDate, nivel: 'ANALITICO',
    incluirPecas: true, incluirInsumos: false, empresaIds: ['1'], filtrarPor: 'CODIGO',
    valorInicial: 'QA35_PERF_0001', valorFinal: 'QA35_PERF_1000',
  };
  const apiStart = performance.now();
  const result = await json<Resultado>(await apiGet(page, apiURL, params));
  const apiMs = Math.round(performance.now() - apiStart);
  expect(result.linhas).toHaveLength(1000);
  expect(result.linhas.filter(row => row.codigo.startsWith('QA35_PERF_'))).toHaveLength(1000);
  expect(apiMs).toBeLessThan(2000);

  await page.locator('input[type="date"]').nth(0).fill(performanceDate);
  await page.locator('input[type="date"]').nth(1).fill(performanceDate);
  await page.getByLabel('Filtrar por').selectOption('CODIGO');
  await page.locator('.ec-ranges input').nth(0).fill('QA35_PERF_0001');
  await page.locator('.ec-ranges input').nth(1).fill('QA35_PERF_1000');
  const renderStart = performance.now();
  const response = page.waitForResponse(item => new URL(item.url()).pathname.endsWith(apiPath));
  await page.getByRole('button', { name: /Visualizar/ }).click();
  expect((await response).status()).toBe(200);
  await expect(page.locator('.ec-result tbody tr')).toHaveCount(1000);
  const renderMs = Math.round(performance.now() - renderStart);
  expect(renderMs).toBeLessThan(5000);

  fs.mkdirSync(artifactDir, { recursive: true });
  fs.writeFileSync(path.join(artifactDir, 'relatorio-estoque-consolidado-35-performance.json'), JSON.stringify({
    dataInicio: performanceDate, dataFim: performanceDate, itens: result.linhas.length,
    consultaMs: apiMs, renderizacaoMs: renderMs,
  }, null, 2));
});

test('REL-35 PDF — linhas e estado vazio', {
  tag: ['@write', '@relatorios', '@integration', '@pdf'],
}, async ({ page, apiURL }) => {
  test.setTimeout(60_000);
  await page.goto('/relatorios/estoque-consolidado', { waitUntil: 'domcontentloaded' });
  const dataPdf = await apiGet(page, apiURL, base, '1', '/pdf');
  expect(dataPdf.status()).toBe(200);
  expect(dataPdf.headers()['content-type']).toContain('application/pdf');
  fs.mkdirSync(artifactDir, { recursive: true });
  const pdfPath = path.join(artifactDir, 'relatorio-estoque-consolidado-35.pdf');
  fs.writeFileSync(pdfPath, await dataPdf.body());
  expect(fs.readFileSync(pdfPath).subarray(0, 4).toString()).toBe('%PDF');
  const text = execFileSync('pdftotext', ['-layout', pdfPath, '-'], { encoding: 'utf8' });
  fs.writeFileSync(path.join(artifactDir, 'relatorio-estoque-consolidado-35.txt'), text);
  expect(text).toContain('QA35_PECA_A');
  expect(text).toContain('QA35_CSV_FORMULA');
  expect(text).not.toContain('null');

  const emptyPdf = await apiGet(page, apiURL, {
    ...base, filtrarPor: 'CODIGO', valorInicial: 'QA35_ZZ_SEM_PRODUTO', valorFinal: 'QA35_ZZ_SEM_PRODUTO',
  }, '1', '/pdf');
  expect(emptyPdf.status()).toBe(200);
  const emptyPath = path.join(artifactDir, 'relatorio-estoque-consolidado-35-vazio.pdf');
  fs.writeFileSync(emptyPath, await emptyPdf.body());
  expect(fs.readFileSync(emptyPath).subarray(0, 4).toString()).toBe('%PDF');
  const emptyText = execFileSync('pdftotext', ['-layout', emptyPath, '-'], { encoding: 'utf8' });
  fs.writeFileSync(path.join(artifactDir, 'relatorio-estoque-consolidado-35-vazio.txt'), emptyText);
  expect(emptyText).toContain('Nenhum produto ou movimento encontrado.');
  expect(emptyText).not.toContain('null');
});
