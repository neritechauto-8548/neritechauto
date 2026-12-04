import { expect, test } from '../../playwright/fixtures/index';
import type { Locator, Page } from '@playwright/test';

const rota = '/financeiro/movimentacao-financeira';

function dados(body: any): any {
  return body?.data ?? body;
}

async function selecionarOpcao(page: Page, formulario: Locator, campo: string, texto: string): Promise<void> {
  const select = formulario.locator(campo);
  await select.click();
  const listId = await select.getAttribute('aria-controls');
  const lista = listId
    ? page.locator(`[id="${listId}"]`)
    : page.locator('.p-select-overlay:visible').last();
  const opcao = lista.getByRole('option').filter({ hasText: texto });
  await expect(opcao).toBeVisible({ timeout: 10_000 });
  const quantidadeOpcoes = await lista.getByRole('option').count();
  if (quantidadeOpcoes === 1) {
    await select.press('ArrowDown');
    await select.press('Enter');
  } else {
    await opcao.click({ timeout: 10_000 });
  }
  await expect(select).toContainText(texto, { timeout: 5_000 });
}

test('a rota exige autenticação para a tela e API', {
  tag: ['@financeiro', '@movimentacao', '@security'],
}, async ({ browser, page, apiURL }) => {
  await page.goto(rota, { waitUntil: 'domcontentloaded' });
  const empresaId = await page.evaluate(() => {
    const tenant = JSON.parse(localStorage.getItem('tenantId') ?? 'null');
    return Number(typeof tenant === 'object' ? tenant?.id ?? tenant?.empresaId ?? tenant?.tenantId : tenant);
  });
  expect(empresaId).toBeGreaterThan(0);
  const contexto = await browser.newContext({
    baseURL: process.env.PLAYWRIGHT_DEV_URL ?? process.env.E2E_BASE_URL ?? 'http://127.0.0.1:4200',
    storageState: { cookies: [], origins: [] },
  });
  try {
    const paginaAnonima = await contexto.newPage();
    await paginaAnonima.goto(rota, { waitUntil: 'domcontentloaded' });
    await expect(paginaAnonima).toHaveURL(/\/auth\/login/);
    const respostaApi = await contexto.request.get(`${apiURL}/v1/financeiro/fluxo-caixa/opcoes`, {
      headers: { 'X-Tenant-Id': String(empresaId) },
    });
    expect([401, 403]).toContain(respostaApi.status());
  } finally {
    await contexto.close();
  }
});

test('carrega lista e opções reais, valida o formulário e cabe em viewports móveis', {
  tag: ['@financeiro', '@movimentacao', '@smoke', '@responsive', '@a11y'],
}, async ({ page }, testInfo) => {
  const respostaListaPendente = page.waitForResponse(resposta =>
    resposta.request().method() === 'GET'
      && new URL(resposta.url()).pathname.endsWith('/v1/financeiro/fluxo-caixa'));
  const respostaOpcoesPendente = page.waitForResponse(resposta =>
    resposta.request().method() === 'GET'
      && new URL(resposta.url()).pathname.endsWith('/v1/financeiro/fluxo-caixa/opcoes'));

  await page.goto(rota, { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { level: 1, name: 'Lançamentos bancários' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Novo lançamento bancário' })).toBeVisible();

  const [respostaLista, respostaOpcoes] = await Promise.all([respostaListaPendente, respostaOpcoesPendente]);
  expect(respostaLista.status()).toBe(200);
  expect(respostaOpcoes.status()).toBe(200);
  const lista = dados(await respostaLista.json());
  const opcoes = dados(await respostaOpcoes.json());
  expect(Array.isArray(lista.content)).toBe(true);
  expect(Number(lista.totalElements)).toBeGreaterThanOrEqual(lista.content.length);
  expect(Array.isArray(opcoes.contas)).toBe(true);
  expect(Array.isArray(opcoes.planos)).toBe(true);
  expect(Array.isArray(opcoes.tiposDocumento)).toBe(true);
  expect(Array.isArray(opcoes.funcionarios)).toBe(true);
  for (const funcionario of opcoes.funcionarios) {
    expect(funcionario).not.toHaveProperty('cpf');
    expect(funcionario).not.toHaveProperty('salario');
    expect(funcionario).not.toHaveProperty('endereco');
  }

  await page.screenshot({ path: testInfo.outputPath('movimentacao-financeira-inicial.png'), fullPage: true });
  const avisoSemReferencias = page.getByText(/cadastre ao menos uma conta bancária ativa/i);
  if (!opcoes.contas.length || !opcoes.planos.length || !opcoes.tiposDocumento.length) {
    await expect(avisoSemReferencias).toBeVisible();
  }

  const termoInexistente = `QA-MF-${Date.now()}-sem-resultado`;
  await page.locator('#mov-pesquisa').fill(termoInexistente);
  const pesquisaPendente = page.waitForResponse(resposta => resposta.request().method() === 'GET'
    && new URL(resposta.url()).pathname.endsWith('/v1/financeiro/fluxo-caixa'));
  await page.locator('#mov-pesquisa').press('Enter');
  const respostaPesquisa = await pesquisaPendente;
  expect(respostaPesquisa.status()).toBe(200);
  expect(new URL(respostaPesquisa.url()).searchParams.get('termo')).toBe(termoInexistente);
  expect(Number(dados(await respostaPesquisa.json()).totalElements)).toBe(0);

  let falhouUmaVez = false;
  await page.route('**/api/v1/financeiro/fluxo-caixa/opcoes', async route => {
    if (!falhouUmaVez) {
      falhouUmaVez = true;
      await route.fulfill({ status: 503, contentType: 'application/json', body: '{"errors":["falha sintética de homologação"]}' });
    } else {
      await route.continue();
    }
  });
  await page.reload({ waitUntil: 'domcontentloaded' });
  const falhaOpcoes = page.getByText('Não foi possível carregar: opções financeiras.');
  await expect(falhaOpcoes).toBeVisible();
  await page.getByRole('button', { name: 'Tentar novamente' }).click();
  await expect(falhaOpcoes).toHaveCount(0);
  await page.unroute('**/api/v1/financeiro/fluxo-caixa/opcoes');

  for (const width of [320, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    const semOverflowDaPagina = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
    expect(semOverflowDaPagina, `a página não deve transbordar em ${width}px`).toBe(true);
  }

  await page.setViewportSize({ width: 1280, height: 900 });
  const botaoNovo = page.getByRole('button', { name: 'Novo lançamento bancário' });
  await botaoNovo.click();
  const formulario = page.getByRole('dialog', { name: 'Cadastro de lançamento bancário' });
  await expect(formulario).toBeVisible();
  await expect(formulario).toHaveAttribute('aria-modal', 'true');
  await page.keyboard.press('Escape');
  await expect(formulario).not.toBeVisible();
  await expect(botaoNovo).toBeFocused();
  await botaoNovo.click();
  await expect(formulario).toBeVisible();
  await expect(formulario.locator('#mov-descricao')).toBeVisible();
  await expect(formulario.locator('#mov-plano')).toBeVisible();
  await expect(formulario.locator('#mov-conta')).toBeVisible();
  await expect(formulario.locator('#mov-tipo-documento')).toBeVisible();

  let tentativasDeCriacao = 0;
  const observarCriacao = (request: import('@playwright/test').Request) => {
    if (request.method() === 'POST' && new URL(request.url()).pathname.endsWith('/v1/financeiro/fluxo-caixa')) tentativasDeCriacao++;
  };
  page.on('request', observarCriacao);
  await formulario.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByText(/informe descrição, plano de contas, conta bancária/i)).toBeVisible();
  expect(tentativasDeCriacao).toBe(0);
  page.off('request', observarCriacao);
  await formulario.getByRole('button', { name: 'Cancelar' }).click();
});

test('impede transferência com a mesma conta na origem e no destino', {
  tag: ['@financeiro', '@movimentacao', '@write', '@transfer', '@validation'],
}, async ({ page, apiURL }) => {
  test.setTimeout(90_000);
  await page.goto(rota, { waitUntil: 'domcontentloaded' });
  const sessao = await page.evaluate(() => {
    const token = JSON.parse(localStorage.getItem('ng-matero-token') ?? 'null');
    const tenant = JSON.parse(localStorage.getItem('tenantId') ?? 'null');
    const empresaId = typeof tenant === 'object' ? tenant?.id ?? tenant?.empresaId ?? tenant?.tenantId : tenant;
    return { token: token?.access_token ?? token?.token, empresaId: Number(empresaId) };
  });
  expect(sessao.token).toBeTruthy();
  expect(sessao.empresaId).toBeGreaterThan(0);
  const headers = { Authorization: `Bearer ${sessao.token}`, 'X-Tenant-Id': String(sessao.empresaId) };
  const api = page.context().request;
  const prefixo = `QA-MF-${Date.now()}`;
  const criarReferencia = async (url: string, body: Record<string, unknown>): Promise<any> => {
    const resposta = await api.post(`${apiURL}${url}`, { headers, data: body });
    expect(resposta.status(), `criação da referência ${url}`).toBe(201);
    return dados(await resposta.json());
  };
  let idConta: number | undefined;
  let idPlano: number | undefined;
  let idTipoDocumento: number | undefined;
  try {
    const conta = await criarReferencia('/v1/financeiro/contas-bancarias', {
      bancoCodigo: '999', bancoNome: `${prefixo} Banco`, codigoBeneficiario: prefixo.slice(-30),
      cedenteId: sessao.empresaId, agencia: '0001', conta: Date.now().toString().slice(-10), digitoConta: '1',
      tipoConta: 'CORRENTE', titularConta: 'Titular QA NERITECH', cpfCnpjTitular: '00000000000',
      saldoAtual: 0, limiteChequeEspecial: 0, ativo: true,
    });
    idConta = Number(conta.id);
    const codigoPlano = prefixo.slice(-18);
    const plano = await criarReferencia('/v1/financeiro/plano-contas', {
      codigo: codigoPlano, nome: `${prefixo} plano`, nivel: 1, tipoConta: 'RECEITA',
      naturezaSaldo: 'CREDOR', tipo: 'GERAL', aceitaLancamento: true, ativo: true,
    });
    idPlano = Number(plano.id);
    const documento = await criarReferencia('/v1/financeiro/tipos-documentos', {
      sigla: `MF${Date.now().toString().slice(-10)}`, descricao: `${prefixo} documento`, geraFinanceiro: false,
      documentoFiscal: false, liquidarAVista: false, aplicarTaxaFixa: false,
      incluirContaBancaria: true, incluirPlanoContas: true, bloquearExclusaoCompra: false, ativo: true,
    });
    idTipoDocumento = Number(documento.id);

    await page.goto(rota, { waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: 'Novo lançamento bancário' }).click();
    const formulario = page.getByRole('dialog', { name: 'Cadastro de lançamento bancário' });
    await formulario.locator('#mov-descricao').fill(`${prefixo} transferência inválida`);
    await selecionarOpcao(page, formulario, '#mov-plano', `${codigoPlano} ${prefixo}`);
    await selecionarOpcao(page, formulario, '#mov-conta', `${prefixo} Banco`);
    await selecionarOpcao(page, formulario, '#mov-tipo-documento', `${prefixo} documento`);
    await formulario.getByRole('button', { name: 'Sim' }).click();
    const contaDestino = formulario.locator('#mov-conta-destino');
    await expect(contaDestino).toBeVisible();
    await selecionarOpcao(page, formulario, '#mov-conta-destino', `${prefixo} Banco`);
    await formulario.locator('#mov-valor').fill('25,00');

    let postsTransferencia = 0;
    const observarTransferencia = (request: import('@playwright/test').Request) => {
      if (request.method() === 'POST' && new URL(request.url()).pathname.endsWith('/v1/financeiro/fluxo-caixa')) postsTransferencia++;
    };
    page.on('request', observarTransferencia);
    await formulario.getByRole('button', { name: 'Salvar' }).click();
    await expect(page.getByText('Selecione contas de origem e destino diferentes.', { exact: true })).toBeVisible();
    expect(postsTransferencia).toBe(0);
    page.off('request', observarTransferencia);
    await formulario.getByRole('button', { name: 'Cancelar' }).click();
  } finally {
    const errosLimpeza: string[] = [];
    const excluirReferencia = async (url: string, id: number | undefined): Promise<void> => {
      if (id == null) return;
      try {
        const resposta = await api.delete(`${apiURL}${url}/${id}`, { headers, timeout: 10_000 });
        expect(resposta.status(), `limpeza de ${url}/${id}`).toBe(204);
      } catch (erro) {
        errosLimpeza.push(`${url}/${id}: ${erro instanceof Error ? erro.message : 'falha na limpeza'}`);
      }
    };
    await excluirReferencia('/v1/financeiro/tipos-documentos', idTipoDocumento);
    await excluirReferencia('/v1/financeiro/plano-contas', idPlano);
    await excluirReferencia('/v1/financeiro/contas-bancarias', idConta);
    expect(errosLimpeza).toEqual([]);
  }
});

test('cria, edita, imprime comprovantes e limpa um lançamento sintético', {
  tag: ['@financeiro', '@movimentacao', '@write', '@crud', '@integration'],
}, async ({ page, apiURL }, testInfo) => {
  test.setTimeout(150_000);
  await page.goto(rota, { waitUntil: 'domcontentloaded' });
  const sessao = await page.evaluate(() => {
    const token = JSON.parse(localStorage.getItem('ng-matero-token') ?? 'null');
    const tenant = JSON.parse(localStorage.getItem('tenantId') ?? 'null');
    const empresaId = typeof tenant === 'object' ? tenant?.id ?? tenant?.empresaId ?? tenant?.tenantId : tenant;
    return { token: token?.access_token ?? token?.token, empresaId: Number(empresaId) };
  });
  expect(sessao.token).toBeTruthy();
  expect(sessao.empresaId).toBeGreaterThan(0);
  const headers = { Authorization: `Bearer ${sessao.token}`, 'X-Tenant-Id': String(sessao.empresaId) };
  const api = page.context().request;
  const prefixo = `QA-MF-${Date.now()}`;
  const descricao = `${prefixo} entrada`;
  const descricaoEditada = `${descricao} editada`;
  const descricaoSaida = `${prefixo} saída`;
  const codigoPlano = prefixo.slice(-18);
  const siglaDocumento = `MF${Date.now().toString().slice(-10)}`;
  const numeroConta = Date.now().toString().slice(-10);
  let idConta: number | undefined;
  let idPlano: number | undefined;
  let idTipoDocumento: number | undefined;
  let idMovimento: number | undefined;
  let idMovimentoSaida: number | undefined;

  const criarReferencia = async (url: string, body: Record<string, unknown>): Promise<any> => {
    const resposta = await api.post(`${apiURL}${url}`, { headers, data: body });
    expect(resposta.status(), `criação da referência ${url}`).toBe(201);
    return dados(await resposta.json());
  };
  try {
    const conta = await criarReferencia('/v1/financeiro/contas-bancarias', {
      bancoCodigo: '999', bancoNome: `${prefixo} Banco`, codigoBeneficiario: prefixo.slice(-30),
      cedenteId: sessao.empresaId, agencia: '0001', conta: numeroConta, digitoConta: '1',
      tipoConta: 'CORRENTE', titularConta: 'Titular QA NERITECH', cpfCnpjTitular: '00000000000',
      saldoAtual: 0, limiteChequeEspecial: 0, ativo: true,
    });
    idConta = Number(conta.id);
    const plano = await criarReferencia('/v1/financeiro/plano-contas', {
      codigo: codigoPlano, nome: `${prefixo} plano`, nivel: 1, tipoConta: 'RECEITA',
      naturezaSaldo: 'CREDOR', tipo: 'GERAL', aceitaLancamento: true, ativo: true,
    });
    idPlano = Number(plano.id);
    const documento = await criarReferencia('/v1/financeiro/tipos-documentos', {
      sigla: siglaDocumento, descricao: `${prefixo} documento`, geraFinanceiro: false,
      documentoFiscal: false, liquidarAVista: false, aplicarTaxaFixa: false,
      incluirContaBancaria: true, incluirPlanoContas: true, bloquearExclusaoCompra: false, ativo: true,
    });
    idTipoDocumento = Number(documento.id);
    expect(idConta).toBeGreaterThan(0);
    expect(idPlano).toBeGreaterThan(0);
    expect(idTipoDocumento).toBeGreaterThan(0);

    await page.goto(rota, { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { level: 1, name: 'Lançamentos bancários' })).toBeVisible();
    await page.getByRole('button', { name: 'Novo lançamento bancário' }).click();
    const formulario = page.getByRole('dialog', { name: 'Cadastro de lançamento bancário' });
    await formulario.locator('#mov-descricao').fill(descricao);
    await formulario.locator('#mov-documento').fill(prefixo);
    await selecionarOpcao(page, formulario, '#mov-plano', `${codigoPlano} ${prefixo}`);
    await selecionarOpcao(page, formulario, '#mov-conta', `${prefixo} Banco`);
    await selecionarOpcao(page, formulario, '#mov-tipo-documento', `${prefixo} documento`);
    await formulario.locator('#mov-valor').fill('125,75');
    await formulario.locator('#mov-tarifa').fill('1,25');

    const criacaoPendente = page.waitForResponse(resposta => resposta.request().method() === 'POST'
      && new URL(resposta.url()).pathname.endsWith('/v1/financeiro/fluxo-caixa'), { timeout: 15_000 });
    await formulario.getByRole('button', { name: 'Salvar' }).click();
    const respostaCriacao = await criacaoPendente;
    expect(respostaCriacao.status()).toBe(201);
    const movimentoCriado = dados(await respostaCriacao.json());
    idMovimento = Number(movimentoCriado.id);
    expect(idMovimento).toBeGreaterThan(0);
    expect(movimentoCriado.empresaId).toBe(sessao.empresaId);
    expect(movimentoCriado.contaBancariaId).toBe(idConta);
    expect(movimentoCriado.planoContasId).toBe(idPlano);
    expect(movimentoCriado.tipoDocumentoId).toBe(idTipoDocumento);
    await expect(page.getByRole('row').filter({ hasText: descricao })).toBeVisible();
    await expect(page.getByText('Lançamento bancário salvo.', { exact: true }).first()).toBeVisible();

    const consultaPersistida = await api.get(`${apiURL}/v1/financeiro/fluxo-caixa/${idMovimento}`, { headers });
    expect(consultaPersistida.status()).toBe(200);
    expect(dados(await consultaPersistida.json())).toMatchObject({
      empresaId: sessao.empresaId, descricao, valor: 125.75, tarifa: 1.25,
      contaBancariaId: idConta, planoContasId: idPlano, tipoDocumentoId: idTipoDocumento,
    });

    await page.getByRole('row').filter({ hasText: descricao }).click();
    const detalhe = page.getByRole('dialog', { name: 'Lançamento bancário' });
    await expect(detalhe).toBeVisible();
    await detalhe.getByRole('button', { name: 'Editar' }).click();
    const edicao = page.getByRole('dialog', { name: 'Cadastro de lançamento bancário' });
    await expect(edicao.locator('#mov-conta')).toContainText(`${prefixo} Banco`);
    await edicao.locator('#mov-descricao').fill(descricaoEditada);
    await edicao.locator('#mov-valor').fill('130,50');
    const atualizacaoPendente = page.waitForResponse(resposta => resposta.request().method() === 'PUT'
      && new URL(resposta.url()).pathname.endsWith(`/v1/financeiro/fluxo-caixa/${idMovimento}`), { timeout: 15_000 });
    await edicao.getByRole('button', { name: 'Salvar' }).click();
    expect((await atualizacaoPendente).status()).toBe(200);
    await expect(page.getByRole('row').filter({ hasText: descricaoEditada })).toBeVisible();
    await expect(page.getByText('Lançamento bancário salvo.', { exact: true }).last()).toBeVisible();

    const aposEdicao = await api.get(`${apiURL}/v1/financeiro/fluxo-caixa/${idMovimento}`, { headers });
    expect(aposEdicao.status()).toBe(200);
    expect(dados(await aposEdicao.json())).toMatchObject({ descricao: descricaoEditada, valor: 130.5 });

    await page.getByRole('button', { name: 'Novo lançamento bancário' }).click();
    const formularioSaida = page.getByRole('dialog', { name: 'Cadastro de lançamento bancário' });
    await formularioSaida.locator('#mov-descricao').fill(descricaoSaida);
    await selecionarOpcao(page, formularioSaida, '#mov-plano', `${codigoPlano} ${prefixo}`);
    await selecionarOpcao(page, formularioSaida, '#mov-conta', `${prefixo} Banco`);
    await selecionarOpcao(page, formularioSaida, '#mov-tipo-documento', `${prefixo} documento`);
    await selecionarOpcao(page, formularioSaida, '#mov-natureza', 'Despesa');
    await expect(formularioSaida.locator('#mov-plano')).toContainText(`${codigoPlano} ${prefixo}`);
    await formularioSaida.locator('#mov-valor').fill('37,90');
    const criacaoSaidaPendente = page.waitForResponse(resposta => resposta.request().method() === 'POST'
      && new URL(resposta.url()).pathname.endsWith('/v1/financeiro/fluxo-caixa'), { timeout: 15_000 });
    await formularioSaida.getByRole('button', { name: 'Salvar' }).click();
    const respostaSaida = await criacaoSaidaPendente;
    expect(respostaSaida.status()).toBe(201);
    const movimentoSaida = dados(await respostaSaida.json());
    idMovimentoSaida = Number(movimentoSaida.id);
    expect(movimentoSaida.tipoMovimentacao).toBe('SAIDA');
    expect(movimentoSaida.valor).toBe(37.9);
    expect(movimentoSaida.contaBancariaId).toBe(idConta);
    const persistidaSaida = await api.get(`${apiURL}/v1/financeiro/fluxo-caixa/${idMovimentoSaida}`, { headers });
    expect(persistidaSaida.status()).toBe(200);
    expect(dados(await persistidaSaida.json())).toMatchObject({ descricao: descricaoSaida, tipoMovimentacao: 'SAIDA', valor: 37.9 });

    await page.getByRole('button', { name: 'Filtrar' }).click();
    const filtros = page.getByRole('dialog', { name: 'Filtrar lançamentos' });
    await filtros.locator('#mov-filtro-natureza').click();
    await page.getByRole('option', { name: 'Despesa', exact: true }).click();
    await filtros.locator('#mov-filtro-conta').click();
    await page.getByRole('option').filter({ hasText: `${prefixo} Banco` }).click();
    const dataPartes = String(movimentoSaida.dataMovimento).slice(0, 10).split('-');
    const dataBrasileira = `${dataPartes[2]}/${dataPartes[1]}/${dataPartes[0]}`;
    const dataKey = `${dataPartes[0]}-${Number(dataPartes[1]) - 1}-${Number(dataPartes[2])}`;
    const selecionarData = async (campo: string): Promise<void> => {
      const input = filtros.locator(campo);
      await input.click();
      const panelId = await input.getAttribute('aria-controls');
      const painel = panelId
        ? page.locator(`[id="${panelId}"]`)
        : page.locator('.p-datepicker-panel:visible').last();
      const dia = painel.locator(`span[data-date="${dataKey}"]`);
      await expect(dia).toBeVisible();
      await dia.click();
      await expect(input).toHaveValue(dataBrasileira);
    };
    await selecionarData('#mov-filtro-inicio');
    await selecionarData('#mov-filtro-fim');
    const filtroPendente = page.waitForResponse(resposta => resposta.request().method() === 'GET'
      && new URL(resposta.url()).pathname.endsWith('/v1/financeiro/fluxo-caixa'));
    await filtros.getByRole('button', { name: 'Aplicar filtros' }).click();
    const respostaFiltro = await filtroPendente;
    expect(respostaFiltro.status()).toBe(200);
    const queryFiltro = new URL(respostaFiltro.url()).searchParams;
    expect(queryFiltro.get('tipoMovimentacao')).toBe('SAIDA');
    expect(queryFiltro.get('contaBancariaId')).toBe(String(idConta));
    expect(queryFiltro.get('dataInicio')).toBe(String(movimentoSaida.dataMovimento).slice(0, 10));
    expect(queryFiltro.get('dataFim')).toBe(String(movimentoSaida.dataMovimento).slice(0, 10));
    await expect(page.getByRole('row').filter({ hasText: descricaoSaida })).toBeVisible();
    await expect(page.getByRole('row').filter({ hasText: descricaoEditada })).toHaveCount(0);
    await page.getByRole('button', { name: 'Filtrar' }).click();
    const filtrosParaLimpar = page.getByRole('dialog', { name: 'Filtrar lançamentos' });
    const limparPendente = page.waitForResponse(resposta => resposta.request().method() === 'GET'
      && new URL(resposta.url()).pathname.endsWith('/v1/financeiro/fluxo-caixa'));
    await filtrosParaLimpar.getByRole('button', { name: 'Limpar' }).click();
    expect((await limparPendente).status()).toBe(200);

    await page.getByRole('row').filter({ hasText: descricaoEditada }).click();
    const detalheAtualizado = page.getByRole('dialog', { name: 'Lançamento bancário' });
    await expect(detalheAtualizado).toBeVisible();
    await expect(detalheAtualizado.getByRole('button', { name: 'Estornar' })).toBeVisible();
    await detalheAtualizado.getByRole('button', { name: 'Estornar' }).click();
    const dialogoEstorno = page.getByRole('dialog', { name: 'Estornar lançamento bancário' });
    await expect(dialogoEstorno).toBeVisible();
    await dialogoEstorno.getByRole('button', { name: 'Cancelar' }).click();
    await expect(dialogoEstorno).not.toBeVisible();
    await detalheAtualizado.getByRole('button', { name: 'Imprimir recibo' }).click();
    const oficinaPendente = page.waitForResponse(resposta => resposta.request().method() === 'GET'
      && new URL(resposta.url()).pathname.endsWith(`/v1/financeiro/fluxo-caixa/${idMovimento}/recibo-oficina`));
    await page.getByRole('button', { name: 'Recibo da oficina' }).click();
    const respostaOficina = await oficinaPendente;
    expect(respostaOficina.status()).toBe(200);
    expect(respostaOficina.headers()['content-type']).toContain('application/pdf');
    expect((await respostaOficina.body()).subarray(0, 4).toString()).toBe('%PDF');

    await detalheAtualizado.getByRole('button', { name: 'Imprimir recibo' }).click();
    await page.getByRole('button', { name: 'Recibo de duas vias' }).click();
    const duasVias = page.getByRole('dialog', { name: 'Geração do recibo de duas vias' });
    await expect(duasVias).toBeVisible();
    await duasVias.locator('#mov-recibo-funcionario').click();
    await page.getByRole('option').first().click();
    const duasViasPendente = page.waitForResponse(resposta => resposta.request().method() === 'GET'
      && new URL(resposta.url()).pathname.endsWith(`/v1/financeiro/fluxo-caixa/${idMovimento}/recibo-duas-vias`));
    await duasVias.getByRole('button', { name: 'Gerar recibo' }).click();
    const respostaDuasVias = await duasViasPendente;
    expect(respostaDuasVias.status()).toBe(200);
    expect(respostaDuasVias.headers()['content-type']).toContain('application/pdf');
    expect((await respostaDuasVias.body()).subarray(0, 4).toString()).toBe('%PDF');
    await expect(duasVias).not.toBeVisible();

    await page.getByRole('button', { name: 'Imprimir recibo' }).click();
    await page.getByRole('button', { name: 'Recibo em branco' }).click();
    const reciboEmBranco = page.getByRole('dialog', { name: 'Recibo em branco' });
    await expect(reciboEmBranco).toBeVisible();
    await reciboEmBranco.getByRole('textbox', { name: 'Pago por' }).fill('Pagador sintético QA');
    const emBrancoPendente = page.waitForResponse(resposta => resposta.request().method() === 'POST'
      && new URL(resposta.url()).pathname.endsWith('/v1/financeiro/fluxo-caixa/recibo-em-branco'));
    await reciboEmBranco.getByRole('button', { name: 'Visualizar' }).click();
    const respostaEmBranco = await emBrancoPendente;
    expect(respostaEmBranco.status()).toBe(200);
    expect(respostaEmBranco.headers()['content-type']).toContain('application/pdf');
    expect((await respostaEmBranco.body()).subarray(0, 4).toString()).toBe('%PDF');
    await expect(reciboEmBranco.getByTitle('Prévia do recibo em branco')).toBeVisible();
    const downloadPendente = page.waitForEvent('download');
    await reciboEmBranco.getByRole('button', { name: 'Baixar PDF' }).click();
    const download = await downloadPendente;
    expect(download.suggestedFilename()).toBe('recibo-em-branco.pdf');
    await reciboEmBranco.getByRole('button', { name: 'Limpar tudo' }).click();
    await expect(reciboEmBranco.getByTitle('Prévia do recibo em branco')).toHaveCount(0);
  } finally {
    testInfo.setTimeout(testInfo.timeout + 30_000);
    const errosLimpeza: string[] = [];
    const excluirComContinuacao = async (url: string, id: number | undefined): Promise<void> => {
      if (id == null) return;
      try {
        const resposta = await api.delete(`${apiURL}${url}/${id}`, { headers, timeout: 10_000 });
        expect(resposta.status(), `limpeza de ${url}/${id}`).toBe(204);
      } catch (erro) {
        errosLimpeza.push(`${url}/${id}: ${erro instanceof Error ? erro.message : 'falha na limpeza'}`);
      }
    };
    if (idMovimento != null) {
      await excluirComContinuacao('/v1/financeiro/fluxo-caixa', idMovimento);
    }
    if (idMovimentoSaida != null) {
      await excluirComContinuacao('/v1/financeiro/fluxo-caixa', idMovimentoSaida);
    }
    await excluirComContinuacao('/v1/financeiro/tipos-documentos', idTipoDocumento);
    await excluirComContinuacao('/v1/financeiro/plano-contas', idPlano);
    await excluirComContinuacao('/v1/financeiro/contas-bancarias', idConta);
    expect(errosLimpeza, 'a limpeza de todos os dados sintéticos deve terminar sem falhas').toEqual([]);
  }
});
