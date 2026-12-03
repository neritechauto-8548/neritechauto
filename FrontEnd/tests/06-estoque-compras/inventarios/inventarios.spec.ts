import { expect, test, type Browser, type Page } from '../../../playwright/fixtures/index';

test.use({ video: 'off', trace: 'off', screenshot: 'off' });

test('a tela Inventários carrega a lista pelo backend DEV com a sessão de QA', {
  tag: ['@regression', '@estoque', '@inventarios', '@authentication'],
}, async ({ page }) => {
  const listagem = page.waitForResponse(response => response.request().method() === 'GET'
    && new URL(response.url()).pathname.includes('/v1/inventarios/empresa/'));

  await page.goto('/configuracoes/inventario');
  await expect(page).not.toHaveURL(/\/auth\/login/);
  await expect(page.getByPlaceholder('Buscar inventários...')).toBeVisible();

  const resposta = await listagem;
  expect(resposta.status()).toBe(200);
  const parametros = new URL(resposta.url()).searchParams;
  expect(parametros.get('page')).toBe('0');
  expect(parametros.get('size')).toBe('10');
  expect(parametros.getAll('sort')).toEqual(['dataInicio,desc', 'id,desc']);
  const sessao = await page.evaluate(() => {
    const tenantValue = JSON.parse(localStorage.getItem('tenantId') ?? 'null');
    const tenantId = typeof tenantValue === 'object'
      ? tenantValue?.id ?? tenantValue?.empresaId ?? tenantValue?.tenantId
      : tenantValue;
    const token = JSON.parse(localStorage.getItem('ng-matero-token') ?? 'null');
    return { tenantId: Number(tenantId), autenticado: Boolean(token?.access_token ?? token?.token) };
  });
  expect(sessao.autenticado).toBe(true);
  expect(sessao.tenantId).toBeGreaterThan(0);
  expect(new URL(resposta.url()).pathname).toContain(`/empresa/${sessao.tenantId}`);
  const envelope = await resposta.json();
  const pagina = envelope.data ?? envelope;
  expect(Array.isArray(pagina.content)).toBe(true);

  const busca = `inexistente-${Date.now()}`;
  const resultadoBusca = page.waitForResponse(response => response.request().method() === 'GET'
    && new URL(response.url()).pathname.includes('/v1/inventarios/empresa/')
    && new URL(response.url()).searchParams.get('busca') === busca);
  await page.getByPlaceholder('Buscar inventários...').fill(busca);
  const respostaBusca = await resultadoBusca;
  expect(respostaBusca.status()).toBe(200);
  const corpoBusca = await respostaBusca.json();
  expect((corpoBusca.data ?? corpoBusca).content).toHaveLength(0);
  await expect(page.getByText('Nenhum inventário registrado')).toBeVisible();
});

test('busca e navegação paginada não omitem nem repetem inventários', {
  tag: ['@regression', '@estoque', '@inventarios', '@pagination'],
}, async ({ page, request, apiURL }) => {
  await page.goto('/configuracoes/inventario');
  const sessao = await sessaoTenant(page);
  const prefixo = `QAPG${Date.now()}`;
  const idsCriados: number[] = [];

  try {
    for (let indice = 0; indice < 11; indice++) {
      const resposta = await request.post(`${apiURL}/v1/inventarios`, {
        headers: sessao.headers,
        data: {
          empresaId: sessao.tenantId,
          codigo: `${prefixo}${indice}`,
          descricao: `${prefixo} item ${indice}`,
          tipoInventario: 'PARCIAL',
          dataInicio: new Date().toISOString().slice(0, 10),
        },
      });
      expect(resposta.status()).toBe(201);
      const corpo = await resposta.json();
      idsCriados.push(Number((corpo.data ?? corpo).id));
    }

    const primeiraPagina = page.waitForResponse(resposta => resposta.request().method() === 'GET'
      && new URL(resposta.url()).pathname.includes('/v1/inventarios/empresa/')
      && new URL(resposta.url()).searchParams.get('busca') === prefixo
      && new URL(resposta.url()).searchParams.get('page') === '0');
    await page.getByLabel('Buscar inventários').fill(prefixo);
    const respostaPrimeira = await primeiraPagina;
    expect(respostaPrimeira.status()).toBe(200);
    const primeiraBody = await respostaPrimeira.json();
    const primeira = primeiraBody.data ?? primeiraBody;
    expect(primeira.totalElements).toBe(11);
    expect(primeira.content).toHaveLength(10);
    const idsPagina0 = primeira.content.map((inventario: { id: number }) => inventario.id);
    expect(new Set(idsPagina0).size).toBe(10);

    const segundaPagina = page.waitForResponse(resposta => resposta.request().method() === 'GET'
      && new URL(resposta.url()).pathname.includes('/v1/inventarios/empresa/')
      && new URL(resposta.url()).searchParams.get('busca') === prefixo
      && new URL(resposta.url()).searchParams.get('page') === '1');
    await page.getByRole('button', { name: /Próximo/ }).click();
    const respostaSegunda = await segundaPagina;
    expect(respostaSegunda.status()).toBe(200);
    const segundaBody = await respostaSegunda.json();
    const segunda = segundaBody.data ?? segundaBody;
    expect(segunda.totalElements).toBe(11);
    expect(segunda.content).toHaveLength(1);
    expect(idsPagina0).not.toContain(segunda.content[0].id);
    await expect(page.getByText('Mostrando 11 a 11 de 11 resultados')).toBeVisible();

    const retornoPagina0 = page.waitForResponse(resposta => resposta.request().method() === 'GET'
      && new URL(resposta.url()).pathname.includes('/v1/inventarios/empresa/')
      && new URL(resposta.url()).searchParams.get('busca') === prefixo
      && new URL(resposta.url()).searchParams.get('page') === '0');
    await page.getByRole('button', { name: /Anterior/ }).click();
    const respostaRetorno = await retornoPagina0;
    const retornoBody = await respostaRetorno.json();
    const retorno = retornoBody.data ?? retornoBody;
    expect(retorno.content.map((inventario: { id: number }) => inventario.id)).toEqual(idsPagina0);
  } finally {
    for (const id of idsCriados) {
      const resposta = await request.delete(`${apiURL}/v1/inventarios/${id}`, { headers: sessao.headers });
      expect(resposta.status()).toBe(204);
    }
  }
});

test('Inventários exige sessão autenticada na rota e na API', {
  tag: ['@regression', '@estoque', '@inventarios', '@security'],
}, async ({ browser, request, apiURL }) => {
  const apiSemSessao = await request.get(`${apiURL}/v1/inventarios/empresa/1`);
  expect([401, 403]).toContain(apiSemSessao.status());

  const context = await browser.newContext({
    baseURL: process.env.PLAYWRIGHT_DEV_URL ?? process.env.E2E_BASE_URL ?? 'http://127.0.0.1:4200',
    storageState: { cookies: [], origins: [] },
  });
  try {
    const page = await context.newPage();
    await page.goto('/configuracoes/inventario');
    expect(await page.evaluate(() => localStorage.getItem('ng-matero-token'))).toBeNull();
    await expect(page).toHaveURL(/\/auth\/login/);
  } finally {
    await context.close();
  }
});

test('cabeçalho e itens têm CRUD acessível pela interface e respeitam confirmações', {
  tag: ['@regression', '@estoque', '@inventarios', '@write'],
}, async ({ page, request, apiURL }) => {
  await page.goto('/configuracoes/inventario');
  const sessao = await sessaoTenant(page);
  const codigo = `QAINVUI${Date.now()}`;
  const descricao = `${codigo} conferência`;
  const descricaoAtualizada = `${descricao} atualizada`;
  let inventarioId: number | undefined;
  let produtoId: number | undefined;
  let localizacaoId: number | undefined;

  try {
    for (const width of [320, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await expect(page.getByLabel('Buscar inventários')).toBeVisible();
      const dimensoes = await page.locator('#nt-main-content').evaluate(element => ({
        larguraVisivel: element.clientWidth,
        larguraConteudo: element.scrollWidth,
      }));
      expect(dimensoes.larguraConteudo).toBeLessThanOrEqual(dimensoes.larguraVisivel + 1);
    }
    await page.setViewportSize({ width: 1440, height: 900 });

    const criacao = page.waitForResponse(response => response.request().method() === 'POST'
      && new URL(response.url()).pathname.endsWith('/v1/inventarios'));
    const novoInventario = page.getByRole('button', { name: 'Novo Inventário' });
    await novoInventario.focus();
    await novoInventario.press('Enter');
    await page.getByLabel(/Código/).fill(codigo);
    await page.getByLabel(/Descrição/).fill(descricao);
    await expect(page.getByLabel('Tipo')).toBeVisible();
    await page.getByLabel('Data de Início').fill(new Date().toISOString().slice(0, 10));
    await page.getByLabel('Data Fim').fill(new Date().toISOString().slice(0, 10));
    await page.getByLabel('Observações Extras').fill('Contagem de QA persistida.');
    await expect(page.locator('#inventory-status')).toHaveValue('PLANEJADO');
    await page.getByRole('button', { name: 'Confirmar Cadastro' }).click();
    const respostaCriacao = await criacao;
    expect(respostaCriacao.status()).toBe(201);
    const corpoCriacao = await respostaCriacao.json();
    const inventarioCriado = corpoCriacao.data ?? corpoCriacao;
    inventarioId = Number(inventarioCriado.id);
    expect(inventarioId).toBeGreaterThan(0);
    expect(inventarioCriado.status).toBe('PLANEJADO');
    await expect(page.getByText('Inventário criado com sucesso')).toBeVisible();

    const cancelarItem = page.getByRole('button', { name: 'Cancelar', exact: true });
    if (await cancelarItem.count()) await cancelarItem.last().click();
    await expect(page.getByText(descricao, { exact: true })).toBeVisible();

    await page.getByText(descricao, { exact: true }).click();
    await page.getByLabel(/Descrição/).fill(descricaoAtualizada);
    const atualizacao = page.waitForResponse(response => response.request().method() === 'PUT'
      && new URL(response.url()).pathname.endsWith(`/v1/inventarios/${inventarioId}`));
    await page.getByRole('button', { name: 'Salvar Alterações' }).click();
    expect((await atualizacao).status()).toBe(200);
    await expect(page.getByText(descricaoAtualizada, { exact: true })).toBeVisible();
    await expect(page.getByText('Inventário atualizado com sucesso')).toBeVisible();

    const duplicidadeUi = page.waitForResponse(response => response.request().method() === 'POST'
      && new URL(response.url()).pathname.endsWith('/v1/inventarios'));
    await page.getByRole('button', { name: 'Novo Inventário' }).click();
    await page.getByLabel(/Código/).fill(codigo);
    await page.getByLabel(/Descrição/).fill(`${descricao} duplicada`);
    await page.getByRole('button', { name: 'Confirmar Cadastro' }).click();
    expect([400, 409, 422]).toContain((await duplicidadeUi).status());
    await expect(page.getByText('Não foi possível criar o inventário. Verifique os campos e tente novamente.')).toBeVisible();

    const nomeProduto = `${codigo} peça`;
    const produtoResponse = await request.post(`${apiURL}/v1/produtos`, {
      headers: sessao.headers,
      data: {
        empresaId: sessao.tenantId,
        codigoInterno: codigo,
        nome: nomeProduto,
        marca: 'QA Inventários',
        tipoProduto: 'PECA',
        precoCusto: 4,
        precoVenda: 6,
        quantidadeEstoque: 7.5,
      },
    });
    expect(produtoResponse.status()).toBe(201);
    const corpoProduto = await produtoResponse.json();
    produtoId = Number((corpoProduto.data ?? corpoProduto).id);
    expect(produtoId).toBeGreaterThan(0);

    const nomeLocalizacao = `${codigo} prateleira`;
    const localizacaoResponse = await request.post(`${apiURL}/v1/localizacoes-estoque`, {
      headers: sessao.headers,
      data: {
        empresaId: sessao.tenantId,
        codigo: `${codigo.slice(-12)}L`,
        nome: nomeLocalizacao,
        tipoLocalizacao: 'PRATELEIRA',
        ativo: true,
      },
    });
    expect(localizacaoResponse.status(), `Falha ao preparar localização DEV: HTTP ${localizacaoResponse.status()} ${await localizacaoResponse.text()}`).toBe(201);
    const corpoLocalizacao = await localizacaoResponse.json();
    localizacaoId = Number((corpoLocalizacao.data ?? corpoLocalizacao).id);

    const linha = page.getByRole('row').filter({ hasText: codigo });
    await linha.getByRole('button', { name: `Ver itens do inventário ${codigo}` }).click();

    const requisicoesProdutos: string[] = [];
    page.on('request', requisicao => {
      if (requisicao.url().includes('/v1/produtos')) {
        requisicoesProdutos.push(`${requisicao.method()} ${new URL(requisicao.url()).pathname}`);
      }
    });
    const carregamentoProdutos = page.waitForResponse(response => response.request().method() === 'GET'
      && new URL(response.url()).pathname.includes('/v1/produtos'), { timeout: 12000 });
    const carregamentoLocalizacoes = page.waitForResponse(response => response.request().method() === 'GET'
      && new URL(response.url()).pathname.includes('/v1/localizacoes-estoque/empresa/')
      && new URL(response.url()).pathname.endsWith('/ativas'), { timeout: 12000 });
    await page.getByRole('button', { name: /Bipar \(Adicionar Peça\)/ }).click();
    let respostaProdutos: Awaited<typeof carregamentoProdutos>;
    try {
      respostaProdutos = await carregamentoProdutos;
    } catch {
      throw new Error(`A lista de produtos não respondeu. Requisições observadas: ${requisicoesProdutos.join(', ') || 'nenhuma'}`);
    }
    expect(respostaProdutos.status()).toBe(200);
    expect((await carregamentoLocalizacoes).status()).toBe(200);
    const paginaProdutos = await respostaProdutos.json();
    expect((paginaProdutos.content ?? paginaProdutos.data?.content ?? [])
      .some((produto: { id: number }) => produto.id === produtoId)).toBe(true);
    const dialogoItem = page.getByRole('dialog', { name: 'Adicionar Peça Bipada' });
    await dialogoItem.getByRole('button', { name: 'dropdown trigger' }).first().click();
    const opcaoProduto = page.getByRole('option').filter({ hasText: nomeProduto });
    await expect(opcaoProduto).toBeVisible({ timeout: 8000 });
    await opcaoProduto.click();

    await dialogoItem.getByRole('button', { name: 'dropdown trigger' }).nth(1).click();
    const opcaoLocalizacao = page.getByRole('option').filter({ hasText: nomeLocalizacao });
    await expect(opcaoLocalizacao).toBeVisible({ timeout: 8000 });
    await opcaoLocalizacao.click();

    await page.getByLabel('Nº Lote').fill('LOTE-QA-01');
    await page.getByLabel(/Qtd\. Contada/).fill('5');
    await expect(dialogoItem.getByRole('button', { name: 'Salvar/Fechar' })).toBeEnabled({ timeout: 3000 });
    await page.getByLabel(/V\. Unitário/).fill('4');
    await page.getByLabel('Motivo (Divergência)').fill('Diferença conferida pela QA.');
    await page.getByLabel('Observações').fill('Contagem física no corredor A.');
    await page.getByLabel('Anexo (URL)').fill('https://qa.invalid/inventario-item.png');
    const inclusaoItem = page.waitForResponse(response => response.request().method() === 'POST'
      && new URL(response.url()).pathname.endsWith('/v1/itens-inventario'));
    await page.getByRole('button', { name: 'Salvar/Fechar' }).click();
    const respostaItem = await inclusaoItem;
    expect(respostaItem.status()).toBe(201);
    const corpoItem = await respostaItem.json();
    const itemCriado = corpoItem.data ?? corpoItem;
    expect(itemCriado.quantidadeSistema).toBe(7.5);
    expect(itemCriado.quantidadeContada).toBe(5);
    expect(itemCriado.diferenca).toBe(-2.5);
    expect(itemCriado.status).toBe('CONTADO');
    expect(itemCriado.localizacaoId).toBe(localizacaoId);
    expect(itemCriado.loteNumero).toBe('LOTE-QA-01');
    expect(itemCriado.motivoDiferenca).toBe('Diferença conferida pela QA.');
    expect(itemCriado.observacoes).toBe('Contagem física no corredor A.');
    expect(itemCriado.fotoComprovanteUrl).toBe('https://qa.invalid/inventario-item.png');
    await expect(page.getByText('Peça adicionada.')).toBeVisible();
    const linhaItem = page.getByRole('row').filter({ hasText: nomeProduto });
    await expect(linhaItem).toBeVisible();

    await linhaItem.focus();
    await linhaItem.press('Enter');
    await expect(page.getByLabel(/Qtd\. Sist\./)).toHaveValue('7.5');
    await page.getByLabel(/Qtd\. Contada/).fill('6');
    const atualizacaoItem = page.waitForResponse(response => response.request().method() === 'PUT'
      && new URL(response.url()).pathname.includes('/v1/itens-inventario/'));
    await page.getByRole('button', { name: 'Salvar/Fechar' }).click();
    const respostaAtualizacaoItem = await atualizacaoItem;
    expect(respostaAtualizacaoItem.status()).toBe(200);
    const corpoAtualizacaoItem = await respostaAtualizacaoItem.json();
    expect((corpoAtualizacaoItem.data ?? corpoAtualizacaoItem).diferenca).toBe(-1.5);
    await expect(page.getByText('Peça atualizada.')).toBeVisible();

    await linhaItem.getByRole('button', { name: `Excluir apontamento de ${nomeProduto}` }).click();
    const confirmacaoItem = page.getByRole('dialog').filter({ hasText: 'Remover Peça Bipada' });
    await confirmacaoItem.getByRole('button', { name: 'Cancelar', exact: true }).click();
    await expect(linhaItem).toBeVisible();

    await linhaItem.getByRole('button', { name: `Excluir apontamento de ${nomeProduto}` }).click();
    const confirmacaoExclusaoItem = page.getByRole('dialog').filter({ hasText: 'Remover Peça Bipada' });
    const exclusaoItem = page.waitForResponse(response => response.request().method() === 'DELETE'
      && new URL(response.url()).pathname.includes('/v1/itens-inventario/'));
    await confirmacaoExclusaoItem.getByRole('button', { name: 'Excluir', exact: true }).click();
    expect((await exclusaoItem).status()).toBe(204);
    await expect(page.getByText('Apontamento excluído com sucesso.')).toBeVisible();
    await expect(page.getByText('Nenhuma peça foi bipada ainda.')).toBeVisible();
    await page.getByRole('button', { name: 'Voltar p/ Inventário' }).click();

    const linhaInventario = page.getByRole('row').filter({ hasText: codigo });
    await linhaInventario.getByRole('button', { name: `Excluir inventário ${codigo}` }).click();
    const confirmacao = page.getByRole('dialog').filter({ hasText: 'Excluir Inventário' });
    const exclusao = page.waitForResponse(response => response.request().method() === 'DELETE'
      && new URL(response.url()).pathname.endsWith(`/v1/inventarios/${inventarioId}`));
    await confirmacao.getByRole('button', { name: 'Excluir', exact: true }).last().click();
    expect((await exclusao).status()).toBe(204);
    await expect(page.getByText('Inventário apagado com sucesso')).toBeVisible();
    await expect(page.getByText(descricaoAtualizada, { exact: true })).toHaveCount(0);
    inventarioId = undefined;
  } finally {
    if (inventarioId) {
      const cleanup = await request.delete(`${apiURL}/v1/inventarios/${inventarioId}`, { headers: sessao.headers });
      expect([204, 404]).toContain(cleanup.status());
    }
    if (localizacaoId) {
      const cleanup = await request.delete(`${apiURL}/v1/localizacoes-estoque/${localizacaoId}`, { headers: sessao.headers });
      expect([204, 404]).toContain(cleanup.status());
    }
    if (produtoId) {
      const cleanup = await request.delete(`${apiURL}/v1/produtos/${produtoId}`, { headers: sessao.headers });
      expect([204, 404]).toContain(cleanup.status());
    }
  }
});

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

async function autenticarEmpresaB(browser: Browser) {
  const email = process.env.PLAYWRIGHT_DEV_EMPRESA_B_USER;
  const senha = process.env.PLAYWRIGHT_DEV_EMPRESA_B_PASSWORD;
  if (!email || !senha) throw new Error('Credenciais QA da empresa B ausentes no contexto DEV.');
  const context = await browser.newContext({
    baseURL: process.env.PLAYWRIGHT_DEV_URL ?? process.env.E2E_BASE_URL ?? 'http://127.0.0.1:4200',
  });
  const page = await context.newPage();
  await page.goto('/auth/login', { waitUntil: 'domcontentloaded' });
  await page.locator('#email').fill(email);
  await page.locator('#password').fill(senha);
  const login = page.waitForResponse(response => response.request().method() === 'POST'
    && new URL(response.url()).pathname.endsWith('/api/auth/login'));
  await page.getByRole('button', { name: /acessar/i }).click();
  expect((await login).status()).toBe(200);
  await page.waitForURL(url => !url.pathname.includes('/auth/login'));
  return { context, page };
}

test('empresa B não consegue consultar nem alterar inventário, item ou referência da empresa A', {
  tag: ['@regression', '@estoque', '@inventarios', '@multiempresa', '@write'],
}, async ({ page, browser, request, apiURL }) => {
  await page.goto('/configuracoes/inventario');
  const empresaA = await sessaoTenant(page);
  const prefixo = `QAINVX${Date.now()}`;
  let produtoId: number | undefined;
  let produtoEmpresaBId: number | undefined;
  let localizacaoEmpresaAId: number | undefined;
  let inventarioId: number | undefined;
  let inventarioEmpresaBId: number | undefined;
  let itemId: number | undefined;
  let empresaBContext: Awaited<ReturnType<typeof autenticarEmpresaB>>['context'] | undefined;
  let empresaBHeaders: Awaited<ReturnType<typeof sessaoTenant>>['headers'] | undefined;

  try {
    const produtoResponse = await request.post(`${apiURL}/v1/produtos`, {
      headers: empresaA.headers,
      data: {
        empresaId: empresaA.tenantId,
        codigoInterno: prefixo,
        nome: `${prefixo} peça`,
        marca: 'QA Inventários',
        tipoProduto: 'PECA',
        precoCusto: 4,
        precoVenda: 6,
        quantidadeEstoque: 7.5,
      },
    });
    expect(produtoResponse.status()).toBe(201);
    const produtoBody = await produtoResponse.json();
    produtoId = Number((produtoBody.data ?? produtoBody).id);

    const inventarioResponse = await request.post(`${apiURL}/v1/inventarios`, {
      headers: empresaA.headers,
      data: {
        empresaId: empresaA.tenantId,
        codigo: prefixo,
        descricao: `${prefixo} contagem`,
        tipoInventario: 'PARCIAL',
        dataInicio: new Date().toISOString().slice(0, 10),
        status: 'EM_ANDAMENTO',
      },
    });
    expect(inventarioResponse.status()).toBe(201);
    const inventarioBody = await inventarioResponse.json();
    inventarioId = Number((inventarioBody.data ?? inventarioBody).id);
    expect((inventarioBody.data ?? inventarioBody).status).toBe('PLANEJADO');

    const itemResponse = await request.post(`${apiURL}/v1/itens-inventario`, {
      headers: empresaA.headers,
      data: { inventarioId, produtoId, quantidadeSistema: 7.5, quantidadeContada: 5, valorUnitario: 4 },
    });
    expect(itemResponse.status()).toBe(201);
    const itemBody = await itemResponse.json();
    const itemCriado = itemBody.data ?? itemBody;
    itemId = Number(itemCriado.id);
    expect(itemId).toBeGreaterThan(0);
    expect(itemCriado.quantidadeSistema).toBe(7.5);
    expect(itemCriado.diferenca).toBe(-2.5);

    const totaisResponse = await request.get(`${apiURL}/v1/inventarios/${inventarioId}`, { headers: empresaA.headers });
    expect(totaisResponse.status()).toBe(200);
    const totaisBody = await totaisResponse.json();
    const totais = totaisBody.data ?? totaisBody;
    expect(totais.totalItensPlanejados).toBe(1);
    expect(totais.totalItensContados).toBe(1);
    expect(totais.totalDivergencias).toBe(1);
    expect(totais.valorTotalSistema).toBe(30);
    expect(totais.valorTotalContado).toBe(20);
    expect(totais.diferencaValor).toBe(-10);

    const autenticadaB = await autenticarEmpresaB(browser);
    empresaBContext = autenticadaB.context;
    const empresaB = await sessaoTenant(autenticadaB.page);
    empresaBHeaders = empresaB.headers;
    expect(empresaB.tenantId).not.toBe(empresaA.tenantId);

    const produtoBResponse = await request.post(`${apiURL}/v1/produtos`, {
      headers: empresaB.headers,
      data: {
        empresaId: empresaB.tenantId,
        codigoInterno: `${prefixo}B`,
        nome: `${prefixo} peça empresa B`,
        marca: 'QA Inventários',
        tipoProduto: 'PECA',
        precoCusto: 4,
        precoVenda: 6,
        quantidadeEstoque: 2,
      },
    });
    expect(produtoBResponse.status()).toBe(201);
    const produtoBBody = await produtoBResponse.json();
    produtoEmpresaBId = Number((produtoBBody.data ?? produtoBBody).id);

    const localizacaoResponse = await request.post(`${apiURL}/v1/localizacoes-estoque`, {
      headers: empresaA.headers,
      data: {
        empresaId: empresaA.tenantId,
        codigo: `${prefixo.slice(-12)}L`,
        nome: `${prefixo} localização QA`,
        tipoLocalizacao: 'PRATELEIRA',
        ativo: true,
      },
    });
    expect(localizacaoResponse.status(), `Falha ao preparar localização DEV: HTTP ${localizacaoResponse.status()} ${await localizacaoResponse.text()}`).toBe(201);
    const localizacaoBody = await localizacaoResponse.json();
    localizacaoEmpresaAId = Number((localizacaoBody.data ?? localizacaoBody).id);

    const listagemEmpresaA = await request.get(`${apiURL}/v1/inventarios/empresa/${empresaA.tenantId}`, {
      headers: empresaB.headers,
      params: { page: 0, size: 10 },
    });
    expect([403, 404]).toContain(listagemEmpresaA.status());
    const leituraCabecalho = await request.get(`${apiURL}/v1/inventarios/${inventarioId}`, { headers: empresaB.headers });
    expect([403, 404]).toContain(leituraCabecalho.status());
    const leituraItem = await request.get(`${apiURL}/v1/itens-inventario/${itemId}`, { headers: empresaB.headers });
    expect([403, 404]).toContain(leituraItem.status());
    const listagemItens = await request.get(`${apiURL}/v1/itens-inventario/inventario/${inventarioId}`, { headers: empresaB.headers });
    expect([403, 404]).toContain(listagemItens.status());
    const alteracao = await request.put(`${apiURL}/v1/itens-inventario/${itemId}`, {
      headers: empresaB.headers,
      data: { inventarioId, produtoId, quantidadeSistema: 500, quantidadeContada: 1, valorUnitario: 1 },
    });
    expect([403, 404]).toContain(alteracao.status());
    const exclusao = await request.delete(`${apiURL}/v1/itens-inventario/${itemId}`, {
      headers: empresaB.headers,
    });
    expect([403, 404]).toContain(exclusao.status());
    const aposTentativas = await request.get(`${apiURL}/v1/itens-inventario/${itemId}`, { headers: empresaA.headers });
    expect(aposTentativas.status()).toBe(200);

    const inventarioBResponse = await request.post(`${apiURL}/v1/inventarios`, {
      headers: empresaB.headers,
      data: {
        empresaId: empresaB.tenantId,
        codigo: prefixo,
        descricao: `${prefixo} contagem empresa B`,
        tipoInventario: 'PARCIAL',
        dataInicio: new Date().toISOString().slice(0, 10),
      },
    });
    expect(inventarioBResponse.status()).toBe(201);
    const inventarioBBody = await inventarioBResponse.json();
    inventarioEmpresaBId = Number((inventarioBBody.data ?? inventarioBBody).id);
    const referenciaCruzada = await request.post(`${apiURL}/v1/itens-inventario`, {
      headers: empresaB.headers,
      data: { inventarioId: inventarioEmpresaBId, produtoId, quantidadeSistema: 7.5 },
    });
    expect([403, 404]).toContain(referenciaCruzada.status());
    const localizacaoCruzada = await request.post(`${apiURL}/v1/itens-inventario`, {
      headers: empresaB.headers,
      data: {
        inventarioId: inventarioEmpresaBId,
        produtoId: produtoEmpresaBId,
        localizacaoId: localizacaoEmpresaAId,
        quantidadeSistema: 2,
        quantidadeContada: 2,
      },
    });
    expect([403, 404]).toContain(localizacaoCruzada.status());
  } finally {
    await empresaBContext?.close();
    if (inventarioEmpresaBId && empresaBHeaders) {
      const response = await request.delete(`${apiURL}/v1/inventarios/${inventarioEmpresaBId}`, { headers: empresaBHeaders });
      expect(response.status()).toBe(204);
    }
    if (inventarioId) {
      const response = await request.delete(`${apiURL}/v1/inventarios/${inventarioId}`, { headers: empresaA.headers });
      expect(response.status()).toBe(204);
    }
    if (localizacaoEmpresaAId) {
      const response = await request.delete(`${apiURL}/v1/localizacoes-estoque/${localizacaoEmpresaAId}`, { headers: empresaA.headers });
      expect(response.status()).toBe(204);
    }
    if (produtoEmpresaBId && empresaBHeaders) {
      const response = await request.delete(`${apiURL}/v1/produtos/${produtoEmpresaBId}`, { headers: empresaBHeaders });
      expect(response.status()).toBe(204);
    }
    if (produtoId) {
      const response = await request.delete(`${apiURL}/v1/produtos/${produtoId}`, { headers: empresaA.headers });
      expect(response.status()).toBe(204);
    }
  }
});

test('API deriva saldo e diferença e rejeita contagem negativa', {
  tag: ['@regression', '@estoque', '@inventarios', '@write'],
}, async ({ page, request, apiURL }) => {
  await page.goto('/configuracoes/inventario');
  const { headers, tenantId } = await sessaoTenant(page);
  const prefixo = `QAINV${Date.now()}`;
  let produtoId: number | undefined;
  let inventarioId: number | undefined;

  try {
    const produtoResponse = await request.post(`${apiURL}/v1/produtos`, {
      headers,
      data: {
        empresaId: tenantId,
        codigoInterno: prefixo,
        nome: `${prefixo} peça`,
        marca: 'QA Inventários',
        tipoProduto: 'PECA',
        precoCusto: 4,
        precoVenda: 6,
        quantidadeEstoque: 7.5,
      },
    });
    expect(produtoResponse.status()).toBe(201);
    const produtoBody = await produtoResponse.json();
    produtoId = Number((produtoBody.data ?? produtoBody).id);
    expect(produtoId).toBeGreaterThan(0);

    const inventarioResponse = await request.post(`${apiURL}/v1/inventarios`, {
      headers,
      data: {
        empresaId: tenantId,
        codigo: prefixo,
        descricao: `${prefixo} contagem`,
        tipoInventario: 'PARCIAL',
        dataInicio: new Date().toISOString().slice(0, 10),
        status: 'EM_ANDAMENTO',
      },
    });
    expect(inventarioResponse.status()).toBe(201);
    const inventarioBody = await inventarioResponse.json();
    inventarioId = Number((inventarioBody.data ?? inventarioBody).id);
    expect(inventarioId).toBeGreaterThan(0);
    expect((inventarioBody.data ?? inventarioBody).status).toBe('PLANEJADO');

    const duplicado = await request.post(`${apiURL}/v1/inventarios`, {
      headers,
      data: {
        empresaId: tenantId,
        codigo: prefixo,
        descricao: `${prefixo} repetido`,
        tipoInventario: 'PARCIAL',
        dataInicio: new Date().toISOString().slice(0, 10),
      },
    });
    expect([400, 409, 422]).toContain(duplicado.status());
    const dataInicioInvalida = new Date();
    dataInicioInvalida.setDate(dataInicioInvalida.getDate() - 1);
    const periodoInvalido = await request.post(`${apiURL}/v1/inventarios`, {
      headers,
      data: {
        empresaId: tenantId,
        codigo: `${prefixo}FIM`,
        descricao: `${prefixo} período inválido`,
        tipoInventario: 'PARCIAL',
        dataInicio: new Date().toISOString().slice(0, 10),
        dataFim: dataInicioInvalida.toISOString().slice(0, 10),
      },
    });
    expect([400, 422]).toContain(periodoInvalido.status());
    const cabecalhoInvalido = await request.post(`${apiURL}/v1/inventarios`, {
      headers,
      data: {
        empresaId: tenantId,
        codigo: 'X'.repeat(31),
        descricao: 'X'.repeat(256),
        tipoInventario: 'PARCIAL',
        dataInicio: new Date().toISOString().slice(0, 10),
      },
    });
    expect([400, 422]).toContain(cabecalhoInvalido.status());

    const itemResponse = await request.post(`${apiURL}/v1/itens-inventario`, {
      headers,
      data: {
        inventarioId,
        produtoId,
        quantidadeSistema: 999,
        quantidadeContada: 5,
        valorUnitario: 4,
        status: 'CONTADO',
      },
    });
    expect(itemResponse.status()).toBe(201);
    const itemBody = await itemResponse.json();
    const item = itemBody.data ?? itemBody;
    expect(item.quantidadeSistema).toBe(7.5);
    expect(item.diferenca).toBe(-2.5);
    expect(item.valorTotalSistema).toBe(30);
    expect(item.valorTotalContado).toBe(20);
    expect(item.diferencaValor).toBe(-10);
    expect(item.dataContagem).toBeTruthy();
    expect(item.usuarioContagem).toBeTruthy();

    const contagemNegativa = await request.post(`${apiURL}/v1/itens-inventario`, {
      headers,
      data: { inventarioId, produtoId, quantidadeSistema: 7.5, quantidadeContada: -1, valorUnitario: 4 },
    });
    expect(contagemNegativa.status()).toBe(422);

    const contagemComPrecisaoInvalida = await request.post(`${apiURL}/v1/itens-inventario`, {
      headers,
      data: { inventarioId, produtoId, quantidadeSistema: 7.5, quantidadeContada: 1.001, valorUnitario: 4 },
    });
    expect([400, 422]).toContain(contagemComPrecisaoInvalida.status());
    const precoNegativo = await request.post(`${apiURL}/v1/itens-inventario`, {
      headers,
      data: { inventarioId, produtoId, quantidadeSistema: 7.5, quantidadeContada: 2, valorUnitario: -1 },
    });
    expect([400, 422]).toContain(precoNegativo.status());
    for (const camposInvalidos of [
      { loteNumero: 'L'.repeat(51) },
      { fotoComprovanteUrl: 'https://qa.invalid/' + 'x'.repeat(500) },
    ]) {
      const itemInvalido = await request.post(`${apiURL}/v1/itens-inventario`, {
        headers,
        data: {
          inventarioId,
          produtoId,
          quantidadeSistema: 7.5,
          quantidadeContada: 2,
          valorUnitario: 4,
          ...camposInvalidos,
        },
      });
      expect([400, 422]).toContain(itemInvalido.status());
    }
    const listagemAposRejeicoes = await request.get(`${apiURL}/v1/itens-inventario/inventario/${inventarioId}`, { headers });
    expect(listagemAposRejeicoes.status()).toBe(200);
    const itensAposRejeicoes = await listagemAposRejeicoes.json();
    expect((itensAposRejeicoes.data ?? itensAposRejeicoes).totalElements).toBe(1);

    for (const termo of [prefixo, `${prefixo} contagem`, String(inventarioId)]) {
      const busca = await request.get(`${apiURL}/v1/inventarios/empresa/${tenantId}`, {
        headers,
        params: { busca: termo, size: 10, page: 0 },
      });
      expect(busca.status()).toBe(200);
      const buscaBody = await busca.json();
      const pagina = buscaBody.data ?? buscaBody;
      expect(pagina.totalElements).toBe(1);
      expect(pagina.content.map((entry: { id: number }) => entry.id)).toContain(inventarioId);
    }
  } finally {
    if (inventarioId) {
      const response = await request.delete(`${apiURL}/v1/inventarios/${inventarioId}`, { headers });
      expect(response.status()).toBe(204);
    }
    if (produtoId) {
      const response = await request.delete(`${apiURL}/v1/produtos/${produtoId}`, { headers });
      expect(response.status()).toBe(204);
    }
  }
});
