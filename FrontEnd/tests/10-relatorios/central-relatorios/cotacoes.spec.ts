import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '../../../playwright/fixtures/index';

type Params = Record<string, string | string[] | number | boolean>;
type Linha = {
  cotacaoId: number;
  dataCriacao: string;
  situacao: string;
  itemId: number | null;
  tipoItem: string;
  descricao: string;
  quantidade: number;
  ordemServico: string;
  placa: string;
  fornecedor: string;
  grupo: string;
};
type Resultado = { empresa: string; modelo: string; linhas: Linha[] };
type Opcao = { id: number; nome: string };
type Opcoes = {
  empresaId: number;
  empresaNome: string;
  empresas: Opcao[];
  fornecedores: Opcao[];
  veiculos: Opcao[];
  situacoesPersistidas: string[];
};

const apiPath = '/v1/relatorios/cotacoes';
const artifactDir = path.resolve(process.cwd(), 'playwright/artifacts');
const situacoes = ['CONFIGURANDO', 'ENVIADA', 'FINALIZADA', 'CANCELADA'];
const parametrosHoje: Params = {
  dataInicio: dataRelativa(0),
  dataFim: dataRelativa(0),
  situacoes,
  modelo: 'ITENS_POR_FORNECEDOR',
};

test.use({ video: 'off' });

async function token(page: Page): Promise<string> {
  return page.evaluate(() => {
    const sessao = JSON.parse(localStorage.getItem('ng-matero-token') ?? 'null');
    return String(sessao?.access_token ?? '');
  });
}

async function apiGet(
  page: Page,
  apiURL: string,
  suffix = '',
  params: Params = {},
  tenant = '1',
) {
  const consulta = new URLSearchParams();
  for (const [chave, valor] of Object.entries(params)) {
    for (const item of Array.isArray(valor) ? valor : [valor]) consulta.append(chave, String(item));
  }
  const query = consulta.toString();
  return page.request.get(`${apiURL.replace(/\/$/, '')}${apiPath}${suffix}${query ? `?${query}` : ''}`, {
    headers: { Authorization: `Bearer ${await token(page)}`, 'X-Tenant-Id': tenant },
  });
}

async function json<T>(response: { status(): number; text(): Promise<string> }): Promise<T> {
  const body = await response.text();
  expect(response.status(), body).toBe(200);
  const envelope = JSON.parse(body);
  return (envelope?.data ?? envelope) as T;
}

function dataRelativa(dias: number): string {
  const data = new Date();
  data.setUTCDate(data.getUTCDate() + dias);
  return data.toISOString().slice(0, 10);
}

function dataBrasileira(dataIso: string): string {
  return dataIso.split('-').reverse().join('/');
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

test('REL-31 API — período, modelos, situações, filtros e tenant A/B', {
  tag: ['@write', '@relatorios', '@integration', '@security'],
}, async ({ page, browser, apiURL }) => {
  test.setTimeout(90_000);
  await page.goto('/relatorios/cotacoes', { waitUntil: 'domcontentloaded' });

  const opcoesA = await json<Opcoes>(await apiGet(page, apiURL, '/opcoes'));
  expect(opcoesA).toMatchObject({ empresaId: 1 });
  expect(opcoesA.situacoesPersistidas).toEqual(situacoes);
  const fornecedorA = opcoesA.fornecedores.find(opcao => opcao.nome === 'QA31 Fornecedor A');
  expect(fornecedorA).toBeDefined();

  const resumo = await json<Resultado>(await apiGet(page, apiURL, '', parametrosHoje));
  expect(resumo.empresa).toBe(opcoesA.empresaNome);
  expect(resumo.linhas).toHaveLength(1005);
  const itemComOs = resumo.linhas.find(linha => linha.descricao === '=1+1 QA31 item com O.S.');
  const itemSemVinculo = resumo.linhas.find(linha => linha.descricao === 'QA31 item sem vínculo');
  expect(itemComOs).toMatchObject({ situacao: 'CONFIGURANDO', fornecedor: 'QA31 Fornecedor A' });
  expect(itemComOs?.ordemServico).not.toBe('');
  expect(itemComOs?.placa).not.toBe('');
  expect(itemSemVinculo?.grupo).toBe('Sem fornecedor atribuído');

  for (const modelo of ['FORNECEDORES_POR_ITEM', 'VEICULO_POR_COTACAO', 'OS_POR_COTACAO']) {
    const resultadoModelo = await json<Resultado>(await apiGet(page, apiURL, '', {
      ...parametrosHoje,
      modelo,
    }));
    const linha = resultadoModelo.linhas.find(item => item.cotacaoId === itemComOs?.cotacaoId
      && item.itemId === itemComOs.itemId);
    expect(linha).toBeDefined();
    expect(resultadoModelo.modelo).toBe(modelo);
    if (modelo === 'FORNECEDORES_POR_ITEM') expect(linha?.grupo).toBe(itemComOs?.descricao);
    if (modelo === 'VEICULO_POR_COTACAO') expect(linha?.grupo).toBe(itemComOs?.placa);
    if (modelo === 'OS_POR_COTACAO') expect(linha?.grupo).toBe(itemComOs?.ordemServico);
  }

  const enviada = await json<Resultado>(await apiGet(page, apiURL, '', {
    ...parametrosHoje,
    situacoes: ['ENVIADA'],
  }));
  expect(enviada.linhas).toHaveLength(1);
  expect(enviada.linhas[0].descricao).toBe('QA31 situação ENVIADA');

  const porFornecedor = await json<Resultado>(await apiGet(page, apiURL, '', {
    ...parametrosHoje,
    fornecedorIds: [fornecedorA!.id],
  }));
  expect(porFornecedor.linhas).toHaveLength(1);
  expect(porFornecedor.linhas[0].descricao).toBe(itemComOs?.descricao);

  const veiculoA = opcoesA.veiculos.find(opcao => opcao.nome === itemComOs?.placa);
  expect(veiculoA).toBeDefined();
  const porVeiculo = await json<Resultado>(await apiGet(page, apiURL, '', {
    ...parametrosHoje,
    veiculoIds: [veiculoA!.id],
  }));
  expect(porVeiculo.linhas).toHaveLength(1);
  expect(porVeiculo.linhas[0].descricao).toBe(itemComOs?.descricao);

  const finalizadas = await json<Resultado>(await apiGet(page, apiURL, '', {
    ...parametrosHoje,
    situacoes: ['FINALIZADA'],
  }));
  expect(finalizadas.linhas.filter(linha => linha.descricao.startsWith('QA31 PERF '))).toHaveLength(1000);
  expect(finalizadas.linhas.some(linha => linha.descricao === 'QA31 situação FINALIZADA')).toBe(true);

  expect((await apiGet(page, apiURL, '', { ...parametrosHoje, situacoes: ['AGUARDANDO_OFERTAS'] })).status()).toBe(400);
  expect((await apiGet(page, apiURL, '', { ...parametrosHoje, modelo: 'MODELO_INVALIDO' })).status()).toBe(400);
  expect((await apiGet(page, apiURL, '', { ...parametrosHoje, ordenarMenorPreco: true })).status()).toBe(400);
  expect((await apiGet(page, apiURL, '', { ...parametrosHoje, empresaIds: ['2'] })).status()).toBe(400);
  expect((await apiGet(page, apiURL, '', {
    ...parametrosHoje,
    dataInicio: dataRelativa(1),
    dataFim: dataRelativa(0),
  })).status()).toBe(400);

  const contextB = await browser.newContext({
    baseURL: new URL(page.url()).origin,
    storageState: { cookies: [], origins: [] },
  });
  try {
    const pageB = await contextB.newPage();
    await login(
      pageB,
      process.env.PLAYWRIGHT_DEV_EMPRESA_B_USER ?? '',
      process.env.PLAYWRIGHT_DEV_EMPRESA_B_PASSWORD ?? '',
    );
    const opcoesB = await json<Opcoes>(await apiGet(pageB, apiURL, '/opcoes', {}, '2'));
    expect(opcoesB.empresaId).toBe(2);
    expect(opcoesB.fornecedores.some(opcao => opcao.nome === 'QA31 Fornecedor A')).toBe(false);
    const resultadoB = await json<Resultado>(await apiGet(pageB, apiURL, '', parametrosHoje, '2'));
    expect(resultadoB.linhas).toHaveLength(1);
    expect(resultadoB.linhas[0].descricao).toBe('QA31 item empresa B');
    expect(resultadoB.linhas.some(linha => linha.cotacaoId === itemComOs?.cotacaoId)).toBe(false);
  } finally {
    await contextB.close();
  }

  const unauthenticatedContext = await browser.newContext({
    baseURL: new URL(page.url()).origin,
    storageState: { cookies: [], origins: [] },
  });
  try {
    const response = await unauthenticatedContext.request.get(`${apiURL}${apiPath}/opcoes`);
    expect(response.status()).toBe(403);
  } finally {
    await unauthenticatedContext.close();
  }
});

test('REL-31 UI — opções, invalidação, CSV seguro, Axe, teclado e responsividade', {
  tag: ['@write', '@relatorios', '@integration', '@a11y', '@responsive'],
}, async ({ page, apiURL }) => {
  test.setTimeout(90_000);
  page.setDefaultTimeout(12_000);
  await page.goto('/relatorios/cotacoes', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: 'Cotação' })).toBeVisible();
  await expect(page.locator('#ct-suppliers option')).not.toHaveCount(0);
  await expect(page.getByRole('radio', { name: /Itens por fornecedor/ })).toBeChecked();
  await expect(page.getByRole('checkbox', { name: /Ordenar por menor preço/ })).toBeDisabled();

  const response = page.waitForResponse(item => new URL(item.url()).pathname.endsWith(apiPath));
  await page.getByRole('button', { name: /Visualizar/ }).click();
  const consultaInicial = await response;
  expect(consultaInicial.url()).not.toContain('undefined');
  expect(consultaInicial.status()).toBe(200);
  const result = page.getByRole('region', { name: 'Resultado' });
  await expect(result).toBeVisible();
  await expect(page.getByRole('cell', { name: '=1+1 QA31 item com O.S.' })).toBeVisible();

  fs.mkdirSync(artifactDir, { recursive: true });
  const csvDownload = page.waitForEvent('download');
  await page.getByRole('button', { name: /Exportar CSV/ }).click();
  const csvFile = await csvDownload;
  const csvPath = path.join(artifactDir, 'relatorio-cotacoes-31.csv');
  await csvFile.saveAs(csvPath);
  const csv = fs.readFileSync(csvPath, 'utf8');
  expect(csv.charCodeAt(0)).toBe(0xfeff);
  expect(csv).toContain("'=1+1 QA31 item com O.S.");
  expect(csv).toContain(dataBrasileira(dataRelativa(0)));
  expect(csv).not.toContain('QA31 item empresa B');

  const pdfDownload = page.waitForEvent('download');
  await page.getByRole('button', { name: /Baixar PDF/ }).click();
  const pdfFile = await pdfDownload;
  const pdfPath = path.join(artifactDir, 'relatorio-cotacoes-31-ui.pdf');
  await pdfFile.saveAs(pdfPath);
  expect(fs.readFileSync(pdfPath).subarray(0, 4).toString()).toBe('%PDF');

  const axe = await new AxeBuilder({ page }).include('.ct-page').analyze();
  const axeIssues = axe.violations.map(violacao => ({
    id: violacao.id,
    help: violacao.help,
    elements: violacao.nodes.map(node => ({ target: node.target, summary: node.failureSummary })),
  }));
  expect(axeIssues, JSON.stringify(axeIssues)).toEqual([]);

  await page.locator('.actions .reset').focus();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: /Visualizar/ })).toBeFocused();

  await page.getByRole('radio', { name: /Fornecedores por item/ }).check();
  await expect(result).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Exportar CSV/ })).toBeDisabled();

  for (const width of [320, 375, 390, 768, 1024, 1280, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    const fitsViewport = await page.locator('.ct-page').evaluate(element => element.scrollWidth <= element.clientWidth);
    expect(fitsViewport, `overflow em ${width}px`).toBe(true);
    if (width === 390 || width === 1440) {
      await page.screenshot({ path: path.join(artifactDir, `relatorio-cotacoes-31-${width}.png`), fullPage: true });
    }
  }

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.locator('#ct-date-start').fill(dataRelativa(0));
  await page.locator('#ct-date-end').fill(dataRelativa(-1));
  await expect(page.getByRole('button', { name: /Visualizar/ })).toBeDisabled();

  await page.locator('#ct-date-start').fill('2099-01-01');
  await page.locator('#ct-date-end').fill('2099-01-02');
  const emptyResponse = page.waitForResponse(item => new URL(item.url()).pathname.endsWith(apiPath));
  await page.getByRole('button', { name: /Visualizar/ }).click();
  expect((await emptyResponse).status()).toBe(200);
  await expect(page.getByText('Nenhuma cotação corresponde aos filtros.')).toBeVisible();

  await page.locator('#ct-date-start').fill(dataRelativa(0));
  await page.locator('#ct-date-end').fill(dataRelativa(0));
  const successResponse = page.waitForResponse(item => new URL(item.url()).pathname.endsWith(apiPath));
  await page.getByRole('button', { name: /Visualizar/ }).click();
  expect((await successResponse).status()).toBe(200);
  await expect(result).toBeVisible();

  await page.route(/\/v1\/relatorios\/cotacoes\?/, route => route.fulfill({
    status: 500,
    contentType: 'application/json',
    body: '{"status":500,"message":"erro de fixture"}',
  }));
  const errorResponse = page.waitForResponse(item => new URL(item.url()).pathname.endsWith(apiPath));
  await page.getByRole('button', { name: /Visualizar/ }).click();
  expect((await errorResponse).status()).toBe(500);
  await expect(result).toHaveCount(0);
  await expect(page.getByText('Falha ao consultar', { exact: true })).toBeVisible();
  await page.unroute(/\/v1\/relatorios\/cotacoes\?/);

  await page.getByRole('button', { name: /Resetar filtros/ }).click();
  await expect(page.locator('#ct-date-start')).toHaveValue(`${dataRelativa(0).slice(0, 7)}-01`);
  await expect(page.locator('#ct-date-end')).toHaveValue(dataRelativa(0));
  await expect(page.getByRole('radio', { name: /Itens por fornecedor/ })).toBeChecked();
  await expect(page.getByRole('button', { name: /Exportar CSV/ })).toBeDisabled();
});

test('REL-31 PDF — cabeçalho, conteúdo, período e estado vazio', {
  tag: ['@write', '@relatorios', '@integration', '@pdf'],
}, async ({ page, apiURL }) => {
  test.setTimeout(60_000);
  await page.goto('/relatorios/cotacoes', { waitUntil: 'domcontentloaded' });
  const options = await json<Opcoes>(await apiGet(page, apiURL, '/opcoes'));
  const params: Params = { ...parametrosHoje, situacoes: ['CONFIGURANDO'] };
  const response = await apiGet(page, apiURL, '/pdf', params);
  expect(response.headers()['content-type']).toContain('application/pdf');
  fs.mkdirSync(artifactDir, { recursive: true });
  const pdfPath = path.join(artifactDir, 'relatorio-cotacoes-31.pdf');
  fs.writeFileSync(pdfPath, await response.body());
  expect(fs.readFileSync(pdfPath).subarray(0, 4).toString()).toBe('%PDF');
  const text = execFileSync('pdftotext', ['-layout', pdfPath, '-'], { encoding: 'utf8' });
  fs.writeFileSync(path.join(artifactDir, 'relatorio-cotacoes-31.txt'), text);
  expect(text).toContain('Relatório de cotações');
  expect(text).toContain(options.empresaNome);
  expect(text).toContain('Linhas: 2');
  expect(text).toContain(`Período: ${dataBrasileira(dataRelativa(0))} a ${dataBrasileira(dataRelativa(0))}`);
  expect(text).toContain(dataBrasileira(dataRelativa(0)));
  expect(text).toContain('QA31 Fornecedor A');
  expect(text).toContain('QA31 item sem vínculo');

  const emptyResponse = await apiGet(page, apiURL, '/pdf', {
    dataInicio: '2099-01-01',
    dataFim: '2099-01-02',
    situacoes: ['CONFIGURANDO'],
  });
  expect(emptyResponse.status()).toBe(200);
  const emptyPath = path.join(artifactDir, 'relatorio-cotacoes-31-vazio.pdf');
  fs.writeFileSync(emptyPath, await emptyResponse.body());
  const emptyText = execFileSync('pdftotext', ['-layout', emptyPath, '-'], { encoding: 'utf8' });
  expect(emptyText).toContain('Nenhuma cotação encontrada');
  expect(emptyText).not.toContain('null');
});

test('REL-31 performance — consulta e renderização de 1.000 itens', {
  tag: ['@write', '@relatorios', '@performance', '@integration'],
}, async ({ page, apiURL }) => {
  test.setTimeout(90_000);
  await page.goto('/relatorios/cotacoes', { waitUntil: 'domcontentloaded' });

  const params: Params = { ...parametrosHoje, situacoes: ['FINALIZADA'], detalharItens: true };
  const queryStart = performance.now();
  const result = await json<Resultado>(await apiGet(page, apiURL, '', params));
  const queryMs = Math.round(performance.now() - queryStart);
  expect(result.linhas.filter(linha => linha.descricao.startsWith('QA31 PERF '))).toHaveLength(1000);
  const performanceQuote = result.linhas.find(linha => linha.descricao === 'QA31 PERF 1')?.cotacaoId;
  expect(performanceQuote).toBeDefined();

  await page.getByRole('checkbox', { name: 'CONFIGURANDO' }).uncheck();
  await page.getByRole('checkbox', { name: 'FINALIZADA' }).check();
  const renderStart = performance.now();
  const response = page.waitForResponse(item => new URL(item.url()).pathname.endsWith(apiPath));
  await page.getByRole('button', { name: /Visualizar/ }).click();
  expect((await response).status()).toBe(200);
  await expect(page.getByRole('row').filter({ hasText: /QA31 PERF \d+/ })).toHaveCount(1000);
  const renderMs = Math.round(performance.now() - renderStart);

  expect(queryMs, 'API deve responder em menos de 2 s com 1.000 linhas').toBeLessThan(2000);
  expect(renderMs, 'consulta e renderização devem terminar em menos de 5 s').toBeLessThan(5000);
  fs.mkdirSync(artifactDir, { recursive: true });
  fs.writeFileSync(path.join(artifactDir, 'relatorio-cotacoes-31-performance.json'), JSON.stringify({
    data: new Date().toISOString().slice(0, 10),
    itens: 1000,
    consultaMs: queryMs,
    renderizacaoMs: renderMs,
  }, null, 2) + '\n');
});
