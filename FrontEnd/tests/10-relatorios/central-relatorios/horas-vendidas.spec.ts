import { expect, test, type Page } from '../../../playwright/fixtures/index';
import AxeBuilder from '@axe-core/playwright';
import fs from 'node:fs';
import path from 'node:path';

type Linha = {
  grupoId: string; grupo: string; area: string; funcionario: string; horasVendidas: number;
  horasReais: number; ordens: number; itens: number; modelos: string;
};
type Resultado = { empresaNome?: string; empresa?: string; periodo: string; linhas: Linha[]; totalHorasVendidas: number; totalHorasReais: number };
type Opcoes = { empresaNome: string; funcionarios: Array<{ id: number; nome: string }>; areas: Array<{ id: number; nome: string }>; tiposOS: string[] };

const apiPath = '/v1/relatorios/horas-vendidas';
const routePath = '/relatorios/horas-vendidas';
const todosEstados = ['ABERTOS', 'AUTORIZADOS', 'FECHADOS', 'CANCELADOS'];
const todosTipos = ['MANUTENCAO', 'REPARO', 'REVISAO', 'DIAGNOSTICO', 'ORCAMENTO', 'GARANTIA', 'RECALL', 'VENDA_PRODUTO', 'CORTESIA', 'PERDA_TOTAL'];
const formulaFuncionario = '=1+1 QA23 Mecânicos';
const isEndpoint = (url: URL) => url.pathname.replace(/\/$/, '').endsWith(apiPath);

function query(overrides: Record<string, string | string[]> = {}): string {
  const values: Record<string, string | string[]> = {
    dataInicio: '2026-04-01', dataFim: '2026-04-30', dataReferencia: 'AUTORIZACAO',
    situacoes: todosEstados, tiposOS: todosTipos, agruparPor: 'FUNCIONARIO', diasUteis: '22',
    horasTrabalhadas: '8', mostrarModeloVersao: 'true', ...overrides,
  };
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) {
    for (const item of Array.isArray(value) ? value : [value]) params.append(key, item);
  }
  return params.toString();
}

async function body(response: { json(): Promise<any> }): Promise<any> {
  const json = await response.json();
  return json?.data ?? json;
}

async function token(page: Page): Promise<string> {
  return page.evaluate(() => {
    const session = JSON.parse(localStorage.getItem('ng-matero-token') ?? 'null');
    return String(session?.access_token ?? '');
  });
}

async function apiGet(page: Page, apiURL: string, params: string) {
  return page.request.get(`${apiURL.replace(/\/$/, '')}${apiPath}?${params}`, {
    headers: { Authorization: `Bearer ${await token(page)}`, 'X-Tenant-Id': '1' },
  });
}

async function consultar(page: Page): Promise<Resultado> {
  const pending = page.waitForResponse(response => isEndpoint(new URL(response.url()))
    && response.request().method() === 'GET' && !new URL(response.url()).pathname.endsWith('/opcoes'));
  await page.getByRole('button', { name: /Visualizar/ }).click();
  const response = await pending;
  expect(response.status()).toBe(200);
  return await body(response) as Resultado;
}

test('Relatório Horas vendidas — filtros, cálculo, exportação, acessibilidade e tenant', {
  tag: ['@regression', '@relatorios', '@integration', '@security', '@multiempresa'],
}, async ({ page, browser, request, apiURL }) => {
  test.setTimeout(240_000);
  page.setDefaultTimeout(15_000);
  const api = apiURL.replace(/\/$/, '');
  const artifacts = path.resolve(process.cwd(), 'playwright/artifacts');
  fs.mkdirSync(artifacts, { recursive: true });

  const anonymous = await request.get(api + apiPath + '/opcoes');
  expect([401, 403]).toContain(anonymous.status());
  const optionsPending = page.waitForResponse(response => new URL(response.url()).pathname.endsWith(apiPath + '/opcoes'));
  await page.goto(routePath, { waitUntil: 'domcontentloaded' });
  const optionsResponse = await optionsPending;
  expect(optionsResponse.status()).toBe(200);
  const options = await body(optionsResponse) as Opcoes;
  expect(options.empresaNome).toBeTruthy();
  const duplicateEmployees = options.funcionarios.filter(item => item.nome === formulaFuncionario);
  expect(duplicateEmployees).toHaveLength(2);
  const areaB = options.areas.find(item => item.nome === 'QA23 Área B');
  expect(areaB).toBeTruthy();
  await expect(page.getByRole('heading', { name: 'Horas vendidas', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: /Exportar CSV/ })).toBeDisabled();
  await expect(page.getByRole('button', { name: /Baixar PDF/ })).toBeDisabled();
  const axeInicial = await new AxeBuilder({ page }).include('.hv-page').analyze();
  expect(axeInicial.violations, JSON.stringify(axeInicial.violations, null, 2)).toEqual([]);

  await page.getByLabel('Data inicial').fill('2026-04-01');
  await page.getByLabel('Data final').fill('2026-04-30');
  await page.getByLabel(/Dias úteis/).fill('22');
  await page.getByLabel(/Horas trabalhadas/).fill('8');
  const autorizadas = await consultar(page);
  expect(autorizadas.linhas).toHaveLength(1);
  expect(autorizadas.empresa ?? autorizadas.empresaNome).toBe('NERITECH QA 01');
  expect(autorizadas.periodo).toBe('01/04/2026 a 30/04/2026');
  expect(autorizadas.linhas[0]).toMatchObject({
    grupo: formulaFuncionario, grupoId: String(duplicateEmployees[1].id),
    horasVendidas: 2, horasReais: 1.5, ordens: 1, itens: 1,
  });
  expect(autorizadas.linhas[0].modelos).toContain('QA23 Modelo 2025');
  expect(autorizadas.totalHorasVendidas).toBe(2);
  expect(autorizadas.totalHorasReais).toBe(1.5);
  const resultRegion = page.getByRole('region', { name: 'Resultado' });
  await expect(resultRegion.getByRole('cell', { name: '—', exact: true })).toBeVisible();
  await resultRegion.focus();
  await expect(resultRegion).toBeFocused();
  const axeResultado = await new AxeBuilder({ page }).include('.hv-page').analyze();
  expect(axeResultado.violations, JSON.stringify(axeResultado.violations, null, 2)).toEqual([]);
  await page.getByRole('checkbox', { name: /Mostrar modelo e versão/ }).check();
  const comModelo = await consultar(page);
  expect(comModelo.linhas[0].modelos).toContain('QA23 Modelo 2025');
  await expect(resultRegion.getByRole('cell', { name: 'QA23 Modelo 2025' })).toBeVisible();

  const csvPath = path.join(artifacts, 'relatorio-horas-vendidas-23.csv');
  const csvDownload = page.waitForEvent('download');
  await page.getByRole('button', { name: /Exportar CSV/ }).click();
  await (await csvDownload).saveAs(csvPath);
  const csv = fs.readFileSync(csvPath, 'utf8');
  expect(csv.charCodeAt(0)).toBe(0xfeff);
  expect(csv).toContain("'=1+1 QA23 Mecânicos");

  const csvAndPdf = page.getByRole('button', { name: /Exportar CSV/ });
  await page.getByLabel('Data inicial').fill('2026-04-02');
  await expect(page.getByRole('heading', { name: 'Resultado', exact: true })).toHaveCount(0);
  await expect(csvAndPdf).toBeDisabled();
  await expect(page.getByRole('button', { name: /Baixar PDF/ })).toBeDisabled();

  for (const state of todosEstados) {
    const result = await body(await apiGet(page, api, query({ situacoes: [state] }))) as Resultado;
    expect(result.linhas, `estado ${state} deve ser exclusivo`).toHaveLength(1);
  }
  const todos = await body(await apiGet(page, api, query())) as Resultado;
  expect(todos.linhas).toHaveLength(2);
  expect(new Set(todos.linhas.map(row => row.grupoId)).size).toBe(2);
  expect(todos.linhas.map(row => row.grupo)).toEqual([formulaFuncionario, formulaFuncionario]);
  expect(todos.totalHorasVendidas).toBe(6);
  expect(todos.totalHorasReais).toBe(7);

  const porArea = await body(await apiGet(page, api, query({ agruparPor: 'AREA' }))) as Resultado;
  expect(porArea.linhas).toHaveLength(2);
  expect(porArea.linhas.map(row => row.area).sort()).toEqual(['PADRÃO', 'QA23 Área B']);
  expect(porArea.totalHorasVendidas).toBe(6);
  const filtradaFuncionario = await body(await apiGet(page, api, query({ funcionarioId: String(duplicateEmployees[0].id) }))) as Resultado;
  expect(filtradaFuncionario.linhas).toHaveLength(1);
  expect(filtradaFuncionario.linhas[0].grupoId).toBe(String(duplicateEmployees[0].id));
  const filtradaArea = await body(await apiGet(page, api, query({ areaId: String(areaB!.id) }))) as Resultado;
  expect(filtradaArea.linhas).toHaveLength(1);
  expect(filtradaArea.linhas[0].area).toBe('QA23 Área B');
  expect(filtradaArea.linhas[0].ordens).toBe(2);
  const porTipo = await body(await apiGet(page, api, query({ tiposOS: ['REPARO'], situacoes: ['AUTORIZADOS'] }))) as Resultado;
  expect(porTipo.linhas).toHaveLength(1);
  expect(porTipo.linhas[0].horasVendidas).toBe(2);

  const datas = [
    ['ENTRADA', '2026-04-03'], ['AUTORIZACAO', '2026-04-10'],
    ['FECHAMENTO', '2026-04-15'], ['SAIDA', '2026-04-20'],
  ] as const;
  for (const [dataReferencia, data] of datas) {
    const result = await body(await apiGet(page, api, query({
      dataReferencia, dataInicio: data, dataFim: data, situacoes: ['AUTORIZADOS'],
    }))) as Resultado;
    expect(result.linhas, `data de referência ${dataReferencia}`).toHaveLength(1);
  }

  const invalidos = [
    { dataInicio: '2026-04-30', dataFim: '2026-04-01' },
    { dataInicio: '2025-01-01', dataFim: '2026-01-01' },
    { agruparPor: 'INVALIDO' }, { situacoes: ['INVALIDA'] }, { tiposOS: ['INVALIDO'] },
    { tiposOS: [''] }, { situacoes: [''] }, { dataReferencia: 'INVALIDA' }, { diasUteis: '0' }, { diasUteis: '1.5' },
    { horasTrabalhadas: '24.1' }, { funcionarioId: '-1' }, { areaId: '-1' },
  ];
  for (const invalid of invalidos) {
    const response = await apiGet(page, api, query(invalid));
    expect(response.status(), JSON.stringify(invalid)).toBe(400);
  }

  await page.getByLabel('Data inicial').fill('2026-04-01');
  await page.getByRole('checkbox', { name: /Mostrar modelo e versão/ }).check();
  const pdfPath = path.join(artifacts, 'relatorio-horas-vendidas-23.pdf');
  const populated = await consultar(page);
  expect(populated.linhas).toHaveLength(1);
  expect(populated.periodo).toBe('01/04/2026 a 30/04/2026');
  const pdfDownload = page.waitForEvent('download');
  const pdfResponsePending = page.waitForResponse(response =>
    new URL(response.url()).pathname.endsWith(apiPath + '/pdf') && response.request().method() === 'GET');
  await page.getByRole('button', { name: /Baixar PDF/ }).click();
  const pdfResponse = await pdfResponsePending;
  expect(pdfResponse.status(), pdfResponse.status() === 200 ? undefined : await pdfResponse.text()).toBe(200);
  await (await pdfDownload).saveAs(pdfPath);
  expect(fs.readFileSync(pdfPath).subarray(0, 5).toString('ascii')).toBe('%PDF-');

  const viewports = [320, 375, 390, 768, 1024, 1280, 1440, 1920];
  for (const width of viewports) {
    await page.setViewportSize({ width, height: 900 });
    const pageWidth = await page.evaluate(() => ({
      scroll: document.documentElement.scrollWidth, viewport: document.documentElement.clientWidth,
    }));
    expect(pageWidth.scroll, `overflow em ${width}px`).toBeLessThanOrEqual(pageWidth.viewport + 1);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: path.join(artifacts, 'relatorio-horas-vendidas-23-mobile.png'), fullPage: true });

  await page.getByLabel('Data inicial').fill('2099-02-01');
  await page.getByLabel('Data final').fill('2099-02-28');
  const empty = await consultar(page);
  expect(empty.linhas).toEqual([]);
  expect(empty.totalHorasVendidas).toBe(0);
  await expect(page.getByText('Nenhuma hora vendida encontrada para os filtros.')).toBeVisible();
  const axeVazio = await new AxeBuilder({ page }).include('.hv-page').analyze();
  expect(axeVazio.violations, JSON.stringify(axeVazio.violations, null, 2)).toEqual([]);
  const emptyPdf = page.waitForEvent('download');
  const emptyPdfResponsePending = page.waitForResponse(response =>
    new URL(response.url()).pathname.endsWith(apiPath + '/pdf') && response.request().method() === 'GET');
  await page.getByRole('button', { name: /Baixar PDF/ }).click();
  const emptyPdfResponse = await emptyPdfResponsePending;
  expect(emptyPdfResponse.status(), emptyPdfResponse.status() === 200 ? undefined : await emptyPdfResponse.text()).toBe(200);
  const emptyPdfPath = path.join(artifacts, 'relatorio-horas-vendidas-23-vazio.pdf');
  await (await emptyPdf).saveAs(emptyPdfPath);
  expect(fs.readFileSync(emptyPdfPath).subarray(0, 5).toString('ascii')).toBe('%PDF-');

  const userB = process.env.PLAYWRIGHT_DEV_EMPRESA_B_USER;
  const passwordB = process.env.PLAYWRIGHT_DEV_EMPRESA_B_PASSWORD;
  if (userB && passwordB) {
    const contextB = await browser.newContext({ baseURL: new URL(page.url()).origin });
    try {
      const pageB = await contextB.newPage();
      await pageB.goto('/auth/login', { waitUntil: 'domcontentloaded' });
      await pageB.locator('#email').fill(userB);
      await pageB.locator('#password').fill(passwordB);
      const login = pageB.waitForResponse(response => response.request().method() === 'POST'
        && new URL(response.url()).pathname.endsWith('/api/auth/login'));
      await pageB.getByRole('button', { name: /acessar/i }).click();
      expect((await login).status()).toBe(200);
      await pageB.waitForURL(url => !url.pathname.includes('/auth/login'));
      const responseOptions = pageB.waitForResponse(response => new URL(response.url()).pathname.endsWith(apiPath + '/opcoes'));
      await pageB.goto(routePath, { waitUntil: 'domcontentloaded' });
      expect((await responseOptions).status()).toBe(200);
      const sessionB = await pageB.evaluate(() => {
        const value = JSON.parse(localStorage.getItem('ng-matero-token') ?? 'null');
        return String(value?.access_token ?? '');
      });
      const tenantB = await pageB.evaluate(() => {
        const value = JSON.parse(localStorage.getItem('tenantId') ?? 'null');
        return String(typeof value === 'object' ? value?.id ?? value?.empresaId ?? value?.tenantId : value);
      });
      expect(tenantB).toBe('2');
      const otherTenant = await request.get(`${api}${apiPath}?${query({ empresaId: '1' })}`, {
        headers: { Authorization: `Bearer ${sessionB}`, 'X-Tenant-Id': '2' },
      });
      expect(otherTenant.status()).toBe(200);
      expect((await body(otherTenant)).linhas).toEqual([]);
    } finally {
      await contextB.close();
    }
  }

  fs.writeFileSync(path.join(artifacts, 'relatorio-horas-vendidas-23-counts.json'), JSON.stringify({
    autorizadas: autorizadas.linhas, todos: todos.linhas, porArea: porArea.linhas,
    totais: { horasVendidas: todos.totalHorasVendidas, horasReais: todos.totalHorasReais },
    acessibilidade: { axeInicial: axeInicial.violations.length, axeResultado: axeResultado.violations.length, axeVazio: axeVazio.violations.length },
    viewports, tenantBVerificado: Boolean(userB && passwordB),
  }));
});
