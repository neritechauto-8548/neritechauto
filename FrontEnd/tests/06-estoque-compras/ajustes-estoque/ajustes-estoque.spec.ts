import { expect, test, type APIRequestContext, type Page } from '../../../playwright/fixtures/index';
import AxeBuilder from '@axe-core/playwright';

test.use({ video: 'off', trace: 'off', screenshot: 'off' });

test('Ajustes de estoque registra saldo, sincroniza persistência e preserva histórico', {
  tag: ['@regression', '@estoque', '@ajustes-estoque', '@authentication', '@write', '@e2e'],
}, async ({ page, request, apiURL }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Estoque & Compras', exact: true }).click();
  await expect(page.getByRole('link', { name: 'Transferências de estoque', exact: true })).toHaveCount(0);
  await page.getByRole('link', { name: 'Ajustes de estoque', exact: true }).click();
  await page.waitForURL('**/correcoes-estoque');
  await expect(page.getByRole('heading', { level: 1, name: 'Ajustes de estoque' })).toBeVisible();
  const sessao = await sessaoTenant(page);
  const codigo = 'QA-AJ-E2E-ESTOQUE';
  let produto = await localizarProduto(request, apiURL, sessao, codigo);

  if (!produto) {
    const criacao = await request.post(`${apiURL}/v1/produtos`, {
      headers: sessao.headers,
      data: {
        empresaId: sessao.tenantId,
        codigoInterno: codigo,
        nome: 'Produto QA Ajustes de estoque',
        marca: 'QA NERITECH',
        tipoProduto: 'PECA',
        precoCusto: 1,
        precoVenda: 2,
        quantidadeEstoque: 0,
        ativo: true,
      },
    });
    expect(criacao.status()).toBe(201);
    const body = await criacao.json();
    produto = body.data ?? body;
  }

  const saldoOriginal = Number(produto.quantidadeAtual ?? 0);
  const saldoNovo = Number((saldoOriginal + 1).toFixed(2));
  const motivo = `QA-AJ-E2E ajuste ${Date.now()}`;
  let ajusteRegistrado = false;
  try {
    const busca = page.waitForResponse(response => response.request().method() === 'GET'
      && new URL(response.url()).pathname.endsWith('/v1/movimentacoes-estoque/ajustes/produtos')
      && new URL(response.url()).searchParams.get('busca') === codigo);
    await page.getByPlaceholder('Buscar por nome ou código').fill(codigo);
    expect((await busca).status()).toBe(200);
    const opcao = page.getByRole('button', { name: /Produto QA Ajustes de estoque/ });
    await opcao.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByText('Produto selecionado')).toBeVisible();
    const buscaSemResultado = page.waitForResponse(response => response.request().method() === 'GET'
      && new URL(response.url()).pathname.endsWith('/v1/movimentacoes-estoque/ajustes/produtos')
      && new URL(response.url()).searchParams.get('busca') === `${codigo}-sem-match`);
    await page.getByPlaceholder('Buscar por nome ou código').fill(`${codigo}-sem-match`);
    expect((await buscaSemResultado).status()).toBe(200);
    await expect(page.getByText('Produto selecionado')).toHaveCount(0);
    const novaBusca = page.waitForResponse(response => response.request().method() === 'GET'
      && new URL(response.url()).pathname.endsWith('/v1/movimentacoes-estoque/ajustes/produtos')
      && new URL(response.url()).searchParams.get('busca') === codigo);
    await page.getByPlaceholder('Buscar por nome ou código').fill(codigo);
    expect((await novaBusca).status()).toBe(200);
    await page.getByRole('button', { name: /Produto QA Ajustes de estoque/ }).focus();
    await page.keyboard.press('Enter');
    await page.getByLabel('Novo saldo contado').fill(String(saldoOriginal));
    await expect(page.getByRole('button', { name: 'Registrar ajuste', exact: true })).toBeDisabled();
    await page.getByLabel('Novo saldo contado').fill(String(saldoNovo));
    await page.getByLabel('Motivo do ajuste').fill(motivo);

    const gravacao = page.waitForResponse(response => response.request().method() === 'POST'
      && new URL(response.url()).pathname.endsWith('/v1/movimentacoes-estoque/ajustes'));
    await page.getByRole('button', { name: 'Registrar ajuste', exact: true }).click();
    const respostaGravacao = await gravacao;
    expect(respostaGravacao.status()).toBe(201);
    const envelope = await respostaGravacao.json();
    const movimento = envelope.data ?? envelope;
    ajusteRegistrado = true;
    expect(movimento.tipoMovimentacao).toBe('AJUSTE');
    expect(movimento.subtipoMovimentacao).toBe('ACRESCIMO');
    expect(Number(movimento.quantidade)).toBe(1);
    expect(Number(movimento.quantidadeAnterior)).toBe(saldoOriginal);
    expect(Number(movimento.quantidadeAtual)).toBe(saldoNovo);
    expect(movimento.motivo).toBe(motivo);
    expect(Number(movimento.usuarioResponsavel)).toBeGreaterThan(0);

    const produtoAtualizadoResponse = await request.get(`${apiURL}/v1/produtos/${produto.id}`, { headers: sessao.headers });
    expect(produtoAtualizadoResponse.status()).toBe(200);
    const produtoEnvelope = await produtoAtualizadoResponse.json();
    expect(Number((produtoEnvelope.data ?? produtoEnvelope).quantidadeEstoque)).toBe(saldoNovo);

    const estoquesResponse = await request.get(
      `${apiURL}/v1/estoques/empresa/${sessao.tenantId}/produto/${produto.id}?page=0&size=10`,
      { headers: sessao.headers },
    );
    expect(estoquesResponse.status()).toBe(200);
    const estoquesEnvelope = await estoquesResponse.json();
    const estoques = estoquesEnvelope.data ?? estoquesEnvelope;
    expect(Number(estoques.content[0].quantidadeAtual)).toBe(saldoNovo);
    await expect(page.getByText('Ajuste registrado')).toBeVisible();
    await expect(page.getByRole('row').filter({ hasText: motivo })).toBeVisible();

    const historicoUrl = `${apiURL}/v1/movimentacoes-estoque/ajustes/empresa/${sessao.tenantId}`;
    const primeiraPaginaResponse = await request.get(
      `${historicoUrl}?page=0&size=1&sort=dataMovimentacao,desc&sort=id,desc`, { headers: sessao.headers },
    );
    expect(primeiraPaginaResponse.status()).toBe(200);
    const primeiraPaginaEnvelope = await primeiraPaginaResponse.json();
    const primeiraPagina = primeiraPaginaEnvelope.data ?? primeiraPaginaEnvelope;
    expect(primeiraPagina.content).toHaveLength(1);
    expect(primeiraPagina.content[0].id).toBe(movimento.id);
    expect(primeiraPagina.content[0].tipoMovimentacao).toBe('AJUSTE');
    expect(primeiraPagina.content[0].empresaId).toBe(sessao.tenantId);
    if (primeiraPagina.totalPages > 1) {
      const segundaPaginaResponse = await request.get(
        `${historicoUrl}?page=1&size=1&sort=dataMovimentacao,desc&sort=id,desc`, { headers: sessao.headers },
      );
      expect(segundaPaginaResponse.status()).toBe(200);
      const segundaPaginaEnvelope = await segundaPaginaResponse.json();
      const segundaPagina = segundaPaginaEnvelope.data ?? segundaPaginaEnvelope;
      expect(segundaPagina.content).toHaveLength(1);
      expect(segundaPagina.content[0].id).not.toBe(primeiraPagina.content[0].id);
      expect(segundaPagina.content[0].tipoMovimentacao).toBe('AJUSTE');
    }

    const semAlteracao = await request.post(`${apiURL}/v1/movimentacoes-estoque/ajustes`, {
      headers: sessao.headers,
      data: { empresaId: sessao.tenantId, produtoId: produto.id, quantidadeAtual: saldoNovo, motivo: 'QA no-op' },
    });
    expect(semAlteracao.status()).toBe(409);
    const saldoDepoisDoNoop = await request.get(`${apiURL}/v1/produtos/${produto.id}`, { headers: sessao.headers });
    const saldoDepoisEnvelope = await saldoDepoisDoNoop.json();
    expect(Number((saldoDepoisEnvelope.data ?? saldoDepoisEnvelope).quantidadeEstoque)).toBe(saldoNovo);

    for (const dadosInvalidos of [
      { empresaId: sessao.tenantId, produtoId: produto.id, quantidadeAtual: -0.01, motivo: 'QA negativo' },
      { empresaId: sessao.tenantId, produtoId: produto.id, quantidadeAtual: 1.234, motivo: 'QA precisão' },
      { empresaId: sessao.tenantId, produtoId: produto.id, quantidadeAtual: 2, motivo: '   ' },
    ]) {
      const rejeitado = await request.post(`${apiURL}/v1/movimentacoes-estoque/ajustes`, {
        headers: sessao.headers, data: dadosInvalidos,
      });
      expect(rejeitado.status()).toBe(422);
    }
    const aposValidacoes = await request.get(`${apiURL}/v1/produtos/${produto.id}`, { headers: sessao.headers });
    const aposValidacoesEnvelope = await aposValidacoes.json();
    expect(Number((aposValidacoesEnvelope.data ?? aposValidacoesEnvelope).quantidadeEstoque)).toBe(saldoNovo);

    for (const width of [320, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      const semOverflowDoAlvo = await page.locator('main.ajustes-page').evaluate(element =>
        element.scrollWidth <= element.clientWidth);
      expect(semOverflowDoAlvo, `a tela de ajustes não deve transbordar em ${width}px`).toBe(true);
    }
    const acessibilidade = await new AxeBuilder({ page }).include('main.ajustes-page')
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
    expect(acessibilidade.violations.map(item => `${item.id}: ${item.help}`)).toEqual([]);
  } finally {
    if (ajusteRegistrado) {
      const restauracao = await request.post(`${apiURL}/v1/movimentacoes-estoque/ajustes`, {
        headers: sessao.headers,
        data: {
          empresaId: sessao.tenantId,
          produtoId: produto.id,
          quantidadeAtual: saldoOriginal,
          motivo: `QA-AJ-E2E restauração do saldo após teste ${Date.now()}`,
        },
      });
      expect(restauracao.status()).toBe(201);
    }
  }
});

test('Ajustes de estoque exige autenticação e rejeita empresa informada fora da sessão', {
  tag: ['@regression', '@estoque', '@ajustes-estoque', '@security', '@multiempresa'],
}, async ({ page, request, apiURL }) => {
  await page.goto('/correcoes-estoque');
  const sessao = await sessaoTenant(page);

  const anonima = await request.get(`${apiURL}/v1/movimentacoes-estoque/ajustes/empresa/${sessao.tenantId}`, {
    headers: { 'X-Tenant-Id': String(sessao.tenantId) },
  });
  expect([401, 403]).toContain(anonima.status());

  const empresaManipulada = sessao.tenantId + 1;
  const cruzada = await request.get(`${apiURL}/v1/movimentacoes-estoque/ajustes/produtos?empresaId=${empresaManipulada}&tipoProduto=PECA`, {
    headers: sessao.headers,
  });
  expect(cruzada.status()).toBe(403);
});

async function localizarProduto(request: APIRequestContext, apiURL: string,
  sessao: { tenantId: number; headers: Record<string, string> }, codigo: string) {
  const resposta = await request.get(`${apiURL}/v1/movimentacoes-estoque/ajustes/produtos?empresaId=${sessao.tenantId}&tipoProduto=PECA&busca=${encodeURIComponent(codigo)}&page=0&size=10`, {
    headers: sessao.headers,
  });
  expect(resposta.status()).toBe(200);
  const envelope = await resposta.json();
  const page = envelope.data ?? envelope;
  return page.content.find((item: { codigoInterno: string }) => item.codigoInterno === codigo) ?? null;
}

async function sessaoTenant(page: Page) {
  const sessao = await page.evaluate(() => {
    const token = JSON.parse(localStorage.getItem('ng-matero-token') ?? 'null');
    const empresa = JSON.parse(localStorage.getItem('tenantId') ?? 'null');
    const tenantId = typeof empresa === 'object' ? empresa?.id ?? empresa?.empresaId ?? empresa?.tenantId : empresa;
    return { accessToken: token?.access_token ?? token?.token, tenantId: Number(tenantId) };
  });
  expect(sessao.accessToken).toBeTruthy();
  expect(sessao.tenantId).toBeGreaterThan(0);
  return {
    tenantId: sessao.tenantId,
    headers: { Authorization: `Bearer ${sessao.accessToken}`, 'X-Tenant-Id': String(sessao.tenantId) },
  };
}
