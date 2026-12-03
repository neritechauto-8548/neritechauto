import { expect, test } from '../../playwright/fixtures/index';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';

const codigoProduto = 'QA-AJ-E2E-ESTOQUE';
const nomeProduto = 'Produto QA Ajustes de estoque';
const evidencias = path.resolve(process.cwd(), 'playwright/results/evidence/venda-direta');

async function ajustarSaldo(page: import('@playwright/test').Page, apiBase: string, saldoAlvo: number, motivo: string): Promise<void> {
  const sessao = await page.evaluate(() => {
    const storage = JSON.parse(localStorage.getItem('ng-matero-token') ?? '{}');
    const payload = storage.access_token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const claims = JSON.parse(atob(payload));
    return { token: storage.access_token as string, empresaId: Number(claims.empresaId) };
  });
  const headers = {
    Authorization: `Bearer ${sessao.token}`,
    'X-Tenant-Id': String(sessao.empresaId),
    Accept: 'application/json',
  };
  const consulta = await page.request.get(`${apiBase}/v1/movimentacoes-estoque/ajustes/produtos`, {
    headers,
    params: { empresaId: String(sessao.empresaId), tipoProduto: 'PECA', busca: codigoProduto, page: '0', size: '1' },
  });
  expect(consulta.status()).toBe(200);
  const envelope = await consulta.json();
  const produto = envelope?.data?.content?.[0] ?? envelope?.content?.[0];
  expect(produto?.codigoInterno).toBe(codigoProduto);
  const saldoAtual = Number(produto.quantidadeAtual ?? 0);
  expect(Number.isFinite(saldoAtual)).toBeTruthy();
  if (saldoAtual === saldoAlvo) return;

  const ajuste = await page.request.post(`${apiBase}/v1/movimentacoes-estoque/ajustes`, {
    headers,
    data: {
      empresaId: sessao.empresaId,
      produtoId: produto.id,
      quantidadeAtual: saldoAlvo,
      motivo,
      observacoes: 'Fixture temporária do controle VD13; saldo será restaurado ao final.',
    },
  });
  expect(ajuste.status()).toBe(201);
}

test('VD13: cria, edita, autoriza, consulta o financeiro e cancela pela UI real', {
  tag: ['@venda-direta', '@integration', '@write'],
}, async ({ page, apiURL, ambiente }) => {
  test.setTimeout(120_000);
  expect(ambiente).toBe('dev');
  await mkdir(evidencias, { recursive: true });
  const execucao = `VD13 QA ${new Date().toISOString()}`;
  const apiBase = apiURL.replace(/\/$/, '');
  const respostasFinanceiras: Array<{ termo: string | null; status: number }> = [];
  page.on('response', response => {
    const request = response.request();
    const url = new URL(response.url());
    if (request.method() !== 'GET' || !url.pathname.endsWith('/v1/financeiro/contas-receber')) return;
    respostasFinanceiras.push({ termo: url.searchParams.get('termo'), status: response.status() });
  });
  let vendaId: number | null = null;
  let numeroVenda = '';
  let situacaoVenda: 'ABERTA' | 'AUTORIZADA' | 'CANCELADA' | null = null;

  try {
    await page.goto('/pdv/venda-balcao', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { name: 'Caixa Rápido (PDV)' })).toBeVisible();
    await ajustarSaldo(page, apiBase, 2, `${execucao} — preparação reversível de estoque`);

    const vendedor = page.getByRole('combobox', { name: 'Operador de caixa e vendedor' });
    await vendedor.click();
    const opcaoVendedor = page.getByRole('option').first();
    await expect(opcaoVendedor).toBeVisible();
    await opcaoVendedor.click();

    const produto = page.getByRole('combobox', { name: 'Produto do catálogo' });
    await produto.fill(codigoProduto);
    const opcaoProduto = page.getByRole('option', { name: new RegExp(nomeProduto) });
    await expect(opcaoProduto).toBeVisible();
    await opcaoProduto.click();
    await expect(page.getByRole('spinbutton', { name: 'Quantidade' })).toBeVisible();
    await expect(page.getByRole('spinbutton', { name: 'Preço unitário' })).toBeVisible();
    await expect(page.getByRole('spinbutton', { name: 'Desconto percentual' })).toBeVisible();
    await expect(page.getByRole('combobox', { name: 'Forma de recebimento' })).toBeDisabled();
    await page.getByRole('button', { name: 'Incluir', exact: true }).click();

    const criacao = page.waitForResponse(response =>
      response.request().method() === 'POST'
        && new URL(response.url()).pathname.endsWith('/v1/ordens-servico/venda-balcao'));
    await page.getByRole('button', { name: 'Salvar rascunho', exact: true }).click();
    const respostaCriacao = await criacao;
    expect(respostaCriacao.status()).toBe(201);
    const corpo = await respostaCriacao.json();
    vendaId = Number(corpo?.data?.id ?? corpo?.id);
    numeroVenda = String(corpo?.data?.numeroOS ?? corpo?.numeroOS ?? '');
    expect(Number.isSafeInteger(vendaId) && vendaId > 0).toBeTruthy();
    expect(numeroVenda).toMatch(/^VD-/);
    situacaoVenda = 'ABERTA';
    await expect(page).toHaveURL(new RegExp(`/pdv/detalhe-venda/${vendaId}$`));
    await expect(page.locator('.sale-detail__status')).toHaveText('Aberta');

    await page.getByRole('link', { name: 'Editar', exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`/pdv/venda-balcao/${vendaId}$`));
    await page.getByRole('button', { name: `Remover ${nomeProduto}`, exact: true }).click();
    await page.getByRole('combobox', { name: 'Produto do catálogo' }).fill(codigoProduto);
    const produtoEditado = page.getByRole('option', { name: new RegExp(nomeProduto) });
    await expect(produtoEditado).toBeVisible();
    await produtoEditado.click();
    await page.getByRole('spinbutton', { name: 'Quantidade' }).fill('2');
    await page.getByRole('button', { name: 'Incluir', exact: true }).click();
    const edicao = page.waitForResponse(response =>
      response.request().method() === 'PUT'
        && new URL(response.url()).pathname.endsWith(`/v1/ordens-servico/venda-balcao/${vendaId}`));
    await page.getByRole('button', { name: 'Salvar alterações', exact: true }).click();
    expect((await edicao).status()).toBe(200);
    await expect(page).toHaveURL(new RegExp(`/pdv/detalhe-venda/${vendaId}$`));
    await expect(page.locator('.sale-detail__status')).toHaveText('Aberta');
    await expect(page.locator('tfoot')).toContainText('4,00');

    const autorizacao = page.waitForResponse(response =>
      response.request().method() === 'POST'
        && new URL(response.url()).pathname.endsWith(`/v1/ordens-servico/venda-balcao/${vendaId}/autorizar`));
    await page.getByRole('button', { name: 'Autorizar venda', exact: true }).click();
    const dialogAutorizacao = page.getByRole('dialog', { name: 'Autorizar venda direta' });
    await expect(dialogAutorizacao).toBeVisible();
    await dialogAutorizacao.getByRole('button', { name: 'Autorizar venda', exact: true }).click();
    expect((await autorizacao).status()).toBe(200);
    situacaoVenda = 'AUTORIZADA';
    await expect(page.locator('.sale-detail__status')).toHaveText('Autorizada');
    await page.screenshot({ path: path.join(evidencias, 'vd13-venda-autorizada.png'), fullPage: true });

    await page.getByRole('navigation', { name: 'Seções da venda' })
      .getByRole('button', { name: 'Financeiro', exact: true }).click();
    await expect(page.getByText(`Venda direta ${numeroVenda}`, { exact: true })).toBeVisible();
    expect(respostasFinanceiras.filter(resposta => resposta.termo === numeroVenda).map(resposta => resposta.status))
      .toContain(200);

    const cancelamento = page.waitForResponse(response =>
      response.request().method() === 'POST'
        && new URL(response.url()).pathname.endsWith(`/v1/ordens-servico/venda-balcao/${vendaId}/cancelar`));
    await page.getByRole('button', { name: 'Cancelar venda', exact: true }).click();
    const dialogCancelamento = page.getByRole('dialog', { name: 'Cancelar venda direta' });
    await expect(dialogCancelamento).toBeVisible();
    await dialogCancelamento.getByRole('button', { name: 'Cancelar venda', exact: true }).click();
    expect((await cancelamento).status()).toBe(200);
    situacaoVenda = 'CANCELADA';
    await expect(page.locator('.sale-detail__status')).toHaveText('Cancelada');
    await page.screenshot({ path: path.join(evidencias, 'vd13-venda-cancelada.png'), fullPage: true });
  } finally {
    let erroLimpeza: unknown;
    if (vendaId && situacaoVenda !== 'CANCELADA') {
      try {
        await page.goto(`/pdv/detalhe-venda/${vendaId}`, { waitUntil: 'domcontentloaded' });
        const cancelar = page.getByRole('button', { name: 'Cancelar venda', exact: true });
        await expect(cancelar).toBeVisible({ timeout: 15_000 });
        const respostaCancelamento = page.waitForResponse(response =>
          response.request().method() === 'POST'
            && new URL(response.url()).pathname.endsWith(`/v1/ordens-servico/venda-balcao/${vendaId}/cancelar`));
        await cancelar.click();
        const dialog = page.getByRole('dialog', { name: 'Cancelar venda direta' });
        await expect(dialog).toBeVisible();
        await dialog.getByRole('button', { name: 'Cancelar venda', exact: true }).click();
        expect((await respostaCancelamento).status()).toBe(200);
        situacaoVenda = 'CANCELADA';
        await expect(page.locator('.sale-detail__status')).toHaveText('Cancelada');
      } catch (erro) {
        erroLimpeza = erro;
      }
    }
    if (!vendaId || situacaoVenda !== 'AUTORIZADA') {
      await ajustarSaldo(page, apiBase, 0, `${execucao} — limpeza do saldo de teste`);
    }
    if (erroLimpeza) throw new Error('Não foi possível confirmar o cancelamento da venda de teste.', { cause: erroLimpeza });
  }
});
