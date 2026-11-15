const { chromium } = require('@playwright/test');
(async () => {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ storageState: 'playwright/.auth/compras.json', viewport: { width: 1920, height: 1080 } });
  const page = await context.newPage();
  const api = [];
  page.on('response', r => { if (r.url().includes('/v1/financeiro/contas-bancarias')) api.push(`${r.status()} ${new URL(r.url()).pathname}`); });
  await page.goto('http://localhost:4200/financeiro/contas-bancarias', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(7000);
  const title = await page.locator('h1').first().textContent().catch(() => '');
  const listReady = title?.toLocaleLowerCase('pt-BR').includes('contas bancárias') || false;
  console.log(JSON.stringify({ url: page.url(), title, listReady, api, rows: await page.locator('tbody tr').count() }));
  if (listReady) {
    await page.screenshot({ path: 'artifacts/contas-bancarias-list.png', fullPage: true });
    await page.getByRole('button', { name: /Nova conta bancária/i }).click();
    await page.waitForTimeout(500);
    console.log(JSON.stringify({ cadastroDrawer: await page.getByRole('heading', { name: 'Nova conta bancária' }).count(), fields: await page.locator('.drawer-body .field').count() }));
    await page.screenshot({ path: 'artifacts/contas-bancarias-cadastro.png', fullPage: true });
    await page.getByRole('button', { name: /Fechar painel/i }).click();
    await page.getByRole('button', { name: /Filtrar/i }).click();
    console.log(JSON.stringify({ filtros: await page.locator('.drawer-body .field').count() }));
    await page.getByRole('button', { name: /Fechar painel/i }).click();
  }
  await browser.close();
})().catch(e => { console.error(e.message); process.exit(1); });
