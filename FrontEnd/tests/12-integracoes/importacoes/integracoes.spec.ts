import { expect, test } from './../../../playwright/fixtures/index';

test('Integrações exibe uma única identificação e aplica o tema à lista e ao painel', { tag: ["@regression","@integracoes","@smoke","@visual","@readonly"] }, async ({ page }, info) => {
  test.setTimeout(90_000);
  await page.goto('/configuracoes/integracoes', { waitUntil: 'commit' });
  const pagina = page.locator('.pagina-integracoes');
  const titulo = pagina.getByRole('heading', { level: 1, name: 'Integrações', exact: true });
  try {
    await expect(titulo).toBeVisible({ timeout: 20_000 });
  } catch (erro) {
    const carregando = page.getByRole('heading', { name: 'Carregando...', exact: true });
    if (!await carregando.or(page.getByRole('progressbar')).first().isVisible()) throw erro;
    await page.reload({ waitUntil: 'commit' });
    await expect(titulo).toBeVisible({ timeout: 35_000 });
  }
  await expect(pagina.getByText('Comercial Ultracar', { exact: true })).toHaveCount(0);
  await expect(pagina.getByText('Integrações', { exact: true })).toHaveCount(1);

  const busca = pagina.getByRole('searchbox', { name: 'Pesquisar integração' });
  const cilia = pagina.getByRole('article').filter({ has: page.getByRole('heading', { name: 'Importação Cilia' }) });
  const fraga = pagina.getByRole('article').filter({ has: page.getByRole('heading', { name: 'Catálogo Fraga' }) });
  for (const [escuro, superficie, campo] of [
    [true, 'rgb(38, 38, 38)', 'rgb(46, 46, 46)'],
    [false, 'rgb(255, 255, 255)', 'rgb(255, 255, 255)'],
  ] as const) {
    await page.locator('html').evaluate((raiz, ativo) => raiz.classList.toggle('theme-dark', ativo), escuro);
    await expect(busca.locator('..')).toHaveCSS('background-color', campo);
    await expect(fraga).toHaveCSS('background-color', superficie);
    if (escuro) {
      await expect(titulo).toHaveCSS('color', 'rgb(243, 244, 246)');
      const placeholder = await busca.evaluate(el => getComputedStyle(el, '::placeholder').color);
      expect(placeholder).toBe('rgb(191, 198, 208)');
      await expect(fraga.getByRole('heading')).toHaveCSS('color', 'rgb(243, 244, 246)');
      await expect(fraga.getByRole('button', { name: 'Saiba mais' })).toHaveCSS('color', 'rgb(190, 208, 255)');
      await page.screenshot({ path: info.outputPath('lista-escura.png') });
    }
    await cilia.getByRole('button', { name: /Configurar$/ }).click({ timeout: 12_000 });
    const painel = page.getByRole('dialog', { name: 'Importação Cilia' });
    await expect(painel).toHaveCSS('background-color', superficie);
    await expect(painel.getByLabel(/Cilia Token/)).toHaveCSS('background-color', campo);
    if (escuro) await page.screenshot({ path: info.outputPath('painel-escuro.png') });
    await painel.getByRole('button', { name: 'Cancelar' }).click();
    await expect(painel).toBeHidden();
  }

  await busca.fill('Fraga');
  await expect(fraga).toBeVisible();
  await expect(cilia).toHaveCount(0);
});
