import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '../../../playwright/fixtures/index';

type Params = Record<string, string | string[] | number | boolean>;
type Linha = {
  id: number;
  fornecedor: string;
  compra: string;
  produto: string;
  quantidade: number;
  valorDevolvido: number;
  valorCreditado: number;
  dataLancamento: string;
};
type Resultado = { empresa: string; linhas: Linha[] };
type Opcoes = { empresaId: number; empresaNome: string };

const apiPath = '/v1/relatorios/compras-devolvidas';
const artifactDir = path.resolve(process.cwd(), 'playwright/artifacts');
const parametrosRecentes: Params = {
  dataInicio: dataRelativa(-3),
  dataFim: dataRelativa(0),
  dataReferencia: 'LANCAMENTO',
  situacoes: ['CREDITADO'],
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
  const texto = await response.text();
  expect(response.status(), texto).toBe(200);
  const envelope = JSON.parse(texto);
  return (envelope?.data ?? envelope) as T;
}

function dataRelativa(dias: number): string {
  const data = new Date();
  data.setUTCDate(data.getUTCDate() + dias);
  return data.toISOString().slice(0, 10);
}

function dataBrasileira(dias: number): string {
  const [ano, mes, dia] = dataRelativa(dias).split('-');
  return `${dia}/${mes}/${ano}`;
}

async function login(page: Page, email: string, senha: string): Promise<void> {
  await page.goto('/auth/login', { waitUntil: 'domcontentloaded' });
  await page.locator('#email').fill(email);
  await page.locator('#password').fill(senha);
  const resposta = page.waitForResponse(response => response.request().method() === 'POST'
    && new URL(response.url()).pathname.endsWith('/api/auth/login'));
  await page.getByRole('button', { name: /acessar/i }).click();
  expect((await resposta).status()).toBe(200);
  await page.waitForURL(url => !url.pathname.includes('/auth/login'));
}

test('REL-30 API — período, crédito agregado e isolamento A/B', {
  tag: ['@write', '@relatorios', '@integration', '@security'],
}, async ({ page, browser, apiURL }) => {
  test.setTimeout(90_000);
  await page.goto('/relatorios/compras-devolvidas', { waitUntil: 'domcontentloaded' });

  const opcoesA = await json<Opcoes>(await apiGet(page, apiURL, '/opcoes'));
  expect(opcoesA).toMatchObject({ empresaId: 1 });
  const resumo = await json<Resultado>(await apiGet(page, apiURL, '', parametrosRecentes));
  const resumoA = resumo.linhas.find(linha => linha.compra === '900030');
  expect(resumoA).toMatchObject({ quantidade: 3, valorDevolvido: 80, valorCreditado: 75 });
  expect(resumoA?.produto).toContain('2 item(ns)');
  expect(resumo.linhas.some(linha => linha.compra === '900033')).toBe(false);
  expect(resumo.linhas.some(linha => linha.compra === '900031')).toBe(false);

  const detalhado = await json<Resultado>(await apiGet(page, apiURL, '', {
    ...parametrosRecentes,
    detalharItens: true,
  }));
  const itensA = detalhado.linhas.filter(linha => linha.compra === '900030');
  expect(itensA).toHaveLength(2);
  expect(itensA.map(linha => linha.valorCreditado).reduce((total, valor) => total + valor, 0)).toBe(75);
  expect(itensA.filter(linha => linha.valorCreditado > 0)).toHaveLength(1);
  expect(itensA.some(linha => linha.produto.startsWith('=1+1'))).toBe(true);

  const hoje = dataRelativa(0);
  const devolucaoHoje = await json<Resultado>(await apiGet(page, apiURL, '', {
    ...parametrosRecentes,
    dataInicio: hoje,
    dataFim: hoje,
  }));
  expect(devolucaoHoje.linhas.filter(linha => linha.compra === '900030')).toHaveLength(1);
  const diaAnterior = dataRelativa(-2);
  const devolucaoAnterior = await json<Resultado>(await apiGet(page, apiURL, '', {
    ...parametrosRecentes,
    dataInicio: diaAnterior,
    dataFim: diaAnterior,
  }));
  expect(devolucaoAnterior.linhas.filter(linha => linha.compra === '900030')).toHaveLength(1);

  expect((await apiGet(page, apiURL, '', { ...parametrosRecentes, dataReferencia: 'EMISSAO' })).status()).toBe(400);
  expect((await apiGet(page, apiURL, '', { ...parametrosRecentes, situacoes: ['DESCONTADO'] })).status()).toBe(400);
  expect((await apiGet(page, apiURL, '', { ...parametrosRecentes, detalharCreditoUtilizado: true })).status()).toBe(400);
  expect((await apiGet(page, apiURL, '', { ...parametrosRecentes, detalharCreditoDisponivel: true })).status()).toBe(400);
  expect((await apiGet(page, apiURL, '', { ...parametrosRecentes, empresaIds: ['2'] })).status()).toBe(400);
  expect((await apiGet(page, apiURL, '', { ...parametrosRecentes, dataInicio: dataRelativa(1) })).status()).toBe(400);

  const contextoSemAutenticacao = await browser.newContext({
    baseURL: new URL(page.url()).origin,
    storageState: { cookies: [], origins: [] },
  });
  try {
    const naoAutenticada = await contextoSemAutenticacao.request.get(`${apiURL}${apiPath}/opcoes`);
    expect(naoAutenticada.status()).toBe(403);
  } finally {
    await contextoSemAutenticacao.close();
  }

  const contextoB = await browser.newContext({
    baseURL: new URL(page.url()).origin,
    locale: 'pt-BR',
    storageState: { cookies: [], origins: [] },
  });
  try {
    const paginaB = await contextoB.newPage();
    await login(
      paginaB,
      process.env.PLAYWRIGHT_DEV_EMPRESA_B_USER ?? '',
      process.env.PLAYWRIGHT_DEV_EMPRESA_B_PASSWORD ?? '',
    );
    const opcoesB = await json<Opcoes>(await apiGet(paginaB, apiURL, '/opcoes', {}, '2'));
    expect(opcoesB.empresaId).toBe(2);
    const resultadoB = await json<Resultado>(await apiGet(paginaB, apiURL, '', parametrosRecentes, '2'));
    expect(resultadoB.linhas.map(linha => linha.compra)).toContain('900031');
    expect(resultadoB.linhas.some(linha => linha.compra === '900030')).toBe(false);
  } finally {
    await contextoB.close();
  }
});

test('REL-30 UI — estados, CSV seguro, teclado, Axe e responsividade', {
  tag: ['@write', '@relatorios', '@integration', '@a11y', '@responsive'],
}, async ({ page, apiURL }) => {
  test.setTimeout(90_000);
  page.setDefaultTimeout(12_000);
  await page.goto('/relatorios/compras-devolvidas', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: 'Compras devolvidas' })).toBeVisible();
  await expect(page.getByRole('radio', { name: 'Emissão' })).toBeDisabled();
  await expect(page.getByRole('checkbox', { name: 'Valor descontado' })).toBeDisabled();
  await expect(page.getByRole('checkbox', { name: 'Detalhar crédito utilizado' })).toBeDisabled();
  await expect(page.getByRole('checkbox', { name: 'Detalhar crédito disponível' })).toBeDisabled();

  await page.getByRole('checkbox', { name: /Detalhar itens devolvidos/ }).check();
  await expect(page.getByRole('button', { name: /Exportar CSV/ })).toBeDisabled();
  const respostaConsulta = page.waitForResponse(response => new URL(response.url()).pathname.endsWith(apiPath));
  await page.getByRole('button', { name: /Visualizar/ }).click();
  expect((await respostaConsulta).status()).toBe(200);
  await expect(page.getByRole('region', { name: 'Resultado' })).toBeVisible();
  await expect(page.getByRole('cell', { name: '900030' })).toHaveCount(2);

  fs.mkdirSync(artifactDir, { recursive: true });
  const csvDownload = page.waitForEvent('download');
  await page.getByRole('button', { name: /Exportar CSV/ }).click();
  const csv = await csvDownload;
  const csvPath = path.join(artifactDir, 'relatorio-compras-devolvidas-30.csv');
  await csv.saveAs(csvPath);
  const csvConteudo = fs.readFileSync(csvPath, 'utf8');
  expect(csvConteudo.charCodeAt(0)).toBe(0xfeff);
  expect(csvConteudo).toContain("'=1+1 QA30 Peça A");
  expect(csvConteudo).toContain('R$');
  expect(csvConteudo).toContain('50,00');
  expect(csvConteudo).toContain('75,00');
  expect(csvConteudo).toContain('06/12/2026');
  expect(csvConteudo).not.toContain('QA30 Empresa B');

  const pdfDownload = page.waitForEvent('download');
  await page.getByRole('button', { name: /Baixar PDF/ }).click();
  const pdf = await pdfDownload;
  const pdfPath = path.join(artifactDir, 'relatorio-compras-devolvidas-30-ui.pdf');
  await pdf.saveAs(pdfPath);
  expect(fs.readFileSync(pdfPath).subarray(0, 4).toString()).toBe('%PDF');

  const axe = await new AxeBuilder({ page }).include('.cd-page').analyze();
  expect(axe.violations.map(violacao => `${violacao.id}: ${violacao.help}`)).toEqual([]);

  await page.locator('.actions button.reset').focus();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: /Visualizar/ })).toBeFocused();

  for (const largura of [320, 375, 390, 768, 1024, 1280, 1440, 1920]) {
    await page.setViewportSize({ width: largura, height: 900 });
    const semOverflowHorizontal = await page.locator('.cd-page').evaluate(element => element.scrollWidth <= element.clientWidth);
    expect(semOverflowHorizontal, `overflow em ${largura}px`).toBe(true);
    if (largura === 390 || largura === 1440) {
      await page.screenshot({ path: path.join(artifactDir, `relatorio-compras-devolvidas-30-${largura}.png`), fullPage: true });
    }
  }

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.locator('#cd-date-start').fill(dataRelativa(0));
  await expect(page.getByRole('region', { name: 'Resultado' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Exportar CSV/ })).toBeDisabled();

  await page.locator('#cd-date-end').fill(dataRelativa(-1));
  await expect(page.getByRole('button', { name: /Visualizar/ })).toBeDisabled();

  await page.locator('#cd-date-start').fill('2099-01-01');
  await page.locator('#cd-date-end').fill('2099-01-02');
  const respostaVazia = page.waitForResponse(response => new URL(response.url()).pathname.endsWith(apiPath));
  await page.getByRole('button', { name: /Visualizar/ }).click();
  expect((await respostaVazia).status()).toBe(200);
  await expect(page.getByText('Nenhuma devolução encontrada para o período.')).toBeVisible();

  await page.locator('#cd-date-start').fill(dataRelativa(0));
  await page.locator('#cd-date-end').fill(dataRelativa(0));
  await page.route(/\/v1\/relatorios\/compras-devolvidas\?/, route => route.fulfill({
    status: 500,
    contentType: 'application/json',
    body: '{"status":500,"message":"erro de fixture"}',
  }));
  const respostaErro = page.waitForResponse(response => new URL(response.url()).pathname.endsWith(apiPath));
  await page.getByRole('button', { name: /Visualizar/ }).click();
  expect((await respostaErro).status()).toBe(500);
  await expect(page.getByText('Falha ao consultar', { exact: true })).toBeVisible();
  await page.unroute(/\/v1\/relatorios\/compras-devolvidas\?/);
});

test('REL-30 PDF — conteúdo preenchido, formatação pt-BR e estado vazio', {
  tag: ['@write', '@relatorios', '@integration', '@pdf'],
}, async ({ page, apiURL }) => {
  test.setTimeout(60_000);
  await page.goto('/relatorios/compras-devolvidas', { waitUntil: 'domcontentloaded' });
  const opcoes = await json<Opcoes>(await apiGet(page, apiURL, '/opcoes'));
  const parametros: Params = { ...parametrosRecentes, detalharItens: true };

  const pdf = await apiGet(page, apiURL, '/pdf', parametros);
  expect(pdf.status()).toBe(200);
  expect(pdf.headers()['content-type']).toContain('application/pdf');
  fs.mkdirSync(artifactDir, { recursive: true });
  const pdfPath = path.join(artifactDir, 'relatorio-compras-devolvidas-30.pdf');
  fs.writeFileSync(pdfPath, await pdf.body());
  expect(fs.readFileSync(pdfPath).subarray(0, 4).toString()).toBe('%PDF');
  const textoPdf = execFileSync('pdftotext', ['-layout', pdfPath, '-'], { encoding: 'utf8' });
  fs.writeFileSync(path.join(artifactDir, 'relatorio-compras-devolvidas-30.txt'), textoPdf);

  // Header omissions are retained as a failing control; these checks do not abort the other PDF assertions.
  expect.soft(textoPdf).toContain('Relatório de compras devolvidas');
  expect.soft(textoPdf).toContain(opcoes.empresaNome);
  expect.soft(textoPdf).toContain('Linhas: 2');
  expect.soft(textoPdf).toContain(`${dataBrasileira(-3)} a ${dataBrasileira(0)}`);
  expect(textoPdf).toContain('QA30 Fornecedor A');
  expect(textoPdf).toContain('QA30 Peça A');
  expect(textoPdf).toContain('R$ 75,00');
  expect(textoPdf).toContain('R$ 50,00');

  const pdfVazio = await apiGet(page, apiURL, '/pdf', {
    dataInicio: '2099-01-01',
    dataFim: '2099-01-02',
    dataReferencia: 'LANCAMENTO',
    situacoes: ['CREDITADO'],
  });
  expect(pdfVazio.status()).toBe(200);
  const pdfVazioPath = path.join(artifactDir, 'relatorio-compras-devolvidas-30-vazio.pdf');
  fs.writeFileSync(pdfVazioPath, await pdfVazio.body());
  expect(fs.readFileSync(pdfVazioPath).subarray(0, 4).toString()).toBe('%PDF');
  const textoPdfVazio = execFileSync('pdftotext', ['-layout', pdfVazioPath, '-'], { encoding: 'utf8' });
  expect(textoPdfVazio).toContain('Nenhuma devolução encontrada');
});

test('REL-30 desempenho — 1.000 itens no mesmo pedido', {
  tag: ['@write', '@relatorios', '@performance', '@integration'],
}, async ({ page, apiURL }) => {
  test.setTimeout(90_000);
  await page.goto('/relatorios/compras-devolvidas', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: 'Compras devolvidas' })).toBeVisible();

  const diaDaMassa = dataRelativa(-60);
  const parametros: Params = {
    dataInicio: diaDaMassa,
    dataFim: diaDaMassa,
    dataReferencia: 'LANCAMENTO',
    situacoes: ['CREDITADO'],
    detalharItens: true,
  };
  const inicioConsulta = performance.now();
  const resultado = await json<Resultado>(await apiGet(page, apiURL, '', parametros));
  const consultaMs = Math.round(performance.now() - inicioConsulta);
  expect(resultado.linhas.filter(linha => linha.compra === '900032')).toHaveLength(1000);

  await page.locator('#cd-date-start').fill(diaDaMassa);
  await page.locator('#cd-date-end').fill(diaDaMassa);
  await page.getByRole('checkbox', { name: /Detalhar itens devolvidos/ }).check();
  const inicioRenderizacao = performance.now();
  const respostaConsulta = page.waitForResponse(response => new URL(response.url()).pathname.endsWith(apiPath));
  await page.getByRole('button', { name: /Visualizar/ }).click();
  expect((await respostaConsulta).status()).toBe(200);
  await expect(page.getByRole('cell', { name: '900032' })).toHaveCount(1000);
  const renderizacaoMs = Math.round(performance.now() - inicioRenderizacao);

  const inicioPdf = performance.now();
  const pdf = await apiGet(page, apiURL, '/pdf', parametros);
  expect(pdf.status()).toBe(200);
  expect(pdf.headers()['content-type']).toContain('application/pdf');
  const pdfBody = await pdf.body();
  expect(pdfBody.subarray(0, 4).toString()).toBe('%PDF');
  const duracaoPdf = Math.round(performance.now() - inicioPdf);
  expect(consultaMs, 'consulta deve responder em menos de 2 s com 1.000 itens').toBeLessThan(2000);
  expect(renderizacaoMs, 'consulta e renderização devem terminar em menos de 5 s com 1.000 itens')
    .toBeLessThan(5000);
  expect(duracaoPdf, 'PDF deve ser gerado em menos de 5 s com 1.000 itens').toBeLessThan(5000);

  fs.mkdirSync(artifactDir, { recursive: true });
  fs.writeFileSync(path.join(artifactDir, 'relatorio-compras-devolvidas-30-performance.json'), JSON.stringify({
    data: new Date().toISOString().slice(0, 10),
    itens: 1000,
    consultaMs,
    renderizacaoMs,
    pdfMs: duracaoPdf,
  }, null, 2) + '\n');

});
