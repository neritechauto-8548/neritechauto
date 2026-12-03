import { test, expect, type APIRequestContext, type Browser, type Page } from './../../../playwright/fixtures/index';
import AxeBuilder from '@axe-core/playwright';

type CompraQaFixture = {
  apiURL: string;
  tenantId: number;
  headers: Record<string, string>;
  fornecedorId?: number;
  insumoId?: number;
  compraIds: number[];
};

const fixturesQa: CompraQaFixture[] = [];

async function verificarAcessibilidadeDialogo(page: Page, seletor: string): Promise<void> {
  const auditoria = await new AxeBuilder({ page })
    .include(seletor)
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  const falhas = auditoria.violations.flatMap(violacao => violacao.nodes.map(node => ({
    regra: violacao.id,
    seletores: node.target,
    resumo: node.failureSummary,
  })));
  expect(auditoria.violations.map(violacao => violacao.id), JSON.stringify(falhas, null, 2)).toEqual([]);
}

async function prepararDependenciasCompra(page: Page, request: APIRequestContext, apiURL: string, prefixo: string): Promise<CompraQaFixture> {
  const sessao = await page.evaluate(() => {
    const token = JSON.parse(localStorage.getItem('ng-matero-token') ?? 'null');
    const empresa = JSON.parse(localStorage.getItem('tenantId') ?? 'null');
    const tenantId = typeof empresa === 'object'
      ? empresa?.id ?? empresa?.empresaId ?? empresa?.tenantId
      : empresa;
    return { accessToken: token?.access_token, tenantId: Number(tenantId) };
  });
  expect(sessao.accessToken).toBeTruthy();
  expect(sessao.tenantId).toBeGreaterThan(0);
  const fixture: CompraQaFixture = {
    apiURL,
    tenantId: sessao.tenantId,
    headers: { Authorization: `Bearer ${sessao.accessToken}`, 'X-Tenant-Id': String(sessao.tenantId) },
    compraIds: [],
  };
  fixturesQa.push(fixture);

  const fornecedorResposta = await request.post(`${apiURL}/v1/fornecedores`, {
    headers: fixture.headers,
    data: {
      empresaId: sessao.tenantId,
      tipoPessoa: 'JURIDICA',
      razaoSocial: `${prefixo} razão social QA`,
      nomeFantasia: `${prefixo} fornecedor QA`,
      classificacao: 'OUTROS',
      ativo: true,
    },
  });
  const fornecedorEnvelope = await fornecedorResposta.json();
  fixture.fornecedorId = Number(fornecedorEnvelope.id ?? fornecedorEnvelope.data?.id);
  expect(fornecedorResposta.status(), JSON.stringify(fornecedorEnvelope)).toBe(201);
  expect(fixture.fornecedorId).toBeGreaterThan(0);

  const insumoResposta = await request.post(`${apiURL}/v1/produtos`, {
    headers: fixture.headers,
    data: {
      empresaId: sessao.tenantId,
      codigoInterno: `${prefixo}-INS`,
      nome: `${prefixo} insumo QA`,
      marca: 'QA Compras',
      tipoProduto: 'INSUMO',
      precoCusto: 10,
      precoVenda: 10,
      quantidadeEstoque: 0,
    },
  });
  const insumoEnvelope = await insumoResposta.json();
  fixture.insumoId = Number(insumoEnvelope.id ?? insumoEnvelope.data?.id);
  expect(insumoResposta.status(), JSON.stringify(insumoEnvelope)).toBe(201);
  expect(fixture.insumoId).toBeGreaterThan(0);
  return fixture;
}

test.afterEach(async ({ request }) => {
  for (const fixture of fixturesQa.splice(0)) {
    for (const compraId of fixture.compraIds) {
      const detalhe = await request.get(`${fixture.apiURL}/v1/compras/${compraId}?empresaId=${fixture.tenantId}`, { headers: fixture.headers });
      if (detalhe.status() !== 404) {
        expect(detalhe.status()).toBe(200);
        const remocao = await request.delete(`${fixture.apiURL}/v1/compras/${compraId}?empresaId=${fixture.tenantId}`, { headers: fixture.headers });
        expect(remocao.status()).toBe(204);
      }
    }
    if (fixture.insumoId) {
      const remocao = await request.delete(`${fixture.apiURL}/v1/produtos/${fixture.insumoId}`, { headers: fixture.headers });
      expect([204, 404]).toContain(remocao.status());
    }
    if (fixture.fornecedorId) {
      const remocao = await request.delete(`${fixture.apiURL}/v1/fornecedores/${fixture.fornecedorId}`, { headers: fixture.headers });
      expect([204, 404]).toContain(remocao.status());
    }
  }
});

test('API autenticada de compras carrega a listagem', { tag: ["@regression","@write","@estoque","@smoke","@integration","@security"] }, async ({ page }) => {
  const respostaListagem = page.waitForResponse(resposta =>
    resposta.url().includes('/api/v1/compras?') && resposta.request().method() === 'GET'
  );
  await page.goto('/fornecedor/compras');
  await expect(page).not.toHaveURL(/\/auth\/login/);
  const resposta = await respostaListagem;
  expect(resposta.status(), `GET ${resposta.url()} retornou HTTP ${resposta.status()}`).toBe(200);
  await expect(page.getByRole('heading', { name: /Lançamentos de compras/ })).toBeVisible({ timeout: 30_000 });
});

test('rejeita referências de fornecedor e insumo pertencentes a outro tenant autenticado', { tag: ["@regression","@write","@estoque","@integration","@security","@multiempresa"] }, async ({ page, browser, request, apiURL }) => {
  const usuarioEmpresaB = process.env.PLAYWRIGHT_DEV_EMPRESA_B_USER;
  const senhaEmpresaB = process.env.PLAYWRIGHT_DEV_EMPRESA_B_PASSWORD;
  if (!usuarioEmpresaB || !senhaEmpresaB) throw new Error('Credenciais sintéticas da segunda empresa DEV indisponíveis.');

  await page.goto('/fornecedor/compras');
  await expect(page.getByRole('heading', { name: /Lançamentos de compras/ })).toBeVisible({ timeout: 30_000 });
  const sessaoEmpresaA = await page.evaluate(() => {
    const token = JSON.parse(localStorage.getItem('ng-matero-token') ?? 'null');
    const valor = JSON.parse(localStorage.getItem('tenantId') ?? 'null');
    return {
      accessToken: token?.access_token,
      tenantId: Number(typeof valor === 'object' ? valor?.id ?? valor?.empresaId ?? valor?.tenantId : valor),
    };
  });
  expect(sessaoEmpresaA.accessToken).toBeTruthy();
  expect(sessaoEmpresaA.tenantId).toBeGreaterThan(0);
  const headersEmpresaA = {
    Authorization: `Bearer ${sessaoEmpresaA.accessToken}`,
    'X-Tenant-Id': String(sessaoEmpresaA.tenantId),
  };
  const nomeUnico = `PW-CROSS-${Date.now()}`;
  const fixtureEmpresaA = await prepararDependenciasCompra(page, request, apiURL, nomeUnico);
  const compraEmpresaA = await request.post(`${apiURL}/v1/compras`, {
    headers: fixtureEmpresaA.headers,
    data: {
      empresaId: sessaoEmpresaA.tenantId,
      fornecedorId: fixtureEmpresaA.fornecedorId,
      numeroDocumento: `${nomeUnico}-COMPRA-VALIDA`,
      dataEmissao: new Date().toISOString().slice(0, 10),
      dataLancamento: new Date().toISOString().slice(0, 10),
      valorTotal: 1,
    },
  });
  expect(compraEmpresaA.status(), await compraEmpresaA.text()).toBe(201);
  const compraEmpresaAId = Number((await compraEmpresaA.json()).data.id);
  expect(compraEmpresaAId).toBeGreaterThan(0);
  fixtureEmpresaA.compraIds.push(compraEmpresaAId);

  const baseURL = process.env.E2E_BASE_URL ?? process.env.PLAYWRIGHT_DEV_URL ?? 'http://127.0.0.1:4200';
  const contextoEmpresaB = await browser.newContext({ baseURL });
  let headersEmpresaB: Record<string, string> | null = null;
  let fornecedorEmpresaB = 0;
  let insumoEmpresaB = 0;
  let fornecedorInativoEmpresaA = 0;
  let insumoInativoEmpresaA = 0;
  try {
    const fornecedorInativo = await request.post(`${apiURL}/v1/fornecedores`, {
      headers: headersEmpresaA,
      data: {
        empresaId: sessaoEmpresaA.tenantId,
        tipoPessoa: 'JURIDICA',
        razaoSocial: `${nomeUnico} fornecedor inativo QA`,
        nomeFantasia: `${nomeUnico} fornecedor inativo QA`,
        classificacao: 'OUTROS',
        ativo: false,
      },
    });
    const fornecedorInativoEnvelope = await fornecedorInativo.json();
    expect(fornecedorInativo.status(), JSON.stringify(fornecedorInativoEnvelope)).toBe(201);
    fornecedorInativoEmpresaA = Number(fornecedorInativoEnvelope.id ?? fornecedorInativoEnvelope.data?.id);
    expect(fornecedorInativoEmpresaA).toBeGreaterThan(0);
    const rejeicaoFornecedorInativo = await request.post(`${apiURL}/v1/compras`, {
      headers: headersEmpresaA,
      data: {
        empresaId: sessaoEmpresaA.tenantId,
        fornecedorId: fornecedorInativoEmpresaA,
        numeroDocumento: `PW-REJEITADA-INATIVA-${Date.now()}`,
        dataEmissao: new Date().toISOString().slice(0, 10),
        dataLancamento: new Date().toISOString().slice(0, 10),
        valorTotal: 1,
      },
    });
    expect(rejeicaoFornecedorInativo.status(), await rejeicaoFornecedorInativo.text()).toBe(400);

    const insumoInativo = await request.post(`${apiURL}/v1/produtos`, {
      headers: headersEmpresaA,
      data: {
        empresaId: sessaoEmpresaA.tenantId,
        codigoInterno: `${nomeUnico}-INS-INATIVO`,
        nome: `${nomeUnico} insumo inativo QA`,
        marca: 'QA Compras',
        tipoProduto: 'INSUMO',
        precoCusto: 10,
        precoVenda: 10,
        quantidadeEstoque: 0,
        ativo: false,
      },
    });
    const insumoInativoEnvelope = await insumoInativo.json();
    expect(insumoInativo.status(), JSON.stringify(insumoInativoEnvelope)).toBe(201);
    insumoInativoEmpresaA = Number(insumoInativoEnvelope.id ?? insumoInativoEnvelope.data?.id);
    expect(insumoInativoEmpresaA).toBeGreaterThan(0);
    const rejeicaoInsumoInativo = await request.post(`${apiURL}/v1/compras/${compraEmpresaAId}/itens?empresaId=${sessaoEmpresaA.tenantId}`, {
      headers: headersEmpresaA,
      data: { produtoId: insumoInativoEmpresaA, quantidade: 1, valorUnitario: 10, desconto: 0 },
    });
    expect(rejeicaoInsumoInativo.status(), await rejeicaoInsumoInativo.text()).toBe(404);

    const paginaEmpresaB = await contextoEmpresaB.newPage();
    await paginaEmpresaB.goto('/auth/login', { waitUntil: 'domcontentloaded' });
    await paginaEmpresaB.locator('#email').fill(usuarioEmpresaB);
    await paginaEmpresaB.locator('#password').fill(senhaEmpresaB);
    const loginEmpresaB = paginaEmpresaB.waitForResponse(resposta =>
      resposta.request().method() === 'POST' && new URL(resposta.url()).pathname.endsWith('/api/auth/login'));
    await paginaEmpresaB.getByRole('button', { name: /acessar/i }).click();
    expect((await loginEmpresaB).status()).toBe(200);
    await paginaEmpresaB.waitForURL(url => !url.pathname.includes('/auth/login'), { timeout: 30_000 });
    const sessaoEmpresaB = await paginaEmpresaB.evaluate(() => {
      const token = JSON.parse(localStorage.getItem('ng-matero-token') ?? 'null');
      const valor = JSON.parse(localStorage.getItem('tenantId') ?? 'null');
      return {
        accessToken: token?.access_token,
        tenantId: Number(typeof valor === 'object' ? valor?.id ?? valor?.empresaId ?? valor?.tenantId : valor),
      };
    });
    expect(sessaoEmpresaB.accessToken).toBeTruthy();
    expect(sessaoEmpresaB.tenantId).toBeGreaterThan(0);
    expect(sessaoEmpresaB.tenantId).not.toBe(sessaoEmpresaA.tenantId);
    headersEmpresaB = {
      Authorization: `Bearer ${sessaoEmpresaB.accessToken}`,
      'X-Tenant-Id': String(sessaoEmpresaB.tenantId),
    };

    const fornecedor = await request.post(`${apiURL}/v1/fornecedores`, {
      headers: headersEmpresaB,
      data: {
        empresaId: sessaoEmpresaB.tenantId,
        tipoPessoa: 'JURIDICA',
        razaoSocial: `${nomeUnico} razão social QA`,
        nomeFantasia: `${nomeUnico} fornecedor QA`,
        classificacao: 'OUTROS',
        ativo: true,
      },
    });
    const fornecedorEnvelope = await fornecedor.json();
    expect(fornecedor.status(), JSON.stringify(fornecedorEnvelope)).toBe(201);
    fornecedorEmpresaB = Number(fornecedorEnvelope.id ?? fornecedorEnvelope.data?.id);
    expect(fornecedorEmpresaB).toBeGreaterThan(0);

    const insumoEmpresa = await request.post(`${apiURL}/v1/produtos`, {
      headers: headersEmpresaB,
      data: {
        empresaId: sessaoEmpresaB.tenantId,
        codigoInterno: `${nomeUnico}-INS-B`,
        nome: `${nomeUnico} insumo empresa B`,
        marca: 'QA Compras',
        tipoProduto: 'INSUMO',
        precoCusto: 10,
        precoVenda: 10,
        quantidadeEstoque: 0,
      },
    });
    const insumoEnvelope = await insumoEmpresa.json();
    expect(insumoEmpresa.status(), JSON.stringify(insumoEnvelope)).toBe(201);
    insumoEmpresaB = Number(insumoEnvelope.id ?? insumoEnvelope.data?.id);
    expect(insumoEmpresaB).toBeGreaterThan(0);

    const numeroDocumento = `PW-REJEITADA-${Date.now()}`;
    const rejeicao = await request.post(`${apiURL}/v1/compras`, {
      headers: headersEmpresaA,
      data: {
        empresaId: sessaoEmpresaA.tenantId,
        fornecedorId: fornecedorEmpresaB,
        numeroDocumento,
        dataEmissao: new Date().toISOString().slice(0, 10),
        dataLancamento: new Date().toISOString().slice(0, 10),
        valorTotal: 1,
      },
    });
    expect(rejeicao.status(), await rejeicao.text()).toBe(400);
    const consulta = await request.get(`${apiURL}/v1/compras?empresaId=${sessaoEmpresaA.tenantId}&numeroDocumento=${encodeURIComponent(numeroDocumento)}`, { headers: headersEmpresaA });
    expect(consulta.status()).toBe(200);
    const respostaConsulta = await consulta.json();
    const comprasEncontradas = Array.isArray(respostaConsulta) ? respostaConsulta : respostaConsulta.data ?? [];
    expect(comprasEncontradas).toHaveLength(0);

    const rejeicaoInsumo = await request.post(`${apiURL}/v1/compras/${compraEmpresaAId}/itens?empresaId=${sessaoEmpresaA.tenantId}`, {
      headers: headersEmpresaA,
      data: { produtoId: insumoEmpresaB, quantidade: 1, valorUnitario: 10, desconto: 0 },
    });
    expect(rejeicaoInsumo.status(), await rejeicaoInsumo.text()).toBe(404);
    const detalheCompraEmpresaA = await request.get(`${apiURL}/v1/compras/${compraEmpresaAId}?empresaId=${sessaoEmpresaA.tenantId}`, { headers: headersEmpresaA });
    expect(detalheCompraEmpresaA.status()).toBe(200);
    const compraSemInsumoExterno = (await detalheCompraEmpresaA.json()).data;
    expect(compraSemInsumoExterno.itens).toHaveLength(0);
    expect(Number(compraSemInsumoExterno.valorTotal)).toBe(1);
  } finally {
    if (insumoInativoEmpresaA) {
      const remocao = await request.delete(`${apiURL}/v1/produtos/${insumoInativoEmpresaA}`, { headers: headersEmpresaA });
      expect([204, 404]).toContain(remocao.status());
    }
    if (fornecedorInativoEmpresaA) {
      const remocao = await request.delete(`${apiURL}/v1/fornecedores/${fornecedorInativoEmpresaA}`, { headers: headersEmpresaA });
      expect([204, 404]).toContain(remocao.status());
    }
    if (insumoEmpresaB && headersEmpresaB) {
      const remocao = await request.delete(`${apiURL}/v1/produtos/${insumoEmpresaB}`, { headers: headersEmpresaB });
      expect([204, 404]).toContain(remocao.status());
    }
    if (fornecedorEmpresaB && headersEmpresaB) {
      const remocao = await request.delete(`${apiURL}/v1/fornecedores/${fornecedorEmpresaB}`, { headers: headersEmpresaB });
      expect([204, 404]).toContain(remocao.status());
    }
    await contextoEmpresaB.close();
  }
});

test('drawer de cadastro e importação ficam acessíveis na listagem autenticada', { tag: ["@regression","@write","@estoque","@smoke","@security"] }, async ({ page }) => {
  await page.goto('/fornecedor/compras');
  await expect(page).not.toHaveURL(/\/auth\/login/);
  await expect(page.getByRole('heading', { name: /Lançamentos de compras/ })).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole('button', { name: /nova compra/i })).toBeVisible({ timeout: 10_000 });
  await expect(page.getByRole('button', { name: /importar compra/i })).toBeVisible({ timeout: 10_000 });
  await expect(page.getByPlaceholder('Pesquisar compras')).toBeVisible({ timeout: 10_000 });
  await page.getByRole('button', { name: 'Habilitar seleção' }).click();
  await expect(page.getByRole('button', { name: 'Desabilitar seleção' })).toBeVisible();
  await page.getByRole('button', { name: 'Desabilitar seleção' }).click();
  await expect(page.getByRole('button', { name: 'Devolução' })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Agrupamento' })).toBeDisabled();

  await page.getByRole('button', { name: 'Colunas' }).click();
  const colunaFornecedor = page.locator('.painel-colunas label').filter({ hasText: 'Fornecedor' }).locator('input');
  await expect(colunaFornecedor).toBeChecked();
  await colunaFornecedor.uncheck();
  await page.getByRole('button', { name: 'Concluir' }).click();
  await expect(page.getByRole('columnheader', { name: 'Fornecedor' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Colunas' }).click();
  await page.locator('.painel-colunas label').filter({ hasText: 'Fornecedor' }).locator('input').check();
  await page.getByRole('button', { name: 'Concluir' }).click();
  await expect(page.getByRole('columnheader', { name: 'Fornecedor' })).toBeVisible();

  await page.evaluate(() => {
    window.print = () => { document.documentElement.dataset.printRequested = 'true'; };
  });
  await page.locator('.tabela-cabecalho .acoes-tabela').getByRole('button', { name: 'Relatórios' }).click();
  expect(await page.locator('html').getAttribute('data-print-requested')).toBe('true');

  await page.getByRole('button', { name: 'Filtros' }).click();
  const painelFiltros = page.getByRole('dialog', { name: 'Filtro avançado de compras' });
  await expect(painelFiltros).toBeVisible();
  await expect.poll(async () => painelFiltros.evaluate(elemento => elemento.contains(document.activeElement))).toBe(true);
  await verificarAcessibilidadeDialogo(page, '.drawer-filtros');
  await page.getByLabel('Código').fill('1');
  await page.getByLabel('Nº OS').fill('OS-1');
  const respostaFiltro = page.waitForResponse(resposta => resposta.url().includes('/api/v1/compras?') && resposta.url().includes('numeroOs=OS-1') && resposta.request().method() === 'GET');
  await page.getByRole('button', { name: 'Filtrar' }).click();
  expect((await respostaFiltro).status()).toBe(200);
  await expect(painelFiltros).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Filtros' })).toBeFocused();

  const botaoNovaCompra = page.getByRole('button', { name: /nova compra/i });
  await botaoNovaCompra.click();
  await expect(page.getByRole('heading', { name: 'Cadastro de compra' })).toBeVisible();
  const drawer = page.getByRole('dialog', { name: 'Cadastro de compra' });
  await expect.poll(async () => drawer.evaluate(elemento => elemento.contains(document.activeElement))).toBe(true);
  await page.keyboard.press('Escape');
  await expect(drawer).toHaveCount(0);
  await expect(botaoNovaCompra).toBeFocused();
  await botaoNovaCompra.click();
  await expect(drawer).toBeVisible();
  await expect(page.locator('.formulario-compra select').first()).toBeVisible();
  await verificarAcessibilidadeDialogo(page, '.camada-drawer .drawer-compras');
  const selecaoFrete = page.getByLabel('Tipo de frete');
  await expect(selecaoFrete.locator('option')).toHaveText(['Destinatário', 'Emitente', 'Sem frete', 'Terceiros']);
  await drawer.locator('.gatilho-tipo-documento').click();
  await drawer.getByRole('textbox', { name: 'Pesquisar tipo de documento' }).fill('Atacado');
  await expect(drawer.getByRole('option', { name: /Atacado \[boleto\] - loja/ })).toBeVisible();
  await drawer.getByRole('option', { name: /Atacado \[boleto\] - loja/ }).click();
  await page.getByRole('button', { name: 'Cancelar' }).last().click();

  const botaoImportarCompra = page.getByRole('button', { name: /importar compra/i });
  await botaoImportarCompra.click();
  await expect(page.getByRole('heading', { name: 'Importação de compra' })).toBeVisible();
  await expect(page.getByText('Importação do XML da NF-e')).toBeVisible();
  const drawerImportacao = page.getByRole('dialog', { name: 'Importação de compra' });
  await expect.poll(async () => drawerImportacao.evaluate(elemento => elemento.contains(document.activeElement))).toBe(true);
  await verificarAcessibilidadeDialogo(page, '.camada-drawer .drawer-compras');
  await page.keyboard.press('Escape');
  await expect(drawerImportacao).toHaveCount(0);
  await expect(botaoImportarCompra).toBeFocused();
  await page.screenshot({ path: 'playwright/results/evidence/compras-listagem.png', fullPage: false });
});

test('cria e remove lançamento com campos comerciais e fiscais persistidos', { tag: ["@regression","@write","@estoque","@crud","@forms"] }, async ({ page, request, apiURL }) => {
  await page.setViewportSize({ width: 1920, height: 1484 });
  const respostaListaInicial = page.waitForResponse(r => r.url().includes('/api/v1/compras?') && r.request().method() === 'GET');
  await page.goto('/fornecedor/compras');
  await expect(page).not.toHaveURL(/\/auth\/login/);
  expect((await respostaListaInicial).status()).toBe(200);
  await expect(page.locator('.estado-carregando')).toHaveCount(0);
  await expect(page.getByRole('heading', { name: /Lançamentos de compras/ })).toBeVisible();
  const fixture = await prepararDependenciasCompra(page, request, apiURL, `PW-COMPRA-${Date.now()}`);
  const listaComFixture = page.waitForResponse(r => r.url().includes('/api/v1/fornecedores?') && r.request().method() === 'GET');
  await page.reload();
  expect((await listaComFixture).status()).toBe(200);
  await page.getByRole('button', { name: /nova compra/i }).click();
  const drawer = page.getByRole('dialog', { name: 'Cadastro de compra' });
  await expect(drawer).toBeVisible();
  const fornecedor = drawer.locator('select').first();
  await expect.poll(async () => fornecedor.locator('option').count()).toBeGreaterThan(1);
  await fornecedor.selectOption({ index: 1 });
  const numero = `PW-${Date.now()}`;
  const hoje = new Date().toISOString().slice(0, 10);
  const dadosCompraInvalida = {
    empresaId: fixture.tenantId,
    fornecedorId: fixture.fornecedorId,
    numeroDocumento: `${numero}-VALOR-NEGATIVO`,
    dataEmissao: hoje,
    dataLancamento: hoje,
    valorTotal: -1,
  };
  const valorNegativo = await request.post(`${apiURL}/v1/compras`, {
    headers: fixture.headers,
    data: dadosCompraInvalida,
  });
  expect(valorNegativo.status(), await valorNegativo.text()).toBe(400);
  const dataIncoerente = await request.post(`${apiURL}/v1/compras`, {
    headers: fixture.headers,
    data: {
      ...dadosCompraInvalida,
      numeroDocumento: `${numero}-DATA-INVALIDA`,
      valorTotal: 1,
      dataLancamento: '2020-01-01',
    },
  });
  expect(dataIncoerente.status(), await dataIncoerente.text()).toBe(400);

  await drawer.getByPlaceholder('Informe o número do documento').fill(numero);
  const chaveNfe = `${Date.now()}${Math.floor(Math.random() * 1_000_000_000_000).toString().padStart(12, '0')}`.slice(0, 44).padEnd(44, '0');
  await drawer.getByPlaceholder('Chave de acesso da NF-e').fill(chaveNfe);
  const datas = drawer.locator('input[type="date"]');
  await datas.nth(0).fill(hoje);
  await datas.nth(1).fill(hoje);
  await drawer.getByLabel('Tipo de ente governamental').selectOption({ label: '4 - Município' });
  await drawer.getByLabel('Tipo de operação governamental').selectOption({ label: '1 - Fornecimento com pagamento posterior' });
  await drawer.getByLabel('Destino da operação').selectOption({ label: '2 - Operação interestadual' });
  const valores = drawer.locator('input[type="number"]');
  await valores.nth(0).fill('10');
  await valores.nth(1).fill('3');
  await valores.nth(2).fill('2');
  await expect(valores.nth(3)).toHaveValue('11');
  await drawer.locator('textarea').fill('Compra Playwright para validação de persistência');
  const respostaCriacao = page.waitForResponse(resposta => resposta.url().includes('/api/v1/compras') && resposta.request().method() === 'POST');
  await drawer.getByRole('button', { name: /salvar compra/i }).click({ force: true });
  const resposta = await respostaCriacao;
  expect(resposta.status(), await resposta.text()).toBe(201);
  const envelope = await resposta.json();
  const compraPersistida = envelope.data;
  fixture.compraIds.push(Number(compraPersistida.id));
  const endpointItens = `${apiURL}/v1/compras/${compraPersistida.id}/itens?empresaId=${fixture.tenantId}`;
  const itemValido = { produtoId: fixture.insumoId, quantidade: 1, valorUnitario: 10, desconto: 0 };
  const cenariosInvalidosItem = [
    { descricao: 'quantidade zero', dados: { quantidade: 0 } },
    { descricao: 'valor unitário negativo', dados: { valorUnitario: -1 } },
    { descricao: 'desconto negativo', dados: { desconto: -1 } },
    { descricao: 'desconto acima do valor bruto', dados: { desconto: 11 } },
    { descricao: 'tributo negativo', dados: { fiscais: { aliquotaIcms: -1 } } },
  ];
  for (const cenario of cenariosInvalidosItem) {
    const rejeicaoItem = await request.post(endpointItens, {
      headers: fixture.headers,
      data: { ...itemValido, ...cenario.dados },
    });
    expect(rejeicaoItem.status(), `${cenario.descricao}: ${await rejeicaoItem.text()}`).toBe(400);
  }
  const compraSemItensInvalidos = await request.get(`${apiURL}/v1/compras/${compraPersistida.id}?empresaId=${fixture.tenantId}`, { headers: fixture.headers });
  expect(compraSemItensInvalidos.status()).toBe(200);
  const detalheSemItensInvalidos = (await compraSemItensInvalidos.json()).data;
  expect(detalheSemItensInvalidos.itens).toHaveLength(0);
  expect(Number(detalheSemItensInvalidos.valorTotal)).toBe(11);
  expect(resposta.request().postDataJSON().tipoEnteGovernamental).toBe('4 - Município');
  expect(compraPersistida.tipoEnteGovernamental).toBe('4 - Município');
  expect(compraPersistida.tipoOperacaoGovernamental).toBe('1 - Fornecimento com pagamento posterior');
  expect(compraPersistida.destinoOperacao).toBe('2 - Operação interestadual');
  expect(compraPersistida.tipoDocumento).toBe('Atacado [boleto] - loja');

  const busca = page.getByPlaceholder('Pesquisar compras');
  await busca.fill(numero);
  const respostaBusca = page.waitForResponse(resposta => {
    if (!resposta.url().includes('/api/v1/compras?') || resposta.request().method() !== 'GET') return false;
    return new URL(resposta.url()).searchParams.get('search') === numero;
  });
  await busca.press('Enter');
  expect((await respostaBusca).status()).toBe(200);
  await expect(page.locator('tbody tr')).toHaveCount(1);
  await expect(page.locator('tbody tr').filter({ hasText: numero })).toBeVisible();

  await page.getByRole('button', { name: 'Filtros' }).click();
  await page.getByLabel('Código').fill(String(compraPersistida.id));
  const respostaFiltroCodigo = page.waitForResponse(resposta => {
    if (!resposta.url().includes('/api/v1/compras?') || resposta.request().method() !== 'GET') return false;
    return new URL(resposta.url()).searchParams.get('codigo') === String(compraPersistida.id);
  });
  await page.getByRole('button', { name: 'Filtrar' }).click();
  expect((await respostaFiltroCodigo).status()).toBe(200);
  await expect(page.locator('tbody tr')).toHaveCount(1);
  await expect(page.locator('tbody tr').filter({ hasText: numero })).toBeVisible();

  await page.getByRole('button', { name: 'Habilitar seleção' }).click();
  await page.locator('tbody tr').filter({ hasText: numero }).locator('input[type="checkbox"]').check();
  await expect(page.getByRole('button', { name: 'Etiquetas' })).toBeEnabled();
  await page.evaluate(() => {
    window.print = () => { document.documentElement.dataset.printLabelsRequested = 'true'; };
  });
  await page.getByRole('button', { name: 'Etiquetas' }).click();
  expect(await page.locator('html').getAttribute('data-print-labels-requested')).toBe('true');
  await page.getByRole('button', { name: 'Desabilitar seleção' }).click();

  await page.locator('tbody tr').filter({ hasText: numero }).locator('.codigo-link').click();
  await expect(page.getByRole('heading', { name: compraPersistida.codigo })).toBeVisible();
  await page.getByRole('button', { name: 'Itens da compra' }).click();
  const respostaInsumos = page.waitForResponse(r => r.url().includes('/api/v1/compras/insumos') && r.request().method() === 'GET');
  await page.getByRole('button', { name: 'Selecionar item' }).click();
  const painelItens = page.getByRole('dialog', { name: new RegExp(`Adicionar insumo`) });
  await expect(painelItens).toBeVisible();
  await expect.poll(async () => painelItens.evaluate(elemento => elemento.contains(document.activeElement))).toBe(true);
  await verificarAcessibilidadeDialogo(page, '.drawer-selecao-insumo');
  await expect(painelItens.locator('.tabela-insumos-compra tbody tr').first()).toBeVisible({ timeout: 15_000 });
  const botaoSelecionarItem = page.getByRole('button', { name: 'Selecionar item' });
  await page.keyboard.press('Escape');
  await expect(painelItens).toHaveCount(0);
  await expect(botaoSelecionarItem).toBeFocused();
  const respostaInsumosNovamente = page.waitForResponse(r => r.url().includes('/api/v1/compras/insumos') && r.request().method() === 'GET');
  await botaoSelecionarItem.click();
  expect((await respostaInsumosNovamente).status()).toBe(200);
  await expect(painelItens).toBeVisible();
  const linhaInsumo = painelItens.locator('.tabela-insumos-compra tbody tr').first();
  expect((await respostaInsumos).status()).toBe(200);
  await linhaInsumo.getByRole('button', { name: 'Selecionar' }).click();
  await expect(painelItens.getByText('Configuração de item')).toBeVisible();
  await verificarAcessibilidadeDialogo(page, '.drawer-selecao-insumo');
  await page.screenshot({ path: 'artifacts/compras-item-geral.png' });
  const respostaItem = page.waitForResponse(r => r.url().includes('/api/v1/compras/') && r.url().includes('/itens?') && r.request().method() === 'POST');
  await painelItens.getByRole('button', { name: 'ICMS', exact: true }).click();
  await page.screenshot({ path: 'artifacts/compras-item-icms.png' });
  await painelItens.getByLabel('Regime tributário').selectOption('NORMAL');
  await painelItens.getByLabel('CST').selectOption('00');
  await painelItens.getByLabel('Alíq. ICMS').fill('18');
  await painelItens.getByRole('button', { name: 'IPI' }).click();
  await page.screenshot({ path: 'artifacts/compras-item-ipi.png' });
  await painelItens.getByLabel('Código da Situação Tributária (CST IPI)').fill('50');
  await painelItens.getByLabel('Alíquota do IPI').fill('5');
  await painelItens.getByLabel('Base de Cálculo do IPI').fill('10');
  await painelItens.getByLabel('Valor do IPI').fill('0.5');
  await painelItens.getByRole('button', { name: 'PIS' }).click();
  await painelItens.getByLabel('CST PIS').fill('01');
  await painelItens.locator('.secao-contribuicao select').first().selectOption('PERCENTUAL');
  await painelItens.getByLabel('Alíquota do PIS', { exact: true }).fill('1.65');
  await painelItens.getByLabel('Base de Cálculo do PIS', { exact: true }).fill('10');
  await painelItens.getByLabel('Valor Total do PIS', { exact: true }).fill('0.17');
  await page.screenshot({ path: 'artifacts/compras-item-pis.png' });
  await painelItens.getByRole('button', { name: 'COFINS' }).click();
  await painelItens.getByLabel('CST COFINS').fill('01');
  await painelItens.locator('.secao-contribuicao select').first().selectOption('PERCENTUAL');
  await painelItens.getByLabel('Alíquota do COFINS', { exact: true }).fill('7.6');
  await painelItens.getByLabel('Base de cálculo do COFINS', { exact: true }).fill('10');
  await painelItens.getByLabel('Valor total do COFINS', { exact: true }).fill('0.76');
  await page.screenshot({ path: 'artifacts/compras-item-cofins.png' });
  await painelItens.getByRole('button', { name: 'ICMS Oper. Inter.' }).click();
  await painelItens.getByLabel('ICMS FCP', { exact: true }).fill('2');
  await painelItens.getByLabel('B.C. do ICMS interestadual').fill('10');
  await painelItens.getByLabel('Aliq. ICMS UF destino').fill('18');
  await painelItens.getByLabel('Aliq. interestadual').selectOption({ label: '12%' });
  await painelItens.getByLabel('Provisório partilha').selectOption({ label: '100%' });
  await painelItens.getByLabel('Valor ICMS destinatário').fill('0.60');
  await painelItens.getByLabel('Valor ICMS remetente').fill('0.00');
  await painelItens.getByLabel('Valor ICMS FCP').fill('0.20');
  await page.screenshot({ path: 'artifacts/compras-item-icms-interestadual.png' });
  await painelItens.getByRole('button', { name: 'II' }).click();
  await painelItens.getByLabel('Vlr. da B.C. do II').fill('10');
  await painelItens.getByLabel('Despesas aduaneiras').fill('1');
  await painelItens.getByLabel('Valor do II').fill('1.10');
  await painelItens.getByLabel('Valor do imposto sobre Oper. finan.').fill('0.10');
  await page.screenshot({ path: 'artifacts/compras-item-ii.png' });
  await painelItens.getByRole('button', { name: 'IBS/CBS' }).click();
  await painelItens.getByLabel('CST IBS/CBS').fill('000');
  await painelItens.getByLabel('Classificação tributária').fill('000001');
  await painelItens.getByLabel('Base de cálculo', { exact: true }).fill('11');
  await painelItens.getByLabel('Alíquota do IBS UF').fill('0.1');
  await painelItens.getByLabel('Alíquota da CBS').fill('0.9');
  await painelItens.getByLabel('Valor total do IBS').fill('0.01');
  await painelItens.getByLabel('Código de classificação do crédito presumido').fill('CP-01');
  await painelItens.getByLabel('CST regular').fill('000');
  await page.screenshot({ path: 'artifacts/compras-item-ibs-cbs.png' });
  const detalheComTributos = page.waitForResponse(r => r.url().includes(`/api/v1/compras/${compraPersistida.id}?`) && r.request().method() === 'GET');
  await painelItens.getByRole('button', { name: 'Salvar' }).click();
  const criadoItem = await respostaItem;
  expect(criadoItem.status(), await criadoItem.text()).toBe(201);
  const detalheResposta = await detalheComTributos;
  expect(detalheResposta.status()).toBe(200);
  const detalheComTributosEnvelope = await detalheResposta.json();
  const detalheComTributosBody = detalheComTributosEnvelope.data ?? detalheComTributosEnvelope;
  const itemCriadoEnvelope = await criadoItem.json();
  const itemCriadoBody = itemCriadoEnvelope.data ?? itemCriadoEnvelope;
  const itemComTributos = detalheComTributosBody.itens.find((item: any) => item.id === itemCriadoBody.id);
  expect(itemComTributos.fiscais.cstIcms).toBe('00');
  expect(Number(itemComTributos.fiscais.aliquotaIcms)).toBe(18);
  expect(itemComTributos.fiscais.cstIpi).toBe('50');
  expect(Number(itemComTributos.fiscais.valorIpi)).toBe(0.5);
  expect(itemComTributos.fiscais.cstPis).toBe('01');
  expect(Number(itemComTributos.fiscais.valorTotalPis)).toBe(0.17);
  expect(itemComTributos.fiscais.cstCofins).toBe('01');
  expect(Number(itemComTributos.fiscais.valorTotalCofins)).toBe(0.76);
  expect(Number(itemComTributos.fiscais.aliquotaIcmsInterestadual)).toBe(12);
  expect(Number(itemComTributos.fiscais.valorIcmsFcpInterestadual)).toBe(0.2);
  expect(Number(itemComTributos.fiscais.reformaTributaria.valores.iiBaseCalculo)).toBe(10);
  expect(Number(itemComTributos.fiscais.reformaTributaria.valores.iiValor)).toBe(1.1);
  expect(itemComTributos.fiscais.reformaTributaria.cstIbsCbs).toBe('000');
  expect(itemComTributos.fiscais.reformaTributaria.classificacaoTributaria).toBe('000001');
  expect(Number(itemComTributos.fiscais.reformaTributaria.valores.ibsUfAliquota)).toBe(0.1);
  expect(Number(itemComTributos.fiscais.reformaTributaria.valores.cbsAliquota)).toBe(0.9);
  await expect(page.locator('.tabela-itens-detalhe tbody tr')).toHaveCount(1);
  expect(Number(detalheComTributosBody.valorTotal)).toBe(21);
  const respostaRemocaoItem = page.waitForResponse(r => r.url().includes('/itens/') && r.request().method() === 'DELETE');
  const respostaListaAposRemocaoItem = page.waitForResponse(r => r.url().includes('/api/v1/compras?') && r.request().method() === 'GET');
  const detalheAposRemocaoItem = page.waitForResponse(r => r.url().includes(`/api/v1/compras/${compraPersistida.id}?`) && r.request().method() === 'GET');
  await page.locator('.tabela-itens-detalhe').getByRole('button', { name: 'Remover item' }).click();
  await page.getByRole('button', { name: 'Remover item', exact: true }).last().click();
  expect((await respostaRemocaoItem).status()).toBe(204);
  expect((await respostaListaAposRemocaoItem).status()).toBe(200);
  const detalheSemItemEnvelope = await (await detalheAposRemocaoItem).json();
  const detalheSemItem = detalheSemItemEnvelope.data ?? detalheSemItemEnvelope;
  expect(detalheSemItem.itens).toHaveLength(0);
  expect(Number(detalheSemItem.valorTotal)).toBe(11);
  await expect(page.locator('.tabela-itens-detalhe tbody tr')).toHaveCount(1);
  await page.getByRole('button', { name: 'Cancelar' }).last().click();
  await expect(page.getByRole('heading', { name: /Lançamentos de compras/ })).toBeVisible();
  const respostaExclusao = page.waitForResponse(r => r.url().includes('/api/v1/compras/') && r.request().method() === 'DELETE');
  await page.locator('tbody tr').filter({ hasText: numero }).getByRole('button', { name: 'Excluir compra' }).click();
  await page.getByRole('button', { name: 'Remover compra', exact: true }).last().click();
  expect((await respostaExclusao).status()).toBe(204);
  await expect(page.locator('tbody tr').filter({ hasText: numero })).toHaveCount(0);
});

test('autoriza a compra, valida as parcelas no financeiro e remove o registro de teste', { tag: ["@regression","@write","@estoque","@crud","@forms","@permissions"] }, async ({ page, request, apiURL }) => {
  await page.setViewportSize({ width: 1920, height: 953 });
  const consultaFornecedores = page.waitForResponse(r => r.url().includes('/api/v1/fornecedores?') && r.request().method() === 'GET');
  await page.goto('/fornecedor/compras');
  await expect(page).not.toHaveURL(/\/auth\/login/);
  const respostaFornecedores = await consultaFornecedores;
  expect(respostaFornecedores.ok()).toBeTruthy();
  const fixture = await prepararDependenciasCompra(page, request, apiURL, `PW-AUTH-${Date.now()}`);
  const fornecedoresComFixture = page.waitForResponse(r => r.url().includes('/api/v1/fornecedores?') && r.request().method() === 'GET');
  await page.reload();
  expect((await fornecedoresComFixture).status()).toBe(200);
  const numero = `PW-AUTH-${Date.now()}`;
  await page.getByRole('button', { name: /nova compra/i }).click();
  const gaveta = page.getByRole('dialog', { name: 'Cadastro de compra' });
  const fornecedor = gaveta.locator('select').first();
  await expect.poll(async () => fornecedor.locator('option').count(), { timeout: 20_000 }).toBeGreaterThan(1);
  await fornecedor.selectOption({ index: 1 });
  await gaveta.getByPlaceholder('Informe o número do documento').fill(numero);
  const chaveNfe = `${Date.now()}${Math.floor(Math.random() * 1_000_000_000_000).toString().padStart(12, '0')}`.slice(0, 44).padEnd(44, '0');
  await gaveta.getByPlaceholder('Chave de acesso da NF-e').fill(chaveNfe);
  const hoje = new Date().toISOString().slice(0, 10);
  const datas = gaveta.locator('input[type="date"]');
  await datas.nth(0).fill(hoje);
  await datas.nth(1).fill(hoje);
  const criacao = page.waitForResponse(r => r.url().includes('/api/v1/compras') && r.request().method() === 'POST');
  await gaveta.getByRole('button', { name: /salvar compra/i }).click();
  const respostaCriacao = await criacao;
  expect(respostaCriacao.status(), await respostaCriacao.text()).toBe(201);
  const envelope = await respostaCriacao.json();
  const compra = envelope.data ?? envelope;
  fixture.compraIds.push(Number(compra.id));
  await page.locator('tbody tr').filter({ hasText: numero }).locator('.codigo-link').click();
  await expect(page.getByRole('heading', { name: compra.codigo })).toBeVisible();

  await page.getByRole('button', { name: 'Autorizar' }).click();
  const modal = page.getByRole('dialog', { name: 'Autorizar compra' });
  await expect(modal).toBeVisible();
  await expect.poll(async () => modal.evaluate(elemento => elemento.contains(document.activeElement))).toBe(true);
  await verificarAcessibilidadeDialogo(page, '.modal-autorizacao-compra');
  await page.screenshot({ path: 'playwright/results/evidence/compras-autorizacao.png' });
  await page.keyboard.press('Escape');
  await expect(modal).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Autorizar' })).toBeFocused();
  await page.getByRole('button', { name: 'Autorizar' }).click();
  await expect(modal).toBeVisible();
  const autorizacao = page.waitForResponse(r => r.url().includes(`/api/v1/compras/${compra.id}/autorizar`) && r.request().method() === 'POST');
  await modal.getByRole('button', { name: 'Autorizar' }).click();
  expect((await autorizacao).status()).toBe(204);
  await expect(page.locator('.detalhe-titulo .situacao')).toHaveText('Autorizada');
  await expect(page.getByRole('button', { name: 'Autorizar', exact: true })).toHaveCount(0);

  const itemDepoisDeAutorizar = await request.post(`${apiURL}/v1/compras/${compra.id}/itens?empresaId=${fixture.tenantId}`, {
    headers: fixture.headers,
    data: { produtoId: fixture.insumoId, quantidade: 1, valorUnitario: 10, desconto: 0 },
  });
  expect(itemDepoisDeAutorizar.status(), await itemDepoisDeAutorizar.text()).toBe(409);

  const leituraFinanceiro = page.waitForResponse(r => r.url().includes(`/api/v1/compras/${compra.id}/financeiro`) && r.request().method() === 'GET');
  await page.getByRole('navigation', { name: 'Abas do lançamento' }).getByRole('button', { name: 'Financeiro' }).click();
  const respostaLeituraFinanceiro = await leituraFinanceiro;
  expect(respostaLeituraFinanceiro.status()).toBe(200);
  await expect(page.getByLabel('Plano de contas').locator('option')).toHaveCount(1);
  const quantidadeParcelas = page.getByLabel(/Qtde\. parcelas/);
  await quantidadeParcelas.fill('0');
  await expect(quantidadeParcelas).toHaveValue('1');
  await quantidadeParcelas.fill('121');
  await expect(quantidadeParcelas).toHaveValue('120');
  await expect(page.locator('.tabela-parcelas-compra tbody tr')).toHaveCount(120);
  await quantidadeParcelas.fill('1');
  await expect(page.locator('.tabela-parcelas-compra tbody tr')).toHaveCount(1);
  const intervaloParcelas = page.getByLabel('Intervalo dias');
  await intervaloParcelas.fill('-2');
  await expect(intervaloParcelas).toHaveValue('0');
  const valorParcela = page.locator('.tabela-parcelas-compra tbody tr input[type="number"]').first();
  let envioFinanceiro = false;
  page.on('request', r => { if (r.url().includes(`/api/v1/compras/${compra.id}/financeiro`) && r.method() === 'POST') envioFinanceiro = true; });
  await valorParcela.fill('-1');
  await page.getByRole('button', { name: 'Gerar financeiro' }).click();
  await expect(page.getByText('Revise o vencimento e o valor de cada parcela.')).toBeVisible();
  expect(envioFinanceiro).toBe(false);
  await valorParcela.fill('1');
  await page.getByRole('button', { name: 'Gerar financeiro' }).click();
  await expect(page.getByText('A soma das parcelas deve ser igual ao total da compra.')).toBeVisible();
  expect(envioFinanceiro).toBe(false);

  const planoInexistente = await request.post(`${apiURL}/v1/compras/${compra.id}/financeiro?empresaId=${fixture.tenantId}`, {
    headers: fixture.headers,
    data: {
      planoContasId: -1,
      centroCustoId: null,
      vencimentoPrimeiraParcela: hoje,
      quantidadeParcelas: 1,
      intervaloDias: 30,
      parcelas: [{ descricao: 'Parcela QA inválida', numeroDocumento: numero, tipoDocumento: 'BOLETO', contaBancariaId: null, vencimento: hoje, valor: 11 }],
    },
  });
  expect(planoInexistente.status(), await planoInexistente.text()).toBe(400);
  const leituraAposPlanoInvalido = await request.get(`${apiURL}/v1/compras/${compra.id}/financeiro?empresaId=${fixture.tenantId}`, { headers: fixture.headers });
  expect(leituraAposPlanoInvalido.status()).toBe(200);
  expect((await leituraAposPlanoInvalido.json()).data.financeiro).toEqual({});

  await page.getByRole('button', { name: /mais ações/i }).click();
  const remocao = page.waitForResponse(r => r.url().includes(`/api/v1/compras/${compra.id}?`) && r.request().method() === 'DELETE');
  await page.getByRole('menuitem', { name: 'Remover' }).click();
  await page.getByRole('button', { name: 'Remover compra', exact: true }).last().click();
  const respostaRemocao = await remocao;
  expect(respostaRemocao.status()).toBe(204);
});

test('importa NF-e, rejeita duplicidade e XML com DOCTYPE e remove a fixture', { tag: ["@regression","@write","@estoque","@integration","@security"] }, async ({ page }) => {
  await page.goto('/fornecedor/compras');
  await expect(page.getByRole('heading', { name: /Lançamentos de compras/ })).toBeVisible({ timeout: 30_000 });
  const numero = `PW-XML-${Date.now()}`;
  const chave = String(Date.now()).padStart(44, '0');
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
    <nfeProc xmlns="http://www.portalfiscal.inf.br/nfe">
      <NFe><infNFe Id="NFe${chave}" versao="4.00">
        <ide><mod>55</mod><serie>1</serie><nNF>${numero}</nNF><dhEmi>2026-12-02T12:00:00-03:00</dhEmi></ide>
        <emit><CNPJ>12345678000195</CNPJ><xNome>Neritech QA XML</xNome></emit>
        <det nItem="1"><prod><cProd>PW-ITEM</cProd><cEAN>SEM GTIN</cEAN><xProd>Item importado QA</xProd><NCM>87089990</NCM><CFOP>1102</CFOP><uCom>UN</uCom><qCom>2</qCom><vUnCom>50</vUnCom><vProd>100</vProd><vDesc>0</vDesc></prod></det>
        <total><ICMSTot><vNF>100.00</vNF></ICMSTot></total>
      </infNFe></NFe>
    </nfeProc>`;
  let compraId: number | null = null;

  try {
    const abrirImportacao = async () => {
      await page.getByRole('button', { name: /importar compra/i }).click();
      const drawer = page.getByRole('dialog', { name: 'Importação de compra' });
      await drawer.locator('input[type="file"]').setInputFiles({
        name: 'pw-compra.xml', mimeType: 'application/xml', buffer: Buffer.from(xml),
      });
      return drawer;
    };

    const drawer = await abrirImportacao();
    const importacao = page.waitForResponse(r => r.url().includes('/api/v1/compras/importacao-xml') && r.request().method() === 'POST');
    await drawer.getByRole('button', { name: 'Continuar' }).click();
    const resposta = await importacao;
    expect(resposta.status(), await resposta.text()).toBe(201);
    const envelope = await resposta.json();
    const compra = envelope.data ?? envelope;
    compraId = Number(compra.id);
    expect(compra.numeroDocumento).toBe(numero);
    expect(compra.itens).toHaveLength(1);
    expect(compra.itens[0].descricao).toBe('Item importado QA');
    expect(Number(compra.valorTotal)).toBe(100);

    const duplicada = await abrirImportacao();
    const respostaDuplicada = page.waitForResponse(r => r.url().includes('/api/v1/compras/importacao-xml') && r.request().method() === 'POST');
    await duplicada.getByRole('button', { name: 'Continuar' }).click();
    expect((await respostaDuplicada).status()).toBe(409);

    const statusArquivosInvalidos = await page.evaluate(async () => {
      const session = JSON.parse(localStorage.getItem('ng-matero-token') ?? 'null');
      const tenantValue = JSON.parse(localStorage.getItem('tenantId') ?? 'null');
      const tenantId = Number(typeof tenantValue === 'object'
        ? tenantValue?.id ?? tenantValue?.empresaId ?? tenantValue?.tenantId
        : tenantValue);
      const importar = async (nome: string, conteudo: BlobPart) => {
        const form = new FormData();
        form.append('arquivo', new Blob([conteudo], { type: 'application/xml' }), nome);
        const resposta = await fetch(`/api/v1/compras/importacao-xml?empresaId=${tenantId}`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${session.access_token}`, 'X-Tenant-Id': String(tenantId) },
          body: form,
        });
        return resposta.status;
      };
      return [
        await importar('vazio.xml', ''),
        await importar('malformado.xml', '<nfeProc'),
        await importar('acima-do-limite.xml', new Uint8Array(15_000_001)),
      ];
    });
    expect(statusArquivosInvalidos[0]).toBe(400);
    expect(statusArquivosInvalidos[1]).toBe(400);
    expect([400, 413]).toContain(statusArquivosInvalidos[2]);

    const statusXxe = await page.evaluate(async (payload) => {
      const session = JSON.parse(localStorage.getItem('ng-matero-token') ?? 'null');
      const tenantValue = JSON.parse(localStorage.getItem('tenantId') ?? 'null');
      const tenantId = Number(typeof tenantValue === 'object'
        ? tenantValue?.id ?? tenantValue?.empresaId ?? tenantValue?.tenantId
        : tenantValue);
      const form = new FormData();
      form.append('arquivo', new Blob([payload], { type: 'application/xml' }), 'xxe.xml');
      const resposta = await fetch(`/api/v1/compras/importacao-xml?empresaId=${tenantId}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${session.access_token}`, 'X-Tenant-Id': String(tenantId) },
        body: form,
      });
      return resposta.status;
    }, '<!DOCTYPE foo [<!ENTITY xxe SYSTEM "file:///etc/passwd">]><foo>&xxe;</foo>');
    expect(statusXxe).toBe(400);
  } finally {
    if (compraId) {
      const statusRemocao = await page.evaluate(async (id) => {
        const session = JSON.parse(localStorage.getItem('ng-matero-token') ?? 'null');
        const tenantValue = JSON.parse(localStorage.getItem('tenantId') ?? 'null');
        const tenantId = Number(typeof tenantValue === 'object'
          ? tenantValue?.id ?? tenantValue?.empresaId ?? tenantValue?.tenantId
          : tenantValue);
        const resposta = await fetch(`/api/v1/compras/${id}?empresaId=${tenantId}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${session.access_token}`, 'X-Tenant-Id': String(tenantId) },
        });
        return resposta.status;
      }, compraId);
      expect(statusRemocao).toBe(204);
    }
  }
});
