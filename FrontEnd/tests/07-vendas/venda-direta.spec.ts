import { expect, test, type Page } from '../../playwright/fixtures/index';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';

test.use({ locale: 'pt-BR' });

const evidencias = path.resolve(process.cwd(), 'playwright/results/evidence/venda-direta');

async function abrirPdv(page: Page): Promise<void> {
  await page.goto('/pdv', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { level: 1, name: 'PDV', exact: true })).toBeVisible();
}

test('abre a central e consulta filtrada de Venda direta em três larguras', {
  tag: ['@smoke', '@venda-direta', '@responsive', '@a11y', '@integration'],
}, async ({ page }) => {
  test.setTimeout(90_000);
  await mkdir(evidencias, { recursive: true });

  for (const largura of [1440, 768, 320]) {
    await page.setViewportSize({ width: largura, height: 900 });
    await abrirPdv(page);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(largura);
    const consultarVendas = page.getByRole('link', { name: /Consultar vendas/ });
    await expect(consultarVendas).toBeVisible();
    await page.screenshot({ path: path.join(evidencias, `pdv-central-${largura}.png`), fullPage: true });

    if (largura === 320) {
      await consultarVendas.focus();
      await expect(consultarVendas).toBeFocused();
      await page.keyboard.press('Enter');
    } else {
      await consultarVendas.click();
    }
    await expect(page).toHaveURL(/\/pdv\/listar-vendas$/);
    const leitura = page.waitForResponse(response =>
      response.request().method() === 'GET' && response.url().includes('/venda-balcao/empresa/'));
    await page.reload({ waitUntil: 'domcontentloaded' });
    expect((await leitura).status()).toBe(200);
    await expect(page.getByRole('heading', { level: 1, name: /Venda direta/ })).toBeVisible();

    const pesquisa = page.getByLabel('Pesquisar vendas');
    const termo = `QA-SEM-RESULTADOS-${largura}-${Date.now()}`;
    const consultaFiltrada = page.waitForResponse(response => {
      if (response.request().method() !== 'GET' || !response.url().includes('/venda-balcao/empresa/')) return false;
      return new URL(response.url()).searchParams.get('busca') === termo;
    });
    await pesquisa.fill(termo);
    expect((await consultaFiltrada).status()).toBe(200);
    await expect(page.getByRole('cell', { name: /Não há dados/ })).toBeVisible();
    await expect(page.locator('.vd-state-message').filter({ hasText: 'Não há dados' })).toBeInViewport();
    await page.screenshot({ path: path.join(evidencias, `vendas-filtradas-${largura}.png`), fullPage: true });
  }
});
