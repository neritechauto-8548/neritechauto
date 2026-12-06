import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '../../../playwright/fixtures/index';

type Params = Record<string, string | string[]>;
type LinhaCompra = {
  compraId: number;
  situacao: string;
  numeroDocumento: string;
  chaveNfe: string;
  dataLancamento: string;
  dataEmissao: string | null;
  fornecedor: string;
  ordemServico: string;
  cfop: string;
  item: string;
  tipoProduto: string;
  grupo: string;
};
type Resultado = { empresa: string; agrupamento: string; linhas: LinhaCompra[] };
type Opcoes = {
  empresaId: number;
  empresaNome: string;
  empresas: Array<{ id: number; nome: string }>;
  fornecedores: Array<{ id: number; nome: string }>;
  tiposDocumento: string[];
  cfops: string[];
  ordensServico: string[];
};

const apiPath = '/v1/relatorios/compras';
const markers = ['QA29_DOC_ABERTA', 'QA29_DOC_AUTORIZADA', 'QA29_DOC_CANCELADA'];

test.use({ video: 'off' });

async function token(page: Page): Promise<string> {
  return page.evaluate(() => {
    const session = JSON.parse(localStorage.getItem('ng-matero-token') ?? 'null');
    return String(session?.access_token ?? '');
  });
}

async function apiGet(
  page: Page,
  apiURL: string,
  route = '',
  params: Params = {},
  tenant = '1',
) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    for (const item of Array.isArray(value) ? value : [value]) query.append(key, item);
  }
  const suffix = query.toString() ? `?${query.toString()}` : '';
  return page.request.get(`${apiURL.replace(/\/$/, '')}${apiPath}${route}${suffix}`, {
    headers: { Authorization: `Bearer ${await token(page)}`, 'X-Tenant-Id': tenant },
  });
}

async function json<T>(response: { status(): number; text(): Promise<string> }): Promise<T> {
  const text = await response.text();
  expect(response.status(), text).toBe(200);
  const payload = JSON.parse(text);
  return (payload?.data ?? payload) as T;
}

async function result(page: Page, apiURL: string, params: Params): Promise<Resultado> {
  return json<Resultado>(await apiGet(page, apiURL, '', params));
}

function isQueryResponse(response: { url(): string }): boolean {
  return new URL(response.url()).pathname.replace(/\/$/, '').endsWith(apiPath);
}

function date(offsetDays = 0): string {
  const value = new Date();
  value.setUTCDate(value.getUTCDate() + offsetDays);
  return value.toISOString().slice(0, 10);
}

async function login(page: Page, email: string, password: string): Promise<void> {
  await page.goto('/auth/login', { waitUntil: 'domcontentloaded' });
  await page.locator('#email').fill(email);
  await page.locator('#password').fill(password);
  const pending = page.waitForResponse(response => response.request().method() === 'POST'
    && new URL(response.url()).pathname.endsWith('/api/auth/login'));
  await page.getByRole('button', { name: /acessar/i }).click();
  expect((await pending).status()).toBe(200);
  await page.waitForURL(url => !url.pathname.includes('/auth/login'));
}

const base: Params = {
  dataInicio: '2000-01-01',
  dataFim: '2099-12-31',
  dataReferencia: 'LANCAMENTO',
  situacoes: ['ABERTAS', 'AUTORIZADAS', 'CANCELADAS'],
  itens: ['PECAS', 'INSUMOS', 'NOTA_FRETE'],
  agrupamento: 'DATA',
  empresaIds: ['1'],
};

test('Relatório Compras — período, situações, itens, agrupamentos e filtros avançados', {
  tag: ['@regression', '@relatorios', '@integration'],
}, async ({ page, apiURL }) => {
  test.setTimeout(90_000);
  page.setDefaultTimeout(12_000);
  await page.goto('/relatorios/compras', { waitUntil: 'domcontentloaded' });

  const options = await json<Opcoes>(await apiGet(page, apiURL, '/opcoes'));
  expect(options.empresaId).toBe(1);
  expect(options.empresas.map(item => item.id)).toEqual([1]);
  const supplier = options.fornecedores.find(item => item.nome === 'QA29 Fornecedor Alfa');
  expect(supplier).toBeTruthy();
  expect(options.tiposDocumento).toContain('QA29_NFE');
  expect(options.cfops).toEqual(expect.arrayContaining(['5102', '5405']));
  expect(options.ordensServico).toEqual(expect.arrayContaining(['QA29-OS-01', 'QA29-OS-02']));

  const all = await result(page, apiURL, base);
  const qaRows = all.linhas.filter(line => markers.includes(line.numeroDocumento));
  expect(qaRows).toHaveLength(4);
  expect(qaRows.map(line => line.numeroDocumento)).toEqual(expect.arrayContaining([
    'QA29_DOC_ABERTA', 'QA29_DOC_AUTORIZADA', 'QA29_DOC_CANCELADA',
  ]));
  expect(qaRows.some(line => line.numeroDocumento === 'QA29_DOC_EMPRESA_B')).toBe(false);

  const open = await result(page, apiURL, { ...base, situacoes: ['ABERTAS'] });
  expect(open.linhas.filter(line => line.numeroDocumento === 'QA29_DOC_ABERTA')).toHaveLength(2);
  expect((await result(page, apiURL, { ...base, situacoes: ['AUTORIZADAS'] })).linhas
    .map(line => line.numeroDocumento)).toContain('QA29_DOC_AUTORIZADA');
  expect((await result(page, apiURL, { ...base, situacoes: ['CANCELADAS'] })).linhas
    .map(line => line.numeroDocumento)).toContain('QA29_DOC_CANCELADA');

  expect((await result(page, apiURL, { ...base, itens: ['PECAS'] })).linhas
    .filter(line => markers.includes(line.numeroDocumento))).toHaveLength(2);
  expect((await result(page, apiURL, { ...base, itens: ['INSUMOS'] })).linhas
    .map(line => line.numeroDocumento)).toEqual(['QA29_DOC_AUTORIZADA']);
  expect((await result(page, apiURL, { ...base, itens: ['NOTA_FRETE'] })).linhas
    .map(line => line.numeroDocumento)).toEqual(['QA29_DOC_ABERTA']);
  expect((await apiGet(page, apiURL, '', { ...base, itens: ['SERVICOS'] })).status()).toBe(400);

  const openPart = qaRows.find(line => line.numeroDocumento === 'QA29_DOC_ABERTA' && line.item.startsWith('='));
  expect(openPart).toBeTruthy();
  const groupExpectations: Array<[string, string]> = [
    ['DATA', date()],
    ['FORNECEDOR', 'QA29 Fornecedor Alfa'],
    ['OS', 'QA29-OS-01'],
    ['CFOP', '5102'],
    ['DOCUMENTO', 'QA29_DOC_ABERTA'],
  ];
  for (const [group, expected] of groupExpectations) {
    const grouped = await result(page, apiURL, { ...base, agrupamento: group });
    expect(grouped.linhas.find(line => line.compraId === openPart!.compraId && line.item.startsWith('='))?.grupo)
      .toBe(expected);
  }

  const emissionRange = { ...base, dataInicio: date(-3), dataFim: date(-1), dataReferencia: 'EMISSAO' };
  const byEmission = await result(page, apiURL, emissionRange);
  expect(byEmission.linhas.map(line => line.numeroDocumento)).toContain('QA29_DOC_ABERTA');
  expect(byEmission.linhas.map(line => line.numeroDocumento)).not.toContain('QA29_DOC_AUTORIZADA');
  expect((await result(page, apiURL, { ...emissionRange, dataReferencia: 'LANCAMENTO' })).linhas).toEqual([]);

  expect((await result(page, apiURL, { ...base, codigoCompra: String(openPart!.compraId) })).linhas)
    .toHaveLength(2);
  expect((await result(page, apiURL, { ...base, numeroNota: 'QA29_DOC_AUTORIZADA' })).linhas)
    .toHaveLength(1);
  expect((await result(page, apiURL, { ...base, chaveNota: 'QA29_CHAVE_ABERTA_012345' })).linhas)
    .toHaveLength(2);
  expect((await result(page, apiURL, { ...base, fornecedorIds: [String(supplier!.id)] })).linhas)
    .toHaveLength(4);
  expect((await result(page, apiURL, { ...base, tiposDocumento: ['QA29_NFE'] })).linhas)
    .toHaveLength(4);
  expect((await result(page, apiURL, { ...base, cfops: ['5102'] })).linhas)
    .toHaveLength(2);
  expect((await result(page, apiURL, { ...base, ordensServico: ['QA29-OS-01'] })).linhas)
    .toHaveLength(1);

  expect((await apiGet(page, apiURL, '', { ...base, dataInicio: date(), dataFim: date(-1) })).status()).toBe(400);
  expect((await apiGet(page, apiURL, '', { ...base, agrupamento: 'INVALIDO' })).status()).toBe(400);
  expect((await apiGet(page, apiURL, '', { ...base, empresaIds: ['2'] })).status()).toBe(400);
});

test('Relatório Compras — estado da interface, período, tabela, teclado e responsividade', {
  tag: ['@regression', '@relatorios', '@a11y'],
}, async ({ page, apiURL }) => {
  test.setTimeout(75_000);
  page.setDefaultTimeout(12_000);
  await page.goto('/relatorios/compras', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: 'Compras', exact: true })).toBeVisible();
  await expect(page.getByLabel('Empresa autenticada')).toHaveValue(/.+/);
  await expect(page.getByLabel('Serviços', { exact: true })).toBeDisabled();
  await expect(page.getByRole('button', { name: /Exportar CSV/ })).toBeDisabled();
  await expect(page.getByRole('button', { name: /Baixar PDF/ })).toBeDisabled();

  const initialAxe = await new AxeBuilder({ page }).include('.cp-page').analyze();
  expect(initialAxe.violations, JSON.stringify(initialAxe.violations, null, 2)).toEqual([]);

  await page.getByRole('button', { name: 'Últimos 7 dias' }).click();
  const startDate = page.locator('.cp-page input[type="date"]').nth(0);
  const endDate = page.locator('.cp-page input[type="date"]').nth(1);
  const start = Date.parse(await startDate.inputValue());
  const end = Date.parse(await endDate.inputValue());
  expect(end - start).toBe(6 * 24 * 60 * 60 * 1000);

  await startDate.fill(date(1));
  await endDate.fill(date());
  await expect(page.getByRole('alert')).toContainText('data inicial não pode ser posterior');
  await expect(page.getByRole('button', { name: /Visualizar/ })).toBeDisabled();
  await startDate.fill(date(-30));
  await endDate.fill(date());

  const startedAt = performance.now();
  const allPending = page.waitForResponse(isQueryResponse);
  await page.getByRole('button', { name: /Visualizar/ }).click();
  const allResponse = await allPending;
  expect(allResponse.status()).toBe(200);
  const optionalParams = new URL(allResponse.url()).searchParams;
  for (const name of ['codigoCompra', 'numeroNota', 'chaveNota', 'fornecedorIds', 'tiposDocumento', 'cfops', 'ordensServico']) {
    expect(optionalParams.has(name), `${name} não deve ser enviado sem seleção`).toBe(false);
  }
  const queryMilliseconds = performance.now() - startedAt;
  expect(queryMilliseconds).toBeLessThan(2_000);
  await expect(page.getByRole('region', { name: 'Resultado' })).toBeVisible();
  await expect(page.getByRole('table')).toBeVisible();
  const resultAxe = await new AxeBuilder({ page }).include('.cp-page').analyze();
  expect(resultAxe.violations, JSON.stringify(resultAxe.violations, null, 2)).toEqual([]);

  await page.getByRole('button', { name: /Visualizar/ }).focus();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: /Exportar CSV/ })).toBeFocused();

  for (const width of [320, 375, 390, 768, 1024, 1280, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    const overflows = await page.locator('.cp-page').evaluate(element => element.scrollWidth > element.clientWidth + 1);
    expect(overflows, `overflow horizontal da tela em ${width}px`).toBe(false);
  }

  await page.getByLabel('Número da nota').fill('QA29_DOC_AUTORIZADA');
  await expect(page.getByRole('region', { name: 'Resultado' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Exportar CSV/ })).toBeDisabled();
  await page.getByLabel('Autorizadas').check();
  const filteredPending = page.waitForResponse(isQueryResponse);
  await page.getByRole('button', { name: /Visualizar/ }).click();
  expect((await filteredPending).status()).toBe(200);
  await expect(page.getByRole('table')).toContainText('QA29_DOC_AUTORIZADA');

  const options = await json<Opcoes>(await apiGet(page, apiURL, '/opcoes'));
  fs.mkdirSync(path.resolve(process.cwd(), 'playwright/artifacts'), { recursive: true });
  fs.writeFileSync(path.resolve(process.cwd(), 'playwright/artifacts/relatorio-compras-29-counts.json'), JSON.stringify({
    tenantId: options.empresaId,
    defaultItems: ['PECAS', 'INSUMOS', 'NOTA_FRETE'],
    servicesClassification: 'not persisted; selector disabled',
    datePreset7Days: true,
    invalidPeriodBlocksQuery: true,
    queryMilliseconds: Math.round(queryMilliseconds),
    responsiveWidths: [320, 375, 390, 768, 1024, 1280, 1440, 1920],
    axeViolations: 0,
  }, null, 2));
});

test('Relatório Compras — tabela, CSV seguro, PDF e estado vazio', {
  tag: ['@regression', '@relatorios', '@integration'],
}, async ({ page, apiURL }) => {
  test.setTimeout(90_000);
  page.setDefaultTimeout(12_000);
  await page.goto('/relatorios/compras', { waitUntil: 'domcontentloaded' });
  const artifacts = path.resolve(process.cwd(), 'playwright/artifacts');
  fs.mkdirSync(artifacts, { recursive: true });

  await page.getByLabel('Número da nota').fill('QA29_DOC_ABERTA');
  const responsePending = page.waitForResponse(isQueryResponse);
  await page.getByRole('button', { name: /Visualizar/ }).click();
  expect((await responsePending).status()).toBe(200);
  await expect(page.getByRole('table')).toContainText('QA29_DOC_ABERTA');
  await expect(page.getByRole('table')).toContainText('QA29 Peça fórmula');
  await page.screenshot({ path: path.join(artifacts, 'relatorio-compras-29.png'), fullPage: true });

  const csvDownload = page.waitForEvent('download');
  await page.getByRole('button', { name: /Exportar CSV/ }).click();
  const csvPath = path.join(artifacts, 'relatorio-compras-29.csv');
  await (await csvDownload).saveAs(csvPath);
  const csv = fs.readFileSync(csvPath, 'utf8');
  expect(csv.charCodeAt(0)).toBe(0xfeff);
  expect(csv).toContain("'=1+1 QA29 Peça fórmula");
  expect(csv).not.toContain('QA29_DOC_EMPRESA_B');

  const pdfDownload = page.waitForEvent('download');
  const pdfResponse = page.waitForResponse(response => new URL(response.url()).pathname.endsWith(`${apiPath}/pdf`));
  await page.getByRole('button', { name: /Baixar PDF/ }).click();
  expect((await pdfResponse).status()).toBe(200);
  const pdfPath = path.join(artifacts, 'relatorio-compras-29.pdf');
  await (await pdfDownload).saveAs(pdfPath);
  expect(fs.readFileSync(pdfPath).subarray(0, 5).toString('ascii')).toBe('%PDF-');
  const pdfText = execFileSync('pdftotext', ['-layout', pdfPath, '-'], { encoding: 'utf8' });
  expect(pdfText).toContain('QA29_DOC_ABERTA');
  expect(pdfText).toContain('QA29 Peça fórmula');
  expect(pdfText).toContain('Relatório de compras');
  fs.writeFileSync(path.join(artifacts, 'relatorio-compras-29-pdf-texto.txt'), pdfText);
});

test('Relatório Compras — CSV, PDF e mensagem no estado vazio', {
  tag: ['@regression', '@relatorios', '@integration'],
}, async ({ page }) => {
  test.setTimeout(60_000);
  page.setDefaultTimeout(12_000);
  await page.goto('/relatorios/compras', { waitUntil: 'domcontentloaded' });
  const artifacts = path.resolve(process.cwd(), 'playwright/artifacts');
  fs.mkdirSync(artifacts, { recursive: true });
  await page.getByLabel('Número da nota').fill('QA29_DOC_INEXISTENTE');
  const emptyPending = page.waitForResponse(isQueryResponse);
  await page.getByRole('button', { name: /Visualizar/ }).click();
  expect((await emptyPending).status()).toBe(200);
  await expect(page.getByText('Nenhuma compra corresponde aos filtros.')).toBeVisible();
  await expect(page.getByRole('region', { name: 'Resultado' })).toBeVisible();

  const emptyCsvDownload = page.waitForEvent('download');
  await page.getByRole('button', { name: /Exportar CSV/ }).click();
  const emptyCsvPath = path.join(artifacts, 'relatorio-compras-29-vazio.csv');
  await (await emptyCsvDownload).saveAs(emptyCsvPath);
  const emptyCsv = fs.readFileSync(emptyCsvPath, 'utf8');
  expect(emptyCsv.charCodeAt(0)).toBe(0xfeff);
  expect(emptyCsv).toContain('"Grupo";"Compra";"Data lançamento"');
  expect(emptyCsv).not.toContain('QA29_DOC_ABERTA');

  const emptyPdfDownload = page.waitForEvent('download');
  const emptyPdfResponse = page.waitForResponse(response => new URL(response.url()).pathname.endsWith(`${apiPath}/pdf`));
  await page.getByRole('button', { name: /Baixar PDF/ }).click();
  expect((await emptyPdfResponse).status()).toBe(200);
  const emptyPdfPath = path.join(artifacts, 'relatorio-compras-29-vazio.pdf');
  await (await emptyPdfDownload).saveAs(emptyPdfPath);
  expect(fs.readFileSync(emptyPdfPath).subarray(0, 5).toString('ascii')).toBe('%PDF-');
  const emptyPdfText = execFileSync('pdftotext', ['-layout', emptyPdfPath, '-'], { encoding: 'utf8' });
  expect(emptyPdfText).toContain('Nenhuma compra encontrada para os filtros.');
  fs.writeFileSync(path.join(artifacts, 'relatorio-compras-29-vazio-pdf-texto.txt'), emptyPdfText);
});

test('Relatório Compras — desempenho em massas de 10, 100 e 1.000 linhas', {
  tag: ['@regression', '@relatorios', '@performance'],
}, async ({ page }) => {
  test.setTimeout(60_000);
  page.setDefaultTimeout(12_000);
  await page.goto('/relatorios/compras', { waitUntil: 'domcontentloaded' });
  const measurements: Array<{ rows: number; queryMilliseconds: number; renderedMilliseconds: number }> = [];

  for (const rows of [10, 100, 1000]) {
    await page.getByLabel('Número da nota').fill(`QA29-PERF-${rows}-`);
    const startedAt = performance.now();
    const pending = page.waitForResponse(isQueryResponse);
    await page.getByRole('button', { name: /Visualizar/ }).click();
    const response = await pending;
    const queryMilliseconds = performance.now() - startedAt;
    const payload = await json<Resultado>(response);
    expect(payload.linhas.filter(line => line.numeroDocumento.startsWith(`QA29-PERF-${rows}-`)))
      .toHaveLength(rows);
    await expect(page.getByRole('table').locator('tbody tr')).toHaveCount(rows, { timeout: 10_000 });
    const renderedMilliseconds = performance.now() - startedAt;
    expect(queryMilliseconds, `consulta para ${rows} linhas`).toBeLessThan(2_000);
    expect(renderedMilliseconds, `consulta e renderização de ${rows} linhas`).toBeLessThan(5_000);
    measurements.push({ rows, queryMilliseconds: Math.round(queryMilliseconds), renderedMilliseconds: Math.round(renderedMilliseconds) });
  }

  fs.mkdirSync(path.resolve(process.cwd(), 'playwright/artifacts'), { recursive: true });
  fs.writeFileSync(path.resolve(process.cwd(), 'playwright/artifacts/relatorio-compras-29-performance.json'),
    JSON.stringify(measurements, null, 2));
});

test('Relatório Compras — autenticação, autorização e isolamento entre empresas', {
  tag: ['@regression', '@relatorios', '@security', '@multiempresa'],
}, async ({ page, browser, request, apiURL }) => {
  test.setTimeout(90_000);
  const api = apiURL.replace(/\/$/, '');
  await page.goto('/relatorios/compras', { waitUntil: 'domcontentloaded' });
  expect([401, 403]).toContain((await request.get(`${api}${apiPath}/opcoes`)).status());

  const ownRows = await result(page, apiURL, { ...base, numeroNota: 'QA29_DOC_ABERTA' });
  expect(ownRows.linhas.map(line => line.numeroDocumento)).toContain('QA29_DOC_ABERTA');
  expect((await result(page, apiURL, { ...base, itens: ['NOTA_FRETE'], numeroNota: 'QA29_DOC_EMPRESA_B' })).linhas)
    .toEqual([]);
  expect((await apiGet(page, apiURL, '', { ...base, empresaIds: ['2'] })).status()).toBe(400);

  const userB = process.env.PLAYWRIGHT_DEV_EMPRESA_B_USER;
  const passwordB = process.env.PLAYWRIGHT_DEV_EMPRESA_B_PASSWORD;
  expect(userB).toBeTruthy();
  expect(passwordB).toBeTruthy();
  const tenantBContext = await browser.newContext({ baseURL: new URL(page.url()).origin });
  try {
    const pageB = await tenantBContext.newPage();
    await login(pageB, userB!, passwordB!);
    const tenantBOptions = await json<Opcoes>(await apiGet(pageB, apiURL, '/opcoes', {}, '2'));
    expect(tenantBOptions.empresaId).toBe(2);
    expect(tenantBOptions.empresas.map(item => item.id)).toEqual([2]);
    const tenantBRows = await json<Resultado>(await apiGet(pageB, apiURL, '', {
      ...base,
      empresaIds: ['2'],
      situacoes: ['ABERTAS'],
      itens: ['NOTA_FRETE'],
      numeroNota: 'QA29_DOC_EMPRESA_B',
    }, '2'));
    expect(tenantBRows.linhas.map(line => line.numeroDocumento)).toEqual(['QA29_DOC_EMPRESA_B']);
    expect((await json<Resultado>(await apiGet(pageB, apiURL, '', {
      ...base,
      empresaIds: ['2'],
      numeroNota: 'QA29_DOC_ABERTA',
    }, '2'))).linhas)
      .toEqual([]);
  } finally {
    await tenantBContext.close();
  }

  const actorPassword = process.env.PLAYWRIGHT_DEV_REPORT_ACTOR_PASSWORD;
  expect(actorPassword).toBeTruthy();
  const noAccessContext = await browser.newContext({ baseURL: new URL(page.url()).origin });
  try {
    const noAccessPage = await noAccessContext.newPage();
    await login(noAccessPage, 'qa.rel24.noaccess@neritech.test', actorPassword!);
    expect((await apiGet(noAccessPage, apiURL, '/opcoes', {}, '1')).status()).toBe(403);
  } finally {
    await noAccessContext.close();
  }
});
