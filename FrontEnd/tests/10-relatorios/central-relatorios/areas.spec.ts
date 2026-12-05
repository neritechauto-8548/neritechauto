import { expect, test, type Page } from '../../../playwright/fixtures/index';
import AxeBuilder from '@axe-core/playwright';
import fs from 'node:fs';
import path from 'node:path';

type Linha = { areaId: number; area: string; areaAtiva: boolean; subareaId: number | null; subarea: string | null; subareaAtiva: boolean | null };
type Resultado = { empresa: string; totalAreas: number; totalSubareas: number; linhas: Linha[] };
const apiPath = '/v1/relatorios/areas';
const formulaArea = '=1+1 QA25 Área fórmula';
const formulaSubarea = '+1 QA25 Subárea fórmula';

async function token(page: Page): Promise<string> {
  return page.evaluate(() => {
    const session = JSON.parse(localStorage.getItem('ng-matero-token') ?? 'null');
    return String(session?.access_token ?? '');
  });
}

function query(overrides: Record<string, string> = {}): string {
  return new URLSearchParams({ descricao: 'QA25', ...overrides }).toString();
}

async function apiGet(page: Page, apiURL: string, values: Record<string, string> = {}) {
  return page.request.get(`${apiURL.replace(/\/$/, '')}${apiPath}?${query(values)}`, {
    headers: { Authorization: `Bearer ${await token(page)}`, 'X-Tenant-Id': '1' },
  });
}

async function resultado(response: { json(): Promise<any> }): Promise<Resultado> {
  const payload = await response.json();
  return (payload?.data ?? payload) as Resultado;
}

async function consultar(page: Page): Promise<Resultado> {
  const pending = page.waitForResponse(response => new URL(response.url()).pathname.replace(/\/$/, '').endsWith(apiPath));
  await page.getByRole('button', { name: /Visualizar/ }).click();
  const response = await pending;
  expect(response.status(), response.status() === 200 ? undefined : await response.text()).toBe(200);
  return await resultado(response);
}

async function login(page: Page, email: string, password: string): Promise<void> {
  await page.goto('/auth/login', { waitUntil: 'domcontentloaded' });
  await page.locator('#email').fill(email);
  await page.locator('#password').fill(password);
  const responsePending = page.waitForResponse(response => response.request().method() === 'POST'
    && new URL(response.url()).pathname.endsWith('/api/auth/login'));
  await page.getByRole('button', { name: /acessar/i }).click();
  expect((await responsePending).status()).toBe(200);
  await page.waitForURL(url => !url.pathname.includes('/auth/login'));
}

test('Relatório Áreas — busca, hierarquia, situações independentes, exportação, tenant e acesso', {
  tag: ['@regression', '@relatorios', '@integration', '@security', '@multiempresa'],
}, async ({ page, browser, request, apiURL }) => {
  test.setTimeout(180_000);
  page.setDefaultTimeout(15_000);
  const api = apiURL.replace(/\/$/, '');
  const artifacts = path.resolve(process.cwd(), 'playwright/artifacts');
  fs.mkdirSync(artifacts, { recursive: true });

  const anonymous = await request.get(`${api}${apiPath}?${query()}`);
  expect([401, 403]).toContain(anonymous.status());
  await page.goto('/relatorios/areas', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: 'Áreas', exact: true })).toBeVisible();
  const screen = page.locator('.ar-page');
  const initialAxe = await new AxeBuilder({ page }).include('.ar-page').analyze();
  expect(initialAxe.violations, JSON.stringify(initialAxe.violations, null, 2)).toEqual([]);
  await expect(page.getByRole('button', { name: /Exportar CSV/ })).toBeDisabled();
  await expect(page.getByRole('button', { name: /Baixar PDF/ })).toBeDisabled();

  const all = await apiGet(page, api);
  expect(all.status()).toBe(200);
  const allResult = await resultado(all);
  const rowsA = allResult.linhas.filter(row => row.area.includes('QA25'));
  expect(rowsA).toHaveLength(5);
  expect(allResult.totalAreas).toBe(4);
  expect(allResult.totalSubareas).toBe(4);
  expect(rowsA.map(row => row.area)).toEqual(expect.arrayContaining([
    'QA25 Área Alfa', 'QA25 Área Beta', 'QA25 Área sem subárea', formulaArea,
  ]));
  expect(rowsA.find(row => row.area === 'QA25 Área sem subárea')).toMatchObject({ subareaId: null, subarea: null, subareaAtiva: null });
  expect(rowsA.some(row => row.area === 'QA25 Área Empresa B')).toBe(false);

  const partial = await apiGet(page, api, { descricao: 'AlfA' });
  const partialResult = await resultado(partial);
  expect(partial.status()).toBe(200);
  expect(partialResult.linhas.map(row => row.subarea)).toEqual(['QA25 Subárea Alfa ativa', 'QA25 Subárea Alfa inativa']);
  expect(partialResult.totalAreas).toBe(1);

  const inactiveAreas = await apiGet(page, api, { situacaoAreas: 'INATIVAS' });
  const inactiveAreaResult = await resultado(inactiveAreas);
  expect(inactiveAreaResult.linhas.map(row => row.area)).toEqual(['QA25 Área Beta']);
  expect(inactiveAreaResult.linhas[0].subarea).toBe('QA25 Subárea Beta ativa');
  expect(inactiveAreaResult.totalAreas).toBe(1);

  const activeSubareas = await apiGet(page, api, { situacaoSubareas: 'ATIVAS' });
  const activeSubareaResult = await resultado(activeSubareas);
  expect(activeSubareaResult.totalAreas).toBe(4);
  expect(activeSubareaResult.totalSubareas).toBe(2);
  expect(activeSubareaResult.linhas).toHaveLength(4);
  expect(activeSubareaResult.linhas.some(row => row.area === 'QA25 Área sem subárea' && row.subareaId === null)).toBe(true);
  expect(activeSubareaResult.linhas.some(row => row.subarea === 'QA25 Subárea Alfa inativa')).toBe(false);

  const inactiveSubareas = await apiGet(page, api, { situacaoSubareas: 'INATIVAS' });
  const inactiveSubareaResult = await resultado(inactiveSubareas);
  expect(inactiveSubareaResult.totalAreas).toBe(4);
  expect(inactiveSubareaResult.totalSubareas).toBe(2);
  expect(inactiveSubareaResult.linhas.some(row => row.subarea === 'QA25 Subárea Alfa inativa')).toBe(true);
  expect(inactiveSubareaResult.linhas.some(row => row.subarea === formulaSubarea)).toBe(true);

  const noMatch = await apiGet(page, api, { descricao: 'QA25 sem correspondência' });
  expect(noMatch.status()).toBe(200);
  expect((await resultado(noMatch)).linhas).toEqual([]);
  const invalidStatus = await apiGet(page, api, { situacaoAreas: 'EXCLUIDAS' });
  expect(invalidStatus.status()).toBe(400);

  await page.getByLabel('Descrição').fill('QA25');
  await page.getByLabel('Situação das áreas').selectOption('INATIVAS');
  const visibleInactive = await consultar(page);
  expect(visibleInactive.linhas.map(row => row.area)).toEqual(['QA25 Área Beta']);
  const resultRegion = page.getByRole('region', { name: /Resultado/ });
  await expect(resultRegion).toBeVisible();
  const resultAxe = await new AxeBuilder({ page }).include('.ar-page').analyze();
  expect(resultAxe.violations, JSON.stringify(resultAxe.violations, null, 2)).toEqual([]);
  await page.getByLabel('Descrição').focus();
  await page.keyboard.press('Tab');
  await expect(page.getByLabel('Situação das áreas')).toBeFocused();
  await page.getByRole('button', { name: /Visualizar/ }).focus();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: /Exportar CSV/ })).toBeFocused();
  await page.screenshot({ path: path.join(artifacts, 'relatorio-areas-25.png'), fullPage: true });

  await page.getByLabel('Situação das áreas').selectOption('TODAS');
  await expect(resultRegion).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Exportar CSV/ })).toBeDisabled();
  await page.getByRole('button', { name: /Visualizar/ }).click();
  await expect(page.getByRole('region', { name: /Resultado/ })).toBeVisible();
  const csvPath = path.join(artifacts, 'relatorio-areas-25.csv');
  const csvDownload = page.waitForEvent('download');
  await page.getByRole('button', { name: /Exportar CSV/ }).click();
  await (await csvDownload).saveAs(csvPath);
  const csv = fs.readFileSync(csvPath, 'utf8');
  expect(csv.charCodeAt(0)).toBe(0xfeff);
  expect(csv).toContain("'=1+1 QA25 Área fórmula");
  expect(csv).toContain("'+1 QA25 Subárea fórmula");

  const pdfPath = path.join(artifacts, 'relatorio-areas-25.pdf');
  const pdfDownload = page.waitForEvent('download');
  const pdfResponsePending = page.waitForResponse(response => new URL(response.url()).pathname.endsWith(`${apiPath}/pdf`));
  await page.getByRole('button', { name: /Baixar PDF/ }).click();
  const pdfResponse = await pdfResponsePending;
  expect(pdfResponse.status()).toBe(200);
  await (await pdfDownload).saveAs(pdfPath);
  expect(fs.readFileSync(pdfPath).subarray(0, 5).toString('ascii')).toBe('%PDF-');

  for (const width of [320, 375, 390, 768, 1024, 1280, 1440, 1920]) {
    await page.setViewportSize({ width, height: 844 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth), `overflow em ${width}px`)
      .toBeLessThanOrEqual(width);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: path.join(artifacts, 'relatorio-areas-25-mobile.png'), fullPage: true });

  const emptyPdfPath = path.join(artifacts, 'relatorio-areas-25-vazio.pdf');
  await page.getByLabel('Descrição').fill('QA25 sem correspondência');
  await expect(page.getByRole('button', { name: /Baixar PDF/ })).toBeDisabled();
  const empty = await consultar(page);
  expect(empty.linhas).toEqual([]);
  await expect(page.getByText('Nenhuma área corresponde aos filtros.')).toBeVisible();
  const emptyAxe = await new AxeBuilder({ page }).include('.ar-page').analyze();
  expect(emptyAxe.violations, JSON.stringify(emptyAxe.violations, null, 2)).toEqual([]);
  const emptyPdfDownload = page.waitForEvent('download');
  await page.getByRole('button', { name: /Baixar PDF/ }).click();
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
    const responseB = await pageB.request.get(`${api}${apiPath}?${query()}`, {
      headers: { Authorization: `Bearer ${await token(pageB)}`, 'X-Tenant-Id': '2' },
    });
    expect(responseB.status()).toBe(200);
    const resultB = await resultado(responseB);
    tenantBRows = resultB.linhas.map(row => row.area);
    expect(tenantBRows).toEqual(['QA25 Área Empresa B']);
    expect(resultB.totalAreas).toBe(1);
    expect(resultB.totalSubareas).toBe(1);
  } finally {
    await contextB.close();
  }

  const actorPassword = process.env.PLAYWRIGHT_DEV_REPORT_ACTOR_PASSWORD;
  expect(actorPassword).toBeTruthy();
  const validarAcesso = async (email: string, statusEsperado: number) => {
    const actorContext = await browser.newContext({ baseURL: new URL(page.url()).origin });
    try {
      const actorPage = await actorContext.newPage();
      await login(actorPage, email, actorPassword!);
      const response = await actorPage.request.get(`${api}${apiPath}?${query()}`, {
        headers: { Authorization: `Bearer ${await token(actorPage)}`, 'X-Tenant-Id': '1' },
      });
      expect(response.status()).toBe(statusEsperado);
      const logout = await actorPage.request.post(`${api}/auth/logout`, {
        headers: { Authorization: `Bearer ${await token(actorPage)}`, 'X-Tenant-Id': '1' },
      });
      expect(logout.status()).toBe(204);
      return response.status();
    } finally {
      await actorContext.close();
    }
  };
  const explicitPermission = await validarAcesso('qa.rel24.viewer@neritech.test', 200);
  const withoutPermission = await validarAcesso('qa.rel24.noaccess@neritech.test', 403);

  fs.writeFileSync(path.join(artifacts, 'relatorio-areas-25-counts.json'), JSON.stringify({
    all: { areas: allResult.totalAreas, subareas: allResult.totalSubareas, qaRows: rowsA.length },
    partialSearchRows: partialResult.linhas.length,
    inactiveAreas: { areas: inactiveAreaResult.totalAreas, rows: inactiveAreaResult.linhas.length },
    activeSubareas: { areas: activeSubareaResult.totalAreas, subareas: activeSubareaResult.totalSubareas },
    inactiveSubareas: { areas: inactiveSubareaResult.totalAreas, subareas: inactiveSubareaResult.totalSubareas },
    invalidSituationStatus: invalidStatus.status(), emptyRows: empty.linhas.length,
    tenantBRows, accessibility: { initial: initialAxe.violations.length, results: resultAxe.violations.length, empty: emptyAxe.violations.length },
    viewports: [320, 375, 390, 768, 1024, 1280, 1440, 1920],
    permissions: { anonymous: anonymous.status(), admin: all.status(), explicit: explicitPermission, noAccess: withoutPermission },
    csvFormulaNeutralized: true, staleResultClearedWhenFiltersChange: true,
    keyboardFocusOrder: ['Descrição', 'Situação das áreas', 'Visualizar', 'Exportar CSV'],
  }, null, 2));
});
