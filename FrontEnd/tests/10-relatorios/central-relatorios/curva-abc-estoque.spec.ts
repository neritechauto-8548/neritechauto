import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '../../../playwright/fixtures/index';

type Params = Record<string, string | string[] | number | boolean | undefined>;
type Linha = {
  chave: string;
  codigo: string;
  item: string;
  tipo: string;
  subtipo: string;
  quantidade: number;
  valor: number;
  percentual: number;
  percentualAcumulado: number;
  classe: string;
};
type Resultado = { empresa: string; relatorioPor: string; importancia: string; linhas: Linha[] };
type Opcao = { id: number; nome: string };
type Opcoes = { empresaId: number; empresaNome: string; grupos: Opcao[] };

const apiPath = '/v1/relatorios/curva-abc-estoque';
const artifactDir = path.resolve(process.cwd(), 'playwright/artifacts');
const reportDate = dataRelativa(30);
const formulaDate = dataRelativa(29);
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

function ordenarResumo(resultado: Resultado): Linha[] {
  return resultado.linhas;
}

test('REL-33 API — período, três categorias, ABC, grupos e tenant', {
  tag: ['@write', '@relatorios', '@integration', '@security'],
}, async ({ page, browser, apiURL }) => {
  test.setTimeout(90_000);
  await page.goto('/relatorios/curva-abc-estoque', { waitUntil: 'domcontentloaded' });

  const opcoes = await json<Opcoes>(await apiGet(page, apiURL, {}, '1', '/opcoes'));
  expect(opcoes.empresaId).toBe(1);
  const grupoQA = opcoes.grupos.find(grupo => grupo.nome.startsWith('QA33_'));
  expect(grupoQA).toBeDefined();

  for (const [categoria, expectedCodes, quantities, values] of [
    ['PECA', ['QA33_PECA_A', 'QA33_PECA_B', 'QA33_PECA_C'], [85, 10, 5], [850, 100, 50]],
    ['SERVICO', ['', '', ''], [85, 10, 5], [850, 100, 50]],
    ['CLIENTE', ['', '', ''], [170, 20, 10], [1700, 200, 100]],
  ] as const) {
    const byQuantity = await json<Resultado>(await apiGet(page, apiURL, {
      ...base, relatorioPor: categoria, importancia: 'QUANTIDADE', empresaIds: ['1'],
    }));
    const rowsQuantity = ordenarResumo(byQuantity).filter(row => row.item.startsWith('QA33'));
    expect(rowsQuantity).toHaveLength(3);
    expect(rowsQuantity.map(row => row.classe)).toEqual(['A', 'B', 'C']);
    expect(rowsQuantity.map(row => Number(row.quantidade))).toEqual(quantities);
    expect(rowsQuantity.map(row => Number(row.percentual))).toEqual([85, 10, 5]);
    expect(rowsQuantity.map(row => Number(row.percentualAcumulado))).toEqual([85, 95, 100]);
    if (categoria === 'PECA') expect(rowsQuantity.map(row => row.codigo)).toEqual(expectedCodes);

    const byValue = await json<Resultado>(await apiGet(page, apiURL, {
      ...base, relatorioPor: categoria, importancia: 'VALOR', empresaIds: ['1'],
    }));
    const rowsValue = ordenarResumo(byValue).filter(row => row.item.startsWith('QA33'));
    expect(rowsValue.map(row => row.classe)).toEqual(['A', 'B', 'C']);
    expect(rowsValue.map(row => Number(row.valor))).toEqual(values);
    expect(rowsValue.map(row => Number(row.percentual))).toEqual([85, 10, 5]);
  }

  const pecas = await json<Resultado>(await apiGet(page, apiURL, {
    ...base, relatorioPor: 'PECA', importancia: 'QUANTIDADE', empresaIds: ['1'],
  }));
  expect(pecas.linhas.some(row => row.codigo === 'QA33_CSV_FORMULA')).toBe(false);
  expect(pecas.linhas.find(row => row.codigo === 'QA33_PECA_A')?.quantidade).toBe(85);

  const clientes = await json<Resultado>(await apiGet(page, apiURL, {
    ...base, relatorioPor: 'CLIENTE', importancia: 'QUANTIDADE', empresaIds: ['1'],
  }));
  expect(clientes.linhas.filter(row => row.item.startsWith('QA33_CLIENTE_')).map(row => row.item))
    .toEqual(['QA33_CLIENTE_A', 'QA33_CLIENTE_B', 'QA33_CLIENTE_C']);

  expect((await apiGet(page, apiURL, { ...base, dataInicio: reportDate, dataFim: dataRelativa(29) })).status()).toBe(400);
  expect((await apiGet(page, apiURL, { ...base, relatorioPor: 'FORNECEDOR' })).status()).toBe(400);
  expect((await apiGet(page, apiURL, { ...base, importancia: 'CUSTO' })).status()).toBe(400);
  expect((await apiGet(page, apiURL, { ...base, empresaIds: ['2'] })).status()).toBe(400);
  expect((await apiGet(page, apiURL, { ...base, grupoIds: [String(grupoQA!.id)] })).status()).toBe(400);

  const tenantB = await browser.newContext({ baseURL: new URL(page.url()).origin, storageState: { cookies: [], origins: [] } });
  try {
    const pageB = await tenantB.newPage();
    await login(pageB, process.env.PLAYWRIGHT_DEV_EMPRESA_B_USER ?? '', process.env.PLAYWRIGHT_DEV_EMPRESA_B_PASSWORD ?? '');
    const resultB = await json<Resultado>(await apiGet(pageB, apiURL, {
      ...base, relatorioPor: 'PECA', importancia: 'QUANTIDADE', empresaIds: ['2'],
    }, '2'));
    expect(resultB.linhas.map(row => row.codigo)).toEqual(['QA33_TENANT_B']);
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
    expect((await apiGet(noAccessPage, apiURL, { ...base, relatorioPor: 'PECA' })).status()).toBe(403);
  } finally {
    await noAccess.close();
  }
});

test('REL-33 UI — filtros, CSV seguro, estados, Axe, teclado e responsividade', {
  tag: ['@write', '@relatorios', '@integration', '@a11y', '@responsive'],
}, async ({ page, apiURL }) => {
  test.setTimeout(90_000);
  page.setDefaultTimeout(12_000);
  await page.goto('/relatorios/curva-abc-estoque', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: 'Curva ABC de estoque' })).toBeVisible();
  await expect(page.getByText(/Consulta limitada à empresa autenticada/)).toBeVisible();
  await expect(page.getByLabel('Grupos')).toBeDisabled();

  await page.getByRole('button', { name: 'Hoje' }).click();
  await expect(page.locator('.dates input').nth(0)).toHaveValue(dataRelativa(0));
  await page.locator('.dates input').nth(0).fill(reportDate);
  await page.locator('.dates input').nth(1).fill(reportDate);
  await page.getByRole('radio', { name: 'Peça' }).check();
  await page.getByRole('radio', { name: 'Quantidade' }).check();
  const response = page.waitForResponse(item => new URL(item.url()).pathname.endsWith(apiPath));
  await page.getByRole('button', { name: /Visualizar/ }).click();
  expect((await response).status()).toBe(200);
  await expect(page.locator('.result tbody tr')).toHaveCount(3);
  await expect(page.getByRole('cell', { name: 'QA33 Peça A' })).toBeVisible();

  const axe = await new AxeBuilder({ page }).include('.ce-page').analyze();
  expect(axe.violations, JSON.stringify(axe.violations, null, 2)).toEqual([]);

  await page.locator('.actions .reset').focus();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: /Visualizar/ })).toBeFocused();

  await page.locator('.dates input').nth(0).fill(formulaDate);
  await page.locator('.dates input').nth(1).fill(formulaDate);
  const formulaResponse = page.waitForResponse(item => new URL(item.url()).pathname.endsWith(apiPath));
  await page.getByRole('button', { name: /Visualizar/ }).click();
  expect((await formulaResponse).status()).toBe(200);
  await expect(page.getByRole('cell', { name: '=QA33_FORMULA' })).toBeVisible();
  const csvDownload = page.waitForEvent('download');
  await page.getByRole('button', { name: /Exportar CSV/ }).click();
  const csv = await csvDownload;
  fs.mkdirSync(artifactDir, { recursive: true });
  const csvPath = path.join(artifactDir, 'relatorio-curva-abc-estoque-33.csv');
  await csv.saveAs(csvPath);
  const csvBytes = fs.readFileSync(csvPath);
  const csvText = csvBytes.toString('utf8');
  expect(csvBytes.subarray(0, 3)).toEqual(Buffer.from([0xef, 0xbb, 0xbf]));
  expect(csvText).toContain("'=QA33_FORMULA");
  expect(csvText).toContain('"Classe";"Código";"Item"');

  const pdfResponse = page.waitForResponse(item => new URL(item.url()).pathname.endsWith(`${apiPath}/pdf`));
  const pdfDownload = page.waitForEvent('download');
  await page.getByRole('button', { name: /Baixar PDF/ }).click();
  const [pdf, pdfHttpResponse] = await Promise.all([pdfDownload, pdfResponse]);
  expect(pdfHttpResponse.status()).toBe(200);
  expect(pdfHttpResponse.headers()['content-type']).toContain('application/pdf');
  const uiPdfPath = path.join(artifactDir, 'relatorio-curva-abc-estoque-33-ui.pdf');
  await pdf.saveAs(uiPdfPath);
  expect(fs.readFileSync(uiPdfPath).subarray(0, 4).toString()).toBe('%PDF');

  for (const width of [320, 375, 390, 768, 1024, 1280, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    const fitsViewport = await page.locator('.ce-page').evaluate(element => element.scrollWidth <= element.clientWidth);
    expect(fitsViewport, `overflow em ${width}px`).toBe(true);
    if (width === 390 || width === 1440) {
      await page.screenshot({ path: path.join(artifactDir, `relatorio-curva-abc-estoque-33-${width}.png`), fullPage: true });
    }
  }

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByRole('button', { name: /Resetar filtros/ }).click();
  await expect(page.locator('.result')).toHaveCount(0);
  await expect(page.getByRole('radio', { name: 'Peça' })).toBeChecked();
  await expect(page.getByRole('radio', { name: 'Quantidade' })).toBeChecked();

  await page.locator('.dates input').nth(0).fill('2099-01-01');
  await page.locator('.dates input').nth(1).fill('2099-01-02');
  const emptyResponse = page.waitForResponse(item => new URL(item.url()).pathname.endsWith(apiPath));
  await page.getByRole('button', { name: /Visualizar/ }).click();
  expect((await emptyResponse).status()).toBe(200);
  await expect(page.getByText('Nenhum registro no período.')).toBeVisible();
  const emptyAxe = await new AxeBuilder({ page }).include('.ce-page').analyze();
  expect(emptyAxe.violations, JSON.stringify(emptyAxe.violations)).toEqual([]);

  await page.route(/\/v1\/relatorios\/curva-abc-estoque\?/, route => route.fulfill({
    status: 500,
    contentType: 'application/json',
    body: '{"status":500,"message":"erro de fixture"}',
  }));
  const errorResponse = page.waitForResponse(item => new URL(item.url()).pathname.endsWith(apiPath));
  await page.getByRole('button', { name: /Visualizar/ }).click();
  expect((await errorResponse).status()).toBe(500);
  await expect(page.locator('.ce-page .error')).toHaveText('erro de fixture');
  await page.unroute(/\/v1\/relatorios\/curva-abc-estoque\?/);
});

test('REL-33 performance — API e renderização de 1.000 produtos', {
  tag: ['@write', '@relatorios', '@performance', '@integration'],
}, async ({ page, apiURL }) => {
  test.setTimeout(90_000);
  await page.goto('/relatorios/curva-abc-estoque', { waitUntil: 'domcontentloaded' });
  const inicio = performanceDate;
  const params: Params = {
    dataInicio: inicio,
    dataFim: inicio,
    relatorioPor: 'PECA',
    importancia: 'QUANTIDADE',
    empresaIds: ['1'],
  };
  const apiStart = performance.now();
  const result = await json<Resultado>(await apiGet(page, apiURL, params));
  const apiMs = Math.round(performance.now() - apiStart);
  expect(result.linhas).toHaveLength(1000);
  expect(result.linhas.filter(row => row.codigo.startsWith('QA33_PERF_'))).toHaveLength(1000);
  expect(apiMs).toBeLessThan(2000);

  await page.locator('.dates input').nth(0).fill(inicio);
  await page.locator('.dates input').nth(1).fill(inicio);
  await page.getByRole('radio', { name: 'Peça' }).check();
  const renderStart = performance.now();
  const response = page.waitForResponse(item => new URL(item.url()).pathname.endsWith(apiPath));
  await page.getByRole('button', { name: /Visualizar/ }).click();
  expect((await response).status()).toBe(200);
  await expect(page.locator('.result tbody tr')).toHaveCount(1000);
  const renderMs = Math.round(performance.now() - renderStart);
  expect(renderMs).toBeLessThan(5000);

  fs.mkdirSync(artifactDir, { recursive: true });
  fs.writeFileSync(path.join(artifactDir, 'relatorio-curva-abc-estoque-33-performance.json'), JSON.stringify({
    dataInicio: inicio,
    dataFim: inicio,
    produtos: 1000,
    linhasTotal: result.linhas.length,
    consultaMs: apiMs,
    renderizacaoMs: renderMs,
  }, null, 2));
});

test('REL-33 PDF — conteúdo e cabeçalho', {
  tag: ['@write', '@relatorios', '@integration', '@pdf'],
}, async ({ page, apiURL }) => {
  test.setTimeout(60_000);
  await page.goto('/relatorios/curva-abc-estoque', { waitUntil: 'domcontentloaded' });
  const options = await json<Opcoes>(await apiGet(page, apiURL, {}, '1', '/opcoes'));
  const pdfResponse = await apiGet(page, apiURL, {
    ...base, relatorioPor: 'PECA', importancia: 'QUANTIDADE', empresaIds: [String(options.empresaId)],
  }, String(options.empresaId), '/pdf');
  expect(pdfResponse.status()).toBe(200);
  expect(pdfResponse.headers()['content-type']).toContain('application/pdf');
  fs.mkdirSync(artifactDir, { recursive: true });
  const pdfPath = path.join(artifactDir, 'relatorio-curva-abc-estoque-33.pdf');
  fs.writeFileSync(pdfPath, await pdfResponse.body());
  expect(fs.readFileSync(pdfPath).subarray(0, 4).toString()).toBe('%PDF');
  const text = execFileSync('pdftotext', ['-layout', pdfPath, '-'], { encoding: 'utf8' });
  fs.writeFileSync(path.join(artifactDir, 'relatorio-curva-abc-estoque-33.txt'), text);
  expect(text).toContain('QA33 Peça A');
  expect(text).not.toContain('null');
  expect.soft(text).toContain('Curva ABC de estoque');
  expect.soft(text).toContain(options.empresaNome);
  expect.soft(text).toContain(`Período: ${reportDate.split('-').reverse().join('/')} até ${reportDate.split('-').reverse().join('/')}`);
  expect.soft(text).toContain('Itens: 3');
  expect(text).toContain('85.00');
});

test('REL-33 PDF vazio — mensagem sem dados', {
  tag: ['@write', '@relatorios', '@integration', '@pdf'],
}, async ({ page, apiURL }) => {
  test.setTimeout(45_000);
  await page.goto('/relatorios/curva-abc-estoque', { waitUntil: 'domcontentloaded' });
  const query = new URLSearchParams({
    dataInicio: '2099-01-01', dataFim: '2099-01-02', relatorioPor: 'PECA', importancia: 'QUANTIDADE', empresaIds: '1',
  });
  const empty = await page.request.get(`${apiURL}${apiPath}/pdf?${query}`, {
    headers: { Authorization: `Bearer ${await token(page)}`, 'X-Tenant-Id': '1' },
  });
  expect(empty.status()).toBe(200);
  const pdfPath = path.join(artifactDir, 'relatorio-curva-abc-estoque-33-vazio.pdf');
  fs.mkdirSync(artifactDir, { recursive: true });
  fs.writeFileSync(pdfPath, await empty.body());
  expect(fs.readFileSync(pdfPath).subarray(0, 4).toString()).toBe('%PDF');
  const text = execFileSync('pdftotext', ['-layout', pdfPath, '-'], { encoding: 'utf8' });
  fs.writeFileSync(path.join(artifactDir, 'relatorio-curva-abc-estoque-33-vazio.txt'), text);
  expect(text).toContain('Nenhum registro encontrado para os filtros.');
  expect(text).not.toContain('null');
});
