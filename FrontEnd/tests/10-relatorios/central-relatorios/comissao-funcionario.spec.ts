import { expect, test, type Page } from '../../../playwright/fixtures/index';
import AxeBuilder from '@axe-core/playwright';
import fs from 'node:fs';
import path from 'node:path';

type Linha = {
  id: number;
  funcionarioId: number | null;
  funcionario: string;
  numeroOS: string;
  placa: string;
  cliente: string;
  dataPagamento: string;
  tipoComissao: string;
  baseCalculo: number;
  percentual: number;
  comissao: number;
  desconto: number;
  valorPago: number;
};
type Resultado = { empresa: string; periodo: string; linhas: Linha[]; totalPago: number };

const apiPath = '/v1/relatorios/comissao-funcionario';
const reportPath = '/relatorios/comissao-funcionario';
const endpoint = (url: URL) => url.pathname.replace(/\/$/, '').endsWith(apiPath);

async function consultar(page: Page): Promise<Resultado> {
  const pending = page.waitForResponse(response =>
    endpoint(new URL(response.url())) && response.request().method() === 'GET');
  await page.getByRole('button', { name: /Visualizar/ }).click();
  const response = await pending;
  expect(response.status()).toBe(200);
  const envelope = await response.json();
  return (envelope?.data ?? envelope) as Resultado;
}

async function baixar(page: Page, nome: RegExp, destino: string): Promise<void> {
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: nome }).click();
  await (await pending).saveAs(destino);
}

async function tokenDaSessao(page: Page): Promise<string> {
  return page.evaluate(() => {
    const valor = JSON.parse(localStorage.getItem('ng-matero-token') ?? 'null');
    return String(valor?.access_token ?? '');
  });
}

async function loginEmpresaB(page: Page, usuario: string, senha: string): Promise<void> {
  await page.goto('/auth/login', { waitUntil: 'domcontentloaded' });
  await page.locator('#email').fill(usuario);
  await page.locator('#password').fill(senha);
  const pending = page.waitForResponse(response =>
    response.request().method() === 'POST' && new URL(response.url()).pathname.endsWith('/api/auth/login'));
  await page.getByRole('button', { name: /acessar/i }).click();
  expect((await pending).status()).toBe(200);
  await page.waitForURL(url => !url.pathname.includes('/auth/login'), { timeout: 30_000 });
}

function params(inicio: string, fim: string, extras: Record<string, string> = {}): URLSearchParams {
  return new URLSearchParams({ dataInicio: inicio, dataFim: fim, ...extras });
}

test('Relatório Comissão por funcionário - filtros, exportação, acessibilidade e isolamento', {
  tag: ['@regression', '@relatorios', '@integration', '@security', '@multiempresa'],
}, async ({ page, browser, request, apiURL }) => {
  test.setTimeout(180_000);
  page.setDefaultTimeout(12_000);
  const artifacts = path.resolve(process.cwd(), 'playwright/artifacts');
  fs.mkdirSync(artifacts, { recursive: true });
  const api = apiURL.replace(/\/$/, '');

  const anonymous = await request.get(api + apiPath + '/opcoes');
  expect([401, 403]).toContain(anonymous.status());

  const optionsPending = page.waitForResponse(response =>
    new URL(response.url()).pathname.endsWith(apiPath + '/opcoes'));
  await page.goto(reportPath, { waitUntil: 'domcontentloaded' });
  const optionsResponse = await optionsPending;
  expect(optionsResponse.status()).toBe(200);
  const optionsEnvelope = await optionsResponse.json();
  const options = optionsEnvelope?.data ?? optionsEnvelope;
  expect(Number(options.empresaId)).toBe(1);
  await expect(page.getByRole('heading', { name: 'Comissão por funcionário', exact: true })).toBeVisible();
  await expect(page.getByText('Empresa da sessão', { exact: true })).toBeVisible();
  const screen = page.locator('.ff-page');
  const csvButton = page.getByRole('button', { name: /Exportar CSV/ });
  const pdfButton = page.getByRole('button', { name: /Gerar PDF/ });
  await expect(csvButton).toBeDisabled();
  await expect(pdfButton).toBeDisabled();

  const axeInitial = await new AxeBuilder({ page }).include('.ff-page').analyze();
  expect(axeInitial.violations, JSON.stringify(axeInitial.violations, null, 2)).toEqual([]);

  await page.getByLabel('Data inicial').fill('2026-04-01');
  await page.getByLabel('Data final').fill('2026-04-30');
  const base = await consultar(page);
  const formulaLine = base.linhas.find(row => row.tipoComissao === '=1+1 QA22_FORMULA');
  expect(formulaLine).toBeDefined();
  expect(formulaLine?.funcionarioId).toBeTruthy();
  expect(formulaLine?.numeroOS).not.toBe('');
  expect(formulaLine?.placa).not.toBe('');
  expect(formulaLine?.cliente).not.toBe('');
  expect(formulaLine).toMatchObject({
    dataPagamento: '10/04/2026',
    baseCalculo: 1000,
    percentual: 10,
    comissao: 75,
    desconto: 2.5,
    valorPago: 72,
  });

  const table = page.getByRole('region', { name: 'Resultados das comissões por funcionário' });
  await table.focus();
  await expect(table).toBeFocused();
  const axeResults = await new AxeBuilder({ page }).include('.ff-page').analyze();
  expect(axeResults.violations, JSON.stringify(axeResults.violations, null, 2)).toEqual([]);
  const funcionario = screen.locator('select[multiple]');
  await funcionario.selectOption({ label: formulaLine!.funcionario });
  await page.getByPlaceholder('Número da ordem de serviço').fill(formulaLine!.numeroOS);
  await page.getByPlaceholder('Placa do veículo').fill(formulaLine!.placa);
  await page.getByPlaceholder('Nome do cliente').fill(formulaLine!.cliente);
  await expect(page.getByRole('heading', { name: 'Resultado', exact: true })).toHaveCount(0);
  await expect(csvButton).toBeDisabled();
  await expect(pdfButton).toBeDisabled();

  const filtered = await consultar(page);
  expect(filtered.linhas).toHaveLength(2);
  expect(filtered.linhas.map(row => row.tipoComissao).sort()).toEqual(['=1+1 QA22_FORMULA', 'QA22_COMISSAO']);
  expect(filtered.linhas.find(row => row.tipoComissao === 'QA22_COMISSAO')).toMatchObject({
    dataPagamento: '11/04/2026',
    baseCalculo: 500,
    percentual: 5,
    comissao: 22.5,
    desconto: 2,
    valorPago: 20.5,
  });
  expect(filtered.totalPago).toBe(92.5);
  await expect(screen.getByRole('heading', { name: 'Resultado', exact: true })).toBeVisible();
  await expect(screen.getByText(/Total pago:\s*R\$\s*92,50/)).toBeVisible();
  await page.screenshot({ path: path.join(artifacts, 'relatorio-comissao-funcionario-22.png'), fullPage: true });

  const csvPath = path.join(artifacts, 'relatorio-comissao-funcionario-22.csv');
  await baixar(page, /Exportar CSV/, csvPath);
  const csv = fs.readFileSync(csvPath, 'utf8');
  expect(csv.charCodeAt(0)).toBe(0xfeff);
  expect(csv).toContain("'=1+1 QA22_FORMULA");
  expect(csv).toContain('QA22_COMISSAO');

  await page.getByLabel(/Agrupar por funcionário/).check();
  const pdfPath = path.join(artifacts, 'relatorio-comissao-funcionario-22.pdf');
  await baixar(page, /Gerar PDF/, pdfPath);
  const pdf = fs.readFileSync(pdfPath);
  expect(pdf.subarray(0, 5).toString('ascii')).toBe('%PDF-');
  expect(pdf.byteLength).toBeGreaterThan(1000);

  await page.getByLabel('Data inicial').fill('2099-02-01');
  await page.getByLabel('Data final').fill('2099-02-28');
  const empty = await consultar(page);
  expect(empty.linhas).toEqual([]);
  expect(empty.totalPago).toBe(0);
  await expect(screen.getByText('Nenhuma comissão paga encontrada para o período e filtros.')).toBeVisible();
  const axeEmpty = await new AxeBuilder({ page }).include('.ff-page').analyze();
  expect(axeEmpty.violations, JSON.stringify(axeEmpty.violations, null, 2)).toEqual([]);
  const emptyPdfPath = path.join(artifacts, 'relatorio-comissao-funcionario-22-vazio.pdf');
  await baixar(page, /Gerar PDF/, emptyPdfPath);
  expect(fs.readFileSync(emptyPdfPath).subarray(0, 5).toString('ascii')).toBe('%PDF-');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: path.join(artifacts, 'relatorio-comissao-funcionario-22-mobile.png'), fullPage: true });
  for (const width of [320, 375, 390, 768, 1024, 1280, 1440, 1920]) {
    await page.setViewportSize({ width, height: 844 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth), `overflow em ${width}px`)
      .toBeLessThanOrEqual(width);
  }

  const usuarioB = process.env.PLAYWRIGHT_DEV_EMPRESA_B_USER;
  const senhaB = process.env.PLAYWRIGHT_DEV_EMPRESA_B_PASSWORD;
  expect(usuarioB).toBeTruthy();
  expect(senhaB).toBeTruthy();
  const contextB = await browser.newContext({ baseURL: new URL(page.url()).origin });
  try {
    const pageB = await contextB.newPage();
    await loginEmpresaB(pageB, usuarioB!, senhaB!);
    const optionsBPending = pageB.waitForResponse(response =>
      new URL(response.url()).pathname.endsWith(apiPath + '/opcoes'));
    await pageB.goto(reportPath, { waitUntil: 'domcontentloaded' });
    const optionsBResponse = await optionsBPending;
    expect(optionsBResponse.status()).toBe(200);
    const optionsBEnvelope = await optionsBResponse.json();
    expect(Number((optionsBEnvelope?.data ?? optionsBEnvelope).empresaId)).toBe(2);
    await pageB.getByLabel('Data inicial').fill('2026-04-01');
    await pageB.getByLabel('Data final').fill('2026-04-30');
    expect((await consultar(pageB)).linhas.map(row => row.tipoComissao)).toContain('QA22_COMISSAO');
    const tokenB = await tokenDaSessao(pageB);
    const empresaAdulterada = await request.get(
      `${api}${apiPath}?${params('2026-04-01', '2026-04-30', { empresaId: '1' })}`,
      { headers: { Authorization: `Bearer ${tokenB}`, 'X-Tenant-Id': '2' } });
    expect(empresaAdulterada.status()).toBe(200);
    const respostaAdulterada = await empresaAdulterada.json();
    const linhasB = (respostaAdulterada?.data ?? respostaAdulterada).linhas as Linha[];
    expect(linhasB.map(row => row.tipoComissao)).toContain('QA22_COMISSAO');
    expect(linhasB.map(row => row.tipoComissao)).not.toContain('=1+1 QA22_FORMULA');
    expect(linhasB.filter(row => row.tipoComissao === 'QA22_COMISSAO')).toHaveLength(1);
  } finally {
    await contextB.close();
  }

  fs.writeFileSync(path.join(artifacts, 'relatorio-comissao-funcionario-22-counts.json'), JSON.stringify({
    empresaA: { linhasFiltradas: filtered.linhas, totalPago: filtered.totalPago },
    empresaB: { linhas: 1, empresaId: 2 },
    acessibilidade: { axeInitial: 0, axeResults: 0, axeEmpty: 0 },
    viewports: [320, 375, 390, 768, 1024, 1280, 1440, 1920],
  }));
});

test('Relatório Comissão por funcionário - valida API e limite sem truncamento', {
  tag: ['@relatorios', '@api', '@security', '@performance'],
}, async ({ page, request, apiURL }) => {
  test.setTimeout(120_000);
  const api = apiURL.replace(/\/$/, '');
  await page.goto(reportPath, { waitUntil: 'domcontentloaded' });
  const token = await tokenDaSessao(page);
  expect(token).not.toBe('');
  const headers = { Authorization: `Bearer ${token}`, 'X-Tenant-Id': '1' };
  const filtrosSemCorrespondencia = [
    ['numeroOS', 'QA22_OS_INEXISTENTE'],
    ['placa', 'ZZQ2200'],
    ['cliente', 'CLIENTE_QA22_INEXISTENTE'],
  ] as const;
  for (const [campo, valor] of filtrosSemCorrespondencia) {
    const filtrado = await request.get(
      `${api}${apiPath}?${params('2026-04-01', '2026-04-30', { [campo]: valor })}`,
      { headers });
    expect(filtrado.status()).toBe(200);
    const envelope = await filtrado.json();
    expect((envelope?.data ?? envelope).linhas).toEqual([]);
  }

  const opcoes = await request.get(`${api}${apiPath}/opcoes`, { headers });
  expect(opcoes.status()).toBe(200);
  const opcoesEnvelope = await opcoes.json();
  const funcionarios = (opcoesEnvelope?.data ?? opcoesEnvelope).funcionarios as Array<{ id: number }>;
  const base = await request.get(`${api}${apiPath}?${params('2026-04-01', '2026-04-30')}`, { headers });
  expect(base.status()).toBe(200);
  const baseEnvelope = await base.json();
  const formulaRow = ((baseEnvelope?.data ?? baseEnvelope).linhas as Linha[])
    .find(row => row.tipoComissao === '=1+1 QA22_FORMULA');
  expect(formulaRow?.funcionarioId).toBeTruthy();
  const outroFuncionario = funcionarios.find(funcionario => Number(funcionario.id) !== Number(formulaRow!.funcionarioId));
  let filtroFuncionarioValidado = false;
  if (outroFuncionario) {
    const filtrado = await request.get(
      `${api}${apiPath}?${params('2026-04-01', '2026-04-30', { funcionarioIds: String(outroFuncionario.id) })}`,
      { headers });
    expect(filtrado.status()).toBe(200);
    const envelope = await filtrado.json();
    const linhas = (envelope?.data ?? envelope).linhas as Linha[];
    expect(linhas.map(row => row.tipoComissao)).not.toContain('=1+1 QA22_FORMULA');
    filtroFuncionarioValidado = true;
  }

  const casosInvalidos = [
    ['dataInicio=2026-04-30&dataFim=2026-04-01', 'período válido'],
    ['dataInicio=2025-01-01&dataFim=2026-01-01', 'período válido'],
    ['dataInicio=2026-04-01&dataFim=2026-04-30&funcionarioIds=-1', 'funcionários válidos'],
    ['dataInicio=2026-04-01&dataFim=2026-04-30&cliente=' + 'A'.repeat(121), '120 caracteres'],
  ] as const;
  for (const [query, mensagem] of casosInvalidos) {
    const response = await request.get(`${api}${apiPath}?${query}`, { headers });
    expect(response.status()).toBe(400);
    expect((await response.json()).message).toContain(mensagem);
  }

  const startedAt = performance.now();
  const volume = await request.get(
    `${api}${apiPath}?${params('2099-01-01', '2099-01-31')}`,
    { headers });
  const elapsedMs = Math.round(performance.now() - startedAt);
  expect(volume.status()).toBe(400);
  expect((await volume.json()).message).toContain('excede 20.000 linhas');
  expect(elapsedMs).toBeLessThan(10_000);

  const artifact = path.resolve(process.cwd(), 'playwright/artifacts/relatorio-comissao-funcionario-22-performance.json');
  fs.writeFileSync(artifact, JSON.stringify({
    status: volume.status(),
    volumeRows: 20001,
    elapsedMs,
    filtrosSemCorrespondencia: ['numeroOS', 'placa', 'cliente'],
    filtroFuncionarioValidado,
  }));
});
