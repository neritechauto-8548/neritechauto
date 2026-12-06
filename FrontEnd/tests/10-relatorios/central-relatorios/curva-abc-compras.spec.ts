import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '../../../playwright/fixtures/index';

type Params = Record<string, string | string[] | number | boolean>;
type Linha = {
  nivel: string;
  produto: string;
  codigo: string;
  tipoProduto: string;
  unidade: string;
  quantidade: number;
  valor: number;
  percentual: number | null;
  percentualAcumulado: number | null;
  classe: string;
  fornecedor: string;
  compraId: number | null;
  documento: string;
  chaveNfe: string;
  dataReferencia: string;
  descricaoItem: string;
};
type Resultado = { empresa: string; classificacao: string; linhas: Linha[]; totalProdutos: number };
type Opcoes = { empresaId: number; empresaNome: string };

const apiPath = '/v1/relatorios/curva-abc-compras';
const artifactDir = path.resolve(process.cwd(), 'playwright/artifacts');
const today = dataRelativa(0);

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

async function apiGet(page: Page, apiURL: string, suffix = '', params: Params = {}, tenant = '1') {
  const query = new URLSearchParams();
  for (const [name, value] of Object.entries(params)) {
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

const hoje: Params = {
  dataInicio: today,
  dataFim: today,
  dataReferencia: 'LANCAMENTO',
  classificacao: 'QUANTIDADE',
};

test('REL-32 API — datas, agrupamento, classificação ABC, analítico e tenant', {
  tag: ['@write', '@relatorios', '@integration', '@security'],
}, async ({ page, browser, apiURL }) => {
  test.setTimeout(90_000);
  await page.goto('/relatorios/curva-abc-compras', { waitUntil: 'domcontentloaded' });

  const opcoesA = await json<Opcoes>(await apiGet(page, apiURL, '/opcoes'));
  expect(opcoesA.empresaId).toBe(1);
  expect(opcoesA.empresaNome).not.toBe('');

  const quantidade = await json<Resultado>(await apiGet(page, apiURL, '', hoje));
  expect(quantidade.totalProdutos).toBe(3);
  const resumosQuantidade = quantidade.linhas.filter(linha => linha.nivel === 'RESUMO');
  expect(resumosQuantidade).toHaveLength(3);
  expect(resumosQuantidade.map(linha => linha.classe)).toEqual(['A', 'B', 'C']);
  expect(resumosQuantidade.map(linha => Number(linha.quantidade))).toEqual([85, 10, 5]);
  expect(resumosQuantidade.map(linha => Number(linha.percentual))).toEqual([85, 10, 5]);
  const grupoB = resumosQuantidade.find(linha => linha.produto.trim().toLowerCase() === 'qa32 produto b');
  expect(grupoB).toBeDefined();
  expect(grupoB?.quantidade).toBe(10);

  const valor = await json<Resultado>(await apiGet(page, apiURL, '', { ...hoje, classificacao: 'VALOR' }));
  const resumosValor = valor.linhas.filter(linha => linha.nivel === 'RESUMO');
  expect(resumosValor.map(linha => linha.classe)).toEqual(['A', 'B', 'C']);
  expect(resumosValor.map(linha => Number(linha.valor))).toEqual([850, 100, 50]);
  expect(resumosValor.map(linha => Number(linha.percentual))).toEqual([85, 10, 5]);

  const analitico = await json<Resultado>(await apiGet(page, apiURL, '', { ...hoje, analitico: true }));
  expect(analitico.totalProdutos).toBe(3);
  expect(analitico.linhas.filter(linha => linha.nivel === 'RESUMO')).toHaveLength(3);
  const detalhes = analitico.linhas.filter(linha => linha.nivel === 'DETALHE');
  expect(detalhes).toHaveLength(4);
  expect(detalhes.filter(linha => linha.descricaoItem.toLowerCase().includes('produto b'))).toHaveLength(2);
  expect(detalhes.some(linha => linha.fornecedor === 'QA32 Fornecedor B')).toBe(true);

  const dataLancamento = await json<Resultado>(await apiGet(page, apiURL, '', {
    dataInicio: dataRelativa(-1), dataFim: dataRelativa(-1), dataReferencia: 'LANCAMENTO', classificacao: 'QUANTIDADE',
  }));
  expect(dataLancamento.totalProdutos).toBe(1);
  expect(dataLancamento.linhas[0].produto).toContain('QA32 somente data lançamento');
  const dataEmissao = await json<Resultado>(await apiGet(page, apiURL, '', {
    dataInicio: dataRelativa(-2), dataFim: dataRelativa(-2), dataReferencia: 'EMISSAO', classificacao: 'QUANTIDADE',
  }));
  expect(dataEmissao.totalProdutos).toBe(1);
  expect(dataEmissao.linhas[0].produto).toContain('QA32 somente data emissão');

  expect((await apiGet(page, apiURL, '', { ...hoje, dataInicio: today, dataFim: dataRelativa(-1) })).status()).toBe(400);
  expect((await apiGet(page, apiURL, '', { ...hoje, dataReferencia: 'IMPORTACAO' })).status()).toBe(400);
  expect((await apiGet(page, apiURL, '', { ...hoje, classificacao: 'CUSTO' })).status()).toBe(400);
  expect((await apiGet(page, apiURL, '', { ...hoje, empresaIds: ['2'] })).status()).toBe(400);

  const contextB = await browser.newContext({
    baseURL: new URL(page.url()).origin,
    storageState: { cookies: [], origins: [] },
  });
  try {
    const pageB = await contextB.newPage();
    await login(pageB, process.env.PLAYWRIGHT_DEV_EMPRESA_B_USER ?? '', process.env.PLAYWRIGHT_DEV_EMPRESA_B_PASSWORD ?? '');
    const opcoesB = await json<Opcoes>(await apiGet(pageB, apiURL, '/opcoes', {}, '2'));
    expect(opcoesB.empresaId).toBe(2);
    const resultadoB = await json<Resultado>(await apiGet(pageB, apiURL, '', hoje, '2'));
    expect(resultadoB.totalProdutos).toBe(1);
    expect(resultadoB.linhas).toHaveLength(1);
    expect(resultadoB.linhas[0].produto).toBe('QA32 somente tenant B');
    expect(resultadoB.linhas.some(linha => linha.produto.startsWith('QA32 Produto'))).toBe(false);
  } finally {
    await contextB.close();
  }

  const anonimo = await browser.newContext({
    baseURL: new URL(page.url()).origin,
    storageState: { cookies: [], origins: [] },
  });
  try {
    expect((await anonimo.request.get(`${apiURL}${apiPath}/opcoes`)).status()).toBe(403);
  } finally {
    await anonimo.close();
  }

  const actorPassword = process.env.PLAYWRIGHT_DEV_REPORT_ACTOR_PASSWORD;
  expect(actorPassword).toBeTruthy();
  const semPermissao = await browser.newContext({
    baseURL: new URL(page.url()).origin,
    storageState: { cookies: [], origins: [] },
  });
  try {
    const paginaSemPermissao = await semPermissao.newPage();
    await login(paginaSemPermissao, 'qa.rel24.noaccess@neritech.test', actorPassword!);
    expect((await apiGet(paginaSemPermissao, apiURL, '/opcoes')).status()).toBe(403);
  } finally {
    await semPermissao.close();
  }
});

test('REL-32 UI — filtros, analítico, reset, Axe, teclado e responsividade', {
  tag: ['@write', '@relatorios', '@integration', '@a11y', '@responsive'],
}, async ({ page, apiURL }) => {
  test.setTimeout(90_000);
  page.setDefaultTimeout(12_000);
  await page.goto('/relatorios/curva-abc-compras', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: 'Curva ABC de compras' })).toBeVisible();
  await expect(page.getByText(/Leitura limitada à empresa autenticada/)).toBeVisible();

  await page.getByRole('button', { name: 'Hoje' }).click();
  await page.getByRole('radio', { name: 'Valor' }).check();
  await page.getByRole('checkbox', { name: /Analítico/ }).check();
  const firstResponse = page.waitForResponse(item => new URL(item.url()).pathname.endsWith(apiPath));
  await page.getByRole('button', { name: /Visualizar/ }).click();
  expect((await firstResponse).status()).toBe(200);
  const table = page.locator('.result table');
  await expect(table).toBeVisible();
  await expect(page.locator('.result tbody tr:not(.detail)')).toHaveCount(3);
  await expect(page.locator('.result tbody tr.detail')).toHaveCount(4);
  await expect(page.getByRole('cell', { name: /QA32 Produto B/i }).first()).toBeVisible();

  const axe = await new AxeBuilder({ page }).include('.ac-page').analyze();
  const axeIssues = axe.violations.map(violation => ({
    id: violation.id,
    help: violation.help,
    elements: violation.nodes.map(node => ({ target: node.target, summary: node.failureSummary })),
  }));
  expect(axeIssues, JSON.stringify(axeIssues)).toEqual([]);

  await page.locator('.actions .reset').focus();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: /Visualizar/ })).toBeFocused();
  const pdfDownload = page.waitForEvent('download');
  await page.getByRole('button', { name: /Baixar PDF/ }).click();
  const pdf = await pdfDownload;
  fs.mkdirSync(artifactDir, { recursive: true });
  const pdfPath = path.join(artifactDir, 'relatorio-curva-abc-compras-32-ui.pdf');
  await pdf.saveAs(pdfPath);
  expect(fs.readFileSync(pdfPath).subarray(0, 4).toString()).toBe('%PDF');

  for (const width of [320, 375, 390, 768, 1024, 1280, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    const fitsViewport = await page.locator('.ac-page').evaluate(element => element.scrollWidth <= element.clientWidth);
    expect(fitsViewport, `overflow em ${width}px`).toBe(true);
    if (width === 390 || width === 1440) {
      await page.screenshot({ path: path.join(artifactDir, `relatorio-curva-abc-compras-32-${width}.png`), fullPage: true });
    }
  }

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByRole('button', { name: /Resetar filtros/ }).click();
  await expect(table).toHaveCount(0);
  await expect(page.getByRole('radio', { name: 'Quantidade' })).toBeChecked();
  await expect(page.getByRole('checkbox', { name: /Analítico/ })).not.toBeChecked();

  await page.locator('.range input').nth(0).fill('2099-01-01');
  await page.locator('.range input').nth(1).fill('2099-01-02');
  const emptyResponse = page.waitForResponse(item => new URL(item.url()).pathname.endsWith(apiPath));
  await page.getByRole('button', { name: /Visualizar/ }).click();
  expect((await emptyResponse).status()).toBe(200);
  await expect(page.getByText('Nenhum item de compra encontrado no período selecionado.')).toBeVisible();
  const emptyAxe = await new AxeBuilder({ page }).include('.ac-page').analyze();
  expect(emptyAxe.violations.map(violation => violation.id), JSON.stringify(emptyAxe.violations)).toEqual([]);

  await page.route(/\/v1\/relatorios\/curva-abc-compras\?/, route => route.fulfill({
    status: 500,
    contentType: 'application/json',
    body: '{"status":500,"message":"erro de fixture"}',
  }));
  const errorResponse = page.waitForResponse(item => new URL(item.url()).pathname.endsWith(apiPath));
  await page.getByRole('button', { name: /Visualizar/ }).click();
  expect((await errorResponse).status()).toBe(500);
  await expect(page.locator('.ac-page .error')).toHaveText('erro de fixture');
  await page.unroute(/\/v1\/relatorios\/curva-abc-compras\?/);
});

test('REL-32 performance — API e renderização de 1.000 itens', {
  tag: ['@write', '@relatorios', '@performance', '@integration'],
}, async ({ page, apiURL }) => {
  test.setTimeout(90_000);
  await page.goto('/relatorios/curva-abc-compras', { waitUntil: 'domcontentloaded' });
  const inicio = dataRelativa(-31);
  const parametros: Params = {
    dataInicio: inicio,
    dataFim: today,
    dataReferencia: 'LANCAMENTO',
    classificacao: 'QUANTIDADE',
  };

  const consultaInicio = performance.now();
  const resultado = await json<Resultado>(await apiGet(page, apiURL, '', parametros));
  const consultaMs = Math.round(performance.now() - consultaInicio);
  expect(resultado.linhas.filter(linha => linha.produto.startsWith('QA32 PERF '))).toHaveLength(1000);
  expect(consultaMs, 'API deve responder em menos de 2 s com 1.000 itens').toBeLessThan(2000);

  await page.locator('.range input').nth(0).fill(inicio);
  await page.locator('.range input').nth(1).fill(today);
  const renderInicio = performance.now();
  const response = page.waitForResponse(item => new URL(item.url()).pathname.endsWith(apiPath));
  await page.getByRole('button', { name: /Visualizar/ }).click();
  expect((await response).status()).toBe(200);
  await expect(page.locator('.result tbody tr')).toHaveCount(1005);
  const renderMs = Math.round(performance.now() - renderInicio);
  expect(renderMs, 'consulta e renderização devem terminar em menos de 5 s').toBeLessThan(5000);

  fs.mkdirSync(artifactDir, { recursive: true });
  fs.writeFileSync(path.join(artifactDir, 'relatorio-curva-abc-compras-32-performance.json'), JSON.stringify({
    data: today,
    itens: 1000,
    consultaMs,
    renderizacaoMs: renderMs,
  }, null, 2));
});

test('REL-32 PDF — dados e cabeçalho', {
  tag: ['@write', '@relatorios', '@integration', '@pdf'],
}, async ({ page, apiURL }) => {
  test.setTimeout(60_000);
  await page.goto('/relatorios/curva-abc-compras', { waitUntil: 'domcontentloaded' });
  const options = await json<Opcoes>(await apiGet(page, apiURL, '/opcoes'));
  const params: Params = { ...hoje, analitico: true };
  const response = await apiGet(page, apiURL, '/pdf', params);
  expect(response.headers()['content-type']).toContain('application/pdf');
  fs.mkdirSync(artifactDir, { recursive: true });
  const pdfPath = path.join(artifactDir, 'relatorio-curva-abc-compras-32.pdf');
  fs.writeFileSync(pdfPath, await response.body());
  expect(fs.readFileSync(pdfPath).subarray(0, 4).toString()).toBe('%PDF');
  const text = execFileSync('pdftotext', ['-layout', pdfPath, '-'], { encoding: 'utf8' });
  fs.writeFileSync(path.join(artifactDir, 'relatorio-curva-abc-compras-32.txt'), text);
  expect(text.toLowerCase()).toContain('qa32 produto b');
  expect(text.toLowerCase()).toContain('qa32 produto c');
  expect(text.toLowerCase()).toContain('qa32 fornecedor b');
  expect(text).not.toContain('null');
  expect.soft(text).toContain('Curva ABC de compras');
  expect.soft(text).toContain(options.empresaNome);
  expect.soft(text).toContain(`Período: ${dataRelativa(0).split('-').reverse().join('/')} até ${dataRelativa(0).split('-').reverse().join('/')}`);
  expect.soft(text).toContain('Produtos: 3');
  expect(text).toContain('85');
  expect(text).toContain('95');
});

test('REL-32 PDF vazio — mensagem sem dados', {
  tag: ['@write', '@relatorios', '@integration', '@pdf'],
}, async ({ page, apiURL }) => {
  test.setTimeout(45_000);
  await page.goto('/relatorios/curva-abc-compras', { waitUntil: 'domcontentloaded' });
  const empty = await apiGet(page, apiURL, '/pdf', {
    dataInicio: '2099-01-01', dataFim: '2099-01-02', dataReferencia: 'LANCAMENTO', classificacao: 'QUANTIDADE',
  });
  expect(empty.status()).toBe(200);
  const emptyPath = path.join(artifactDir, 'relatorio-curva-abc-compras-32-vazio.pdf');
  fs.writeFileSync(emptyPath, await empty.body());
  const emptyText = execFileSync('pdftotext', ['-layout', emptyPath, '-'], { encoding: 'utf8' });
  fs.writeFileSync(path.join(artifactDir, 'relatorio-curva-abc-compras-32-vazio.txt'), emptyText);
  expect(emptyText).toContain('Nenhum item de compra encontrado');
  expect(emptyText).not.toContain('null');
});
