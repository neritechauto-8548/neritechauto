import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '../../../playwright/fixtures/index';

type Params = Record<string, string | string[] | number | boolean | undefined>;
type Linha = { id: number; descricao: string; codigo: string; tipo: string; saldo: number; minimo: number; diferenca: number; ativo: boolean };
type Resultado = { empresa: string; linhas: Linha[] };
type Opcoes = { empresaId: number; empresaNome: string };

const apiPath = '/v1/relatorios/estoque-minimo';
const artifactDir = path.resolve(process.cwd(), 'playwright/artifacts');
const base: Params = {
  incluirPecas: true, incluirInsumos: false, exibirNoMinimo: true, exibirAbaixo: true,
  itensAtivos: true, itensInativos: false, minimoMaiorZero: true, minimoIgualZero: false,
  filtrarPor: 'CODIGO', valorFiltro: 'QA36_', empresaIds: ['1'],
};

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

test('REL-36 API — situações, filtros, saldos agregados e tenant', {
  tag: ['@write', '@relatorios', '@integration', '@security'],
}, async ({ page, browser, apiURL }) => {
  test.setTimeout(90_000);
  await page.goto('/relatorios/estoque-minimo', { waitUntil: 'domcontentloaded' });
  const options = await json<Opcoes>(await apiGet(page, apiURL, {}, '1', '/opcoes'));
  expect(options.empresaId).toBe(1);

  const atMinimum = await json<Resultado>(await apiGet(page, apiURL, {
    ...base, exibirNoMinimo: true, exibirAbaixo: false,
  }));
  expect(atMinimum.linhas.map(row => row.codigo)).toEqual(['QA36_PECA_AT_MIN']);
  expect(atMinimum.linhas[0]).toMatchObject({ saldo: 5, minimo: 5, diferenca: 0, ativo: true });

  const belowByCode = await json<Resultado>(await apiGet(page, apiURL, {
    ...base, exibirNoMinimo: false, exibirAbaixo: true, filtrarPor: 'CODIGO', valorFiltro: 'QA36_PECA_BELOW',
  }));
  expect(belowByCode.linhas.map(row => row.codigo)).toEqual(['QA36_PECA_BELOW']);
  expect(belowByCode.linhas[0]).toMatchObject({ saldo: 2, minimo: 5, diferenca: 3 });
  const belowByDescription = await json<Resultado>(await apiGet(page, apiURL, {
    ...base, exibirNoMinimo: false, exibirAbaixo: true, filtrarPor: 'DESCRICAO', valorFiltro: 'Peça abaixo',
  }));
  expect(belowByDescription.linhas.map(row => row.codigo)).toEqual(['QA36_PECA_BELOW']);

  const zeroMinimum = await json<Resultado>(await apiGet(page, apiURL, {
    ...base, exibirNoMinimo: true, exibirAbaixo: false, minimoMaiorZero: false, minimoIgualZero: true,
  }));
  expect(zeroMinimum.linhas.map(row => row.codigo).sort()).toEqual(['QA36_PECA_NO_STOCK', 'QA36_PECA_ZERO_MIN']);
  expect(zeroMinimum.linhas.find(row => row.codigo === 'QA36_PECA_NO_STOCK')).toMatchObject({ saldo: 0, minimo: 0, diferenca: 0 });
  expect(zeroMinimum.linhas.some(row => row.codigo === 'QA36_PECA_ZERO_MIN_ABOVE')).toBe(false);

  const onlyInsumos = await json<Resultado>(await apiGet(page, apiURL, {
    ...base, incluirPecas: false, incluirInsumos: true, exibirNoMinimo: false, exibirAbaixo: true,
  }));
  expect(onlyInsumos.linhas.map(row => row.codigo)).toEqual(['QA36_INSUMO_BELOW']);
  const onlyInactive = await json<Resultado>(await apiGet(page, apiURL, {
    ...base, exibirNoMinimo: false, exibirAbaixo: true, itensAtivos: false, itensInativos: true,
  }));
  expect(onlyInactive.linhas.map(row => row.codigo)).toEqual(['QA36_PECA_INACTIVE']);

  const csvFormulaRows = await json<Resultado>(await apiGet(page, apiURL, {
    ...base, exibirNoMinimo: false, exibirAbaixo: true, filtrarPor: 'CODIGO', valorFiltro: 'QA36_CSV_',
  }));
  expect(csvFormulaRows.linhas.map(row => row.codigo).sort()).toEqual([
    'QA36_CSV_AT', 'QA36_CSV_EQ', 'QA36_CSV_MINUS', 'QA36_CSV_PLUS',
  ]);
  expect(csvFormulaRows.linhas.map(row => row.descricao).sort()).toEqual([
    '+QA36_FORMULA', '-QA36_FORMULA', '=QA36_FORMULA', '@QA36_FORMULA',
  ]);

  expect((await apiGet(page, apiURL, { ...base, incluirPecas: false, incluirInsumos: false })).status()).toBe(400);
  expect((await apiGet(page, apiURL, { ...base, exibirNoMinimo: false, exibirAbaixo: false })).status()).toBe(400);
  expect((await apiGet(page, apiURL, { ...base, itensAtivos: false, itensInativos: false })).status()).toBe(400);
  expect((await apiGet(page, apiURL, { ...base, minimoMaiorZero: false, minimoIgualZero: false })).status()).toBe(400);
  expect((await apiGet(page, apiURL, { ...base, filtrarPor: 'FORNECEDOR', valorFiltro: 'x' })).status()).toBe(400);
  expect((await apiGet(page, apiURL, { ...base, empresaIds: ['2'] })).status()).toBe(400);
  const safeFilter = await json<Resultado>(await apiGet(page, apiURL, {
    ...base, exibirNoMinimo: false, exibirAbaixo: true, filtrarPor: 'CODIGO', valorFiltro: "%' OR true --",
  }));
  expect(safeFilter.linhas).toHaveLength(0);

  const tenantB = await browser.newContext({ baseURL: new URL(page.url()).origin, storageState: { cookies: [], origins: [] } });
  try {
    const pageB = await tenantB.newPage();
    await login(pageB, process.env.PLAYWRIGHT_DEV_EMPRESA_B_USER ?? '', process.env.PLAYWRIGHT_DEV_EMPRESA_B_PASSWORD ?? '');
    const resultB = await json<Resultado>(await apiGet(pageB, apiURL, {
      ...base, exibirNoMinimo: false, exibirAbaixo: true, empresaIds: ['2'],
    }, '2'));
    expect(resultB.linhas.map(row => row.codigo)).toEqual(['QA36_TENANT_B']);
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

test('REL-36 UI — filtros, CSV, estados, acessibilidade e responsividade', {
  tag: ['@write', '@relatorios', '@integration', '@a11y', '@responsive'],
}, async ({ page, apiURL }) => {
  test.setTimeout(90_000);
  page.setDefaultTimeout(12_000);
  await page.goto('/relatorios/estoque-minimo', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: 'Estoque mínimo' })).toBeVisible();
  await expect(page.locator('.em-company select')).toBeDisabled();
  await expect(page.getByRole('button', { name: /Visualizar/ })).toBeEnabled();
  await expect(page.locator('.em-types input').nth(0)).toBeChecked();
  await expect(page.locator('.em-types input').nth(1)).not.toBeChecked();

  await page.locator('.em-options input').nth(1).check();
  await page.getByLabel('Filtrar por').selectOption('CODIGO');
  await page.locator('.em-filter-value input').fill('QA36_CSV_');
  const dataResponse = page.waitForResponse(item => new URL(item.url()).pathname.endsWith(apiPath));
  await page.getByRole('button', { name: /Visualizar/ }).click();
  expect((await dataResponse).status()).toBe(200);
  await expect(page.locator('.em-result tbody tr')).toHaveCount(4);
  await expect(page.getByRole('region', { name: 'Tabela de resultados' })).toBeVisible();
  const region = page.getByRole('region', { name: 'Tabela de resultados' });
  await region.focus();
  await expect(region).toBeFocused();
  const axe = await new AxeBuilder({ page }).include('.em-page').analyze();
  expect(axe.violations, JSON.stringify(axe.violations, null, 2)).toEqual([]);

  const csvDownload = page.waitForEvent('download');
  await page.getByRole('button', { name: /Exportar CSV/ }).click();
  const csv = await csvDownload;
  fs.mkdirSync(artifactDir, { recursive: true });
  const csvPath = path.join(artifactDir, 'relatorio-estoque-minimo-36.csv');
  await csv.saveAs(csvPath);
  const csvBytes = fs.readFileSync(csvPath);
  const csvText = csvBytes.toString('utf8');
  expect(csvBytes.subarray(0, 3)).toEqual(Buffer.from([0xef, 0xbb, 0xbf]));
  expect(csvText).toContain('"Tipo";"Código";"Descrição"');
  expect(csvText).toContain("'=QA36_FORMULA");
  expect(csvText).toContain("'+QA36_FORMULA");
  expect(csvText).toContain("'-QA36_FORMULA");
  expect(csvText).toContain("'@QA36_FORMULA");

  const pdfResponse = page.waitForResponse(item => new URL(item.url()).pathname.endsWith(`${apiPath}/pdf`));
  const pdfDownload = page.waitForEvent('download');
  await page.getByRole('button', { name: /Baixar PDF/ }).click();
  const [pdf, pdfHttpResponse] = await Promise.all([pdfDownload, pdfResponse]);
  expect(pdfHttpResponse.status()).toBe(200);
  expect(pdfHttpResponse.headers()['content-type']).toContain('application/pdf');
  const uiPdfPath = path.join(artifactDir, 'relatorio-estoque-minimo-36-ui.pdf');
  await pdf.saveAs(uiPdfPath);
  expect(fs.readFileSync(uiPdfPath).subarray(0, 4).toString()).toBe('%PDF');

  for (const width of [320, 375, 390, 768, 1024, 1280, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    const fits = await page.locator('.em-page').evaluate(element => element.scrollWidth <= element.clientWidth);
    expect(fits, `overflow em ${width}px`).toBe(true);
    if (width === 390 || width === 1440) {
      await page.screenshot({ path: path.join(artifactDir, `relatorio-estoque-minimo-36-${width}.png`), fullPage: true });
    }
  }

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.locator('.em-filter-value input').fill('QA36_NAO_EXISTE');
  const emptyResponse = page.waitForResponse(item => new URL(item.url()).pathname.endsWith(apiPath));
  await page.getByRole('button', { name: /Visualizar/ }).click();
  expect((await emptyResponse).status()).toBe(200);
  await expect(page.getByText('Nenhum item corresponde aos filtros selecionados.')).toBeVisible();
  const emptyAxe = await new AxeBuilder({ page }).include('.em-page').analyze();
  expect(emptyAxe.violations, JSON.stringify(emptyAxe.violations, null, 2)).toEqual([]);

  await page.route(/\/v1\/relatorios\/estoque-minimo\?/, route => route.fulfill({
    status: 500, contentType: 'application/json', body: '{"status":500,"message":"erro de fixture"}',
  }));
  const errorResponse = page.waitForResponse(item => new URL(item.url()).pathname.endsWith(apiPath));
  await page.getByRole('button', { name: /Visualizar/ }).click();
  expect((await errorResponse).status()).toBe(500);
  await expect(page.locator('.em-error')).toHaveText('erro de fixture');
  await page.unroute(/\/v1\/relatorios\/estoque-minimo\?/);
  await page.getByRole('button', { name: /Resetar filtros/ }).click();
  await expect(page.getByLabel('Filtrar por')).toHaveValue('');
  await expect(page.locator('.em-result')).toHaveCount(0);
  await expect(page.locator('.em-error')).toHaveCount(0);
});

test('REL-36 performance — consulta e renderização de 1.000 itens', {
  tag: ['@write', '@relatorios', '@performance', '@integration'],
}, async ({ page, apiURL }) => {
  test.setTimeout(90_000);
  await page.goto('/relatorios/estoque-minimo', { waitUntil: 'domcontentloaded' });
  const params: Params = {
    ...base, exibirNoMinimo: false, exibirAbaixo: true, incluirPecas: true, incluirInsumos: false,
    filtrarPor: 'CODIGO', valorFiltro: 'QA36_PERF_',
  };
  const apiStart = performance.now();
  const result = await json<Resultado>(await apiGet(page, apiURL, params));
  const apiMs = Math.round(performance.now() - apiStart);
  expect(result.linhas).toHaveLength(1000);
  expect(result.linhas.every(row => row.codigo.startsWith('QA36_PERF_') && row.saldo === 0 && row.minimo === 1)).toBe(true);
  expect(apiMs).toBeLessThan(2000);

  await page.locator('.em-options input').nth(1).check();
  await page.getByLabel('Filtrar por').selectOption('CODIGO');
  await page.locator('.em-filter-value input').fill('QA36_PERF_');
  const renderStart = performance.now();
  const response = page.waitForResponse(item => new URL(item.url()).pathname.endsWith(apiPath));
  await page.getByRole('button', { name: /Visualizar/ }).click();
  expect((await response).status()).toBe(200);
  await expect(page.locator('.em-result tbody tr')).toHaveCount(1000);
  const renderMs = Math.round(performance.now() - renderStart);
  expect(renderMs).toBeLessThan(5000);

  fs.mkdirSync(artifactDir, { recursive: true });
  fs.writeFileSync(path.join(artifactDir, 'relatorio-estoque-minimo-36-performance.json'), JSON.stringify({
    itens: result.linhas.length, consultaMs: apiMs, renderizacaoMs: renderMs,
  }, null, 2));
});

test('REL-36 PDF — dados, situação e vazio', {
  tag: ['@write', '@relatorios', '@integration', '@pdf'],
}, async ({ page, apiURL }) => {
  test.setTimeout(60_000);
  await page.goto('/relatorios/estoque-minimo', { waitUntil: 'domcontentloaded' });
  const dataPdf = await apiGet(page, apiURL, {
    ...base, exibirNoMinimo: false, exibirAbaixo: true, filtrarPor: 'CODIGO', valorFiltro: 'QA36_CSV_',
  }, '1', '/pdf');
  expect(dataPdf.status()).toBe(200);
  expect(dataPdf.headers()['content-type']).toContain('application/pdf');
  fs.mkdirSync(artifactDir, { recursive: true });
  const pdfPath = path.join(artifactDir, 'relatorio-estoque-minimo-36.pdf');
  fs.writeFileSync(pdfPath, await dataPdf.body());
  expect(fs.readFileSync(pdfPath).subarray(0, 4).toString()).toBe('%PDF');
  const text = execFileSync('pdftotext', ['-layout', pdfPath, '-'], { encoding: 'utf8' });
  fs.writeFileSync(path.join(artifactDir, 'relatorio-estoque-minimo-36.txt'), text);
  expect(text).toContain('QA36_CSV_EQ');
  expect(text).toContain('Situação');
  expect(text).toContain('Ativo');
  expect(text).not.toContain('null');

  const emptyPdf = await apiGet(page, apiURL, {
    ...base, exibirNoMinimo: false, exibirAbaixo: true, filtrarPor: 'CODIGO', valorFiltro: 'QA36_AUSENTE',
  }, '1', '/pdf');
  expect(emptyPdf.status()).toBe(200);
  const emptyPath = path.join(artifactDir, 'relatorio-estoque-minimo-36-vazio.pdf');
  fs.writeFileSync(emptyPath, await emptyPdf.body());
  expect(fs.readFileSync(emptyPath).subarray(0, 4).toString()).toBe('%PDF');
  const emptyText = execFileSync('pdftotext', ['-layout', emptyPath, '-'], { encoding: 'utf8' });
  fs.writeFileSync(path.join(artifactDir, 'relatorio-estoque-minimo-36-vazio.txt'), emptyText);
  expect(emptyText).toContain('Nenhum item corresponde aos filtros selecionados.');
  expect(emptyText).not.toContain('null');
});
