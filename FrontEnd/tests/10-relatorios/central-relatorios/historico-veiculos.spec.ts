import { expect, test, type Page } from '../../../playwright/fixtures/index';
import AxeBuilder from '@axe-core/playwright';
import fs from 'node:fs';
import path from 'node:path';

type Linha = {
  numeroOS: string;
  placa: string;
  marca: string;
  modelo: string;
  cliente: string;
  statusOS: string;
  tipo: string | null;
  descricao: string | null;
  quantidade: number | null;
  valorUnitario: number | null;
  desconto: number | null;
  valorFinal: number | null;
  comissionado: string | null;
};
type Resultado = { empresa: string; linhas: Linha[] };

async function visualizar(page: Page): Promise<{ resultado: Resultado; url: URL }> {
  const respostaPendente = page.waitForResponse(resposta =>
    new URL(resposta.url()).pathname.endsWith('/v1/relatorios/historico-veiculos')
    && resposta.request().method() === 'GET');
  await page.getByRole('button', { name: /Visualizar/ }).click();
  const resposta = await respostaPendente;
  expect(resposta.status()).toBe(200);
  const envelope = await resposta.json();
  return { resultado: (envelope?.data ?? envelope) as Resultado, url: new URL(resposta.url()) };
}

async function salvarPdf(page: Page, destino: string): Promise<void> {
  const downloadPendente = page.waitForEvent('download');
  await page.getByRole('button', { name: /Baixar PDF/ }).click();
  await (await downloadPendente).saveAs(destino);
}

test('Relatório Histórico de Veículos - regras, opções, PDF e isolamento por empresa', {
  tag: ['@regression', '@relatorios', '@integration', '@security', '@multiempresa'],
}, async ({ page, browser, request, apiURL }) => {
  test.setTimeout(150_000);
  page.setDefaultTimeout(12_000);
  const artifacts = path.resolve(process.cwd(), 'playwright/artifacts');
  fs.mkdirSync(artifacts, { recursive: true });

  const api = apiURL.replace(/\/$/, '');
  const anonima = await request.get(`${api}/v1/relatorios/historico-veiculos`);
  expect([401, 403]).toContain(anonima.status());

  await page.goto('/relatorios/historico-veiculos-relatorio', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: 'Histórico de veículos', exact: true })).toBeVisible();
  const menu = page.getByRole('dialog', { name: 'Relatórios' });
  await expect(menu.locator('.report-category').filter({ hasText: 'Clientes' })).toHaveClass(/expanded/);
  await expect(menu.locator('.report-nav-item').filter({ hasText: /^Histórico de veículos$/ })).toHaveClass(/active/);
  const acessibilidadeInicial = await new AxeBuilder({ page }).include('.historico-page').analyze();
  expect(acessibilidadeInicial.violations, JSON.stringify(acessibilidadeInicial.violations, null, 2)).toEqual([]);

  const pdfButton = page.getByRole('button', { name: /Baixar PDF/ });
  await expect(pdfButton).toBeDisabled();
  const padrao = await visualizar(page);
  expect(padrao.url.searchParams.get('soAutorizadas')).toBe('false');
  expect(padrao.url.searchParams.get('mostrarComissionado')).toBe('false');
  expect(padrao.url.searchParams.get('mostrarValores')).toBe('false');
  const marcadoresPadrao = padrao.resultado.linhas.filter(linha => linha.numeroOS.startsWith('Q17OS_'));
  expect(marcadoresPadrao.map(linha => linha.numeroOS)).toContain('Q17OS_CLOSE');
  expect(marcadoresPadrao.map(linha => linha.numeroOS)).toContain('Q17OS_NO_ITEM');
  expect(marcadoresPadrao.map(linha => linha.numeroOS)).toContain('Q17OS_AUTH');
  expect(marcadoresPadrao.map(linha => linha.numeroOS)).not.toContain('Q17OS_OPEN');
  expect(marcadoresPadrao.map(linha => linha.numeroOS)).not.toContain('Q17OS_CANCEL');
  const servicoSemOpcoes = marcadoresPadrao.find(linha => linha.descricao === 'QA17_SERVICO_COM_COMISSAO');
  expect(servicoSemOpcoes).toMatchObject({
    valorUnitario: null,
    desconto: null,
    valorFinal: null,
    comissionado: null,
  });
  expect(marcadoresPadrao.find(linha => linha.numeroOS === 'Q17OS_NO_ITEM')).toMatchObject({
    tipo: null,
    descricao: null,
    quantidade: null,
  });
  const linhaSemItens = page.getByRole('row').filter({ hasText: 'Q17OS_NO_ITEM' });
  await expect(linhaSemItens).toContainText('Sem itens cadastrados');

  await page.getByLabel('Exibir produtivo comissionado').check();
  await expect(page.getByRole('heading', { name: 'Resultado', exact: true })).toHaveCount(0);
  await expect(pdfButton).toBeDisabled();
  await page.getByLabel('Exibir valores').check();
  const completa = await visualizar(page);
  expect(completa.url.searchParams.get('mostrarComissionado')).toBe('true');
  expect(completa.url.searchParams.get('mostrarValores')).toBe('true');
  const marcadoresComOpcoes = completa.resultado.linhas.filter(linha => linha.numeroOS.startsWith('Q17OS_'));
  const servicoComOpcoes = marcadoresComOpcoes.find(linha => linha.descricao === 'QA17_SERVICO_COM_COMISSAO');
  expect(servicoComOpcoes).toMatchObject({
    valorUnitario: 100,
    desconto: 5,
    valorFinal: 95,
    comissionado: 'QA17_PRODUTIVO_A',
  });
  expect(marcadoresComOpcoes.find(linha => linha.descricao === 'QA17_PRODUTO_A')).toMatchObject({
    valorUnitario: 50,
    desconto: 0,
    valorFinal: 50,
    comissionado: null,
  });
  expect(marcadoresComOpcoes.find(linha => linha.descricao === 'QA17_SERVICO_AUTORIZADO')?.comissionado).toBeNull();
  await expect(page.getByRole('columnheader', { name: 'Produtivo' })).toBeVisible();
  await expect(page.getByRole('columnheader', { name: 'Unitário' })).toBeVisible();
  await expect(page.getByText('QA17_PRODUTIVO_A')).toBeVisible();
  const tabela = page.getByRole('region', { name: 'Tabela do histórico de veículos' });
  await tabela.focus();
  await expect(tabela).toBeFocused();
  const acessibilidadeResultado = await new AxeBuilder({ page }).include('.historico-page').analyze();
  expect(acessibilidadeResultado.violations, JSON.stringify(acessibilidadeResultado.violations, null, 2)).toEqual([]);
  await page.screenshot({ path: path.join(artifacts, 'relatorio-historico-veiculos-17.png'), fullPage: true });

  const pdfA = path.join(artifacts, 'relatorio-historico-veiculos-17.pdf');
  await salvarPdf(page, pdfA);
  const pdfBytesA = fs.readFileSync(pdfA);
  expect(pdfBytesA.subarray(0, 5).toString('ascii')).toBe('%PDF-');
  expect(pdfBytesA.byteLength).toBeGreaterThan(1000);

  await page.getByLabel('Somente O.S. autorizadas').check();
  await expect(pdfButton).toBeDisabled();
  const autorizadas = await visualizar(page);
  expect(autorizadas.url.searchParams.get('soAutorizadas')).toBe('true');
  const marcadoresAutorizadas = autorizadas.resultado.linhas.filter(linha => linha.numeroOS.startsWith('Q17OS_'));
  expect(marcadoresAutorizadas.map(linha => linha.numeroOS)).toContain('Q17OS_AUTH');
  expect(marcadoresAutorizadas.map(linha => linha.numeroOS)).not.toContain('Q17OS_CLOSE');
  expect(marcadoresAutorizadas.map(linha => linha.numeroOS)).not.toContain('Q17OS_OPEN');
  expect(marcadoresAutorizadas.map(linha => linha.numeroOS)).not.toContain('Q17OS_CANCEL');

  await page.setViewportSize({ width: 390, height: 844 });
  const tabelaRolavel = await page.locator('.table-wrap').evaluate(element => element.scrollWidth > element.clientWidth);
  expect(tabelaRolavel).toBe(true);
  await page.screenshot({ path: path.join(artifacts, 'relatorio-historico-veiculos-17-mobile.png'), fullPage: true });
  for (const largura of [320, 375, 390, 768, 1024, 1280, 1440, 1920]) {
    await page.setViewportSize({ width: largura, height: 844 });
    const larguraDocumento = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(larguraDocumento, `a página não deve transbordar em ${largura}px`).toBeLessThanOrEqual(largura);
  }

  const userB = process.env.PLAYWRIGHT_DEV_EMPRESA_B_USER;
  const passwordB = process.env.PLAYWRIGHT_DEV_EMPRESA_B_PASSWORD;
  expect(userB).toBeTruthy();
  expect(passwordB).toBeTruthy();
  const contextB = await browser.newContext({ baseURL: new URL(page.url()).origin });
  let marcadoresEmpresaA = marcadoresPadrao.length;
  let marcadoresEmpresaB = 0;
  try {
    const pageB = await contextB.newPage();
    await pageB.goto('/auth/login', { waitUntil: 'domcontentloaded' });
    await pageB.locator('#email').fill(userB!);
    await pageB.locator('#password').fill(passwordB!);
    const loginPendente = pageB.waitForResponse(resposta =>
      resposta.request().method() === 'POST'
      && new URL(resposta.url()).pathname.endsWith('/api/auth/login'));
    await pageB.getByRole('button', { name: /acessar/i }).click();
    expect((await loginPendente).status()).toBe(200);
    await pageB.waitForURL(url => !url.pathname.includes('/auth/login'), { timeout: 30_000 });
    await pageB.goto('/relatorios/historico-veiculos-relatorio', { waitUntil: 'domcontentloaded' });

    const resultadoB = await visualizar(pageB);
    const marcadoresB = resultadoB.resultado.linhas.filter(linha => linha.numeroOS.startsWith('Q17OS_'));
    marcadoresEmpresaB = marcadoresB.length;
    expect(marcadoresB.map(linha => linha.numeroOS)).toContain('Q17OS_B');
    expect(marcadoresB.map(linha => linha.numeroOS)).not.toContain('Q17OS_CLOSE');
    expect(marcadoresB.map(linha => linha.numeroOS)).not.toContain('Q17OS_AUTH');
    expect(marcadoresB.map(linha => linha.numeroOS)).not.toContain('Q17OS_OPEN');
    expect(marcadoresB.map(linha => linha.numeroOS)).not.toContain('Q17OS_CANCEL');

    const pdfB = path.join(artifacts, 'relatorio-historico-veiculos-17-empresa-b.pdf');
    await salvarPdf(pageB, pdfB);
    expect(fs.readFileSync(pdfB).subarray(0, 5).toString('ascii')).toBe('%PDF-');
  } finally {
    await contextB.close();
  }

  fs.writeFileSync(path.join(artifacts, 'relatorio-historico-veiculos-17-counts.json'), JSON.stringify({
    empresaAMarcadores: marcadoresEmpresaA,
    empresaBMarcadores: marcadoresEmpresaB,
  }));
});

test('Relatório Histórico de Veículos - apresenta estado vazio', {
  tag: ['@relatorios', '@ui'],
}, async ({ page }) => {
  await page.route(url => new URL(url).pathname === '/api/v1/relatorios/historico-veiculos', route => route.fulfill({
    status: 200,
    json: { data: { empresa: 'NERITECH QA 01', linhas: [] } },
  }));
  await page.goto('/relatorios/historico-veiculos-relatorio', { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: /Visualizar/ }).click();
  await expect(page.getByRole('heading', { name: 'Resultado', exact: true })).toBeVisible();
  await expect(page.getByText('Nenhuma O.S. fechada ou autorizada encontrada.')).toBeVisible();
});

test('Relatório Histórico de Veículos - apresenta erro de consulta', {
  tag: ['@relatorios', '@ui'],
}, async ({ page }) => {
  await page.route(url => new URL(url).pathname === '/api/v1/relatorios/historico-veiculos', route => route.fulfill({
    status: 503,
    json: { message: 'Falha controlada de consulta.' },
  }));
  await page.goto('/relatorios/historico-veiculos-relatorio', { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: /Visualizar/ }).click();
  await expect(page.locator('.historico-page [role="alert"]')).toContainText('Falha controlada de consulta.');
});
