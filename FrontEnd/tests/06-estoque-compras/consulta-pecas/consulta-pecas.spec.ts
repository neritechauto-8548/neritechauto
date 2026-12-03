import { expect, test, type Page } from '../../../playwright/fixtures/index';
import AxeBuilder from '@axe-core/playwright';

type Sessao = { accessToken: string; tenantId: number };
type ProdutoCriado = { id: number; nome: string; codigoInterno: string };

async function obterSessao(page: Page): Promise<Sessao> {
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

async function criarProduto(
  request: any,
  apiURL: string,
  sessao: Sessao,
  dados: Record<string, unknown>,
): Promise<ProdutoCriado> {
  const resposta = await request.post(`${apiURL}/v1/produtos`, {
    headers: { Authorization: `Bearer ${sessao.accessToken}`, 'X-Tenant-Id': String(sessao.tenantId) },
    data: {
      empresaId: sessao.tenantId,
      nome: dados.nome,
      codigoInterno: dados.codigoInterno,
      tipoProduto: 'PECA',
      marca: 'QA Consulta',
      precoCusto: 1,
      precoVenda: 2,
      quantidadeEstoque: 0,
      ativo: true,
      ...dados,
    },
  });
  expect(resposta.status(), 'a API DEV deve aceitar a peça sintética').toBe(201);
  const envelope = await resposta.json();
  const produto = envelope.data ?? envelope;
  expect(Number(produto.id)).toBeGreaterThan(0);
  if (typeof dados.ativo === 'boolean' && produto.ativo !== dados.ativo) {
    const remocaoInesperada = await request.delete(`${apiURL}/v1/produtos/${produto.id}`, {
      headers: { Authorization: `Bearer ${sessao.accessToken}`, 'X-Tenant-Id': String(sessao.tenantId) },
    });
    expect(remocaoInesperada.status()).toBe(204);
  }
  if (typeof dados.ativo === 'boolean') expect(produto.ativo).toBe(dados.ativo);
  return { id: Number(produto.id), nome: String(produto.nome), codigoInterno: String(produto.codigoInterno) };
}

async function removerProdutos(request: any, apiURL: string, sessao: Sessao, ids: number[]): Promise<void> {
  for (const id of [...ids].reverse()) {
    const resposta = await request.delete(`${apiURL}/v1/produtos/${id}`, {
      headers: { Authorization: `Bearer ${sessao.accessToken}`, 'X-Tenant-Id': String(sessao.tenantId) },
    });
    expect(resposta.status(), `limpeza da peça sintética ${id}`).toBe(204);
  }
}

function respostaLista(page: Page, predicado: (url: URL) => boolean = () => true) {
  return page.waitForResponse(response => {
    const url = new URL(response.url());
    return response.request().method() === 'GET' && url.pathname.endsWith('/api/v1/produtos') && predicado(url);
  });
}

test('consulta peças autenticada, pesquisa e percorre páginas sem repetir resultados', {
  tag: ['@consulta-pecas', '@write', '@estoque', '@regression'],
}, async ({ page, request, apiURL }) => {
  const primeiraResposta = respostaLista(page);
  await page.goto('/produtos-servicos/consulta-pecas');
  await expect(page.getByRole('heading', { level: 1, name: 'Consulta de peças' })).toBeVisible();
  const inicial = await primeiraResposta;
  const sessao = await obterSessao(page);
  const urlInicial = new URL(inicial.url());
  expect(inicial.status()).toBe(200);
  expect(urlInicial.searchParams.get('empresaId')).toBe(String(sessao.tenantId));
  expect(urlInicial.searchParams.get('tipoProduto')).toBe('PECA');
  expect(urlInicial.searchParams.get('page')).toBe('0');
  expect(urlInicial.searchParams.get('size')).toBe('10');
  expect(urlInicial.searchParams.get('sort')).toBe('nome,asc');
  expect(urlInicial.searchParams.get('ativo')).toBe('true');
  expect(urlInicial.searchParams.has('somenteSubstitutas')).toBe(false);
  expect(inicial.request().headers().authorization).toMatch(/^Bearer\s+\S+/);
  expect(Number(inicial.request().headers()['x-tenant-id'])).toBe(sessao.tenantId);

  const busca = page.getByRole('searchbox', { name: 'Pesquisar peças' });
  const termoSemResultado = `SEM-PECA-QA-${Date.now()}`;
  let liberarResposta!: () => void;
  const respostaLiberada = new Promise<void>(resolve => { liberarResposta = resolve; });
  await page.route('**/api/v1/produtos**', async route => {
    if (new URL(route.request().url()).searchParams.get('search') === termoSemResultado) {
      await respostaLiberada;
    }
    await route.continue();
  });
  try {
    const consultaVazia = respostaLista(page, url => url.searchParams.get('search') === termoSemResultado);
    await busca.fill(termoSemResultado);
    await busca.press('Enter');
    await expect(page.getByRole('status').getByText('Carregando peças…')).toBeVisible();
    liberarResposta();
    expect((await consultaVazia).status()).toBe(200);
    await expect(page.getByRole('status').getByText('Nenhuma peça encontrada')).toBeVisible();
  } finally {
    liberarResposta();
    await page.unroute('**/api/v1/produtos**');
  }

  const ids: number[] = [];
  const prefixo = `QACP${Date.now()}`;
  try {
    for (let indice = 0; indice < 12; indice += 1) {
      const sufixo = String(indice).padStart(2, '0');
      const produto = await criarProduto(request, apiURL, sessao, {
        nome: `${prefixo} ${sufixo}`,
        codigoInterno: `${prefixo}-${sufixo}`,
        codigoBarras: `789${Date.now().toString().slice(-7)}${sufixo}`,
      });
      ids.push(produto.id);
    }
    const inativo = await criarProduto(request, apiURL, sessao, {
      nome: `${prefixo} ZZ desativada`, codigoInterno: `${prefixo}-INATIVA`, ativo: false,
    });
    ids.push(inativo.id);

    const primeiraPaginaPromise = respostaLista(page, url => url.searchParams.get('search') === prefixo
      && url.searchParams.get('page') === '0');
    await busca.fill(prefixo);
    await busca.press('Enter');
    const primeiraPagina = await primeiraPaginaPromise;
    expect(primeiraPagina.status()).toBe(200);
    expect(new URL(primeiraPagina.url()).searchParams.get('size')).toBe('10');
    await expect(page.locator('.link-peca span')).toHaveCount(10);
    await expect(page.getByText('Mostrando 1 a 10 de 12 peças')).toBeVisible();

    const segundaPaginaPromise = respostaLista(page, url => url.searchParams.get('search') === prefixo
      && url.searchParams.get('page') === '1');
    await page.getByRole('button', { name: 'Próxima página' }).click();
    const segundaPagina = await segundaPaginaPromise;
    expect(segundaPagina.status()).toBe(200);
    await expect(page.locator('.link-peca span')).toHaveCount(2);
    await expect(page.getByText('Mostrando 11 a 12 de 12 peças')).toBeVisible();
    const segunda = await page.locator('.link-peca span').allTextContents();
    expect(new Set(segunda).size).toBe(2);
    await expect(page.getByRole('button', { name: 'Próxima página' })).toBeDisabled();

    const paginaAnteriorPromise = respostaLista(page, url => url.searchParams.get('search') === prefixo
      && url.searchParams.get('page') === '0');
    await page.getByRole('button', { name: 'Página anterior' }).click();
    expect((await paginaAnteriorPromise).status()).toBe(200);
    const primeira = await page.locator('.link-peca span').allTextContents();
    expect(primeira).toHaveLength(10);
    expect(new Set([...primeira, ...segunda]).size).toBe(12);
    const nomesAscendentes = [...primeira, ...segunda];
    expect(nomesAscendentes).toEqual([...nomesAscendentes].sort((a, b) => a.localeCompare(b, 'pt-BR')));

    await page.getByRole('button', { name: /Filtros/ }).click();
    const filtros = page.getByRole('dialog', { name: 'Filtros da consulta' });
    await filtros.getByLabel('Ordenação').selectOption('DESC');
    const ordemDescendente = respostaLista(page, url => url.searchParams.get('search') === prefixo
      && url.searchParams.get('sort') === 'nome,desc' && url.searchParams.get('page') === '0');
    await filtros.getByRole('button', { name: 'Aplicar filtros' }).click();
    expect((await ordemDescendente).status()).toBe(200);
    const nomesDescendentes = await page.locator('.link-peca span').allTextContents();
    expect(nomesDescendentes).toEqual([...nomesDescendentes].sort((a, b) => b.localeCompare(a, 'pt-BR')));

    await page.getByRole('button', { name: /Filtros/ }).click();
    const filtrosSituacao = page.getByRole('dialog', { name: 'Filtros da consulta' });
    await filtrosSituacao.getByLabel('Situação').selectOption('Desativado');
    const apenasInativo = respostaLista(page, url => url.searchParams.get('search') === prefixo
      && url.searchParams.get('ativo') === 'false');
    await filtrosSituacao.getByRole('button', { name: 'Aplicar filtros' }).click();
    expect((await apenasInativo).status()).toBe(200);
    await expect(page.locator('.link-peca span')).toHaveCount(1);
    await expect(page.locator('.link-peca span')).toHaveText(inativo.nome);

    await page.getByRole('button', { name: /Filtros/ }).click();
    const todosStatus = page.getByRole('dialog', { name: 'Filtros da consulta' });
    await todosStatus.getByLabel('Situação').selectOption('Todos');
    const todasSituacoes = respostaLista(page, url => url.searchParams.get('search') === prefixo
      && !url.searchParams.has('ativo'));
    await todosStatus.getByRole('button', { name: 'Aplicar filtros' }).click();
    expect((await todasSituacoes).status()).toBe(200);
    await expect(page.getByText('Mostrando 1 a 10 de 13 peças')).toBeVisible();
  } finally {
    await removerProdutos(request, apiURL, sessao, ids);
  }
});

test('filtros estruturados, ordenação, situação, overlay e reset usam os parâmetros suportados', {
  tag: ['@consulta-pecas', '@estoque', '@regression', '@accessibility'],
}, async ({ page }) => {
  const inicial = respostaLista(page);
  await page.goto('/produtos-servicos/consulta-pecas');
  expect((await inicial).status()).toBe(200);
  const botaoFiltros = page.getByRole('button', { name: /Filtros/ });
  await botaoFiltros.click();
  const dialogo = page.getByRole('dialog', { name: 'Filtros da consulta' });
  await expect(dialogo).toBeVisible();

  const auditoriaFiltros = await new AxeBuilder({ page }).include('.filtro')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(auditoriaFiltros.violations.map(({ id }) => id)).toEqual([]);
  for (const width of [320, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.locator('.consulta').evaluate(element => element.scrollWidth <= window.innerWidth),
      `a consulta com filtros não deve exceder a largura em ${width}px`).toBe(true);
    expect(await dialogo.evaluate(element => element.getBoundingClientRect().width <= window.innerWidth),
      `o painel de filtros não deve exceder a largura em ${width}px`).toBe(true);
  }
  await page.setViewportSize({ width: 1280, height: 720 });

  await dialogo.getByLabel('Cód. barras').fill('BAR-CP');
  await dialogo.getByLabel('Cód. interno').fill('INT-CP');
  await dialogo.getByLabel('Cód. fabricante').fill('FAB-CP');
  await dialogo.getByLabel('Cód. empresa').fill('EMP-CP');
  await dialogo.getByLabel('Descrição').fill('DESC-CP');
  await dialogo.getByLabel('Fabricante', { exact: true }).fill('MARCA-CP');
  await dialogo.getByLabel('Localização').fill('LOC-CP');
  await dialogo.getByLabel('Mostrar somente peças com substitutas').check();
  await dialogo.getByLabel('Mostrar somente peças com estoque disponível').check();
  await dialogo.getByLabel('Ordenação').selectOption('DESC');
  await dialogo.getByLabel('Situação').selectOption('Todos');
  await dialogo.getByRole('button', { name: 'Aplicar filtros' }).click();
  const buscaFiltradaPromise = respostaLista(page, url => url.searchParams.get('search') === 'TERMO-LIVRE-CP'
    && url.searchParams.get('page') === '0');
  const busca = page.getByRole('searchbox', { name: 'Pesquisar peças' });
  await busca.fill('TERMO-LIVRE-CP');
  await busca.press('Enter');
  const resposta = await buscaFiltradaPromise;
  expect(resposta.status()).toBe(200);
  const parametros = new URL(resposta.url()).searchParams;
  expect(parametros.get('search')).toBe('TERMO-LIVRE-CP');
  expect(parametros.get('codigoBarras')).toBe('BAR-CP');
  expect(parametros.get('codigoInterno')).toBe('INT-CP');
  expect(parametros.get('codigoFabricante')).toBe('FAB-CP');
  expect(parametros.get('codigoEmpresa')).toBe('EMP-CP');
  expect(parametros.get('descricao')).toBe('DESC-CP');
  expect(parametros.get('fabricante')).toBe('MARCA-CP');
  expect(parametros.get('localizacao')).toBe('LOC-CP');
  expect(parametros.get('somenteSubstitutas')).toBe('true');
  expect(parametros.get('comEstoque')).toBe('true');
  expect(parametros.has('estoqueDisponivel')).toBe(false);
  expect(parametros.has('ativo')).toBe(false);
  expect(parametros.get('sort')).toBe('nome,desc');

  await botaoFiltros.click();
  await page.keyboard.press('Escape');
  await expect(dialogo).toHaveCount(0);
  await expect(botaoFiltros).toBeFocused();
  await botaoFiltros.click();
  const resetPromise = respostaLista(page, url => !url.searchParams.has('search')
    && !url.searchParams.has('comEstoque') && !url.searchParams.has('somenteSubstitutas'));
  await dialogo.getByRole('button', { name: 'Resetar' }).click();
  expect((await resetPromise).status()).toBe(200);
  await expect(busca).toHaveValue('');
  await expect(busca).toHaveAttribute('placeholder', 'Pesquisar peças');

  await botaoFiltros.click();
  const campoPesquisa = dialogo.getByLabel('Pesquisar por');
  await campoPesquisa.selectOption('CODIGO_BARRAS');
  const aplicarCampoPromise = respostaLista(page, url => !url.searchParams.has('search')
    && !url.searchParams.has('codigoBarras'));
  await dialogo.getByRole('button', { name: 'Aplicar filtros' }).click();
  expect((await aplicarCampoPromise).status()).toBe(200);
  await expect(busca).toHaveAttribute('placeholder', 'Pesquisar por código de barras');
  const buscaPorBarrasPromise = respostaLista(page, url => url.searchParams.get('codigoBarras') === '789CP');
  await busca.fill('789CP');
  await busca.press('Enter');
  expect((await buscaPorBarrasPromise).status()).toBe(200);
  await botaoFiltros.click();
  await expect(dialogo).toBeVisible();
  await page.locator('.nt-consulta-pecas-backdrop').click({ position: { x: 10, y: 10 } });
  await expect(dialogo).toHaveCount(0);
  await expect(botaoFiltros).toBeFocused();
});

test('detalhe consulta estoque, aplicações, substitutas e compras e acompanha a navegação da rota', {
  tag: ['@consulta-pecas', '@write', '@estoque', '@regression', '@accessibility'],
}, async ({ page, request, apiURL }) => {
  const inicial = respostaLista(page);
  await page.goto('/produtos-servicos/consulta-pecas');
  expect((await inicial).status()).toBe(200);
  const sessao = await obterSessao(page);
  const prefixo = `QACPD${Date.now()}`;
  const ids: number[] = [];
  try {
    const substituta = await criarProduto(request, apiURL, sessao, {
      nome: `${prefixo} substituta`, codigoInterno: `${prefixo}-SUB`, codigoBarras: `${prefixo}-789`,
      aplicacao: 'Aplicação em formato legado',
    });
    ids.push(substituta.id);
    const principal = await criarProduto(request, apiURL, sessao, {
      nome: `${prefixo} principal`, codigoInterno: `${prefixo}-MAIN`, codigoBarras: `${prefixo}-123`,
      codigoSubstituto1: substituta.codigoInterno,
      aplicacao: `[[APLICACOES_V1]]${JSON.stringify([{ descricao: 'Veículo QA Modelo', anoInicial: 2018, anoFinal: 2024 }])}`,
      quantidadeEstoque: 4.5,
      estoqueMinimo: 1,
    });
    ids.push(principal.id);

    const busca = page.getByRole('searchbox', { name: 'Pesquisar peças' });
    const respostaBusca = respostaLista(page, url => url.searchParams.get('search') === prefixo);
    await busca.fill(prefixo);
    await busca.press('Enter');
    expect((await respostaBusca).status()).toBe(200);
    const linhaPrincipal = page.getByRole('row').filter({ hasText: principal.nome });
    await expect(linhaPrincipal).toBeVisible();

    const urlCompras = (url: URL) => url.pathname.endsWith(
      `/api/v1/movimentacoes-estoque/empresa/${sessao.tenantId}/produto/${principal.id}`,
    );
    await page.route(urlCompras, route => route.fulfill({ status: 503, contentType: 'application/json', body: '{"message":"indisponível"}' }));
    const erroCompra = page.waitForResponse(response => response.request().method() === 'GET'
      && urlCompras(new URL(response.url())) && response.status() === 503);
    await linhaPrincipal.getByRole('button', { name: `Ver últimas compras de ${principal.nome}` }).click();
    expect((await erroCompra).status()).toBe(503);
    await expect(page.locator('#painel-detalhe-peca [role="alert"]'))
      .toContainText('Não foi possível consultar as últimas compras.');
    await page.unroute(urlCompras);
    const respostaCompra = page.waitForResponse(response => response.request().method() === 'GET'
      && urlCompras(new URL(response.url())) && response.status() === 200);
    await page.locator('#painel-detalhe-peca').getByRole('button', { name: 'Tentar novamente' }).click();
    const compras = await respostaCompra;
    expect(compras.status()).toBe(200);
    expect(new URL(compras.url()).searchParams.get('sort')).toBe('dataMovimentacao,desc');
    await expect(page).toHaveURL(new RegExp(`/consulta-pecas/${principal.id}\\?aba=compras$`));
    const abaCompras = page.getByRole('tab', { name: 'Últimas compras' });
    await expect(abaCompras).toHaveAttribute('aria-selected', 'true');
    const corpoCompras = await compras.json();
    const movimentos = corpoCompras.data?.content ?? corpoCompras.content ?? [];
    if (movimentos.length === 0) {
      await expect(page.getByRole('status').getByText('Nenhuma compra encontrada para esta peça.')).toBeVisible();
    }

    const urlEstoque = (url: URL) => url.pathname.endsWith(
      `/api/v1/estoques/empresa/${sessao.tenantId}/produto/${principal.id}`,
    );
    await page.route(urlEstoque, route => route.fulfill({ status: 503, contentType: 'application/json', body: '{"message":"indisponível"}' }));
    const erroEstoque = page.waitForResponse(response => response.request().method() === 'GET'
      && urlEstoque(new URL(response.url())) && response.status() === 503);
    await page.getByRole('tab', { name: 'Estoque' }).click();
    expect((await erroEstoque).status()).toBe(503);
    await expect(page.locator('#painel-detalhe-peca [role="alert"]'))
      .toContainText('Não foi possível consultar o estoque desta peça.');
    await page.unroute(urlEstoque);
    const respostaEstoque = page.waitForResponse(response => response.request().method() === 'GET'
      && urlEstoque(new URL(response.url())) && response.status() === 200);
    await page.locator('#painel-detalhe-peca').getByRole('button', { name: 'Tentar novamente' }).click();
    const estoque = await respostaEstoque;
    expect(estoque.status()).toBe(200);
    expect(new URL(estoque.url()).searchParams.get('size')).toBe('100');
    const corpoEstoque = await estoque.json();
    const dadosEstoque = corpoEstoque.data?.content ?? corpoEstoque.content ?? [];
    expect(dadosEstoque).toHaveLength(1);
    expect(Number(dadosEstoque[0].quantidadeAtual)).toBe(4.5);
    const quantidade = Number(dadosEstoque[0].quantidadeAtual)
      .toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const linhasEstoque = page.locator('#painel-detalhe-peca .tabela-rolagem tbody tr');
    await expect(linhasEstoque).toHaveCount(1);
    await expect(linhasEstoque.first()).toContainText(quantidade);

    await page.getByRole('tab', { name: 'Aplicações' }).click();
    await expect(page.locator('#painel-detalhe-peca')).toContainText('Veículo QA Modelo');
    await expect(page.locator('#painel-detalhe-peca')).toContainText('2018');
    await expect(page.locator('#painel-detalhe-peca')).toContainText('2024');

    const urlSubstitutas = (url: URL) => url.pathname.endsWith('/api/v1/produtos')
      && url.searchParams.get('search') === substituta.codigoInterno;
    await page.route(urlSubstitutas, route => route.fulfill({ status: 503, contentType: 'application/json', body: '{"message":"indisponível"}' }));
    const erroSubstitutas = page.waitForResponse(response => response.request().method() === 'GET'
      && urlSubstitutas(new URL(response.url())) && response.status() === 503);
    await page.getByRole('tab', { name: 'Peças substitutas' }).click();
    expect((await erroSubstitutas).status()).toBe(503);
    await expect(page.locator('#painel-detalhe-peca [role="alert"]'))
      .toContainText('Não foi possível carregar todas as referências de peças substitutas.');
    await page.unroute(urlSubstitutas);
    const respostaSubstitutas = page.waitForResponse(response => response.request().method() === 'GET'
      && urlSubstitutas(new URL(response.url())) && response.status() === 200);
    await page.locator('#painel-detalhe-peca').getByRole('button', { name: 'Tentar novamente' }).click();
    expect((await respostaSubstitutas).status()).toBe(200);
    await expect(page.locator('#painel-detalhe-peca')).toContainText(substituta.nome);
    const auditoriaDetalhe = await new AxeBuilder({ page }).include('.consulta')
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    expect(auditoriaDetalhe.violations.map(({ id }) => id)).toEqual([]);
    for (const width of [320, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      expect(await page.locator('.consulta').evaluate(element => element.scrollWidth <= window.innerWidth),
        `o detalhe da peça não deve exceder a largura em ${width}px`).toBe(true);
    }
    await page.setViewportSize({ width: 1280, height: 720 });

    await page.getByRole('tab', { name: 'Aplicações' }).press('ArrowRight');
    await expect(page.getByRole('tab', { name: 'Peças substitutas' })).toBeFocused();
    await expect(page).toHaveURL(new RegExp(`/consulta-pecas/${principal.id}\\?aba=substitutas$`));

    await page.getByRole('button', { name: /Voltar à consulta/ }).click();
    await expect(page).toHaveURL(/\/produtos-servicos\/consulta-pecas$/);
    await expect(busca).toHaveValue(prefixo);
    await page.getByRole('button', { name: /Filtros/ }).click();
    const filtrosEstoque = page.getByRole('dialog', { name: 'Filtros da consulta' });
    await filtrosEstoque.getByLabel('Mostrar somente peças com estoque disponível').check();
    const consultaComEstoque = respostaLista(page, url => url.searchParams.get('search') === prefixo
      && url.searchParams.get('comEstoque') === 'true');
    await filtrosEstoque.getByRole('button', { name: 'Aplicar filtros' }).click();
    expect((await consultaComEstoque).status()).toBe(200);
    await expect(page.locator('.link-peca span')).toHaveCount(1);
    await expect(page.locator('.link-peca span')).toHaveText(principal.nome);

    await page.getByRole('button', { name: /Filtros/ }).click();
    const filtrosSubstitutas = page.getByRole('dialog', { name: 'Filtros da consulta' });
    await filtrosSubstitutas.getByLabel('Mostrar somente peças com estoque disponível').uncheck();
    await filtrosSubstitutas.getByLabel('Mostrar somente peças com substitutas').check();
    const consultaSubstitutas = respostaLista(page, url => url.searchParams.get('search') === prefixo
      && url.searchParams.get('somenteSubstitutas') === 'true' && !url.searchParams.has('comEstoque'));
    await filtrosSubstitutas.getByRole('button', { name: 'Aplicar filtros' }).click();
    expect((await consultaSubstitutas).status()).toBe(200);
    await expect(page.locator('.link-peca span')).toHaveCount(1);
    await expect(page.locator('.link-peca span')).toHaveText(principal.nome);

    await page.getByRole('button', { name: /Filtros/ }).click();
    const retirarFiltro = page.getByRole('dialog', { name: 'Filtros da consulta' });
    await retirarFiltro.getByLabel('Mostrar somente peças com substitutas').uncheck();
    const ambasAsPecas = respostaLista(page, url => url.searchParams.get('search') === prefixo
      && !url.searchParams.has('comEstoque') && !url.searchParams.has('somenteSubstitutas'));
    await retirarFiltro.getByRole('button', { name: 'Aplicar filtros' }).click();
    expect((await ambasAsPecas).status()).toBe(200);
    await expect(page.locator('.link-peca span')).toHaveCount(2);
    const linhaSubstitutaAtualizada = page.getByRole('row').filter({ hasText: substituta.nome });
    await linhaSubstitutaAtualizada.getByRole('button', { name: `Abrir detalhes da peça ${substituta.nome}` }).click();
    await expect(page).toHaveURL(new RegExp(`/consulta-pecas/${substituta.id}$`));
    await expect(page.getByRole('heading', { level: 1, name: 'Detalhes da peça' })).toBeVisible();
    await expect(page.locator('.resumo-nome')).toContainText(substituta.nome);
    await page.getByRole('tab', { name: 'Aplicações' }).click();
    await expect(page.locator('#painel-detalhe-peca')).toContainText('Aplicação em formato legado');
  } finally {
    await removerProdutos(request, apiURL, sessao, ids);
  }
});

test('falhas são comunicadas e recuperáveis, sem autenticação a API nega acesso', {
  tag: ['@consulta-pecas', '@security', '@accessibility', '@regression'],
}, async ({ page, request, apiURL }) => {
  let falhar = true;
  await page.route('**/api/v1/produtos**', async route => {
    if (falhar) {
      falhar = false;
      await route.fulfill({ status: 503, contentType: 'application/json', body: '{"message":"indisponível"}' });
    } else {
      await route.continue();
    }
  });
  const primeiraFalha = page.waitForResponse(response => response.request().method() === 'GET'
    && new URL(response.url()).pathname.endsWith('/api/v1/produtos') && response.status() === 503);
  await page.goto('/produtos-servicos/consulta-pecas');
  expect((await primeiraFalha).status()).toBe(503);
  await expect(page.locator('.consulta [role="alert"]')).toContainText('Não foi possível consultar as peças.');
  await expect(page.getByRole('button', { name: 'Tentar novamente' })).toBeVisible();
  const recuperada = respostaLista(page);
  await page.getByRole('button', { name: 'Tentar novamente' }).click();
  expect((await recuperada).status()).toBe(200);
  await expect(page.locator('.consulta [role="alert"]')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Tentar novamente' })).toHaveCount(0);
  await page.unroute('**/api/v1/produtos**');

  const semAutenticacao = await request.get(`${apiURL}/v1/produtos?page=0&size=1`);
  expect([401, 403]).toContain(semAutenticacao.status());

  await page.getByRole('button', { name: 'Colunas' }).click();
  await page.getByLabel('Cód. fabricante').uncheck();
  await expect(page.getByRole('columnheader', { name: 'Cód. fabric.' })).toHaveCount(0);
  await expect(page.getByRole('columnheader', { name: 'Descrição' })).toBeVisible();
  await expect(page.getByRole('columnheader', { name: 'Cód. interno' })).toBeVisible();

  const telaCheiaSuportada = await page.evaluate(() => document.fullscreenEnabled);
  if (telaCheiaSuportada) {
    await page.getByRole('button', { name: 'Expandir resultados para tela cheia' }).click();
    await expect.poll(() => page.evaluate(() => Boolean(document.fullscreenElement))).toBe(true);
    await page.getByRole('button', { name: 'Sair da tela cheia' }).click();
    await expect.poll(() => page.evaluate(() => Boolean(document.fullscreenElement))).toBe(false);
  }

  for (const width of [320, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.locator('.consulta').evaluate(element => element.scrollWidth <= window.innerWidth),
      `a consulta não deve exceder a largura em ${width}px`).toBe(true);
  }

  const auditoriaConsulta = await new AxeBuilder({ page }).include('.consulta')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(auditoriaConsulta.violations.map(({ id }) => id)).toEqual([]);

  await page.route('**/api/v1/produtos/2147483646', route =>
    route.fulfill({ status: 503, contentType: 'application/json', body: '{"message":"indisponível"}' }));
  await page.goto('/produtos-servicos/consulta-pecas/2147483646');
  await expect(page.getByRole('heading', { level: 1, name: 'Não foi possível abrir esta peça' })).toBeVisible();
  await expect(page.locator('.estado-detalhe [role="alert"]')).toContainText('HTTP 503');
  await page.unroute('**/api/v1/produtos/2147483646');
  const tentativaDetalhe = page.waitForResponse(response => response.request().method() === 'GET'
    && new URL(response.url()).pathname.endsWith('/api/v1/produtos/2147483646'));
  await page.getByRole('button', { name: 'Tentar novamente' }).click();
  expect((await tentativaDetalhe).status()).toBe(404);
  await expect(page.locator('.estado-detalhe [role="alert"]')).toContainText('Peça não encontrada');
});
