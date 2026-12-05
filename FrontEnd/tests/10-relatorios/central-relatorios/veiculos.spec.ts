import { expect, test, type Page } from '../../../playwright/fixtures/index';
import AxeBuilder from '@axe-core/playwright';
import fs from 'node:fs';
import path from 'node:path';

type Linha = {
  placa: string;
  marca: string;
  modelo: string;
  anoFabricacao: number | null;
  anoModelo: number | null;
  cliente: string;
  situacao: string;
};
type Resultado = { empresa: string; linhas: Linha[] };

async function visualizar(page: Page): Promise<Resultado> {
  const pendente = page.waitForResponse(resposta =>
    new URL(resposta.url()).pathname.endsWith('/v1/relatorios/veiculos')
    && resposta.request().method() === 'GET');
  await page.getByRole('button', { name: /Visualizar/ }).click();
  const resposta = await pendente;
  expect(resposta.status()).toBe(200);
  const envelope = await resposta.json();
  return (envelope?.data ?? envelope) as Resultado;
}

async function salvarDownload(page: Page, rotulo: RegExp, destino: string): Promise<void> {
  const pendente = page.waitForEvent('download');
  await page.getByRole('button', { name: rotulo }).click();
  await (await pendente).saveAs(destino);
}

test('Relatório Veículos - lista completa, exports e isolamento por empresa', {
  tag: ['@regression', '@relatorios', '@integration', '@security', '@multiempresa'],
}, async ({ page, browser, request, apiURL }) => {
  test.setTimeout(120_000);
  page.setDefaultTimeout(12_000);
  const artifacts = path.resolve(process.cwd(), 'playwright/artifacts');
  fs.mkdirSync(artifacts, { recursive: true });

  const anonymous = await request.get(`${apiURL.replace(/\/$/, '')}/v1/relatorios/veiculos`);
  expect([401, 403]).toContain(anonymous.status());

  await page.goto('/relatorios/relatorio-veiculos', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: 'Veículos', exact: true })).toBeVisible();
  const reportDialog = page.getByRole('dialog', { name: 'Relatórios' });
  await expect(reportDialog.locator('.report-category').filter({ hasText: 'Clientes' })).toHaveClass(/expanded/);
  await expect(reportDialog.locator('.report-nav-item').filter({ hasText: /^Veículos$/ })).toHaveClass(/active/);
  const accessibility = await new AxeBuilder({ page }).include('.veiculos-page').analyze();
  expect(accessibility.violations, JSON.stringify(accessibility.violations, null, 2)).toEqual([]);

  const resultadoA = await visualizar(page);
  const resultsAccessibility = await new AxeBuilder({ page }).include('.veiculos-page').analyze();
  expect(resultsAccessibility.violations, JSON.stringify(resultsAccessibility.violations, null, 2)).toEqual([]);
  const placasA = resultadoA.linhas.map(linha => linha.placa);
  expect(placasA).toContain('Q16QA01');
  expect(placasA).toContain('Q16QA02');
  expect(placasA).not.toContain('Q16QB01');
  expect(resultadoA.linhas.find(linha => linha.placa === 'Q16QA01')).toMatchObject({
    marca: '=QA16_MARCA_A', modelo: 'QA16_MODELO_A', anoFabricacao: 2021, anoModelo: 2022,
    cliente: '=QA16_CLIENTE_A', situacao: 'ATIVO',
  });
  expect(resultadoA.linhas.find(linha => linha.placa === 'Q16QA02')).toMatchObject({
    marca: '', modelo: '', anoFabricacao: 2018, anoModelo: 2019,
    cliente: '=QA16_CLIENTE_A', situacao: 'INATIVO',
  });
  await expect(page.getByText('2018/2019')).toBeVisible();
  await page.screenshot({ path: path.join(artifacts, 'relatorio-veiculos-16.png'), fullPage: true });

  const csvPath = path.join(artifacts, 'relatorio-veiculos-16.csv');
  await salvarDownload(page, /Exportar CSV/, csvPath);
  const csv = fs.readFileSync(csvPath, 'utf8');
  expect(csv.charCodeAt(0)).toBe(0xfeff);
  expect(csv).toContain("'=QA16_MARCA_A");
  expect(csv).toContain('Q16QA01');
  expect(csv).toContain('Q16QA02');
  expect(csv).not.toContain('Q16QB01');

  const pdfPath = path.join(artifacts, 'relatorio-veiculos-16.pdf');
  await salvarDownload(page, /Baixar PDF/, pdfPath);
  const pdfBytes = fs.readFileSync(pdfPath);
  expect(pdfBytes.subarray(0, 5).toString('ascii')).toBe('%PDF-');
  expect(pdfBytes.byteLength).toBeGreaterThan(1000);

  await page.setViewportSize({ width: 390, height: 844 });
  const tableIsScrollable = await page.locator('.table-wrap').evaluate(element => element.scrollWidth > element.clientWidth);
  expect(tableIsScrollable).toBe(true);
  await page.screenshot({ path: path.join(artifacts, 'relatorio-veiculos-16-mobile.png'), fullPage: true });
  await page.context().close();

  const userB = process.env.PLAYWRIGHT_DEV_EMPRESA_B_USER;
  const passwordB = process.env.PLAYWRIGHT_DEV_EMPRESA_B_PASSWORD;
  expect(userB).toBeTruthy();
  expect(passwordB).toBeTruthy();
  const contextB = await browser.newContext({ baseURL: new URL(page.url()).origin });
  let quantidadeB = 0;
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
    await pageB.goto('/relatorios/relatorio-veiculos', { waitUntil: 'domcontentloaded' });

    const resultadoB = await visualizar(pageB);
    quantidadeB = resultadoB.linhas.length;
    const placasB = resultadoB.linhas.map(linha => linha.placa);
    expect(placasB).toContain('Q16QB01');
    expect(placasB).not.toContain('Q16QA01');
    expect(placasB).not.toContain('Q16QA02');

    const csvBPath = path.join(artifacts, 'relatorio-veiculos-16-empresa-b.csv');
    await salvarDownload(pageB, /Exportar CSV/, csvBPath);
    const csvB = fs.readFileSync(csvBPath, 'utf8');
    expect(csvB).toContain('Q16QB01');
    expect(csvB).not.toContain('Q16QA01');

    const pdfBPath = path.join(artifacts, 'relatorio-veiculos-16-empresa-b.pdf');
    await salvarDownload(pageB, /Baixar PDF/, pdfBPath);
    expect(fs.readFileSync(pdfBPath).subarray(0, 5).toString('ascii')).toBe('%PDF-');
  } finally {
    await contextB.close();
  }

  fs.writeFileSync(path.join(artifacts, 'relatorio-veiculos-16-counts.json'), JSON.stringify({
    empresaA: resultadoA.linhas.length,
    empresaB: quantidadeB,
  }));
});

test('Relatório Veículos - apresenta lista vazia', {
  tag: ['@relatorios', '@ui'],
}, async ({ page }) => {
  await page.route(url => new URL(url).pathname === '/api/v1/relatorios/veiculos', route => route.fulfill({
    status: 200,
    json: { data: { empresa: 'NERITECH QA 01', linhas: [] } },
  }));
  await page.goto('/relatorios/relatorio-veiculos', { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: /Visualizar/ }).click();
  await expect(page.getByRole('heading', { name: 'Resultado', exact: true })).toBeVisible();
  await expect(page.getByText('Nenhum veículo cadastrado na matriz.')).toBeVisible();
});
