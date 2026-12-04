import { readFile } from 'node:fs/promises';
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '../../../playwright/fixtures/index';

test('exige sessão autenticada antes de abrir Importações', { tag: ['@regression', '@integracoes', '@security', '@readonly'] }, async ({ page }) => {
  await page.goto('/auth/login', { waitUntil: 'domcontentloaded' });
  await page.context().clearCookies();
  await page.evaluate(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  await page.goto('/importacoes/visual', { waitUntil: 'domcontentloaded' });
  await expect(page).toHaveURL(/\/auth\/login/);
});

test('abre Importações, pesquisa os modelos e mantém a tela utilizável nas larguras principais', { tag: ['@regression', '@integracoes', '@smoke', '@readonly', '@a11y', '@visual'] }, async ({ page }) => {
  await page.goto('/importacoes/visual', { waitUntil: 'domcontentloaded' });

  await expect(page.getByRole('heading', { level: 1, name: 'Importações' })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Tipos de importação' })).toBeVisible();

  const busca = page.getByRole('textbox', { name: 'Buscar tipo de importação' });
  await busca.fill('Serviços');
  const tipos = page.getByRole('navigation', { name: 'Tipos de importação' });
  await expect(tipos.getByRole('button', { name: 'Serviços' })).toBeVisible();
  await expect(tipos.getByRole('button', { name: 'Clientes' })).toHaveCount(0);
  await tipos.getByRole('button', { name: 'Serviços' }).click();
  await expect(page.getByRole('heading', { level: 2, name: 'Serviços' })).toBeVisible();
  await expect(page.getByText('Código do Serviço', { exact: true })).toBeVisible();

  const modelos = ['Clientes', 'Fornecedores', 'Veículos', 'Serviços', 'Peças', 'NCM', 'Plano de contas', 'Financeiro', 'Ordens de serviço'];
  await busca.fill('');
  for (const modelo of modelos) {
    await tipos.getByRole('button', { name: modelo }).click();
    const campos = await page.locator('.importacao-dialog .grade-campos .campo > b').allTextContents();
    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: /Baixar modelo CSV/ }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/^modelo-[a-z0-9-]+\.csv$/);
    const caminho = await download.path();
    expect(caminho).not.toBeNull();
    const conteudoModelo = await readFile(caminho!, 'utf8');
    expect(conteudoModelo.startsWith('\uFEFF')).toBe(true);
    const cabecalho = conteudoModelo.replace(/^\uFEFF/, '').split(/\r?\n/, 1)[0]
      .split(';').map(celula => celula.slice(1, -1).replaceAll('""', '"'));
    expect(cabecalho).toEqual(campos);
  }

  for (const width of [320, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    const semOverflow = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
    expect(semOverflow, `a tela não deve ter overflow horizontal em ${width}px`).toBe(true);
  }

  const auditoria = await new AxeBuilder({ page })
    .include('.importacao-backdrop')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  if (auditoria.violations.length) {
    console.error(JSON.stringify(auditoria.violations.map(violacao => ({
      id: violacao.id,
      help: violacao.help,
      nodes: violacao.nodes.map(no => ({ target: no.target, html: no.html, summary: no.failureSummary })),
    })), null, 2));
  }
  expect(auditoria.violations.map(violacao => ({ id: violacao.id, impact: violacao.impact, description: violacao.description }))).toEqual([]);
});
