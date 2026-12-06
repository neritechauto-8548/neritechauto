import { test, expect } from './../../../playwright/fixtures/index';
import AxeBuilder from '@axe-core/playwright';

test('abre a listagem autenticada de diagnósticos e registra evidência visual', { tag: ["@regression","@write","@oficina","@smoke","@navigation","@security","@visual"] }, async ({ page, browser }) => {
  test.setTimeout(60_000);
  const eventosApi: string[] = [];
  const errosPagina: string[] = [];
  page.on('pageerror', error => errosPagina.push(error.message));
  page.on('request', request => {
    if (/\/v1\/(diagnosticos|veiculos)/.test(request.url())) eventosApi.push(`REQUEST ${request.method()} ${new URL(request.url()).pathname}`);
  });
  page.on('response', async response => {
    if (/\/v1\/(diagnosticos|veiculos)/.test(response.url())) {
      let resumo = `${response.status()} ${response.request().method()} ${new URL(response.url()).pathname}`;
      try {
        const body = await response.json();
        const data = body?.data;
        const total = Array.isArray(data) ? data.length : Array.isArray(data?.content) ? data.content.length : 'n/a';
        resumo += ` dataCount=${total}`;
      } catch { /* resposta sem JSON */ }
      eventosApi.push(resumo);
    }
  });
  page.on('requestfailed', request => {
    if (/\/v1\/(diagnosticos|veiculos)/.test(request.url())) eventosApi.push(`FAILED ${request.method()} ${new URL(request.url()).pathname}: ${request.failure()?.errorText}`);
  });

  await page.goto('/diagnostico', { waitUntil: 'domcontentloaded' });
  await page.setViewportSize({ width: 1632, height: 838 });
  await expect(page.locator('section.diagnostics-page')).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole('heading', { name: /Diagnósticos/ })).toBeVisible();
  await expect(page.getByText('Carregando diagnósticos…')).toBeHidden({ timeout: 20_000 });
  const linhas = await page.locator('section.diagnostics-page table tbody tr').count();
  if (linhas === 0) await expect(page.locator('section.diagnostics-page .state.empty')).toBeVisible();
  expect(eventosApi.filter(evento => evento.startsWith('200 GET ')).length, eventosApi.join('\n')).toBe(2);
  expect(errosPagina).toEqual([]);
  const auditoriaLista = await new AxeBuilder({ page }).include('section.diagnostics-page').analyze();
  if (auditoriaLista.violations.length) console.log(JSON.stringify(auditoriaLista.violations.map(v => ({ id: v.id, nodes: v.nodes.map(n => ({ target: n.target, html: n.html, summary: n.failureSummary })) }))));
  expect(auditoriaLista.violations.map(violacao => `${violacao.id}: ${violacao.help}`)).toEqual([]);
  const contextoAnonimo = await browser.newContext({
    baseURL: new URL(page.url()).origin,
    storageState: { cookies: [], origins: [] },
  });
  try {
    const paginaAnonima = await contextoAnonimo.newPage();
    await paginaAnonima.goto('/diagnostico', { waitUntil: 'domcontentloaded' });
    await expect(paginaAnonima).toHaveURL(/\/auth\/login/);
    const apiAnonima = await paginaAnonima.evaluate(async () => (await fetch('/api/v1/diagnosticos')).status);
    expect([401, 403]).toContain(apiAnonima);
  } finally {
    await contextoAnonimo.close();
  }
  for (const largura of [320, 768, 1440]) {
    await page.setViewportSize({ width: largura, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth), `sem overflow horizontal em ${largura}px`)
      .toBeLessThanOrEqual(largura);
    await page.screenshot({ path: `playwright/results/evidence/diagnosticos-lista-${largura}.png`, fullPage: true });
  }
  let falharUmaVez = true;
  const interceptarFalha = async (route: import('@playwright/test').Route) => {
    if (falharUmaVez) {
      falharUmaVez = false;
      await route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ message: 'Indisponibilidade sintética de leitura.' }) });
      return;
    }
    await route.continue();
  };
  await page.route('**/api/v1/diagnosticos**', interceptarFalha);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.getByText('Não foi possível carregar os diagnósticos. Verifique seu acesso e tente novamente.')).toBeVisible();
  await page.getByRole('button', { name: 'Tentar novamente' }).click();
  await expect(page.getByText('Não foi possível carregar os diagnósticos. Verifique seu acesso e tente novamente.')).toBeHidden();
  await page.unroute('**/api/v1/diagnosticos**', interceptarFalha);
  console.log(`Respostas Diagnóstico: ${eventosApi.join(' | ')}`);

  await page.getByRole('button', { name: 'Novo diagnóstico' }).first().click();
  await expect(page.getByRole('heading', { name: 'Gerar diagnóstico' })).toBeVisible();
  await expect(page.getByText('Buscando veículos cadastrados…')).toBeHidden({ timeout: 20_000 });
  await page.setViewportSize({ width: 320, height: 900 });
  const auditoriaFormulario = await new AxeBuilder({ page }).include('.mat-mdc-dialog-container').analyze();
  if (auditoriaFormulario.violations.length) console.log(JSON.stringify(auditoriaFormulario.violations.map(v => ({ id: v.id, nodes: v.nodes.map(n => ({ target: n.target, html: n.html, summary: n.failureSummary })) }))));
  expect(auditoriaFormulario.violations.map(violacao => `${violacao.id}: ${violacao.help}`)).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth), 'sem overflow horizontal do drawer em 320px')
    .toBeLessThanOrEqual(320);
  const veiculos = await page.locator('.vehicle-option').count();
  console.log(`Veículos exibidos no cadastro: ${veiculos}`);
  await page.screenshot({ path: 'playwright/results/evidence/diagnostico-novo-drawer-320.png', fullPage: true });
});
