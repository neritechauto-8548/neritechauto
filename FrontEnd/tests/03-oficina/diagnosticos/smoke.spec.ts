import { test, expect } from './../../../playwright/fixtures/index';
import path from 'node:path';

test('abre a listagem autenticada de diagnósticos e registra evidência visual', { tag: ["@regression","@write","@oficina","@smoke","@navigation","@security","@visual"] }, async ({ page }) => {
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
  await expect(page.locator('main.diagnostics-page')).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole('heading', { name: /Diagnósticos/ })).toBeVisible();
  await expect(page.getByText('Carregando diagnósticos…')).toBeHidden({ timeout: 20_000 });
  const linhas = await page.locator('main.diagnostics-page table tbody tr').count();
  if (linhas === 0) await expect(page.locator('main.diagnostics-page .state.empty')).toBeVisible();
  expect(eventosApi.filter(evento => evento.startsWith('200 GET ')).length, eventosApi.join('\n')).toBe(2);
  expect(errosPagina).toEqual([]);
  await page.screenshot({ path: 'playwright/results/evidence/diagnosticos-lista-auth.png', fullPage: true });
  console.log(`Respostas Diagnóstico: ${eventosApi.join(' | ')}`);

  await page.getByRole('button', { name: 'Novo diagnóstico' }).first().click();
  await expect(page.getByRole('heading', { name: 'Gerar diagnóstico' })).toBeVisible();
  await expect(page.getByText('Buscando veículos cadastrados…')).toBeHidden({ timeout: 20_000 });
  const veiculos = await page.locator('.vehicle-option').count();
  console.log(`Veículos exibidos no cadastro: ${veiculos}`);
  await page.screenshot({ path: 'playwright/results/evidence/diagnostico-novo-drawer.png', fullPage: true });
});
