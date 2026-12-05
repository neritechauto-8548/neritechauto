import { expect, test, type Page, type Route } from '../../../playwright/fixtures/index';
import AxeBuilder from '@axe-core/playwright';
import fs from 'node:fs';
import path from 'node:path';

type Linha = { id: number; nome: string; razaoSocial: string; cnpj: string | null; ativo: boolean; estado: string | null; cidade: string | null };
type Resultado = { empresa: string; linhas: Linha[] };
type Opcoes = { empresaNome: string; estados: string[] };
const apiPath = '/v1/relatorios/seguradoras';
const formulaNome = '=1+1 QA26 Seguradora fórmula';

async function token(page: Page): Promise<string> {
  return page.evaluate(() => {
    const session = JSON.parse(localStorage.getItem('ng-matero-token') ?? 'null');
    return String(session?.access_token ?? '');
  });
}

async function body(response: { json(): Promise<any> }): Promise<any> {
  const payload = await response.json();
  return payload?.data ?? payload;
}

async function apiGet(page: Page, apiURL: string, path = '', params: Record<string, string> = {}, tenant = '1') {
  const query = new URLSearchParams(params).toString();
  return page.request.get(`${apiURL.replace(/\/$/, '')}${apiPath}${path}${query ? `?${query}` : ''}`, {
    headers: { Authorization: `Bearer ${await token(page)}`, 'X-Tenant-Id': tenant },
  });
}

async function consultar(page: Page): Promise<Resultado> {
  const pending = page.waitForResponse(response => new URL(response.url()).pathname.replace(/\/$/, '').endsWith(apiPath)
    && !new URL(response.url()).pathname.endsWith('/opcoes') && !new URL(response.url()).pathname.endsWith('/cidades'));
  await page.getByRole('button', { name: /Visualizar/ }).click();
  const response = await pending;
  expect(response.status(), response.status() === 200 ? undefined : await response.text()).toBe(200);
  return await body(response) as Resultado;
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

test('Relatório Seguradoras — filtros, cidades dependentes, CSV/PDF, tenant e acesso', {
  tag: ['@regression', '@relatorios', '@integration', '@security', '@multiempresa'],
}, async ({ page, browser, request, apiURL }) => {
  test.setTimeout(180_000);
  page.setDefaultTimeout(15_000);
  const api = apiURL.replace(/\/$/, '');
  const artifacts = path.resolve(process.cwd(), 'playwright/artifacts');
  fs.mkdirSync(artifacts, { recursive: true });

  const anonymous = await request.get(`${api}${apiPath}/opcoes`);
  expect([401, 403]).toContain(anonymous.status());
  const optionsPending = page.waitForResponse(response => new URL(response.url()).pathname.endsWith(`${apiPath}/opcoes`));
  await page.goto('/relatorios/seguradoras', { waitUntil: 'domcontentloaded' });
  const optionsResponse = await optionsPending;
  expect(optionsResponse.status()).toBe(200);
  const options = await body(optionsResponse) as Opcoes;
  expect(options.empresaNome).toBeTruthy();
  expect(options.estados).toEqual(expect.arrayContaining(['SP', 'RJ', 'PR']));
  await expect(page.getByRole('heading', { name: 'Seguradoras', exact: true })).toBeVisible();
  const screen = page.locator('.sg-page');
  const initialAxe = await new AxeBuilder({ page }).include('.sg-page').analyze();
  expect(initialAxe.violations, JSON.stringify(initialAxe.violations, null, 2)).toEqual([]);
  await expect(page.getByLabel('Cidade')).toBeDisabled();
  await expect(page.getByRole('button', { name: /Exportar CSV/ })).toBeDisabled();
  await expect(page.getByRole('button', { name: /Baixar PDF/ })).toBeDisabled();

  const allResponse = await apiGet(page, api, '', { nome: 'QA26' });
  expect(allResponse.status()).toBe(200);
  const all = await body(allResponse) as Resultado;
  expect(all.linhas).toHaveLength(5);
  expect(all.linhas.map(row => row.nome)).toEqual(expect.arrayContaining([
    'QA26 Seguradora Alfa', 'QA26 Seguradora Beta', 'QA26 Seguradora Rio',
    'QA26 Seguradora sem localidade', formulaNome,
  ]));
  expect(all.linhas.some(row => row.nome.includes('Empresa B'))).toBe(false);
  expect(all.linhas.find(row => row.nome === 'QA26 Seguradora sem localidade')).toMatchObject({ estado: null, cidade: null });

  const partial = await apiGet(page, api, '', { nome: 'aLfA' });
  expect((await body(partial) as Resultado).linhas.map(row => row.nome)).toEqual(['QA26 Seguradora Alfa']);
  const noMatch = await apiGet(page, api, '', { nome: 'QA26 inexistente' });
  expect((await body(noMatch) as Resultado).linhas).toEqual([]);
  const active = await apiGet(page, api, '', { nome: 'QA26', ativo: 'true' });
  expect((await body(active) as Resultado).linhas).toHaveLength(4);
  const inactive = await apiGet(page, api, '', { nome: 'QA26', ativo: 'false' });
  expect((await body(inactive) as Resultado).linhas.map(row => row.nome)).toEqual(['QA26 Seguradora Beta']);
  const invalidStatus = await apiGet(page, api, '', { nome: 'QA26', ativo: 'undefined' });
  expect(invalidStatus.status()).toBe(400);
  const stateSp = await apiGet(page, api, '', { nome: 'QA26', estado: 'SP' });
  expect((await body(stateSp) as Resultado).linhas.map(row => row.nome)).toEqual(['QA26 Seguradora Alfa', 'QA26 Seguradora Beta']);
  const citySp = await apiGet(page, api, '', { nome: 'QA26', estado: 'SP', cidade: 'São Paulo' });
  expect((await body(citySp) as Resultado).linhas.map(row => row.nome)).toEqual(['QA26 Seguradora Alfa']);
  expect((await apiGet(page, api, '', { nome: 'QA26', cidade: 'São Paulo' })).status()).toBe(400);
  expect((await apiGet(page, api, '/cidades', { estado: '???' })).status()).toBe(400);
  const citiesSpResponse = await apiGet(page, api, '/cidades', { estado: 'SP' });
  expect(citiesSpResponse.status()).toBe(200);
  const citiesSp = await body(citiesSpResponse) as string[];
  expect(citiesSp).toEqual(expect.arrayContaining(['Campinas', 'São Paulo']));

  let releaseSp!: () => void;
  let markSpStarted!: () => void;
  const spGate = new Promise<void>(resolve => { releaseSp = resolve; });
  const spStarted = new Promise<void>(resolve => { markSpStarted = resolve; });
  const citiesMatcher = (url: URL) => url.pathname.endsWith(`${apiPath}/cidades`);
  const citiesHandler = async (route: Route) => {
    const uf = new URL(route.request().url()).searchParams.get('estado');
    if (uf === 'SP') {
      markSpStarted();
      await spGate;
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ data: ['Campinas', 'São Paulo'] }) });
      return;
    }
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ data: ['Rio de Janeiro'] }) });
  };
  await page.route(citiesMatcher, citiesHandler);
  const spResponsePending = page.waitForResponse(response => new URL(response.url()).pathname.endsWith(`${apiPath}/cidades`)
    && new URL(response.url()).searchParams.get('estado') === 'SP', { timeout: 45_000 });
  await page.getByLabel('Estado').selectOption('SP');
  await spStarted;
  const rjResponsePending = page.waitForResponse(response => new URL(response.url()).pathname.endsWith(`${apiPath}/cidades`)
    && new URL(response.url()).searchParams.get('estado') === 'RJ');
  await page.getByLabel('Estado').selectOption('RJ');
  expect((await rjResponsePending).status()).toBe(200);
  await expect(page.getByLabel('Cidade').getByRole('option', { name: 'Rio de Janeiro', exact: true })).toHaveCount(1);
  releaseSp();
  expect((await spResponsePending).status()).toBe(200);
  await expect(page.getByLabel('Cidade').getByRole('option', { name: 'Rio de Janeiro', exact: true })).toHaveCount(1);
  await expect(page.getByLabel('Cidade').getByRole('option', { name: 'São Paulo', exact: true })).toHaveCount(0);
  await page.unroute(citiesMatcher, citiesHandler);

  const citiesSpUiPending = page.waitForResponse(response => new URL(response.url()).pathname.endsWith(`${apiPath}/cidades`)
    && new URL(response.url()).searchParams.get('estado') === 'SP');
  await page.getByLabel('Estado').selectOption('SP');
  expect((await citiesSpUiPending).status()).toBe(200);
  await page.getByLabel('Cidade').selectOption('São Paulo');
  await page.getByLabel('Nome').fill('QA26 Seguradora');
  await page.getByLabel('Situação').selectOption('ATIVA');
  const uiFiltered = await consultar(page);
  expect(uiFiltered.linhas.map(row => row.nome)).toEqual(['QA26 Seguradora Alfa']);
  const resultRegion = page.getByRole('region', { name: /Resultado/ });
  await expect(resultRegion).toBeVisible();
  const resultAxe = await new AxeBuilder({ page }).include('.sg-page').analyze();
  expect(resultAxe.violations, JSON.stringify(resultAxe.violations, null, 2)).toEqual([]);
  await page.getByLabel('Nome').focus();
  await page.keyboard.press('Tab');
  await expect(page.getByLabel('Situação')).toBeFocused();
  await page.getByRole('button', { name: /Visualizar/ }).focus();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: /Exportar CSV/ })).toBeFocused();

  await page.getByLabel('Cidade').selectOption('Campinas');
  await page.getByLabel('Situação').selectOption('INATIVA');
  await expect(resultRegion).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Exportar CSV/ })).toBeDisabled();
  const uiOtherCity = await consultar(page);
  expect(uiOtherCity.linhas.map(row => row.nome)).toEqual(['QA26 Seguradora Beta']);

  await page.getByRole('button', { name: /Resetar filtros/ }).click();
  await expect(page.getByLabel('Nome')).toHaveValue('');
  await expect(page.getByLabel('Situação')).toHaveValue('');
  await expect(page.getByLabel('Estado')).toHaveValue('');
  await expect(page.getByLabel('Cidade')).toBeDisabled();
  await page.getByLabel('Nome').fill('QA26');
  const visibleAll = await consultar(page);
  expect(visibleAll.linhas).toHaveLength(5);
  expect(visibleAll.linhas.some(row => row.nome === formulaNome)).toBe(true);

  const performance = [];
  for (const [volume, prefix] of [[10, 'REL26PERF-10-'], [100, 'REL26PERF-100-'], [1000, 'REL26PERF-1000-']] as const) {
    const startedAt = Date.now();
    const response = await apiGet(page, api, '', { nome: prefix });
    expect(response.status()).toBe(200);
    expect((await body(response) as Resultado).linhas).toHaveLength(volume);
    const responseMs = Date.now() - startedAt;
    expect(responseMs, `consulta de ${volume} seguradoras`).toBeLessThan(2000);
    performance.push({ volume, responseMs });
  }
  await page.getByLabel('Nome').fill('REL26PERF-1000-');
  const renderStartedAt = Date.now();
  expect((await consultar(page)).linhas).toHaveLength(1000);
  await expect(page.locator('.sg-page tbody tr')).toHaveCount(1000);
  const renderMs = Date.now() - renderStartedAt;
  expect(renderMs, 'renderização de 1000 seguradoras').toBeLessThan(5000);
  await page.getByLabel('Nome').fill('QA26');
  expect((await consultar(page)).linhas).toHaveLength(5);
  await page.screenshot({ path: path.join(artifacts, 'relatorio-seguradoras-26.png'), fullPage: true });

  const csvPath = path.join(artifacts, 'relatorio-seguradoras-26.csv');
  const csvDownload = page.waitForEvent('download');
  await page.getByRole('button', { name: /Exportar CSV/ }).click();
  await (await csvDownload).saveAs(csvPath);
  const csv = fs.readFileSync(csvPath, 'utf8');
  expect(csv.charCodeAt(0)).toBe(0xfeff);
  expect(csv).toContain("'=1+1 QA26 Seguradora fórmula");
  expect(csv).not.toContain('QA26 Seguradora Empresa B');

  const pdfPath = path.join(artifacts, 'relatorio-seguradoras-26.pdf');
  const pdfDownload = page.waitForEvent('download');
  const pdfResponsePending = page.waitForResponse(response => new URL(response.url()).pathname.endsWith(`${apiPath}/pdf`));
  await page.getByRole('button', { name: /Baixar PDF/ }).click();
  expect((await pdfResponsePending).status()).toBe(200);
  await (await pdfDownload).saveAs(pdfPath);
  expect(fs.readFileSync(pdfPath).subarray(0, 5).toString('ascii')).toBe('%PDF-');

  for (const width of [320, 375, 390, 768, 1024, 1280, 1440, 1920]) {
    await page.setViewportSize({ width, height: 844 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth), `overflow em ${width}px`)
      .toBeLessThanOrEqual(width);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: path.join(artifacts, 'relatorio-seguradoras-26-mobile.png'), fullPage: true });

  await page.getByLabel('Nome').fill('QA26 sem correspondência');
  const empty = await consultar(page);
  expect(empty.linhas).toEqual([]);
  await expect(page.getByText('Nenhuma seguradora corresponde aos filtros.')).toBeVisible();
  const emptyAxe = await new AxeBuilder({ page }).include('.sg-page').analyze();
  expect(emptyAxe.violations, JSON.stringify(emptyAxe.violations, null, 2)).toEqual([]);
  const emptyPdfPath = path.join(artifacts, 'relatorio-seguradoras-26-vazio.pdf');
  const emptyPdfDownload = page.waitForEvent('download');
  await page.getByRole('button', { name: /Baixar PDF/ }).click();
  expect((await page.waitForResponse(response => new URL(response.url()).pathname.endsWith(`${apiPath}/pdf`))).status()).toBe(200);
  await (await emptyPdfDownload).saveAs(emptyPdfPath);
  expect(fs.readFileSync(emptyPdfPath).subarray(0, 5).toString('ascii')).toBe('%PDF-');

  const userB = process.env.PLAYWRIGHT_DEV_EMPRESA_B_USER;
  const passwordB = process.env.PLAYWRIGHT_DEV_EMPRESA_B_PASSWORD;
  expect(userB).toBeTruthy();
  expect(passwordB).toBeTruthy();
  const contextB = await browser.newContext({ baseURL: new URL(page.url()).origin });
  let tenantBRows: string[] = [];
  try {
    const pageB = await contextB.newPage();
    await login(pageB, userB!, passwordB!);
    const responseB = await apiGet(pageB, api, '', { nome: 'QA26' }, '2');
    expect(responseB.status()).toBe(200);
    const resultB = await body(responseB) as Resultado;
    tenantBRows = resultB.linhas.map(row => row.nome);
    expect(tenantBRows).toEqual(['QA26 Seguradora Empresa B']);
  } finally {
    await contextB.close();
  }

  const actorPassword = process.env.PLAYWRIGHT_DEV_REPORT_ACTOR_PASSWORD;
  expect(actorPassword).toBeTruthy();
  const checkActor = async (email: string, expected: number) => {
    const actorContext = await browser.newContext({ baseURL: new URL(page.url()).origin });
    try {
      const actorPage = await actorContext.newPage();
      await login(actorPage, email, actorPassword!);
      const response = await apiGet(actorPage, api, '/opcoes', {}, '1');
      expect(response.status()).toBe(expected);
      const logout = await actorPage.request.post(`${api}/auth/logout`, {
        headers: { Authorization: `Bearer ${await token(actorPage)}`, 'X-Tenant-Id': '1' },
      });
      expect(logout.status()).toBe(204);
      return response.status();
    } finally {
      await actorContext.close();
    }
  };
  const explicitPermission = await checkActor('qa.rel24.viewer@neritech.test', 200);
  const withoutPermission = await checkActor('qa.rel24.noaccess@neritech.test', 403);

  fs.writeFileSync(path.join(artifacts, 'relatorio-seguradoras-26-counts.json'), JSON.stringify({
    allRows: all.linhas.length, activeRows: (await body(active) as Resultado).linhas.length,
    inactiveRows: (await body(inactive) as Resultado).linhas.length, partialSearchRows: (await body(partial) as Resultado).linhas.length,
    invalidStatus: invalidStatus.status(),
    states: options.estados.filter(uf => ['SP', 'RJ', 'PR'].includes(uf)),
    citiesSP: citiesSp.filter(city => ['Campinas', 'São Paulo'].includes(city)),
    filters: { stateSpRows: (await body(stateSp) as Resultado).linhas.length, citySpRows: (await body(citySp) as Resultado).linhas.length },
    cityRace: { newerStateKept: true, staleSpResponseIgnored: true }, tenantBRows,
    accessibility: { initial: initialAxe.violations.length, results: resultAxe.violations.length, empty: emptyAxe.violations.length },
    keyboardFocusOrder: ['Nome', 'Situação', 'Visualizar', 'Exportar CSV'],
    viewports: [320, 375, 390, 768, 1024, 1280, 1440, 1920],
    permissions: { anonymous: anonymous.status(), admin: optionsResponse.status(), explicit: explicitPermission, noAccess: withoutPermission },
    csvFormulaNeutralized: true, staleResultClearedWhenFiltersChange: true, emptyRows: empty.linhas.length,
    performance: { queries: performance, render1000Ms: renderMs },
  }, null, 2));
});
