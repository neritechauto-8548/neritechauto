import { expect, test } from '../../playwright/fixtures/index';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';

const evidencias = path.resolve(process.cwd(), 'playwright/results/evidence/venda-direta');

test('detalhe indisponível e formulário vazio são acessíveis e responsivos', {
  tag: ['@venda-direta', '@responsive', '@a11y', '@integration'],
}, async ({ page }) => {
  test.setTimeout(90_000);
  await mkdir(evidencias, { recursive: true });

  for (const largura of [1440, 768, 320]) {
    await page.setViewportSize({ width: largura, height: 900 });
    const detalhe = page.waitForResponse(response =>
      response.request().method() === 'GET' && response.url().includes('/venda-balcao/9007199254740991'));
    await page.goto('/pdv/detalhe-venda/9007199254740991', { waitUntil: 'domcontentloaded' });
    expect((await detalhe).status()).toBe(404);
    await expect(page.getByRole('heading', { name: 'Venda indisponível' })).toBeVisible();
    const voltar = page.getByRole('link', { name: 'Voltar às vendas' });
    await expect(voltar).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(largura);
    await page.screenshot({ path: path.join(evidencias, `detalhe-indisponivel-${largura}.png`), fullPage: true });

    if (largura === 320) {
      await voltar.focus();
      await expect(voltar).toBeFocused();
      await page.keyboard.press('Enter');
    } else {
      await voltar.click();
    }
    await expect(page).toHaveURL(/\/pdv\/listar-vendas$/);
    await page.goto('/pdv/venda-balcao', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { name: 'Caixa Rápido (PDV)' })).toBeVisible();
    await expect(page.getByRole('combobox', { name: 'Cliente vinculado' })).toBeVisible();
    await expect(page.getByRole('combobox', { name: 'Produto do catálogo' })).toBeVisible();
    await expect(page.getByRole('combobox', { name: 'Operador de caixa e vendedor' })).toBeVisible();
    await expect(page.getByRole('combobox', { name: 'Forma de recebimento' })).toBeDisabled();
    await expect(page.getByRole('spinbutton', { name: 'Quantidade' })).toBeVisible();
    await expect(page.getByRole('spinbutton', { name: 'Preço unitário' })).toBeVisible();
    await expect(page.getByRole('spinbutton', { name: 'Desconto percentual' })).toBeVisible();
    const salvar = page.getByRole('button', { name: 'Caixa Aguardando...' });
    await expect(salvar).toBeDisabled();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(largura);
    await page.screenshot({ path: path.join(evidencias, `formulario-vazio-${largura}.png`), fullPage: true });
  }
});

test('detalhe autorizado conserva conteúdo e navegação financeira nos três viewports', {
  tag: ['@venda-direta', '@responsive', '@a11y'],
}, async ({ page }) => {
  await mkdir(evidencias, { recursive: true });
  const vendaVisual = {
    id: 424242,
    empresaId: 7,
    numeroOS: 'VD-QA-VISUAL-424242',
    situacaoVenda: 'AUTORIZADA',
    valorTotal: 15,
    dataAbertura: '2026-12-03T10:15:00',
    nomeCliente: 'Cliente QA visual',
    nomeConsultor: 'Operador QA visual',
    produtos: [{
      id: 1, nomeProduto: 'Produto QA visual', fabricanteNome: 'Fabricante QA',
      codigoProduto: 'QA-424242', quantidade: 1, valorUnitario: 15,
      descontoPercentual: 0, descontoValor: 0, valorFinal: 15,
    }],
  };
  await page.route('**/v1/ordens-servico/venda-balcao/424242', route => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({ data: vendaVisual }),
  }));
  for (const largura of [1440, 768, 320]) {
    await page.setViewportSize({ width: largura, height: 900 });
    const consultaFinanceira = page.waitForResponse(response => {
      if (response.request().method() !== 'GET' || !response.url().includes('/v1/financeiro/contas-receber')) return false;
      return new URL(response.url()).searchParams.get('termo') === vendaVisual.numeroOS;
    });
    await page.goto('/pdv/detalhe-venda/424242', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { name: 'Lançamento - VD-QA-VISUAL-424242' })).toBeVisible();
    await expect(page.getByText('Produto QA visual')).toBeVisible();
    expect((await consultaFinanceira).status()).toBe(200);
    const financeiro = page.getByRole('navigation', { name: 'Seções da venda' })
      .getByRole('button', { name: 'Financeiro' });
    if (largura === 320) {
      await financeiro.focus();
      await expect(financeiro).toBeFocused();
      await page.keyboard.press('Enter');
    } else {
      await financeiro.click();
    }
    await expect(page.getByRole('heading', { name: 'Resumo financeiro' })).toBeVisible();
    await expect(page.getByText('Nenhum título financeiro vinculado a esta venda.')).toBeVisible();
    await expect(page.getByText('0,00').first()).toBeVisible();
    const tabelaFinanceira = page.getByRole('region', { name: 'Títulos financeiros. Use as setas para rolar a tabela.' });
    if (largura === 320) {
      await tabelaFinanceira.focus();
      await expect(tabelaFinanceira).toBeFocused();
      await page.keyboard.press('ArrowRight');
      expect(await tabelaFinanceira.evaluate(element => element.scrollLeft)).toBeGreaterThan(0);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(largura);
    await page.screenshot({ path: path.join(evidencias, `detalhe-financeiro-visual-${largura}.png`), fullPage: true });
  }
});
