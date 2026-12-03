import { expect, test, type Page } from '../../../playwright/fixtures/index';
import AxeBuilder from '@axe-core/playwright';
import { readFile } from 'node:fs/promises';

function requisicaoProdutos(page: Page) {
  return page.waitForResponse(response => {
    const url = new URL(response.url());
    return response.request().method() === 'GET' && url.pathname.endsWith('/api/v1/produtos');
  });
}

test('a listagem mantém a estrutura acessível às regras WCAG 2.1 A/AA', {
  tag: ['@regression', '@estoque', '@produtos', '@accessibility'],
}, async ({ page }) => {
  let liberarFalha!: () => void;
  const falhaLiberada = new Promise<void>(resolve => { liberarFalha = resolve; });
  await page.route('**/api/v1/produtos**', async route => {
    await falhaLiberada;
    await route.fulfill({ status: 503, contentType: 'application/json', body: '{"message":"indisponível"}' });
  });
  const respostaComFalha = page.waitForResponse(response => response.request().method() === 'GET'
    && new URL(response.url()).pathname.endsWith('/api/v1/produtos') && response.status() === 503);
  await page.goto('/produtos-servicos/estoque');
  const conteudo = page.locator('.estoque-pagina');
  await expect(page.getByRole('heading', { level: 1, name: 'Peças' })).toBeVisible();
  await expect(conteudo.getByText('Carregando peças...')).toBeVisible();
  liberarFalha();
  expect((await respostaComFalha).status()).toBe(503);
  await expect(conteudo.getByRole('alert')).toContainText('Não foi possível carregar as peças.');
  await expect(conteudo.getByRole('button', { name: 'Tentar novamente' })).toBeVisible();

  await page.unroute('**/api/v1/produtos**');
  const respostaRepetida = page.waitForResponse(response => response.request().method() === 'GET'
    && new URL(response.url()).pathname.endsWith('/api/v1/produtos') && response.status() === 200);
  await conteudo.getByRole('button', { name: 'Tentar novamente' }).click();
  expect((await respostaRepetida).status()).toBe(200);

  const auditoria = await new AxeBuilder({ page })
    .include('.estoque-pagina')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();

  expect(auditoria.violations.map(({ id, impact, description, nodes }) => ({
    id,
    impact,
    description,
    elements: nodes.map(({ target, failureSummary }) => ({ target, failureSummary })),
  }))).toEqual([]);

  const busca = conteudo.getByRole('searchbox', { name: 'Pesquisar peças' });
  await busca.focus();
  await page.keyboard.press('Tab');
  await expect(conteudo.getByRole('button', { name: 'Filtrar', exact: true })).toBeFocused();

  const termoSemResultado = 'QA_A11Y_SEM_RESULTADO';
  const respostaVazia = page.waitForResponse(response => {
    const url = new URL(response.url());
    return response.request().method() === 'GET' && url.pathname.endsWith('/api/v1/produtos')
      && url.searchParams.get('search') === termoSemResultado;
  });
  await busca.fill(termoSemResultado);
  expect((await respostaVazia).status()).toBe(200);
  await expect(conteudo.getByRole('status').getByText('Nenhuma peça encontrada')).toBeVisible();

  await page.setViewportSize({ width: 320, height: 900 });
  await conteudo.getByRole('button', { name: 'Cadastrar nova peça' }).click();
  const cadastro = page.locator('.estoque-painel-cadastro');
  await expect(cadastro.getByRole('heading', { level: 1, name: 'Cadastro de peça' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
    .toBe(true);
  const auditoriaCadastro = await new AxeBuilder({ page })
    .include('.estoque-painel-cadastro')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  expect(auditoriaCadastro.violations.map(({ id, impact, description, nodes }) => ({
    id,
    impact,
    description,
    elements: nodes.map(({ target, failureSummary }) => ({ target, failureSummary })),
  }))).toEqual([]);
});

test('a listagem começa sem restringir peças substitutas e o filtro pode ser ativado e resetado', {
  tag: ['@regression', '@estoque', '@produtos', '@security'],
}, async ({ page }) => {
  const primeiraResposta = requisicaoProdutos(page);
  await page.goto('/produtos-servicos/estoque');
  await expect(page).not.toHaveURL(/\/auth\/login/);
  await expect(page.getByRole('heading', { level: 1, name: 'Peças' })).toBeVisible();

  const primeira = await primeiraResposta;
  const primeiraUrl = new URL(primeira.url());
  expect(primeira.status()).toBe(200);
  expect(primeiraUrl.searchParams.has('somenteSubstitutas')).toBe(false);
  expect(primeira.request().headers().authorization).toMatch(/^Bearer\s+\S+/);
  expect(Number(primeira.request().headers()['x-tenant-id'])).toBeGreaterThan(0);

  const respostaBusca = page.waitForResponse(response => {
    const url = new URL(response.url());
    return response.request().method() === 'GET' && url.pathname.endsWith('/api/v1/produtos')
      && url.searchParams.get('search') === 'PRODUTO_INEXISTENTE_QA';
  });
  await page.getByRole('searchbox', { name: 'Pesquisar peças' }).fill('PRODUTO_INEXISTENTE_QA');
  expect((await respostaBusca).status()).toBe(200);

  const respostaLimparBusca = page.waitForResponse(response => {
    const url = new URL(response.url());
    return response.request().method() === 'GET' && url.pathname.endsWith('/api/v1/produtos')
      && !url.searchParams.has('search');
  });
  await page.getByRole('searchbox', { name: 'Pesquisar peças' }).fill('');
  expect((await respostaLimparBusca).status()).toBe(200);

  const respostaOrdenacao = page.waitForResponse(response => {
    const url = new URL(response.url());
    return response.request().method() === 'GET' && url.pathname.endsWith('/api/v1/produtos')
      && url.searchParams.get('sort') === 'nome,desc';
  });
  await page.getByRole('button', { name: 'Ordenar por Descrição' }).click();
  expect((await respostaOrdenacao).status()).toBe(200);

  const filtros = page.locator('.estoque-painel-filtros');
  await page.getByRole('button', { name: 'Filtrar', exact: true }).first().click();
  const substitutas = filtros.getByLabel('Mostrar peças substitutas');
  await expect(substitutas).not.toBeChecked();
  await substitutas.check();

  const respostaFiltrada = requisicaoProdutos(page);
  await filtros.getByRole('button', { name: 'Filtrar', exact: true }).click();
  const filtrada = await respostaFiltrada;
  expect(filtrada.status()).toBe(200);
  expect(new URL(filtrada.url()).searchParams.get('somenteSubstitutas')).toBe('true');
  await expect(page.getByRole('button', { name: 'Remover filtro de peças substitutas' })).toBeVisible();

  await page.getByRole('button', { name: 'Filtrar', exact: true }).first().click();
  const respostaReset = requisicaoProdutos(page);
  await filtros.getByRole('button', { name: 'Resetar', exact: true }).click();
  const resetada = await respostaReset;
  expect(resetada.status()).toBe(200);
  expect(new URL(resetada.url()).searchParams.has('somenteSubstitutas')).toBe(false);
  await expect(page.getByRole('button', { name: 'Remover filtro de peças substitutas' })).toHaveCount(0);

  for (const width of [320, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    const semTransbordamentoHorizontal = await page.evaluate(() =>
      document.documentElement.scrollWidth <= window.innerWidth);
    expect(semTransbordamentoHorizontal, `a tela não deve transbordar horizontalmente em ${width}px`).toBe(true);
  }

  const respostaRelatorioPromise = page.waitForResponse(response => response.request().method() === 'GET'
    && new URL(response.url()).pathname.endsWith('/api/v1/relatorios/estoque'));
  const acoesTabela = page.locator('.estoque-acoes-tabela');
  await acoesTabela.getByRole('button', { name: 'Relatórios', exact: true }).click();
  const respostaRelatorio = await respostaRelatorioPromise;
  expect(respostaRelatorio.status()).toBe(200);
  expect(respostaRelatorio.headers()['content-type']).toContain('application/pdf');
  expect((await respostaRelatorio.body()).byteLength).toBeGreaterThan(0);

  const respostaEtiquetasPromise = page.waitForResponse(response => response.request().method() === 'GET'
    && new URL(response.url()).pathname.endsWith('/api/v1/relatorios/estoque/etiquetas'));
  await acoesTabela.getByRole('button', { name: 'Etiquetas', exact: true }).click();
  const respostaEtiquetas = await respostaEtiquetasPromise;
  expect(respostaEtiquetas.status()).toBe(200);
  expect(respostaEtiquetas.headers()['content-type']).toContain('application/pdf');
  expect((await respostaEtiquetas.body()).byteLength).toBeGreaterThan(0);

  await page.getByRole('button', { name: 'Colunas' }).click();
  const descricaoObrigatoria = page.getByRole('checkbox', { name: 'Exibir coluna Descrição' });
  await expect(descricaoObrigatoria).toBeChecked();
  await expect(descricaoObrigatoria).toBeDisabled();
  await page.getByRole('checkbox', { name: 'Exibir coluna Estoque máximo' }).check();
  await page.getByRole('checkbox', { name: 'Exibir coluna Localização' }).check();
  await page.locator('[aria-label="Reordenar coluna Localização"]')
    .dragTo(page.locator('[aria-label="Reordenar coluna Estoque máximo"]'));
  const ordemColunas = await page.locator('.estoque-colunas-selecionadas .estoque-coluna-selecionada span').allTextContents();
  expect(ordemColunas.map(nome => nome.trim()).indexOf('Localização'))
    .toBeLessThan(ordemColunas.map(nome => nome.trim()).indexOf('Estoque máximo'));
  await page.getByRole('button', { name: 'Salvar', exact: true }).last().click();
  await expect(page.getByRole('columnheader', { name: /Estoque máximo/ })).toBeVisible();
  await expect(page.getByRole('columnheader', { name: /Localização/ })).toBeVisible();
  const ordemTabela = await page.getByRole('columnheader').allTextContents();
  expect(ordemTabela.findIndex(nome => nome.includes('Localização')))
    .toBeLessThan(ordemTabela.findIndex(nome => nome.includes('Estoque máximo')));
  await page.reload();
  await expect(page.getByRole('columnheader', { name: /Estoque máximo/ })).toBeVisible();
  await expect(page.getByRole('columnheader', { name: /Localização/ })).toBeVisible();
  const ordemRecarregada = await page.getByRole('columnheader').allTextContents();
  expect(ordemRecarregada.findIndex(nome => nome.includes('Localização')))
    .toBeLessThan(ordemRecarregada.findIndex(nome => nome.includes('Estoque máximo')));
  await page.getByRole('button', { name: 'Colunas' }).click();
  await page.getByRole('button', { name: 'Restaurar padrão' }).click();
  await page.getByRole('button', { name: 'Salvar', exact: true }).last().click();
  await expect(page.getByRole('columnheader', { name: /Estoque máximo/ })).toHaveCount(0);
});

test('a API rejeita leitura de produtos de outra empresa e solicitações sem autenticação', {
  tag: ['@regression', '@estoque', '@produtos', '@security', '@multiempresa'],
}, async ({ page, request, apiURL }) => {
  const emailEmpresaB = process.env.PLAYWRIGHT_DEV_EMPRESA_B_USER;
  const senhaEmpresaB = process.env.PLAYWRIGHT_DEV_EMPRESA_B_PASSWORD;
  expect(emailEmpresaB).toBeTruthy();
  expect(senhaEmpresaB).toBeTruthy();
  await page.goto('/produtos-servicos/estoque');
  await expect(page.getByRole('heading', { level: 1, name: 'Peças' })).toBeVisible();

  const browser = page.context().browser();
  if (!browser) throw new Error('O navegador Playwright não está disponível para o fluxo da segunda empresa.');
  const contextoEmpresaB = await browser.newContext({ baseURL: process.env.PLAYWRIGHT_DEV_URL ?? 'http://127.0.0.1:4200' });
  try {
    const paginaEmpresaB = await contextoEmpresaB.newPage();
    await paginaEmpresaB.goto('/auth/login', { waitUntil: 'domcontentloaded' });
    await paginaEmpresaB.locator('#email').fill(emailEmpresaB!);
    await paginaEmpresaB.locator('#password').fill(senhaEmpresaB!);
    const loginEmpresaB = paginaEmpresaB.waitForResponse(response =>
      response.request().method() === 'POST' && new URL(response.url()).pathname.endsWith('/api/auth/login'));
    await paginaEmpresaB.getByRole('button', { name: /acessar/i }).click();
    expect((await loginEmpresaB).status()).toBe(200);
    await paginaEmpresaB.waitForURL(url => !url.pathname.includes('/auth/login'), { timeout: 30_000 });

    const sessaoEmpresaB = await paginaEmpresaB.waitForFunction(() => {
      const token = JSON.parse(localStorage.getItem('ng-matero-token') ?? 'null');
      const empresa = JSON.parse(localStorage.getItem('tenantId') ?? 'null');
      const empresaId = typeof empresa === 'object' ? empresa?.id ?? empresa?.empresaId ?? empresa?.tenantId : empresa;
      const accessToken = token?.access_token ?? token?.token;
      return accessToken && Number(empresaId) > 0
        ? { accessToken, empresaId: Number(empresaId) }
        : false;
    }, undefined, { timeout: 30_000 });
    const { accessToken, empresaId } = await sessaoEmpresaB.jsonValue() as { accessToken: string; empresaId: number };
    const respostaEmpresaB = await request.get(`${apiURL}/v1/produtos?empresaId=${empresaId}&page=0&size=1`, {
      headers: { Authorization: `Bearer ${accessToken}`, 'X-Tenant-Id': String(empresaId) },
    });
    expect(respostaEmpresaB.status()).toBe(200);

    const empresaA = Number((await page.evaluate(() => {
      const valor = JSON.parse(localStorage.getItem('tenantId') ?? 'null');
      return typeof valor === 'object' ? valor?.id ?? valor?.empresaId ?? valor?.tenantId : valor;
    })));
    expect(empresaA).toBeGreaterThan(0);
    expect(empresaA).not.toBe(empresaId);
    const respostaEmpresaA = await request.get(`${apiURL}/v1/produtos?empresaId=${empresaA}&page=0&size=1`, {
      headers: { Authorization: `Bearer ${accessToken}`, 'X-Tenant-Id': String(empresaId) },
    });
    expect(respostaEmpresaA.status()).toBe(403);

    const respostaAnonima = await request.get(`${apiURL}/v1/produtos?empresaId=${empresaA}&page=0&size=1`, {
      headers: { 'X-Tenant-Id': String(empresaA) },
    });
    expect([401, 403]).toContain(respostaAnonima.status());
  } finally {
    await contextoEmpresaB.close();
  }
});

test('o CSV importa peças persistidas no tenant e exporta o resultado filtrado', {
  tag: ['@regression', '@estoque', '@produtos', '@write'],
}, async ({ page, request, apiURL }) => {
  await page.goto('/produtos-servicos/estoque');
  await expect(page.getByRole('heading', { level: 1, name: 'Peças' })).toBeVisible();
  const sessao = await page.evaluate(() => {
    const token = JSON.parse(localStorage.getItem('ng-matero-token') ?? 'null');
    const empresa = JSON.parse(localStorage.getItem('tenantId') ?? 'null');
    const tenantId = typeof empresa === 'object' ? empresa?.id ?? empresa?.empresaId ?? empresa?.tenantId : empresa;
    return { accessToken: token?.access_token ?? token?.token, tenantId: Number(tenantId) };
  });
  expect(sessao.accessToken).toBeTruthy();
  expect(sessao.tenantId).toBeGreaterThan(0);
  const headers = { Authorization: `Bearer ${sessao.accessToken}`, 'X-Tenant-Id': String(sessao.tenantId) };
  const nome = `QA CSV ${Date.now()}`;
  const codigoBarras = `978${Date.now().toString().slice(-10)}`;
  let produtoId: number | undefined;

  try {
    const csv = [
      'Codigo,Descricao,Cod Original,Cod Fab,Preco,End,Estoque Atual,Estoque Min,Estoque Max',
      `1,"${nome}","${codigoBarras}","FAB-CSV",12.50,"QA-CSV-01",3.5,1,10`,
    ].join('\n');
    const respostaCriacaoPromise = page.waitForResponse(response => response.request().method() === 'POST'
      && new URL(response.url()).pathname.endsWith('/api/v1/produtos'), { timeout: 30_000 });
    const fileChooserPromise = page.waitForEvent('filechooser');
    await page.getByRole('button', { name: 'Importar CSV' }).click();
    const fileChooser = await fileChooserPromise;
    await fileChooser.setFiles({ name: 'pecas.csv', mimeType: 'text/csv', buffer: Buffer.from(csv, 'utf8') });
    const respostaCriacao = await respostaCriacaoPromise;
    expect(respostaCriacao.status()).toBe(201);
    const criadoEnvelope = await respostaCriacao.json();
    produtoId = Number((criadoEnvelope.data ?? criadoEnvelope).id);
    expect(produtoId).toBeGreaterThan(0);

    const leitura = await request.get(`${apiURL}/v1/produtos/${produtoId}`, { headers });
    expect(leitura.status()).toBe(200);
    const leituraEnvelope = await leitura.json();
    const produto = leituraEnvelope.data ?? leituraEnvelope;
    expect(Number(produto.empresaId)).toBe(sessao.tenantId);
    expect(produto.nome).toBe(nome);
    expect(produto.codigoBarras).toBe(codigoBarras);
    expect(produto.precoVenda).toBe(12.5);
    expect(produto.quantidadeEstoque).toBe(3.5);
    expect(produto.estoqueMinimo).toBe(1);
    expect(produto.estoqueMaximo).toBe(10);
    expect(produto.enderecoEstoque).toBe('QA-CSV-01');

    const respostaBusca = page.waitForResponse(response => {
      const url = new URL(response.url());
      return response.request().method() === 'GET' && url.pathname.endsWith('/api/v1/produtos')
        && url.searchParams.get('search') === nome;
    });
    await page.getByRole('searchbox', { name: 'Pesquisar peças' }).fill(nome);
    expect((await respostaBusca).status()).toBe(200);
    await expect(page.getByRole('button', { name: nome, exact: true })).toBeVisible();
    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Exportar CSV' }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toBe('estoque.csv');
    const arquivo = await download.path();
    expect(arquivo).toBeTruthy();
    const csvExportado = await readFile(arquivo!, 'utf8');
    expect(csvExportado).toContain(nome);
    expect(csvExportado).toContain(codigoBarras);
  } finally {
    if (produtoId && Number.isFinite(produtoId)) {
      const exclusao = await request.delete(`${apiURL}/v1/produtos/${produtoId}`, { headers });
      expect(exclusao.status()).toBe(204);
    }
  }
});

test('a paginação mantém o filtro, percorre duas páginas e retorna sem repetir peças', {
  tag: ['@regression', '@estoque', '@produtos', '@produtos-paginacao'],
}, async ({ page, request, apiURL }) => {
  await page.goto('/produtos-servicos/estoque');
  await expect(page.getByRole('heading', { level: 1, name: 'Peças' })).toBeVisible();
  const sessao = await page.evaluate(() => {
    const token = JSON.parse(localStorage.getItem('ng-matero-token') ?? 'null');
    const empresa = JSON.parse(localStorage.getItem('tenantId') ?? 'null');
    const tenantId = typeof empresa === 'object' ? empresa?.id ?? empresa?.empresaId ?? empresa?.tenantId : empresa;
    return { accessToken: token?.access_token ?? token?.token, tenantId: Number(tenantId) };
  });
  expect(sessao.accessToken).toBeTruthy();
  expect(sessao.tenantId).toBeGreaterThan(0);
  const headers = { Authorization: `Bearer ${sessao.accessToken}`, 'X-Tenant-Id': String(sessao.tenantId) };
  const prefixo = `QAPG${Date.now()}`;
  const ids: number[] = [];

  try {
    for (let indice = 0; indice < 11; indice += 1) {
      const sufixo = String(indice).padStart(2, '0');
      const resposta = await request.post(`${apiURL}/v1/produtos`, {
        headers,
        data: {
          empresaId: sessao.tenantId,
          codigoInterno: `${prefixo}-${sufixo}`,
          nome: `${prefixo} ${sufixo}`,
          marca: 'QA',
          tipoProduto: 'PECA',
          precoCusto: 1,
          precoVenda: 1,
          quantidadeEstoque: 0,
        },
      });
      expect(resposta.status()).toBe(201);
      const envelope = await resposta.json();
      const produto = envelope.data ?? envelope;
      ids.push(Number(produto.id));
    }

    const busca = page.getByRole('searchbox', { name: 'Pesquisar peças' });
    const respostaBusca = page.waitForResponse(response => {
      const url = new URL(response.url());
      return response.request().method() === 'GET' && url.pathname.endsWith('/api/v1/produtos')
        && url.searchParams.get('search') === prefixo && url.searchParams.get('page') === '0';
    });
    await busca.fill(prefixo);
    const respostaBuscaRecebida = await respostaBusca;
    expect(respostaBuscaRecebida.status()).toBe(200);
    const envelopeBusca = await respostaBuscaRecebida.json();
    const paginaBusca = envelopeBusca.data ?? envelopeBusca;
    expect(paginaBusca.totalElements).toBe(11);
    const resumoPagina = page.locator('.estoque-paginacao > span');
    await expect(resumoPagina).toHaveText(/Mostrando\s+1\s+a\s+10\s+de\s+11\s+peças/);
    const primeiraPagina = (await page.locator('button.estoque-link-produto').allTextContents()).map(nome => nome.trim());
    expect(primeiraPagina).toHaveLength(10);
    expect(primeiraPagina).toEqual(Array.from({ length: 10 }, (_, indice) => `${prefixo} ${String(indice).padStart(2, '0')}`));

    const respostaSegundaPagina = page.waitForResponse(response => {
      const url = new URL(response.url());
      return response.request().method() === 'GET' && url.pathname.endsWith('/api/v1/produtos')
        && url.searchParams.get('search') === prefixo && url.searchParams.get('page') === '1';
    });
    await page.getByRole('button', { name: 'Próximo', exact: true }).click();
    expect((await respostaSegundaPagina).status()).toBe(200);
    await expect(resumoPagina).toHaveText(/Mostrando\s+11\s+a\s+11\s+de\s+11\s+peças/);
    const segundaPagina = (await page.locator('button.estoque-link-produto').allTextContents()).map(nome => nome.trim());
    expect(segundaPagina).toEqual([`${prefixo} 10`]);
    expect(segundaPagina.some(nome => primeiraPagina.includes(nome))).toBe(false);

    const respostaPaginaAnterior = page.waitForResponse(response => {
      const url = new URL(response.url());
      return response.request().method() === 'GET' && url.pathname.endsWith('/api/v1/produtos')
        && url.searchParams.get('search') === prefixo && url.searchParams.get('page') === '0';
    });
    await page.getByRole('button', { name: 'Anterior', exact: true }).click();
    expect((await respostaPaginaAnterior).status()).toBe(200);
    await expect(resumoPagina).toHaveText(/Mostrando\s+1\s+a\s+10\s+de\s+11\s+peças/);
  } finally {
    for (const id of ids.reverse()) {
      const exclusao = await request.delete(`${apiURL}/v1/produtos/${id}`, { headers });
      expect(exclusao.status()).toBe(204);
    }
  }
});

test('o cadastro de peça expõe dados fiscais, preços e estoque e valida sem gravar campos obrigatórios vazios', {
  tag: ['@regression', '@estoque', '@produtos', '@write'],
}, async ({ page }) => {
  await page.goto('/produtos-servicos/estoque');
  await expect(page.getByRole('heading', { level: 1, name: 'Peças' })).toBeVisible();
  await page.getByRole('button', { name: 'Nova peça', exact: true }).click();

  const cadastro = page.locator('.estoque-painel-cadastro');
  await expect(cadastro.getByRole('heading', { name: 'Cadastro de peça' })).toBeVisible();
  for (const nome of ['marca', 'cfop', 'ncm', 'cest', 'icmsOrigem', 'precoCompra', 'descontoFornecedorPercentual',
    'precoCusto', 'margemLucroPercentual', 'precoVenda', 'quantidadeEstoque', 'estoqueMinimo',
    'estoqueMaximo', 'pontoReposicao', 'enderecoEstoque', 'setor', 'dataVencimento', 'controlaLote', 'controlaValidade']) {
    await expect(cadastro.locator(`[formcontrolname="${nome}"]`), `campo ${nome} deve estar no formulário ativo`).toBeVisible();
  }
  await expect(cadastro.locator('input[formcontrolname="cfop"]')).toHaveAttribute('maxlength', '4');
  await expect(cadastro.locator('input[formcontrolname="ncm"]')).toHaveAttribute('maxlength', '8');
  await expect(cadastro.locator('input[formcontrolname="cest"]')).toHaveAttribute('maxlength', '7');

  const compra = cadastro.locator('p-inputnumber[formcontrolname="precoCompra"] input');
  const desconto = cadastro.locator('p-inputnumber[formcontrolname="descontoFornecedorPercentual"] input');
  const custo = cadastro.locator('p-inputnumber[formcontrolname="precoCusto"] input');
  const margem = cadastro.locator('p-inputnumber[formcontrolname="margemLucroPercentual"] input');
  const venda = cadastro.locator('p-inputnumber[formcontrolname="precoVenda"] input');
  await compra.fill('100');
  await desconto.fill('10');
  await margem.fill('25');
  await margem.press('Tab');
  await expect(margem).toHaveValue(/25/);
  await expect(custo).toHaveValue(/90,00/);
  await expect(venda).toHaveValue(/112,50/);

  let chamadasDeCriacao = 0;
  page.on('request', request => {
    if (request.method() === 'POST' && new URL(request.url()).pathname.endsWith('/api/v1/produtos')) chamadasDeCriacao += 1;
  });
  await page.locator('.nt-produto-formulario > footer button').filter({ hasText: 'Salvar' }).click();
  await expect(page.locator('.nt-produto-formulario [role="alert"]')).toContainText('Revise os campos da peça');
  expect(chamadasDeCriacao).toBe(0);
});

test('cadastro autenticado persiste preços, classificação fiscal e estoque e pode ser removido com segurança', {
  tag: ['@regression', '@estoque', '@produtos', '@write'],
}, async ({ page, request, apiURL }) => {
  await page.goto('/produtos-servicos/estoque');
  await expect(page.getByRole('heading', { level: 1, name: 'Peças' })).toBeVisible();
  await page.getByRole('button', { name: 'Nova peça', exact: true }).click();
  const formulario = page.locator('.peca-cadastro');
  await expect(formulario).toBeVisible();

  const sessao = await page.evaluate(() => {
    const token = JSON.parse(localStorage.getItem('ng-matero-token') ?? 'null');
    const empresa = JSON.parse(localStorage.getItem('tenantId') ?? 'null');
    const tenantId = typeof empresa === 'object' ? empresa?.id ?? empresa?.empresaId ?? empresa?.tenantId : empresa;
    return { accessToken: token?.access_token ?? token?.token, tenantId: Number(tenantId) };
  });
  expect(sessao.accessToken).toBeTruthy();
  expect(sessao.tenantId).toBeGreaterThan(0);
  const headers = { Authorization: `Bearer ${sessao.accessToken}`, 'X-Tenant-Id': String(sessao.tenantId) };
  let produtoId: number | undefined;
  let produtoSubstitutoId: number | undefined;
  let produtoDuplicadoId: number | undefined;

  try {
    const nome = `QA peça ${Date.now()}`;
    await formulario.locator('input[formcontrolname="nome"]').fill(nome);
    await formulario.locator('input[formcontrolname="codigoBarras"]').fill(`789${Date.now().toString().slice(-10)}`);
    await formulario.locator('input[formcontrolname="marca"]').fill('QA E2E Fabricante');

    for (const [campo, seletor] of [
      ['grupo', formulario.locator('p-select[formcontrolname="categoriaId"]')],
      ['unidade', formulario.locator('p-select[formcontrolname="unidadeMedidaId"]')],
      ['origem ICMS', formulario.locator('.peca-secao[formgroupname="dadosFiscais"] p-select[formcontrolname="icmsOrigem"]')],
    ] as const) {
      await seletor.click();
      const primeiraOpcao = page.getByRole('option').first();
      await expect(primeiraOpcao, `a lista de ${campo} precisa de uma opção DEV disponível`).toBeVisible();
      await primeiraOpcao.click();
      await expect(seletor.locator('.p-select-label'), `o valor de ${campo} precisa permanecer selecionado`).not.toBeEmpty();
    }

    await formulario.locator('input[formcontrolname="cfop"]').fill('5102');
    await formulario.locator('input[formcontrolname="ncm"]').fill('12345678');
    await formulario.locator('input[formcontrolname="cest"]').fill('1234567');
    await formulario.locator('p-inputnumber[formcontrolname="precoCompra"] input').fill('100');
    await formulario.locator('p-inputnumber[formcontrolname="descontoFornecedorPercentual"] input').fill('10');
    const margem = formulario.locator('p-inputnumber[formcontrolname="margemLucroPercentual"] input');
    await margem.fill('25');
    await margem.press('Tab');
    await expect(formulario.locator('p-inputnumber[formcontrolname="precoCusto"] input')).toHaveValue(/90,00/);
    await expect(formulario.locator('p-inputnumber[formcontrolname="precoVenda"] input')).toHaveValue(/112,50/);

    await formulario.locator('p-inputnumber[formcontrolname="quantidadeEstoque"] input').fill('7');
    await formulario.locator('p-inputnumber[formcontrolname="estoqueMinimo"] input').fill('2');
    await formulario.locator('p-inputnumber[formcontrolname="estoqueMaximo"] input').fill('20');
    await formulario.locator('p-inputnumber[formcontrolname="pontoReposicao"] input').fill('3');
    await formulario.locator('input[formcontrolname="enderecoEstoque"]').fill('QA-A-01');
    await formulario.locator('input[formcontrolname="setor"]').fill('QA');
    const vencimentoEsperado = await page.evaluate(() => {
      const hoje = new Date();
      const ano = hoje.getFullYear();
      const mes = hoje.getMonth();
      const dia = hoje.getDate();
      return {
        dataIso: `${ano}-${String(mes + 1).padStart(2, '0')}-${String(dia).padStart(2, '0')}`,
        chaveCalendario: `${ano}-${mes}-${dia}`,
      };
    });
    await formulario.locator('p-datepicker[formcontrolname="dataVencimento"] button[aria-label="Choose Date"]').click({ timeout: 5_000 });
    const diaCalendario = page.locator(`[data-date="${vencimentoEsperado.chaveCalendario}"]`);
    await diaCalendario.click({ timeout: 5_000 });
    await page.getByRole('checkbox', { name: /Controla lote/ }).check();
    await page.getByRole('checkbox', { name: /Controla validade/ }).check();

    const respostaCriacaoPromise = page.waitForResponse(response =>
      response.request().method() === 'POST' && new URL(response.url()).pathname.endsWith('/api/v1/produtos'), { timeout: 15_000 });
    await page.locator('.nt-produto-formulario > footer button').filter({ hasText: 'Salvar' }).click();
    const alertaValidacao = page.locator('.nt-produto-formulario [role="alert"]');
    const respostaCriacao = await Promise.race([
      respostaCriacaoPromise,
      alertaValidacao.waitFor({ state: 'visible', timeout: 15_000 }).then(async () => {
        throw new Error(`O formulário não enviou o cadastro: ${await alertaValidacao.innerText()}`);
      }),
    ]);
    expect(respostaCriacao.status()).toBe(201);
    const envelope = await respostaCriacao.json();
    const salvo = envelope.data ?? envelope;
    produtoId = Number(salvo.id);
    expect(produtoId).toBeGreaterThan(0);

    const payload = respostaCriacao.request().postDataJSON();
    expect(payload.precoCompra).toBe(100);
    expect(payload.precoCusto).toBe(90);
    expect(payload.precoVenda).toBe(112.5);
    expect(payload.pontoReposicao).toBe(3);
    expect(payload.ncm).toBe('12345678');
    expect(payload.cest).toBe('1234567');
    expect(payload.dadosFiscais.cfop).toBe('5102');
    expect(payload.dadosFiscais.cest).toBe('1234567');
    expect(payload.dadosFiscais.icmsOrigem).toBeTruthy();

    const respostaLeitura = await request.get(`${apiURL}/v1/produtos/${produtoId}`, { headers });
    expect(respostaLeitura.status()).toBe(200);
    const leituraEnvelope = await respostaLeitura.json();
    const leitura = leituraEnvelope.data ?? leituraEnvelope;
    expect(leitura.quantidadeEstoque).toBe(7);
    expect(leitura.estoqueMinimo).toBe(2);
    expect(leitura.estoqueMaximo).toBe(20);
    expect(leitura.enderecoEstoque).toBe('QA-A-01');
    expect(leitura.setor).toBe('QA');
    expect(leitura.dataVencimento).toBe(vencimentoEsperado.dataIso);
    expect(leitura.controlaLote).toBe(true);
    expect(leitura.controlaValidade).toBe(true);
    expect(leitura.dadosFiscais.cfop).toBe('5102');
    expect(leitura.dadosFiscais.cest).toBe('1234567');

    await expect(page.getByRole('button', { name: nome, exact: true })).toBeVisible();
    await page.getByRole('button', { name: nome, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`/produtos-servicos/produto/${produtoId}$`));
    await expect(page.getByRole('heading', { level: 1, name: `Peça - ${nome}` })).toBeVisible();
    await page.getByRole('button', { name: 'Estoque', exact: true }).click();
    const respostaEstoque = await page.waitForResponse(response => response.request().method() === 'GET'
      && new URL(response.url()).pathname.endsWith(`/v1/estoques/empresa/${sessao.tenantId}/produto/${produtoId}`));
    expect(respostaEstoque.status()).toBe(200);
    await expect(page.locator('.conteudo-aba .tabela-cartao tbody tr').first()).toContainText('7.00');
    await page.locator('.conteudo-aba button.link-tabela').click();
    const composicao = page.locator('.dialogo-composicao-estoque');
    await expect(composicao.locator('label.campo').filter({ hasText: 'Estoque mínimo' }).locator('input')).toHaveValue('2');
    await expect(composicao.locator('label.campo').filter({ hasText: 'Estoque máximo' }).locator('input')).toHaveValue('20');
    await expect(composicao.locator('label.campo').filter({ hasText: 'Localização' }).locator('input')).toHaveValue('QA-A-01');
    await composicao.getByRole('button', { name: 'Cancelar' }).click();

    await page.getByRole('button', { name: 'Geral', exact: true }).click();
    const cest = page.getByRole('textbox', { name: 'CEST' });
    await expect(cest).toHaveValue('1234567');
    await expect(cest).toHaveAttribute('maxlength', '7');
    await cest.fill('7654321');
    const respostaEdicaoPromise = page.waitForResponse(response => response.request().method() === 'PUT'
      && new URL(response.url()).pathname.endsWith(`/api/v1/produtos/${produtoId}`));
    await page.locator('.botao-salvar-detalhe').click();
    const respostaEdicao = await respostaEdicaoPromise;
    const corpoEdicao = await respostaEdicao.json().catch(() => null);
    expect(respostaEdicao.status(), `resposta da edição: ${JSON.stringify(corpoEdicao)}`).toBe(200);
    const leituraAtualizadaEnvelope = await (await request.get(`${apiURL}/v1/produtos/${produtoId}`, { headers })).json();
    const leituraAtualizada = leituraAtualizadaEnvelope.data ?? leituraAtualizadaEnvelope;
    expect(leituraAtualizada.cest).toBe('7654321');
    expect(leituraAtualizada.dadosFiscais.cest).toBe('7654321');
    expect(leituraAtualizada.precoCompra).toBe(100);
    expect(leituraAtualizada.precoCusto).toBe(90);
    expect(leituraAtualizada.precoVenda).toBe(112.5);
    expect(leituraAtualizada.quantidadeEstoque).toBe(7);
    expect(leituraAtualizada.estoqueMinimo).toBe(2);
    expect(leituraAtualizada.estoqueMaximo).toBe(20);
    expect(leituraAtualizada.enderecoEstoque).toBe('QA-A-01');
    expect(leituraAtualizada.dadosFiscais.cfop).toBe('5102');
    expect(leituraAtualizada.dadosFiscais.ncm).toBe('12345678');

    await page.getByRole('button', { name: 'Aplicações', exact: true }).click();
    const detalhe = page.locator('.conteudo-aba');
    await expect(detalhe).toContainText('Nenhuma aplicação cadastrada');
    await page.getByRole('button', { name: 'Adicionar aplicação' }).click();
    const dialogoAplicacao = page.locator('.dialogo-aplicacao');
    const descricaoAplicacao = `Aplicação QA ${Date.now()}`;
    await dialogoAplicacao.locator('textarea').fill(descricaoAplicacao);
    const anoInicial = await page.evaluate(() => new Date().getFullYear() - 1);
    const anoFinal = anoInicial + 2;
    await dialogoAplicacao.locator('select').nth(0).selectOption({ label: String(anoInicial) });
    await dialogoAplicacao.locator('select').nth(1).selectOption({ label: String(anoFinal) });
    const respostaAplicacao = page.waitForResponse(response => response.request().method() === 'PUT'
      && new URL(response.url()).pathname.endsWith(`/api/v1/produtos/${produtoId}`));
    await dialogoAplicacao.getByRole('button', { name: 'Salvar', exact: true }).click();
    expect((await respostaAplicacao).status()).toBe(200);
    await expect(detalhe).toContainText(descricaoAplicacao);
    await expect(detalhe).toContainText(String(anoInicial));
    await expect(detalhe).toContainText(String(anoFinal));
    const produtoComAplicacaoEnvelope = await (await request.get(`${apiURL}/v1/produtos/${produtoId}`, { headers })).json();
    const produtoComAplicacao = produtoComAplicacaoEnvelope.data ?? produtoComAplicacaoEnvelope;
    expect(produtoComAplicacao.aplicacao).toContain('[[APLICACOES_V1]]');
    expect(produtoComAplicacao.aplicacao).toContain(descricaoAplicacao);
    const respostaRemocaoAplicacao = page.waitForResponse(response => response.request().method() === 'PUT'
      && new URL(response.url()).pathname.endsWith(`/api/v1/produtos/${produtoId}`));
    await detalhe.getByRole('button', { name: 'Remover aplicação' }).click();
    expect((await respostaRemocaoAplicacao).status()).toBe(200);
    await expect(detalhe).toContainText('Nenhuma aplicação cadastrada');

    const nomeSubstituta = `QA substituta ${Date.now()}`;
    const respostaCriacaoSubstituta = await request.post(`${apiURL}/v1/produtos`, {
      headers,
      data: {
        empresaId: sessao.tenantId,
        codigoInterno: `QA-SUB-${Date.now()}`,
        codigoBarras: `799${Date.now().toString().slice(-10)}`,
        nome: nomeSubstituta,
        marca: 'QA E2E',
        tipoProduto: 'PECA',
        precoCusto: 1,
        precoVenda: 2,
        quantidadeEstoque: 0,
      },
    });
    expect(respostaCriacaoSubstituta.status()).toBe(201);
    const substitutaEnvelope = await respostaCriacaoSubstituta.json();
    produtoSubstitutoId = Number((substitutaEnvelope.data ?? substitutaEnvelope).id);
    expect(produtoSubstitutoId).toBeGreaterThan(0);

    await page.getByRole('button', { name: 'Peças substitutas', exact: true }).click();
    await expect(detalhe).toContainText('Sem peças substitutas');
    const respostaListaSubstitutas = page.waitForResponse(response => {
      const url = new URL(response.url());
      return response.request().method() === 'GET' && url.pathname.endsWith('/api/v1/produtos')
        && url.searchParams.get('size') === '1000';
    });
    await page.getByRole('button', { name: 'Adicionar peça substituta' }).click();
    expect((await respostaListaSubstitutas).status()).toBe(200);
    const dialogoSubstitutas = page.locator('.dialogo-selecao-substitutas');
    const linhaSubstituta = dialogoSubstitutas.getByRole('row').filter({ hasText: nomeSubstituta });
    await expect(linhaSubstituta).toBeVisible();
    const respostaVinculoSubstituta = page.waitForResponse(response => response.request().method() === 'PUT'
      && new URL(response.url()).pathname.endsWith(`/api/v1/produtos/${produtoId}`));
    await linhaSubstituta.getByRole('button', { name: 'Selecionar' }).click();
    expect((await respostaVinculoSubstituta).status()).toBe(200);
    await expect(detalhe).toContainText(nomeSubstituta);
    const respostaDesvinculoSubstituta = page.waitForResponse(response => response.request().method() === 'PUT'
      && new URL(response.url()).pathname.endsWith(`/api/v1/produtos/${produtoId}`));
    await detalhe.getByRole('button', { name: 'Desvincular peça substituta' }).click();
    expect((await respostaDesvinculoSubstituta).status()).toBe(200);
    await expect(detalhe).toContainText('Sem peças substitutas');
    const produtoSemSubstitutaEnvelope = await (await request.get(`${apiURL}/v1/produtos/${produtoId}`, { headers })).json();
    expect((produtoSemSubstitutaEnvelope.data ?? produtoSemSubstitutaEnvelope).codigoSubstituto1).toBeFalsy();

    const respostaMovimentacoes = page.waitForResponse(response => response.request().method() === 'GET'
      && new URL(response.url()).pathname.endsWith(`/api/v1/movimentacoes-estoque/empresa/${sessao.tenantId}/produto/${produtoId}`));
    await page.getByRole('button', { name: 'Últimas compras', exact: true }).click();
    expect((await respostaMovimentacoes).status()).toBe(200);
    await expect(page.locator('.conteudo-aba')).toContainText('Não há dados');

    await page.getByRole('button', { name: 'Replicar', exact: true }).click();
    const dialogoReplicacao = page.locator('.dialogo-replicacao');
    await dialogoReplicacao.locator('input').nth(0).fill(`Cópia ${Date.now()}`);
    await dialogoReplicacao.locator('input').nth(1).fill('QA E2E');
    await dialogoReplicacao.locator('input').nth(2).fill('REP-QA');
    await dialogoReplicacao.locator('input').nth(3).fill(`800${Date.now().toString().slice(-10)}`);
    const respostaReplicacao = page.waitForResponse(response => response.request().method() === 'POST'
      && new URL(response.url()).pathname.endsWith(`/api/v1/produtos/${produtoId}/duplicar`));
    await dialogoReplicacao.getByRole('button', { name: 'Replicar', exact: true }).click();
    const respostaReplicacaoRecebida = await respostaReplicacao;
    expect(respostaReplicacaoRecebida.status()).toBe(201);
    const replicacaoEnvelope = await respostaReplicacaoRecebida.json();
    produtoDuplicadoId = Number((replicacaoEnvelope.data ?? replicacaoEnvelope).id);
    expect(produtoDuplicadoId).toBeGreaterThan(0);
    await expect(page).toHaveURL(new RegExp(`/produtos-servicos/cadastro-produto/${produtoDuplicadoId}$`));
    const duplicadoEnvelope = await (await request.get(`${apiURL}/v1/produtos/${produtoDuplicadoId}`, { headers })).json();
    const duplicado = duplicadoEnvelope.data ?? duplicadoEnvelope;
    expect(duplicado.quantidadeEstoque).toBe(0);
    expect(duplicado.estoqueMinimo).toBe(2);
    expect(duplicado.estoqueMaximo).toBe(20);
  } finally {
    if (produtoDuplicadoId && Number.isFinite(produtoDuplicadoId)) {
      const exclusaoDuplicado = await request.delete(`${apiURL}/v1/produtos/${produtoDuplicadoId}`, { headers });
      expect(exclusaoDuplicado.status()).toBe(204);
    }
    if (produtoSubstitutoId && Number.isFinite(produtoSubstitutoId)) {
      const exclusaoSubstituto = await request.delete(`${apiURL}/v1/produtos/${produtoSubstitutoId}`, { headers });
      expect(exclusaoSubstituto.status()).toBe(204);
    }
    if (produtoId && Number.isFinite(produtoId)) {
      const exclusao = await request.delete(`${apiURL}/v1/produtos/${produtoId}`, { headers });
      expect(exclusao.status()).toBe(204);
    }
  }
});
