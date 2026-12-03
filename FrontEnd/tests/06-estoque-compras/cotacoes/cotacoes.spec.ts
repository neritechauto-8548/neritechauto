import { expect, test, type Page } from '../../../playwright/fixtures/index';
import AxeBuilder from '@axe-core/playwright';

type Sessao = { accessToken: string; tenantId: number };

async function sessaoTenant(page: Page): Promise<Sessao> {
  const sessao = await page.evaluate(() => {
    const token = JSON.parse(localStorage.getItem('ng-matero-token') ?? 'null');
    const empresa = JSON.parse(localStorage.getItem('tenantId') ?? 'null');
    const tenantId = typeof empresa === 'object'
      ? empresa?.id ?? empresa?.empresaId ?? empresa?.tenantId
      : empresa;
    return { accessToken: token?.access_token ?? token?.token, tenantId: Number(tenantId) };
  });
  expect(sessao.accessToken).toBeTruthy();
  expect(sessao.tenantId).toBeGreaterThan(0);
  return sessao;
}

function cabecalhos(sessao: Sessao) {
  return {
    Authorization: `Bearer ${sessao.accessToken}`,
    'X-Tenant-Id': String(sessao.tenantId),
  };
}

test('Cotações usa a sessão DEV e restringe a consulta à empresa autenticada', {
  tag: ['@regression', '@estoque', '@cotacoes', '@authentication', '@security'],
}, async ({ page }) => {
  const resposta = page.waitForResponse(response => response.request().method() === 'GET'
    && new URL(response.url()).pathname.endsWith('/api/v1/cotacoes'));
  await page.goto('/produtos-servicos/cotacoes');
  const api = await resposta;
  const sessao = await sessaoTenant(page);
  expect(api.status()).toBe(200);
  expect(new URL(api.url()).searchParams.get('empresaId')).toBe(String(sessao.tenantId));
  expect(api.request().headers().authorization).toMatch(/^Bearer\s+\S+/);
  expect(Number(api.request().headers()['x-tenant-id'])).toBe(sessao.tenantId);
  await expect(page.getByRole('heading', { level: 1, name: 'Cotações' })).toBeVisible();
});

test('a listagem diferencia falha de vazio e o detalhe mantém retry sem redirecionar', {
  tag: ['@regression', '@estoque', '@cotacoes', '@resilience'],
}, async ({ page }) => {
  let tentativas = 0;
  await page.route('**/api/v1/cotacoes**', async route => {
    const url = new URL(route.request().url());
    if (url.pathname.endsWith('/api/v1/cotacoes') && route.request().method() === 'GET') {
      tentativas += 1;
      if (tentativas === 1) {
        await route.fulfill({ status: 503, contentType: 'application/json', json: { message: 'Cotações indisponíveis no teste' } });
        return;
      }
      await route.fulfill({ status: 200, contentType: 'application/json', json: { data: [], code: null, errors: null, timestamp: new Date().toISOString() } });
      return;
    }
    await route.continue();
  });

  await page.goto('/produtos-servicos/cotacoes');
  const lista = page.locator('.cartao-lista');
  await expect(lista.getByRole('alert')).toContainText('Cotações indisponíveis no teste');
  await expect(lista.getByText('Não há dados')).toHaveCount(0);
  await lista.getByRole('button', { name: 'Tentar novamente' }).click();
  await expect(lista.getByText('Não há dados')).toBeVisible();
  expect(tentativas).toBe(2);

  await page.unroute('**/api/v1/cotacoes**');
  await page.goto('/produtos-servicos/cotacoes/999999999999999');
    await expect(page.locator('.detalhe-pagina').getByRole('alert')).toBeVisible();
  await expect(page).toHaveURL(/\/produtos-servicos\/cotacoes\/999999999999999$/);
  await page.locator('.detalhe-pagina').getByRole('button', { name: 'Tentar novamente' }).click();
  await expect(page.locator('.detalhe-pagina').getByRole('alert')).toBeVisible();
  await expect(page).toHaveURL(/\/produtos-servicos\/cotacoes\/999999999999999$/);
});

test('cria, edita, confirma e remove uma cotação fictícia com persistência DEV', {
  tag: ['@regression', '@estoque', '@cotacoes', '@write', '@business', '@integration'],
}, async ({ page, request, apiURL }) => {
  await page.goto('/produtos-servicos/cotacoes');
  const sessao = await sessaoTenant(page);
  const headers = cabecalhos(sessao);
  const prefixo = `QACOT${Date.now()}`;
  let produtoId: number | undefined;
  let insumoId: number | undefined;
  let fornecedorId: number | undefined;
  let cotacaoId: number | undefined;
  let cotacaoExcluida = false;

  try {
    const funcionarioResposta = await request.get(`${apiURL}/v1/cotacoes/opcoes/funcionarios?empresaId=${sessao.tenantId}`, { headers });
    expect(funcionarioResposta.status()).toBe(200);
    const funcionariosEnvelope = await funcionarioResposta.json();
    const funcionarios = funcionariosEnvelope.data ?? funcionariosEnvelope;
    expect(Array.isArray(funcionarios)).toBe(true);
    expect(funcionarios.length).toBeGreaterThan(0);

    const produtoResposta = await request.post(`${apiURL}/v1/produtos`, {
      headers,
      data: {
        empresaId: sessao.tenantId,
        codigoInterno: prefixo,
        nome: `${prefixo} peça de homologação`,
        marca: 'QA Cotações',
        tipoProduto: 'PECA',
        precoCusto: 1,
        precoVenda: 1,
        quantidadeEstoque: 0,
      },
    });
    expect(produtoResposta.status()).toBe(201);
    const produtoEnvelope = await produtoResposta.json();
    produtoId = Number((produtoEnvelope.data ?? produtoEnvelope).id);
    expect(produtoId).toBeGreaterThan(0);

    const insumoResposta = await request.post(`${apiURL}/v1/produtos`, {
      headers,
      data: {
        empresaId: sessao.tenantId,
        codigoInterno: `${prefixo}-INS`,
        nome: `${prefixo} insumo de homologação`,
        marca: 'QA Cotações',
        tipoProduto: 'INSUMO',
        precoCusto: 1,
        precoVenda: 1,
        quantidadeEstoque: 0,
      },
    });
    expect(insumoResposta.status()).toBe(201);
    const insumoEnvelope = await insumoResposta.json();
    insumoId = Number((insumoEnvelope.data ?? insumoEnvelope).id);
    expect(insumoId).toBeGreaterThan(0);

    const fornecedorResposta = await request.post(`${apiURL}/v1/fornecedores`, {
      headers,
      data: {
        empresaId: sessao.tenantId,
        tipoPessoa: 'JURIDICA',
        razaoSocial: `${prefixo} razão social de homologação`,
        nomeFantasia: `${prefixo} fornecedor de homologação`,
        classificacao: 'OUTROS',
        ativo: true,
      },
    });
    expect(fornecedorResposta.status()).toBe(201);
    const fornecedorCriado = await fornecedorResposta.json();
    fornecedorId = Number(fornecedorCriado.id ?? fornecedorCriado.data?.id);
    expect(fornecedorId).toBeGreaterThan(0);

    await page.getByRole('button', { name: 'Nova cotação' }).click();
    const drawer = page.locator('.nt-cotacoes-edicao .cotacao-drawer');
    await expect(drawer.getByRole('heading', { name: 'Criação da cotação' })).toBeVisible();
    await expect.poll(() => drawer.locator('select option').count()).toBeGreaterThan(1);
    await drawer.locator('select').selectOption({ index: 1 });
    const campoData = drawer.locator('input[type="date"]');
    const dataOriginal = await campoData.inputValue();
    const botaoSalvar = drawer.getByRole('button', { name: 'Cadastrar cotação' });
    let chamadasDeCriacao = 0;
    page.on('request', requestEvento => {
      if (requestEvento.method() === 'POST'
        && new URL(requestEvento.url()).pathname.endsWith('/api/v1/cotacoes')) chamadasDeCriacao += 1;
    });
    await campoData.fill('');
    await botaoSalvar.click();
    await expect(drawer.getByRole('alert')).toHaveText('Informe a data de criação.');
    await expect(campoData).toBeFocused();
    expect(chamadasDeCriacao).toBe(0);
    await campoData.fill(dataOriginal);
    await drawer.locator('select').selectOption({ index: 0 });
    await botaoSalvar.click();
    await expect(drawer.getByRole('alert')).toHaveText('Selecione o funcionário responsável.');
    await expect(drawer.locator('select')).toBeFocused();
    expect(chamadasDeCriacao).toBe(0);
    await drawer.locator('select').selectOption({ index: 1 });

    await drawer.getByRole('button', { name: 'Adicionar item' }).click();
    await drawer.getByRole('button', { name: /Peças$/ }).click();
    const seletor = page.locator('.nt-cotacoes-selecao .selecao-drawer');
    const buscaCatalogo = seletor.getByRole('searchbox', { name: 'Pesquisar peças' });
    await buscaCatalogo.fill(prefixo);
    const linhaProduto = seletor.locator('tbody tr').filter({ hasText: `${prefixo} peça de homologação` });
    await expect(linhaProduto).toBeVisible();
    await linhaProduto.click();
    await seletor.getByRole('button', { name: 'Incluir peças' }).click();
    await expect(drawer.getByRole('button', { name: 'Adicionar item' })).toBeFocused();
    await drawer.getByRole('button', { name: 'Adicionar item' }).click();
    await drawer.getByRole('button', { name: /Insumos$/ }).click();
    const seletorInsumo = page.locator('.nt-cotacoes-selecao .selecao-drawer');
    await seletorInsumo.getByRole('searchbox', { name: 'Pesquisar insumos' }).fill(`${prefixo}-INS`);
    const linhaInsumo = seletorInsumo.locator('tbody tr').filter({ hasText: `${prefixo} insumo de homologação` });
    await expect(linhaInsumo).toBeVisible();
    await linhaInsumo.click();
    await seletorInsumo.getByRole('button', { name: 'Incluir insumos' }).click();
    await expect(drawer.locator('.campo-quantidade')).toHaveCount(2);
    const quantidades = drawer.locator('.campo-quantidade');
    for (const valorInvalido of ['0', '-1', '1.001', '10000000000']) {
      await quantidades.nth(0).fill(valorInvalido);
      await botaoSalvar.click();
      await expect(drawer.getByRole('alert')).toContainText('quantidades positivas com até duas casas decimais');
      await expect(quantidades.nth(0)).toBeFocused();
      expect(chamadasDeCriacao).toBe(0);
    }
    await quantidades.nth(0).fill('1.25');
    await quantidades.nth(1).fill('0.75');

    await page.route('**/api/v1/cotacoes', async route => {
      if (route.request().method() === 'POST') {
        await route.fulfill({ status: 503, contentType: 'application/json', json: { message: 'Cotações indisponíveis no teste' } });
        return;
      }
      await route.continue();
    });
    const respostaFalhaCriacao = page.waitForResponse(response => response.request().method() === 'POST'
      && new URL(response.url()).pathname.endsWith('/api/v1/cotacoes'));
    await botaoSalvar.click();
    expect((await respostaFalhaCriacao).status()).toBe(503);
    await expect(drawer.getByRole('alert')).toContainText('Cotações indisponíveis no teste');
    await expect(quantidades.nth(0)).toHaveValue('1.25');
    await expect(quantidades.nth(1)).toHaveValue('0.75');
    await page.unroute('**/api/v1/cotacoes');

    const respostaCriacao = page.waitForResponse(response => response.request().method() === 'POST'
      && new URL(response.url()).pathname.endsWith('/api/v1/cotacoes'));
    await drawer.getByRole('button', { name: 'Cadastrar cotação' }).click();
    const criada = await respostaCriacao;
    expect(criada.status()).toBe(201);
    const cotacaoEnvelope = await criada.json();
    cotacaoId = Number((cotacaoEnvelope.data ?? cotacaoEnvelope).id);
    expect(cotacaoId).toBeGreaterThan(0);
    expect(chamadasDeCriacao).toBe(2);
    await expect(page).toHaveURL(new RegExp(`/produtos-servicos/cotacoes/${cotacaoId}$`));
    await expect(page.locator('.detalhe-pagina .campo-quantidade').nth(0)).toHaveValue('1.25');
    await expect(page.locator('.detalhe-pagina .campo-quantidade').nth(1)).toHaveValue('0.75');

    await page.goto('/produtos-servicos/cotacoes');
    const pesquisaCotacoes = page.getByRole('textbox', { name: 'Pesquisar cotações' });
    const respostaPesquisa = page.waitForResponse(response => response.request().method() === 'GET'
      && new URL(response.url()).pathname.endsWith('/api/v1/cotacoes')
      && new URL(response.url()).searchParams.get('search') === String(cotacaoId));
    await pesquisaCotacoes.fill(String(cotacaoId));
    expect((await respostaPesquisa).status()).toBe(200);
    const linhaCotacao = page.locator('.cartao-lista tbody tr.linha-clicavel').filter({ hasText: `Cotação: ${cotacaoId}` });
    await expect(linhaCotacao).toHaveCount(1);
    await linhaCotacao.click();
    await expect(page).toHaveURL(new RegExp(`/produtos-servicos/cotacoes/${cotacaoId}$`));

    await page.locator('.detalhe-pagina .campo-quantidade').nth(0).fill('2.50');
    const respostaEdicao = page.waitForResponse(response => response.request().method() === 'PUT'
      && new URL(response.url()).pathname.endsWith(`/api/v1/cotacoes/${cotacaoId}`));
    await page.locator('.detalhe-pagina .acoes-rodape').getByRole('button', { name: 'Salvar' }).click();
    expect((await respostaEdicao).status()).toBe(200);

    const leitura = await request.get(`${apiURL}/v1/cotacoes/${cotacaoId}?empresaId=${sessao.tenantId}`, { headers });
    expect(leitura.status()).toBe(200);
    const quotePersistida = (await leitura.json()).data;
    expect(Number(quotePersistida.itens[0].quantidade)).toBe(2.5);
    expect(Number(quotePersistida.itens[1].quantidade)).toBe(0.75);

    const linhaPeca = page.locator('.detalhe-pagina .tabela-itens tbody tr').filter({ hasText: `${prefixo} peça de homologação` });
    await linhaPeca.getByRole('checkbox', { name: `Selecionar ${prefixo} peça de homologação para vincular fornecedores` }).check();
    const botaoVincular = page.locator('.detalhe-pagina .cartao-itens').getByRole('button', { name: 'Vincular fornecedores' });
    await botaoVincular.click();
    let drawerFornecedores = page.getByRole('dialog', { name: 'Vincular fornecedores' });
    await expect(drawerFornecedores).toBeVisible();
    const checkboxFornecedor = drawerFornecedores.getByRole('checkbox', { name: `${prefixo} fornecedor de homologação` });
    await checkboxFornecedor.check();
    const respostaVinculo = page.waitForResponse(response => response.request().method() === 'POST'
      && new URL(response.url()).pathname.endsWith(`/api/v1/cotacoes/${cotacaoId}/itens/${quotePersistida.itens[0].id}/fornecedores`));
    await drawerFornecedores.getByRole('button', { name: 'Vincular fornecedores' }).click();
    expect((await respostaVinculo).status()).toBe(200);
    await expect(drawerFornecedores).toBeHidden();
    const leituraComFornecedor = await request.get(`${apiURL}/v1/cotacoes/${cotacaoId}?empresaId=${sessao.tenantId}`, { headers });
    expect((await leituraComFornecedor.json()).data.itens[0].fornecedores.map((fornecedor: { id: number }) => fornecedor.id))
      .toContain(fornecedorId);

    await linhaPeca.getByRole('checkbox').check();
    await botaoVincular.click();
    drawerFornecedores = page.getByRole('dialog', { name: 'Vincular fornecedores' });
    await drawerFornecedores.getByRole('checkbox', { name: `${prefixo} fornecedor de homologação` }).uncheck();
    await drawerFornecedores.getByRole('button', { name: 'Vincular fornecedores' }).click();
    let confirmacaoFornecedor = page.getByRole('dialog', { name: 'Remover fornecedor' });
    await expect(confirmacaoFornecedor).toBeVisible();
    await confirmacaoFornecedor.getByRole('button', { name: 'Cancelar' }).click();
    await expect(confirmacaoFornecedor).toBeHidden();
    const leituraCancelamentoFornecedor = await request.get(`${apiURL}/v1/cotacoes/${cotacaoId}?empresaId=${sessao.tenantId}`, { headers });
    expect((await leituraCancelamentoFornecedor.json()).data.itens[0].fornecedores.map((fornecedor: { id: number }) => fornecedor.id))
      .toContain(fornecedorId);
    await drawerFornecedores.getByRole('button', { name: 'Vincular fornecedores' }).click();
    confirmacaoFornecedor = page.getByRole('dialog', { name: 'Remover fornecedor' });
    const respostaDesvinculo = page.waitForResponse(response => response.request().method() === 'DELETE'
      && new URL(response.url()).pathname.endsWith(`/api/v1/cotacoes/${cotacaoId}/itens/${quotePersistida.itens[0].id}/fornecedores/${fornecedorId}`));
    await confirmacaoFornecedor.getByRole('button', { name: 'Remover fornecedor' }).click();
    expect((await respostaDesvinculo).status()).toBe(204);
    await expect(drawerFornecedores).toBeHidden();
    const leituraSemFornecedor = await request.get(`${apiURL}/v1/cotacoes/${cotacaoId}?empresaId=${sessao.tenantId}`, { headers });
    expect((await leituraSemFornecedor.json()).data.itens[0].fornecedores).toHaveLength(0);

    const chamadasDelete: string[] = [];
    page.on('request', requestEvento => {
      if (requestEvento.method() === 'DELETE'
        && new URL(requestEvento.url()).pathname.endsWith(`/api/v1/cotacoes/${cotacaoId}`)) chamadasDelete.push(requestEvento.url());
    });
    await page.locator('.detalhe-pagina .acoes-titulo .botao-vermelho').click();
    let confirmacao = page.getByRole('dialog', { name: 'Remover cotação' });
    await confirmacao.getByRole('button', { name: 'Cancelar' }).click();
    await expect(confirmacao).toBeHidden();
    expect(chamadasDelete).toHaveLength(0);

    await page.locator('.detalhe-pagina .acoes-titulo .botao-vermelho').click();
    confirmacao = page.getByRole('dialog', { name: 'Remover cotação' });
    const respostaExclusao = page.waitForResponse(response => response.request().method() === 'DELETE'
      && new URL(response.url()).pathname.endsWith(`/api/v1/cotacoes/${cotacaoId}`));
    await confirmacao.getByRole('button', { name: 'Remover cotação', exact: true }).click();
    expect((await respostaExclusao).status()).toBe(204);
    cotacaoExcluida = true;
    const leituraRemovida = await request.get(`${apiURL}/v1/cotacoes/${cotacaoId}?empresaId=${sessao.tenantId}`, { headers });
    expect(leituraRemovida.status()).toBe(404);
  } finally {
    if (cotacaoId && !cotacaoExcluida) {
      const resposta = await request.delete(`${apiURL}/v1/cotacoes/${cotacaoId}?empresaId=${sessao.tenantId}`, { headers });
      expect([204, 404]).toContain(resposta.status());
    }
    if (fornecedorId) {
      const resposta = await request.delete(`${apiURL}/v1/fornecedores/${fornecedorId}`, { headers });
      expect([204, 404]).toContain(resposta.status());
    }
    if (insumoId) {
      const resposta = await request.delete(`${apiURL}/v1/produtos/${insumoId}`, { headers });
      expect([204, 404]).toContain(resposta.status());
    }
    if (produtoId) {
      const resposta = await request.delete(`${apiURL}/v1/produtos/${produtoId}`, { headers });
      expect([204, 404]).toContain(resposta.status());
    }
  }
});

test('listagem e seletores mantêm acessibilidade e largura útil em 320, 768 e 1440 px', {
  tag: ['@regression', '@estoque', '@cotacoes', '@accessibility', '@responsive'],
}, async ({ page }) => {
  await page.goto('/produtos-servicos/cotacoes');
  await expect(page.getByRole('heading', { level: 1, name: 'Cotações' })).toBeVisible();
  const auditoria = await new AxeBuilder({ page })
    .include('.cotacoes-pagina')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  expect(auditoria.violations.map(({ id, impact, description, nodes }) => ({
    id,
    impact,
    description,
    elements: nodes.map(({ target, failureSummary }) => ({ target, failureSummary })),
  }))).toEqual([]);

  await page.evaluate(() => document.documentElement.classList.remove('theme-dark'));
  const auditoriaTemaClaro = await new AxeBuilder({ page })
    .include('.cotacoes-pagina')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  expect(auditoriaTemaClaro.violations.map(({ id, impact, description, nodes }) => ({
    id,
    impact,
    description,
    elements: nodes.map(({ target, failureSummary }) => ({ target, failureSummary })),
  }))).toEqual([]);

  for (const width of [320, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    const pagina = page.locator('.cotacoes-pagina');
    let medidas = await pagina.evaluate(element => ({ scrollWidth: element.scrollWidth, clientWidth: element.clientWidth }));
    try {
      await expect.poll(async () => {
        medidas = await pagina.evaluate(element => ({ scrollWidth: element.scrollWidth, clientWidth: element.clientWidth }));
        return medidas.scrollWidth <= medidas.clientWidth + 1;
      }, { timeout: 5000, message: `A tela não deve exceder a largura disponível em ${width}px` }).toBe(true);
    } catch (error) {
      throw new Error(`Overflow da tela em ${width}px: ${JSON.stringify(medidas)}. ${String(error)}`);
    }
  }

  await page.setViewportSize({ width: 320, height: 900 });
  await page.getByRole('button', { name: 'Nova cotação' }).click();
  const drawer = page.locator('.nt-cotacoes-edicao .cotacao-drawer');
  await expect(drawer).toBeVisible();
  expect(await drawer.evaluate(element => element.getBoundingClientRect().width <= window.innerWidth)).toBe(true);
  expect(await drawer.evaluate(element => element.contains(document.activeElement))).toBe(true);
  const auditoriaDrawer = await new AxeBuilder({ page })
    .include('.nt-cotacoes-edicao .cotacao-drawer')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  expect(auditoriaDrawer.violations.map(({ id, impact, description, nodes }) => ({
    id,
    impact,
    description,
    elements: nodes.map(({ target, failureSummary }) => ({ target, failureSummary })),
  }))).toEqual([]);
  const tabelaRolavel = drawer.locator('.cartao-itens > .tabela-scroll');
  await expect(tabelaRolavel).toHaveRole('region', { name: 'Itens da cotação com rolagem horizontal' });
  await expect(tabelaRolavel).toHaveAttribute('tabindex', '0');
  const dimensoesTabela = await tabelaRolavel.evaluate(element => ({ scrollWidth: element.scrollWidth, clientWidth: element.clientWidth }));
  expect(dimensoesTabela.scrollWidth).toBeGreaterThan(dimensoesTabela.clientWidth);
  await tabelaRolavel.focus();
  await expect(tabelaRolavel).toBeFocused();
  await page.keyboard.press('ArrowRight');
  expect(await tabelaRolavel.evaluate(element => element.scrollLeft)).toBeGreaterThan(0);
  const adicionarItem = drawer.getByRole('button', { name: 'Adicionar item' });
  await adicionarItem.click();
  await drawer.getByRole('button', { name: /Peças O\.S\.$/ }).click();
  const seletorOS = page.locator('.nt-cotacoes-selecao .selecao-drawer');
  const pesquisaOS = seletorOS.getByRole('searchbox', { name: 'Pesquisar itens O.S.' });
  await expect(seletorOS).toBeVisible();
  expect(await seletorOS.evaluate(element => element.contains(document.activeElement))).toBe(true);
  await page.keyboard.press('Tab');
  await expect(pesquisaOS).toBeFocused();
  await expect(seletorOS.getByText('Nenhum item de O.S. disponível')).toBeVisible();
  const auditoriaSeletor = await new AxeBuilder({ page })
    .include('.nt-cotacoes-selecao .selecao-drawer')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  expect(auditoriaSeletor.violations.map(({ id, impact, description, nodes }) => ({
    id,
    impact,
    description,
    elements: nodes.map(({ target, failureSummary }) => ({ target, failureSummary })),
  }))).toEqual([]);
  await seletorOS.getByRole('button', { name: 'Cancelar' }).click();
  await expect(seletorOS).toBeHidden();
  await expect(adicionarItem).toBeFocused();
  await drawer.getByRole('button', { name: 'Cancelar' }).click();
  await expect(drawer).toBeHidden();
  await expect(page.getByRole('button', { name: 'Nova cotação' })).toBeFocused();
});
