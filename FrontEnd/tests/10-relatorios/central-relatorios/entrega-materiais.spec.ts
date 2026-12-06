import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '../../../playwright/fixtures/index';

type Params = Record<string, string | string[] | number | boolean | undefined>;
type Linha = {
  operacaoId: number;
  data: string;
  operacao: string;
  funcionario: string;
  estoquista: string;
  agrupadoPor: string;
  numeroOs: string;
  tipoProduto: string;
  codigo: string;
  descricao: string;
  quantidade: number;
  valorUnitario: number;
  valorTotal: number;
};
type Opcoes = { empresaId: number; empresaNome: string; funcionarios: string[]; estoquistas: string[] };
type Resultado = { empresa: string; titulo: string; agrupamento: string; linhas: Linha[] };

const apiPath = '/v1/relatorios/entrega-materiais';
const artifactDir = path.resolve(process.cwd(), 'playwright/artifacts');
const reportDate = dataRelativa(30);
const performanceDate = dataRelativa(365);
const base: Params = { dataInicio: reportDate, dataFim: reportDate };

test.use({ video: 'off' });

function dataRelativa(dias: number): string {
  const data = new Date();
  data.setUTCDate(data.getUTCDate() + dias);
  return data.toISOString().slice(0, 10);
}

async function token(page: Page): Promise<string> {
  return page.evaluate(() => {
    const sessao = JSON.parse(localStorage.getItem('ng-matero-token') ?? 'null');
    return String(sessao?.access_token ?? '');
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

test('REL-34 API — operações, filtros, consumo líquido e tenant', {
  tag: ['@write', '@relatorios', '@integration', '@security'],
}, async ({ page, browser, apiURL }) => {
  test.setTimeout(90_000);
  await page.goto('/relatorios/entrega-materiais', { waitUntil: 'domcontentloaded' });
  const options = await json<Opcoes>(await apiGet(page, apiURL, {}, '1', '/opcoes'));
  expect(options.empresaId).toBe(1);
  expect(options.funcionarios).toContain('QA34_FUNCIONARIO_A');
  expect(options.estoquistas).toContain('QA34_ESTOQUISTA_A');

  const entrega = await json<Resultado>(await apiGet(page, apiURL, {
    ...base, modelo: 'ENTREGA', tipoResponsavel: 'FUNCIONARIO', agrupamento: 'FUNCIONARIO',
  }));
  const entregaQa = entrega.linhas.filter(row => row.codigo.startsWith('QA34_'));
  expect(entregaQa).toHaveLength(3);
  expect(entregaQa.some(row => row.codigo === 'QA34_TENANT_B')).toBe(false);
  expect(entregaQa.find(row => row.codigo === 'QA34_INSUMO_A')?.quantidade).toBe(12);

  const employeeA = await json<Resultado>(await apiGet(page, apiURL, {
    ...base, modelo: 'ENTREGA', tipoResponsavel: 'FUNCIONARIO', funcionarios: ['QA34_FUNCIONARIO_A'], exibirFuncionario: true,
  }));
  expect(employeeA.linhas.filter(row => row.codigo.startsWith('QA34_'))).toHaveLength(2);
  expect(employeeA.linhas.every(row => row.funcionario === 'QA34_FUNCIONARIO_A')).toBe(true);

  const stockA = await json<Resultado>(await apiGet(page, apiURL, {
    ...base, modelo: 'ENTREGA', tipoResponsavel: 'ESTOQUISTA', estoquistas: ['QA34_ESTOQUISTA_A'], exibirFuncionario: true,
  }));
  const stockRows = stockA.linhas.filter(row => row.codigo.startsWith('QA34_'));
  expect(stockRows).toHaveLength(2);
  expect(stockRows.every(row => row.estoquista === 'QA34_ESTOQUISTA_A' && row.funcionario === 'QA34_FUNCIONARIO_A')).toBe(true);

  const refund = await json<Resultado>(await apiGet(page, apiURL, { ...base, modelo: 'DEVOLUCAO' }));
  const refundQa = refund.linhas.filter(row => row.codigo.startsWith('QA34_'));
  expect(refundQa).toHaveLength(1);
  expect(refundQa[0].quantidade).toBe(2);

  const consumption = await json<Resultado>(await apiGet(page, apiURL, {
    ...base, modelo: 'FUNCIONARIO_INSUMOS', tipoResponsavel: 'FUNCIONARIO', funcionarios: ['QA34_FUNCIONARIO_A'],
  }));
  const netFormula = consumption.linhas.find(row => row.codigo === 'QA34_INSUMO_A');
  expect(netFormula?.quantidade).toBe(10);
  expect(netFormula?.valorTotal).toBe(500);
  const netRows = consumption.linhas.filter(row => row.codigo.startsWith('QA34_'));
  expect(netRows).toHaveLength(2);
  expect(netRows.reduce((total, row) => total + Number(row.quantidade), 0)).toBe(13);

  const byDate = await json<Resultado>(await apiGet(page, apiURL, {
    ...base, modelo: 'FUNCIONARIO_INSUMOS', tipoResponsavel: 'FUNCIONARIO', agrupamento: 'DATA',
  }));
  expect(byDate.linhas.filter(row => row.codigo.startsWith('QA34_')).every(row => row.agrupadoPor === reportDate)).toBe(true);

  expect((await apiGet(page, apiURL, { ...base, numeroOs: 'QA34_OS_002' })).status()).toBe(200);
  const osFiltered = await json<Resultado>(await apiGet(page, apiURL, { ...base, numeroOs: 'QA34_OS_002' }));
  expect(osFiltered.linhas.filter(row => row.codigo.startsWith('QA34_')).map(row => row.codigo)).toEqual(['QA34_INSUMO_B']);
  expect((await apiGet(page, apiURL, { ...base, dataInicio: reportDate, dataFim: dataRelativa(29) })).status()).toBe(400);
  expect((await apiGet(page, apiURL, { ...base, modelo: 'SALDO' })).status()).toBe(400);
  expect((await apiGet(page, apiURL, { ...base, tipoResponsavel: 'ADMIN' })).status()).toBe(400);
  expect((await apiGet(page, apiURL, { ...base, agrupamento: 'PRODUTO' })).status()).toBe(400);
  expect((await apiGet(page, apiURL, { ...base, tipoResponsavel: 'ESTOQUISTA', funcionarios: ['QA34_FUNCIONARIO_A'] })).status()).toBe(400);
  expect((await apiGet(page, apiURL, { ...base, tipoResponsavel: 'FUNCIONARIO', estoquistas: ['QA34_ESTOQUISTA_A'] })).status()).toBe(400);

  const tenantB = await browser.newContext({ baseURL: new URL(page.url()).origin, storageState: { cookies: [], origins: [] } });
  try {
    const pageB = await tenantB.newPage();
    await login(pageB, process.env.PLAYWRIGHT_DEV_EMPRESA_B_USER ?? '', process.env.PLAYWRIGHT_DEV_EMPRESA_B_PASSWORD ?? '');
    const resultB = await json<Resultado>(await apiGet(pageB, apiURL, {
      ...base, modelo: 'ENTREGA', tipoResponsavel: 'FUNCIONARIO',
    }, '2'));
    expect(resultB.linhas.map(row => row.codigo)).toEqual(['QA34_TENANT_B']);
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
    await login(noAccessPage, 'qa.rel24.noaccess@neritech.test', noAccessPassword!);
    expect((await apiGet(noAccessPage, apiURL, { ...base })).status()).toBe(403);
  } finally {
    await noAccess.close();
  }
});

test('REL-34 UI — filtros, CSV, PDF, acessibilidade e responsividade', {
  tag: ['@write', '@relatorios', '@integration', '@a11y', '@responsive'],
}, async ({ page, apiURL }) => {
  test.setTimeout(90_000);
  page.setDefaultTimeout(12_000);
  await page.goto('/relatorios/entrega-materiais', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: 'Entrega de materiais' })).toBeVisible();
  await expect(page.getByText(/Relatório limitado à empresa autenticada/)).toBeVisible();
  await expect(page.locator('.em-company select')).toBeDisabled();
  await expect(page.getByRole('radio', { name: 'Entrega' })).toBeChecked();

  await page.locator('input[type="date"]').nth(0).fill(reportDate);
  await page.locator('input[type="date"]').nth(1).fill(reportDate);
  await page.getByLabel('Mostrar funcionário').check();
  const response = page.waitForResponse(item => new URL(item.url()).pathname.endsWith(apiPath));
  await page.getByRole('button', { name: /Visualizar/ }).click();
  const reportResponse = await response;
  expect(reportResponse.status()).toBe(200);
  expect(reportResponse.url()).not.toMatch(/[?&](funcionarios|estoquistas)=undefined(?:&|$)/);
  await expect(page.getByRole('cell', { name: '=QA34_FORMULA' })).toBeVisible();
  const resultRegion = page.getByRole('region', { name: 'Tabela de resultados' });
  await expect(resultRegion).toBeVisible();
  await resultRegion.focus();
  await expect(resultRegion).toBeFocused();
  const axe = await new AxeBuilder({ page }).include('.em-page').analyze();
  expect(axe.violations, JSON.stringify(axe.violations, null, 2)).toEqual([]);

  const csvDownload = page.waitForEvent('download');
  await page.getByRole('button', { name: /Exportar CSV/ }).click();
  const csv = await csvDownload;
  fs.mkdirSync(artifactDir, { recursive: true });
  const csvPath = path.join(artifactDir, 'relatorio-entrega-materiais-34.csv');
  await csv.saveAs(csvPath);
  const csvBytes = fs.readFileSync(csvPath);
  const csvText = csvBytes.toString('utf8');
  expect(csvBytes.subarray(0, 3)).toEqual(Buffer.from([0xef, 0xbb, 0xbf]));
  expect(csvText).toContain("'=QA34_FORMULA");
  expect(csvText).toContain('"Data";"Operação";"Funcionário"');

  const pdfResponse = page.waitForResponse(item => new URL(item.url()).pathname.endsWith(`${apiPath}/pdf`));
  const pdfDownload = page.waitForEvent('download');
  await page.getByRole('button', { name: /Baixar PDF/ }).click();
  const [pdf, pdfHttpResponse] = await Promise.all([pdfDownload, pdfResponse]);
  expect(pdfHttpResponse.status()).toBe(200);
  expect(pdfHttpResponse.headers()['content-type']).toContain('application/pdf');
  const pdfPath = path.join(artifactDir, 'relatorio-entrega-materiais-34-ui.pdf');
  await pdf.saveAs(pdfPath);
  expect(fs.readFileSync(pdfPath).subarray(0, 4).toString()).toBe('%PDF');

  await page.locator('.em-actions .reset').focus();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: /Visualizar/ })).toBeFocused();
  for (const width of [320, 375, 390, 768, 1024, 1280, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    const fits = await page.locator('.em-page').evaluate(element => element.scrollWidth <= element.clientWidth);
    expect(fits, `overflow em ${width}px`).toBe(true);
    if (width === 390 || width === 1440) {
      await page.screenshot({ path: path.join(artifactDir, `relatorio-entrega-materiais-34-${width}.png`), fullPage: true });
    }
  }

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByRole('button', { name: /Resetar filtros/ }).click();
  await expect(page.locator('.em-result')).toHaveCount(0);
  await page.locator('input[type="date"]').nth(0).fill('2099-01-01');
  await page.locator('input[type="date"]').nth(1).fill('2099-01-02');
  const emptyResponse = page.waitForResponse(item => new URL(item.url()).pathname.endsWith(apiPath));
  await page.getByRole('button', { name: /Visualizar/ }).click();
  expect((await emptyResponse).status()).toBe(200);
  await expect(page.getByText('Nenhum registro no período informado.')).toBeVisible();
  const emptyAxe = await new AxeBuilder({ page }).include('.em-page').analyze();
  expect(emptyAxe.violations, JSON.stringify(emptyAxe.violations)).toEqual([]);

  await page.route(/\/v1\/relatorios\/entrega-materiais\?/, route => route.fulfill({
    status: 500, contentType: 'application/json', body: '{"status":500,"message":"erro de fixture"}',
  }));
  const errorResponse = page.waitForResponse(item => new URL(item.url()).pathname.endsWith(apiPath));
  await page.getByRole('button', { name: /Visualizar/ }).click();
  expect((await errorResponse).status()).toBe(500);
  await expect(page.locator('.em-error')).toHaveText('erro de fixture');
  await page.unroute(/\/v1\/relatorios\/entrega-materiais\?/);
});

test('REL-34 performance — consulta e renderização de 1.000 itens', {
  tag: ['@write', '@relatorios', '@performance', '@integration'],
}, async ({ page, apiURL }) => {
  test.setTimeout(90_000);
  await page.goto('/relatorios/entrega-materiais', { waitUntil: 'domcontentloaded' });
  const params: Params = {
    dataInicio: performanceDate, dataFim: performanceDate, modelo: 'ENTREGA',
    tipoResponsavel: 'FUNCIONARIO', agrupamento: 'FUNCIONARIO',
  };
  const apiStart = performance.now();
  const result = await json<Resultado>(await apiGet(page, apiURL, params));
  const apiMs = Math.round(performance.now() - apiStart);
  expect(result.linhas).toHaveLength(1000);
  expect(result.linhas.filter(row => row.codigo.startsWith('QA34_PERF_'))).toHaveLength(1000);
  expect(apiMs).toBeLessThan(2000);

  await page.locator('input[type="date"]').nth(0).fill(performanceDate);
  await page.locator('input[type="date"]').nth(1).fill(performanceDate);
  await page.getByRole('radio', { name: 'Funcionário', exact: true }).check();
  const renderStart = performance.now();
  const response = page.waitForResponse(item => new URL(item.url()).pathname.endsWith(apiPath));
  await page.getByRole('button', { name: /Visualizar/ }).click();
  expect((await response).status()).toBe(200);
  await expect(page.locator('.em-result tbody tr')).toHaveCount(1000);
  const renderMs = Math.round(performance.now() - renderStart);
  expect(renderMs).toBeLessThan(5000);

  fs.mkdirSync(artifactDir, { recursive: true });
  fs.writeFileSync(path.join(artifactDir, 'relatorio-entrega-materiais-34-performance.json'), JSON.stringify({
    dataInicio: performanceDate, dataFim: performanceDate, itens: result.linhas.length,
    consultaMs: apiMs, renderizacaoMs: renderMs,
  }, null, 2));
});

test('REL-34 PDF — dados, metadados e vazio', {
  tag: ['@write', '@relatorios', '@integration', '@pdf'],
}, async ({ page, apiURL }) => {
  test.setTimeout(60_000);
  await page.goto('/relatorios/entrega-materiais', { waitUntil: 'domcontentloaded' });
  const options = await json<Opcoes>(await apiGet(page, apiURL, {}, '1', '/opcoes'));
  const params: Params = {
    ...base, modelo: 'ENTREGA', tipoResponsavel: 'FUNCIONARIO', agrupamento: 'FUNCIONARIO',
  };
  const pdfResponse = await apiGet(page, apiURL, params, String(options.empresaId), '/pdf');
  expect(pdfResponse.status()).toBe(200);
  expect(pdfResponse.headers()['content-type']).toContain('application/pdf');
  fs.mkdirSync(artifactDir, { recursive: true });
  const pdfPath = path.join(artifactDir, 'relatorio-entrega-materiais-34.pdf');
  fs.writeFileSync(pdfPath, await pdfResponse.body());
  expect(fs.readFileSync(pdfPath).subarray(0, 4).toString()).toBe('%PDF');
  const text = execFileSync('pdftotext', ['-layout', pdfPath, '-'], { encoding: 'utf8' });
  fs.writeFileSync(path.join(artifactDir, 'relatorio-entrega-materiais-34.txt'), text);
  expect(text).toContain('QA34 Insumo B');
  expect(text).not.toContain('null');
  expect.soft(text).toContain('Entrega de materiais');
  expect.soft(text).toContain(options.empresaNome);
  const periodDate = reportDate.split('-').reverse().join('/');
  expect.soft(text).toContain(`${periodDate} até ${periodDate}`);
  expect.soft(text).toContain('Agrupamento: Funcionário');
  expect.soft(text).toContain('Itens: 3');
  expect.soft(text).toContain('Quantidade: 19');

  const empty = await apiGet(page, apiURL, {
    dataInicio: '2099-01-01', dataFim: '2099-01-02', modelo: 'ENTREGA',
  }, '1', '/pdf');
  expect(empty.status()).toBe(200);
  const emptyPath = path.join(artifactDir, 'relatorio-entrega-materiais-34-vazio.pdf');
  fs.writeFileSync(emptyPath, await empty.body());
  expect(fs.readFileSync(emptyPath).subarray(0, 4).toString()).toBe('%PDF');
  const emptyText = execFileSync('pdftotext', ['-layout', emptyPath, '-'], { encoding: 'utf8' });
  fs.writeFileSync(path.join(artifactDir, 'relatorio-entrega-materiais-34-vazio.txt'), emptyText);
  expect(emptyText).toContain('Nenhum registro no período');
  expect(emptyText).not.toContain('null');
});
