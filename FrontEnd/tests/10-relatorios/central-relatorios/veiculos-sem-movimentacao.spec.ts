import { expect, test, type Page } from '../../../playwright/fixtures/index';
import AxeBuilder from '@axe-core/playwright';
import fs from 'node:fs';
import path from 'node:path';

type Linha = { placa: string; marca: string; modelo: string; cliente: string; situacao: string; ultimaEntrada: string };
type Resultado = { empresa: string; linhas: Linha[] };

function iso(offset = 0): string {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + offset);
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

async function consultar(page: Page): Promise<{ resultado: Resultado; url: URL }> {
  const pendente = page.waitForResponse((r) =>
    new URL(r.url()).pathname.endsWith('/v1/relatorios/veiculos-sem-movimentacao') && r.request().method() === 'GET',
  );
  await page.getByRole('button', { name: /Visualizar/ }).click();
  const resposta = await pendente;
  expect(resposta.status()).toBe(200);
  const envelope = await resposta.json();
  return { resultado: (envelope?.data ?? envelope) as Resultado, url: new URL(resposta.url()) };
}

async function baixar(page: Page, nome: RegExp, destino: string): Promise<void> {
  const pendente = page.waitForEvent('download');
  await page.getByRole('button', { name: nome }).click();
  await (await pendente).saveAs(destino);
}

async function loginQa02(page: Page, usuario: string, senha: string): Promise<void> {
  await page.goto('/auth/login', { waitUntil: 'domcontentloaded' });
  await page.locator('#email').fill(usuario);
  await page.locator('#password').fill(senha);
  const login = page.waitForResponse((r) => r.request().method() === 'POST' && new URL(r.url()).pathname.endsWith('/api/auth/login'));
  await page.getByRole('button', { name: /acessar/i }).click();
  expect((await login).status()).toBe(200);
  await page.waitForURL((url) => !url.pathname.includes('/auth/login'), { timeout: 30_000 });
}

test('Relatório Veículos sem movimentação - período de entrada, critérios, CSV/PDF e isolamento', {
  tag: ['@regression', '@relatorios', '@integration', '@security', '@multiempresa'],
}, async ({ page, browser, request, apiURL }) => {
  test.setTimeout(180_000);
  page.setDefaultTimeout(12_000);
  const artifacts = path.resolve(process.cwd(), 'playwright/artifacts');
  fs.mkdirSync(artifacts, { recursive: true });
  const query = new URLSearchParams({
    dataInicio: iso(-6), dataFim: iso(), situacoes: 'FECHADOS', tipos: 'REPARO',
    ordenarPor: 'CLIENTE', mostrarClientesInativos: 'false',
  });
  const anonymous = await request.get(apiURL.replace(/\/$/, '') + '/v1/relatorios/veiculos-sem-movimentacao?' + query);
  expect([401, 403]).toContain(anonymous.status());

  await page.goto('/relatorios/veiculos-sem-movimentacao', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: 'Veículos sem movimentação', exact: true })).toBeVisible();
  const tela = page.locator('.clientes-page');
  const axeInicial = await new AxeBuilder({ page }).include('.clientes-page').analyze();
  expect(axeInicial.violations, JSON.stringify(axeInicial.violations, null, 2)).toEqual([]);

  const pdfButton = page.getByRole('button', { name: /Baixar PDF/ });
  const csvButton = page.getByRole('button', { name: /Exportar CSV/ });
  await expect(pdfButton).toBeDisabled();
  await expect(csvButton).toBeDisabled();
  await page.getByLabel('Data inicial').fill(iso(-6));
  await page.getByLabel('Data final').fill(iso());
  await tela.getByRole('button', { name: /Retorno/ }).click();
  await tela.getByRole('button', { name: /Orçamento/ }).click();
  await expect(page.getByRole('heading', { name: 'Resultado', exact: true })).toHaveCount(0);

  const first = await consultar(page);
  expect(first.url.searchParams.getAll('situacoes')).toEqual(['FECHADOS']);
  expect(first.url.searchParams.getAll('tipos')).toEqual(['REPARO']);
  const plates = first.resultado.linhas.map((line) => line.placa);
  for (const plate of ['Q18A01', 'Q18A02', 'Q18A04', 'Q18A06', 'Q18A07', 'Q18A08']) expect(plates).toContain(plate);
  for (const plate of ['Q18A03', 'Q18A05', 'Q18A09', 'Q18B01']) expect(plates).not.toContain(plate);
  expect(first.resultado.linhas.find((line) => line.placa === 'Q18A02')?.ultimaEntrada).toBe(iso(-30).split('-').reverse().join('/'));

  const tabela = page.getByRole('region', { name: 'Tabela de veículos sem movimentação' });
  await tabela.focus();
  await expect(tabela).toBeFocused();
  const axeResultado = await new AxeBuilder({ page }).include('.clientes-page').analyze();
  expect(axeResultado.violations, JSON.stringify(axeResultado.violations, null, 2)).toEqual([]);
  await page.screenshot({ path: path.join(artifacts, 'relatorio-veiculos-sem-movimentacao-18.png'), fullPage: true });

  const csvPath = path.join(artifacts, 'relatorio-veiculos-sem-movimentacao-18.csv');
  await baixar(page, /Exportar CSV/, csvPath);
  const csv = fs.readFileSync(csvPath, 'utf8');
  expect(csv.charCodeAt(0)).toBe(0xfeff);
  expect(csv).toContain("\"'=QA18_FORMULA_CLIENTE\"");

  const pdfPath = path.join(artifacts, 'relatorio-veiculos-sem-movimentacao-18.pdf');
  await baixar(page, /Baixar PDF/, pdfPath);
  const pdf = fs.readFileSync(pdfPath);
  expect(pdf.subarray(0, 5).toString('ascii')).toBe('%PDF-');
  expect(pdf.byteLength).toBeGreaterThan(1000);

  await page.getByLabel('Mostrar clientes inativos').check();
  await expect(page.getByRole('heading', { name: 'Resultado', exact: true })).toHaveCount(0);
  await expect(pdfButton).toBeDisabled();
  expect((await consultar(page)).resultado.linhas.map((line) => line.placa)).toContain('Q18A05');

  await tela.getByRole('button', { name: /Fechados/ }).click();
  await tela.getByRole('button', { name: /Abertos/ }).click();
  const open = await consultar(page);
  expect(open.url.searchParams.getAll('situacoes')).toEqual(['ABERTOS']);
  expect(open.resultado.linhas.map((line) => line.placa)).not.toContain('Q18A07');
  expect(open.resultado.linhas.map((line) => line.placa)).toContain('Q18A03');

  await tela.getByRole('button', { name: /Abertos/ }).click();
  await tela.getByRole('button', { name: /Autorizados/ }).click();
  const authorized = await consultar(page);
  expect(authorized.url.searchParams.getAll('situacoes')).toEqual(['AUTORIZADOS']);
  expect(authorized.resultado.linhas.map((line) => line.placa)).not.toContain('Q18A08');
  expect(authorized.resultado.linhas.map((line) => line.placa)).toContain('Q18A07');

  for (const [label, value] of [
    ['Cliente', 'CLIENTE'],
    ['Marca', 'MARCA'],
    ['Modelo', 'MODELO'],
    ['Última data de entrada', 'ULTIMA_ENTRADA'],
    ['Placa', 'PLACA'],
  ]) {
    await tela.getByRole('button', { name: new RegExp(label) }).click();
    await expect(pdfButton).toBeDisabled();
    const ordenado = await consultar(page);
    expect(ordenado.url.searchParams.get('ordenarPor')).toBe(value);
    expect(ordenado.resultado.linhas.length).toBeGreaterThan(0);
  }

  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.locator('.table-wrap').evaluate((e) => e.scrollWidth > e.clientWidth)).toBe(true);
  await page.screenshot({ path: path.join(artifacts, 'relatorio-veiculos-sem-movimentacao-18-mobile.png'), fullPage: true });
  for (const width of [320, 375, 390, 768, 1024, 1280, 1440, 1920]) {
    await page.setViewportSize({ width, height: 844 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth), 'overflow em ' + width + 'px').toBeLessThanOrEqual(width);
  }

  const userB = process.env.PLAYWRIGHT_DEV_EMPRESA_B_USER;
  const passwordB = process.env.PLAYWRIGHT_DEV_EMPRESA_B_PASSWORD;
  expect(userB).toBeTruthy();
  expect(passwordB).toBeTruthy();
  const contextB = await browser.newContext({ baseURL: new URL(page.url()).origin });
  let platesB: string[] = [];
  try {
    const pageB = await contextB.newPage();
    await loginQa02(pageB, userB!, passwordB!);
    await pageB.goto('/relatorios/veiculos-sem-movimentacao', { waitUntil: 'domcontentloaded' });
    const telaB = pageB.locator('.clientes-page');
    await pageB.getByLabel('Data inicial').fill(iso(-6));
    await pageB.getByLabel('Data final').fill(iso());
    await telaB.getByRole('button', { name: /Retorno/ }).click();
    await telaB.getByRole('button', { name: /Orçamento/ }).click();
    platesB = (await consultar(pageB)).resultado.linhas.map((line) => line.placa).filter((plate) => plate.startsWith('Q18'));
    expect(platesB).toContain('Q18B02');
    expect(platesB).not.toContain('Q18A01');
    const pdfB = path.join(artifacts, 'relatorio-veiculos-sem-movimentacao-18-empresa-b.pdf');
    await baixar(pageB, /Baixar PDF/, pdfB);
    expect(fs.readFileSync(pdfB).subarray(0, 5).toString('ascii')).toBe('%PDF-');
  } finally {
    await contextB.close();
  }

  fs.writeFileSync(path.join(artifacts, 'relatorio-veiculos-sem-movimentacao-18-counts.json'), JSON.stringify({
    empresaAPlacas: plates.filter((plate) => plate.startsWith('Q18A')).sort(),
    empresaBPlacas: platesB.sort(),
  }));
});

test('Relatório Veículos sem movimentação - estados vazio e erro', {
  tag: ['@relatorios', '@ui'],
}, async ({ page }) => {
  const endpoint = '/api/v1/relatorios/veiculos-sem-movimentacao';
  await page.route((url) => new URL(url).pathname === endpoint, (route) => route.fulfill({
    status: 200, json: { data: { empresa: 'NERITECH QA 01', linhas: [] } },
  }));
  await page.goto('/relatorios/veiculos-sem-movimentacao', { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: /Visualizar/ }).click();
  await expect(page.getByText('Nenhum veículo sem movimentação encontrado no período.')).toBeVisible();

  await page.route((url) => new URL(url).pathname === endpoint, (route) => route.fulfill({
    status: 503, json: { message: 'Falha controlada de consulta.' },
  }));
  await page.getByRole('button', { name: /Visualizar/ }).click();
  await expect(page.locator('.clientes-page [role="alert"]')).toContainText('Falha controlada de consulta.');
});

test('Relatório Veículos sem movimentação - valida filtros obrigatórios localmente', {
  tag: ['@relatorios', '@ui'],
}, async ({ page }) => {
  await page.goto('/relatorios/veiculos-sem-movimentacao', { waitUntil: 'domcontentloaded' });
  await page.locator('.clientes-page').getByRole('button', { name: /Fechados/ }).click();
  await page.getByRole('button', { name: /Visualizar/ }).click();
  await expect(page.locator('.clientes-page [role="alert"]')).toContainText('Informe período, situação e tipo de ordem.');
});
