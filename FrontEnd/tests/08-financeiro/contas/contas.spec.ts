import { expect, test, type APIRequestContext, type Page } from '../../../playwright/fixtures/index';

const rota = '/financeiro/contas';
const apiBase = process.env.E2E_API_URL ?? process.env.PLAYWRIGHT_DEV_API_URL ?? 'http://127.0.0.1:8084/api';
const apiPagar = `${apiBase}/v1/financeiro/contas-pagar`;
const apiFluxo = `${apiBase}/v1/financeiro/fluxo-caixa`;

interface SessaoQa {
  token: string;
  empresaId: number;
}

async function lerSessao(page: Page): Promise<SessaoQa> {
  await page.waitForFunction(() => {
    const token = JSON.parse(localStorage.getItem('ng-matero-token') ?? 'null');
    const tenant = JSON.parse(localStorage.getItem('tenantId') ?? 'null');
    const empresaId = typeof tenant === 'object' ? tenant?.id ?? tenant?.empresaId ?? tenant?.tenantId : tenant;
    return (token?.access_token ?? token?.token) && Number(empresaId) > 0;
  }, undefined, { timeout: 30_000 });

  return page.evaluate(() => {
    const token = JSON.parse(localStorage.getItem('ng-matero-token') ?? 'null');
    const tenant = JSON.parse(localStorage.getItem('tenantId') ?? 'null');
    const empresaId = typeof tenant === 'object' ? tenant?.id ?? tenant?.empresaId ?? tenant?.tenantId : tenant;
    return {
      token: token?.access_token ?? token?.token,
      empresaId: Number(empresaId),
    };
  });
}

function cabecalhos(sessao: SessaoQa) {
  return {
    Authorization: `Bearer ${sessao.token}`,
    'X-Tenant-Id': String(sessao.empresaId),
  };
}

function unwrapData<T>(body: any): T {
  return (body?.data ?? body) as T;
}

function mensagemVisivel(page: Page, texto: string) {
  return page.locator('.nt-toast-config .p-toast-summary').filter({ hasText: texto }).last();
}

function dataIso(data: Date): string {
  return `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, '0')}-${String(data.getDate()).padStart(2, '0')}`;
}

async function listarTodas<T>(api: APIRequestContext, url: string, sessao: SessaoQa, dataInicio: string, dataFim: string): Promise<T[]> {
  const registros: T[] = [];
  let totalPaginas = 1;
  for (let pagina = 0; pagina < totalPaginas; pagina++) {
    const resposta = await api.get(`${url}?page=${pagina}&size=100&dataInicio=${dataInicio}&dataFim=${dataFim}`, {
      headers: cabecalhos(sessao),
    });
    expect(resposta.status()).toBe(200);
    const resultado = unwrapData<any>(await resposta.json());
    registros.push(...(resultado.content ?? []));
    totalPaginas = Number(resultado.totalPages ?? 1);
  }
  return registros;
}

function centavosDoTexto(texto: string | null): number {
  const numerico = String(texto ?? '').replace(/[^\d,.-]/g, '').replace(/\./g, '').replace(',', '.');
  return Math.round(Number(numerico) * 100);
}

function aguardarResposta(page: Page, metodo: string, sufixo: string) {
  return page.waitForResponse(response => response.request().method() === metodo
    && new URL(response.url()).pathname.endsWith(sufixo));
}

test('a rota exige sessão e carrega contas por empresa com autorização real', {
  tag: ['@financeiro', '@contas', '@smoke', '@security'],
}, async ({ page, browser }) => {
  const anonimo = await browser.newContext({
    baseURL: process.env.PLAYWRIGHT_DEV_URL ?? process.env.E2E_BASE_URL ?? 'http://127.0.0.1:4200',
    storageState: { cookies: [], origins: [] },
  });
  try {
    const anonimoPage = await anonimo.newPage();
    await anonimoPage.goto(rota, { waitUntil: 'domcontentloaded' });
    await expect(anonimoPage).toHaveURL(/\/auth\/login/);
    const respostaAnonima = await anonimo.request.get(apiPagar);
    expect([401, 403]).toContain(respostaAnonima.status());
  } finally {
    await anonimo.close();
  }

  const pagar = aguardarResposta(page, 'GET', '/api/v1/financeiro/contas-pagar');
  const receber = aguardarResposta(page, 'GET', '/api/v1/financeiro/contas-receber');
  await page.goto(rota, { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('button', { name: 'Nova Conta' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Buscar' })).toBeVisible();

  const [respostaPagar, respostaReceber] = await Promise.all([pagar, receber]);
  expect(respostaPagar.status()).toBe(200);
  expect(respostaReceber.status()).toBe(200);
  for (const resposta of [respostaPagar, respostaReceber]) {
    expect(resposta.request().headers().authorization).toMatch(/^Bearer\s+\S+/);
    expect(Number(resposta.request().headers()['x-tenant-id'])).toBeGreaterThan(0);
    const url = new URL(resposta.url());
    expect(url.searchParams.get('dataInicio')).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(url.searchParams.get('dataFim')).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(url.searchParams.get('size')).toBe('100');
  }
  await expect(page.locator('p-table')).toBeVisible();
});

test('cria, edita e exclui uma despesa fictícia pela tela e confirma a persistência', {
  tag: ['@financeiro', '@contas', '@write', '@crud', '@regression'],
}, async ({ page }) => {
  test.setTimeout(180_000);
  await page.goto(rota, { waitUntil: 'domcontentloaded' });
  const sessao = await lerSessao(page);
  const api: APIRequestContext = page.context().request;
  const nome = `QA Contas ${Date.now()}`;
  const nomeEditado = `${nome} editada`;
  let idCriado: number | undefined;
  let excluida = false;

  try {
    await expect(page.locator('p-table')).toBeVisible();
    await page.getByRole('button', { name: 'Nova Conta' }).click();
    const dialogo = page.getByRole('dialog', { name: 'Novo lançamento' });
    await expect(dialogo).toBeVisible();
    await expect(dialogo.getByRole('button', { name: 'A Pagar (Despesa)' })).toBeVisible();
    await dialogo.getByLabel('Descrição *').fill(nome);
    await dialogo.locator('#valor-conta').fill('123,45');
    const respostaCriacao = aguardarResposta(page, 'POST', '/api/v1/financeiro/contas-pagar');
    await dialogo.getByRole('button', { name: 'Salvar lançamento' }).click();
    const criado = await respostaCriacao;
    expect(criado.status()).toBe(201);
    await expect(mensagemVisivel(page, 'Conta salva')).toBeVisible();
    const corpoCriado = unwrapData<any>(await criado.json());
    idCriado = Number(corpoCriado.id);
    expect(idCriado).toBeGreaterThan(0);
    expect(corpoCriado.empresaId).toBe(sessao.empresaId);
    expect(criado.request().postDataJSON()?.tipoFavorecido).toBeUndefined();

    const consultaPersistida = await api.get(`${apiPagar}/${idCriado}`, { headers: cabecalhos(sessao) });
    expect(consultaPersistida.status()).toBe(200);
    expect(unwrapData<any>(await consultaPersistida.json()).descricao).toBe(nome);

    const linhaCriada = page.getByRole('row').filter({ hasText: nome });
    await expect(linhaCriada).toBeVisible();
    await linhaCriada.getByRole('checkbox').check();
    await page.getByRole('button', { name: 'Quitar' }).click();
    const confirmacaoQuitacao = page.getByRole('dialog', { name: 'Quitar em Lote' });
    await expect(confirmacaoQuitacao).toContainText('1');
    await confirmacaoQuitacao.getByRole('button', { name: 'Cancelar' }).click();
    await linhaCriada.getByRole('checkbox').uncheck();
    await linhaCriada.getByRole('button', { name: `Editar ${nome}` }).click();
    const edicao = page.getByRole('dialog', { name: 'Editar lançamento' });
    await expect(edicao).toBeVisible();
    await edicao.getByLabel('Descrição *').fill(nomeEditado);
    const respostaEdicao = aguardarResposta(page, 'PUT', `/api/v1/financeiro/contas-pagar/${idCriado}`);
    await edicao.getByRole('button', { name: 'Salvar alterações' }).click();
    expect((await respostaEdicao).status()).toBe(200);
    await expect(mensagemVisivel(page, 'Conta salva')).toBeVisible();

    const aposEdicao = await api.get(`${apiPagar}/${idCriado}`, { headers: cabecalhos(sessao) });
    expect(aposEdicao.status()).toBe(200);
    expect(unwrapData<any>(await aposEdicao.json()).descricao).toBe(nomeEditado);
    const linhaEditada = page.getByRole('row').filter({ hasText: nomeEditado });
    await expect(linhaEditada).toBeVisible();
    await linhaEditada.getByRole('button', { name: `Excluir ${nomeEditado}` }).click();
    const confirmacao = page.getByRole('dialog', { name: 'Excluir lançamento financeiro?' });
    await expect(confirmacao).toContainText(nomeEditado);
    const respostaExclusao = aguardarResposta(page, 'DELETE', `/api/v1/financeiro/contas-pagar/${idCriado}`);
    await confirmacao.getByRole('button', { name: 'Excluir conta' }).click();
    expect((await respostaExclusao).status()).toBe(204);
    await expect(mensagemVisivel(page, 'Conta excluída')).toBeVisible();
    excluida = true;

    const consultaExcluida = await api.get(`${apiPagar}/${idCriado}`, { headers: cabecalhos(sessao) });
    expect(consultaExcluida.status()).toBe(404);
    await expect(page.getByRole('row').filter({ hasText: nomeEditado })).toHaveCount(0);
  } finally {
    if (idCriado && !excluida) {
      const atual = await api.get(`${apiPagar}/${idCriado}`, { headers: cabecalhos(sessao) }).catch(() => null);
      if (atual?.ok()) {
        await api.delete(`${apiPagar}/${idCriado}`, { headers: cabecalhos(sessao) }).catch(() => null);
      }
    }
  }
});

test('cria, edita e exclui uma receita vinculada a cliente da própria empresa', {
  tag: ['@financeiro', '@contas', '@write', '@crud', '@regression'],
}, async ({ page }) => {
  test.setTimeout(180_000);
  await page.goto(rota, { waitUntil: 'domcontentloaded' });
  const sessao = await lerSessao(page);
  const api: APIRequestContext = page.context().request;
  const respostaClientes = await api.get(`${apiBase}/v1/clientes?page=0&size=10`, { headers: cabecalhos(sessao) });
  expect(respostaClientes.status()).toBe(200);
  const clientes = unwrapData<any>(await respostaClientes.json()).content ?? [];
  const cliente = clientes.find((item: any) => Number(item.empresaId) === sessao.empresaId);
  expect(cliente, 'a empresa QA precisa ter cliente para criar uma conta a receber').toBeTruthy();
  const nomeCliente = cliente.nomeCompleto || cliente.nomeFantasia || cliente.razaoSocial;
  expect(nomeCliente).toBeTruthy();

  const descricao = `QA Conta a Receber ${Date.now()}`;
  const descricaoEditada = `${descricao} editada`;
  let idCriado: number | undefined;
  let excluida = false;
  try {
    await page.getByRole('button', { name: 'Nova Conta' }).click();
    const dialogo = page.getByRole('dialog', { name: 'Novo lançamento' });
    await expect(dialogo).toBeVisible();
    await dialogo.getByRole('button', { name: 'A Receber (Receita)' }).click();
    const campoCliente = dialogo.locator('#entidade-conta');
    await campoCliente.fill(String(nomeCliente).slice(0, 4));
    const opcaoCliente = page.getByRole('option').filter({ hasText: String(nomeCliente) }).first();
    await expect(opcaoCliente).toBeVisible();
    await opcaoCliente.click();
    await dialogo.getByLabel('Descrição *').fill(descricao);
    await dialogo.locator('#valor-conta').fill('456,78');

    const respostaCriacao = aguardarResposta(page, 'POST', '/api/v1/financeiro/contas-receber');
    await dialogo.getByRole('button', { name: 'Salvar lançamento' }).click();
    const criada = await respostaCriacao;
    expect(criada.status()).toBe(201);
    await expect(mensagemVisivel(page, 'Conta salva')).toBeVisible();
    idCriado = Number(unwrapData<any>(await criada.json()).id);
    expect(idCriado).toBeGreaterThan(0);

    const persistida = await api.get(`${apiBase}/v1/financeiro/contas-receber/${idCriado}`, { headers: cabecalhos(sessao) });
    expect(persistida.status()).toBe(200);
    expect(unwrapData<any>(await persistida.json()).descricao).toBe(descricao);
    const linha = page.getByRole('row').filter({ hasText: descricao });
    await expect(linha).toBeVisible();
    await linha.getByRole('button', { name: `Editar ${descricao}` }).click();

    const edicao = page.getByRole('dialog', { name: 'Editar lançamento' });
    await expect(edicao).toBeVisible();
    await edicao.getByLabel('Descrição *').fill(descricaoEditada);
    const respostaEdicao = aguardarResposta(page, 'PUT', `/api/v1/financeiro/contas-receber/${idCriado}`);
    await edicao.getByRole('button', { name: 'Salvar alterações' }).click();
    expect((await respostaEdicao).status()).toBe(200);
    await expect(mensagemVisivel(page, 'Conta salva')).toBeVisible();
    const aposEdicao = await api.get(`${apiBase}/v1/financeiro/contas-receber/${idCriado}`, { headers: cabecalhos(sessao) });
    expect(unwrapData<any>(await aposEdicao.json()).descricao).toBe(descricaoEditada);

    const linhaEditada = page.getByRole('row').filter({ hasText: descricaoEditada });
    await linhaEditada.getByRole('button', { name: `Excluir ${descricaoEditada}` }).click();
    const confirmacao = page.getByRole('dialog', { name: 'Excluir lançamento financeiro?' });
    await expect(confirmacao).toContainText(descricaoEditada);
    const respostaExclusao = aguardarResposta(page, 'DELETE', `/api/v1/financeiro/contas-receber/${idCriado}`);
    await confirmacao.getByRole('button', { name: 'Excluir conta' }).click();
    expect((await respostaExclusao).status()).toBe(204);
    await expect(mensagemVisivel(page, 'Conta excluída')).toBeVisible();
    excluida = true;
    const consultaExcluida = await api.get(`${apiBase}/v1/financeiro/contas-receber/${idCriado}`, { headers: cabecalhos(sessao) });
    expect(consultaExcluida.status()).toBe(404);
  } finally {
    if (idCriado && !excluida) {
      const atual = await api.get(`${apiBase}/v1/financeiro/contas-receber/${idCriado}`, { headers: cabecalhos(sessao) }).catch(() => null);
      if (atual?.ok()) {
        await api.delete(`${apiBase}/v1/financeiro/contas-receber/${idCriado}`, { headers: cabecalhos(sessao) }).catch(() => null);
      }
    }
  }
});

test('recusa leitura e gravação com empresa divergente da sessão da empresa B', {
  tag: ['@financeiro', '@contas', '@multiempresa', '@security'],
}, async ({ page, browser }) => {
  await page.goto(rota, { waitUntil: 'domcontentloaded' });
  const sessaoA = await lerSessao(page);
  const contextoB = await browser.newContext({
    baseURL: process.env.PLAYWRIGHT_DEV_URL ?? process.env.E2E_BASE_URL ?? 'http://127.0.0.1:4200',
    storageState: { cookies: [], origins: [] },
  });
  const apiA: APIRequestContext = page.context().request;
  let idTituloA: number | undefined;
  try {
    const paginaB = await contextoB.newPage();
    await paginaB.goto('/auth/login', { waitUntil: 'domcontentloaded' });
    await paginaB.locator('#email').fill(process.env.PLAYWRIGHT_DEV_EMPRESA_B_USER ?? '');
    await paginaB.locator('#password').fill(process.env.PLAYWRIGHT_DEV_EMPRESA_B_PASSWORD ?? '');
    const respostaLogin = paginaB.waitForResponse(response => response.request().method() === 'POST'
      && new URL(response.url()).pathname.endsWith('/api/auth/login'));
    await paginaB.getByRole('button', { name: /acessar/i }).click();
    expect((await respostaLogin).status()).toBe(200);
    await paginaB.waitForURL(url => !url.pathname.includes('/auth/login'), { timeout: 30_000 });
    const sessaoB = await lerSessao(paginaB);
    expect(sessaoB.empresaId).not.toBe(sessaoA.empresaId);

    const apiB: APIRequestContext = contextoB.request;
    const urlListaEmpresaA = `${apiPagar}?empresaId=${sessaoA.empresaId}&page=0&size=1`;
    const leituraCruzada = await apiB.get(urlListaEmpresaA, { headers: cabecalhos(sessaoB) });
    expect(leituraCruzada.status()).toBe(403);

    const tituloA = await apiA.post(apiPagar, {
      headers: cabecalhos(sessaoA),
      data: {
        descricao: `QA Contas cross-tenant ${Date.now()}`,
        dataEmissao: '2026-12-03',
        dataVencimento: '2026-12-03',
        valorOriginal: 10,
        status: 'ABERTO',
        tipoTitulo: 'OUTROS',
      },
    });
    expect(tituloA.status()).toBe(201);
    idTituloA = Number(unwrapData<any>(await tituloA.json()).id);
    expect(idTituloA).toBeGreaterThan(0);

    const escritaCruzada = await apiB.post(`${apiPagar}?empresaId=${sessaoA.empresaId}`, {
      headers: cabecalhos(sessaoB),
      data: {
        descricao: `QA Contas cross-tenant ${Date.now()}`,
        dataEmissao: '2026-12-03',
        dataVencimento: '2026-12-03',
        valorOriginal: 10,
        status: 'ABERTO',
        tipoTitulo: 'OUTROS',
      },
    });
    expect(escritaCruzada.status()).toBe(403);

    const urlTituloA = `${apiPagar}/${idTituloA}?empresaId=${sessaoA.empresaId}`;
    expect((await apiB.get(urlTituloA, { headers: cabecalhos(sessaoB) })).status()).toBe(403);
    expect((await apiB.put(urlTituloA, {
      headers: cabecalhos(sessaoB),
      data: {
        descricao: 'Tentativa cruzada',
        dataEmissao: '2026-12-03',
        dataVencimento: '2026-12-03',
        valorOriginal: 10,
        status: 'ABERTO',
        tipoTitulo: 'OUTROS',
      },
    })).status()).toBe(403);
    expect((await apiB.delete(urlTituloA, { headers: cabecalhos(sessaoB) })).status()).toBe(403);

  } finally {
    if (idTituloA) {
      const limpeza = await apiA.delete(`${apiPagar}/${idTituloA}`, { headers: cabecalhos(sessaoA) }).catch(() => null);
      expect(limpeza?.status()).toBe(204);
    }
    await contextoB.close();
  }
});

test('rejeita valor zero na interface e valor negativo na API sem persistir conta', {
  tag: ['@financeiro', '@contas', '@validation', '@security'],
}, async ({ page }) => {
  await page.goto(rota, { waitUntil: 'domcontentloaded' });
  const sessao = await lerSessao(page);
  let requisicoesDeCriacao = 0;
  page.on('request', request => {
    if (request.method() === 'POST' && new URL(request.url()).pathname.endsWith('/api/v1/financeiro/contas-pagar')) {
      requisicoesDeCriacao++;
    }
  });

  await page.getByRole('button', { name: 'Nova Conta' }).click();
  const dialogo = page.getByRole('dialog', { name: 'Novo lançamento' });
  await dialogo.getByRole('button', { name: 'Salvar lançamento' }).click();
  await expect(mensagemVisivel(page, 'Dados inválidos')).toBeVisible();
  expect(requisicoesDeCriacao).toBe(0);

  await dialogo.getByLabel('Descrição *').fill(`QA inválida ${Date.now()}`);
  await dialogo.locator('#valor-conta').fill('0,00');
  await dialogo.getByRole('button', { name: 'Salvar lançamento' }).click();
  await expect(mensagemVisivel(page, 'Dados inválidos')).toBeVisible();
  expect(requisicoesDeCriacao).toBe(0);

  const respostaInvalida = await page.context().request.post(apiPagar, {
    headers: cabecalhos(sessao),
    data: {
      descricao: `QA inválida API ${Date.now()}`,
      dataEmissao: '2026-12-03',
      dataVencimento: '2026-12-03',
      valorOriginal: -1,
      status: 'ABERTO',
      tipoTitulo: 'OUTROS',
    },
  });
  if (respostaInvalida.status() === 201) {
    const criada = unwrapData<any>(await respostaInvalida.json());
    if (criada.id) await page.context().request.delete(`${apiPagar}/${criada.id}`, { headers: cabecalhos(sessao) });
  }
  expect([400, 422]).toContain(respostaInvalida.status());

  const hoje = dataIso(new Date());
  const casosInvalidos = [
    {
      descricao: '',
      dataEmissao: hoje,
      dataVencimento: hoje,
      valorOriginal: 1,
      status: 'ABERTO',
      tipoTitulo: 'OUTROS',
    },
    {
      descricao: `QA sem emissão ${Date.now()}`,
      dataVencimento: hoje,
      valorOriginal: 1,
      status: 'ABERTO',
      tipoTitulo: 'OUTROS',
    },
    {
      descricao: `QA favorecido inválido ${Date.now()}`,
      dataEmissao: hoje,
      dataVencimento: hoje,
      valorOriginal: 1,
      status: 'ABERTO',
      tipoTitulo: 'OUTROS',
      tipoFavorecido: 'FUNCIONARIO',
      funcionarioId: 99999999,
    },
  ];
  const respostasInvalidas = await Promise.all(casosInvalidos.map(data => page.context().request.post(apiPagar, {
    headers: cabecalhos(sessao),
    data,
  })));
  expect(respostasInvalidas.map(resposta => resposta.status())).toEqual([422, 422, 404]);
});

test('concilia os quatro totais da tela com todos os registros da empresa no período', {
  tag: ['@financeiro', '@contas', '@totals', '@database'],
}, async ({ page }) => {
  await page.goto(rota, { waitUntil: 'domcontentloaded' });
  const sessao = await lerSessao(page);
  await expect(page.locator('p-table')).toBeVisible();
  const hoje = new Date();
  const inicio = dataIso(new Date(hoje.getFullYear(), hoje.getMonth(), 1));
  const fim = dataIso(new Date(hoje.getFullYear(), hoje.getMonth() + 1, 0));
  const api = page.context().request;
  const [pagar, receber] = await Promise.all([
    listarTodas<any>(api, apiPagar, sessao, inicio, fim),
    listarTodas<any>(api, `${apiBase}/v1/financeiro/contas-receber`, sessao, inicio, fim),
  ]);
  const situacoesAbertas = new Set(['ABERTO', 'VENCIDO', 'PROTESTADO']);
  const pendente = (registro: any) => Number(registro.saldoDevedor ?? Math.max(0, Number(registro.valorOriginal || 0) - Number(registro.valorPago || 0)));
  const recebido = (registro: any) => Number(registro.valorRecebido ?? registro.valorPago ?? 0);
  const totalAbertoReceber = Math.round(receber.filter((registro: any) => situacoesAbertas.has(registro.status)).reduce((soma: number, registro: any) => soma + pendente(registro), 0) * 100);
  const totalAbertoPagar = Math.round(pagar.filter((registro: any) => situacoesAbertas.has(registro.status)).reduce((soma: number, registro: any) => soma + pendente(registro), 0) * 100);
  const totalRecebido = Math.round(receber.reduce((soma: number, registro: any) => soma + recebido(registro), 0) * 100);
  const totalPago = Math.round(pagar.reduce((soma: number, registro: any) => soma + Number(registro.valorPago || 0), 0) * 100);
  const lerResumo = async (rotulo: string) => centavosDoTexto(await page.getByText(rotulo, { exact: true }).locator('..').locator('span').nth(1).textContent());

  expect(await lerResumo('A Receber')).toBe(totalAbertoReceber);
  expect(await lerResumo('A Pagar')).toBe(totalAbertoPagar);
  expect(await lerResumo('Recebido (Total)')).toBe(totalRecebido);
  expect(await lerResumo('Pago (Total)')).toBe(totalPago);
});

test('carrega cada página da API quando a listagem ultrapassa 100 títulos', {
  tag: ['@financeiro', '@contas', '@pagination', '@database'],
}, async ({ page }) => {
  test.setTimeout(180_000);
  await page.goto(rota, { waitUntil: 'domcontentloaded' });
  const sessao = await lerSessao(page);
  const api: APIRequestContext = page.context().request;
  const agora = new Date();
  const hoje = dataIso(agora);
  const lote = `QA-PAG-${Date.now()}`;
  const idsCriados: number[] = [];

  try {
    for (let inicio = 0; inicio < 101; inicio += 10) {
      const fim = Math.min(inicio + 10, 101);
      const respostas = await Promise.all(Array.from({ length: fim - inicio }, (_, indice) => {
        const sequencia = inicio + indice;
        return api.post(apiPagar, {
          headers: cabecalhos(sessao),
          data: {
            descricao: `QA paginação ${lote} ${sequencia}`,
            numeroTitulo: `${lote}-${String(sequencia).padStart(3, '0')}`,
            dataEmissao: hoje,
            dataVencimento: hoje,
            valorOriginal: 0.01,
            status: 'ABERTO',
            tipoTitulo: 'OUTROS',
          },
        });
      }));
      const falhas: number[] = [];
      for (const resposta of respostas) {
        if (resposta.status() === 201) {
          const titulo = unwrapData<any>(await resposta.json());
          if (titulo.id) idsCriados.push(Number(titulo.id));
        } else {
          falhas.push(resposta.status());
        }
      }
      expect(falhas, `falhas ao criar registros QA do lote ${lote}`).toEqual([]);
    }
    expect(idsCriados).toHaveLength(101);

    const aguardaPaginaZero = page.waitForResponse(resposta => {
      const url = new URL(resposta.url());
      return resposta.request().method() === 'GET' && url.pathname.endsWith('/api/v1/financeiro/contas-pagar')
        && url.searchParams.get('page') === '0' && url.searchParams.get('size') === '100';
    });
    const aguardaPaginaUm = page.waitForResponse(resposta => {
      const url = new URL(resposta.url());
      return resposta.request().method() === 'GET' && url.pathname.endsWith('/api/v1/financeiro/contas-pagar')
        && url.searchParams.get('page') === '1' && url.searchParams.get('size') === '100';
    });
    await page.getByRole('button', { name: 'Buscar' }).click();
    const [paginaZero, paginaUm] = await Promise.all([aguardaPaginaZero, aguardaPaginaUm]);
    expect(paginaZero.status()).toBe(200);
    expect(paginaUm.status()).toBe(200);
    const primeiraPagina = unwrapData<any>(await paginaZero.json());
    expect(Number(primeiraPagina.totalElements)).toBeGreaterThanOrEqual(101);
    await expect(page.locator('p-table p-paginator')).toBeVisible();
    await expect(page.locator('p-table tbody tr')).toHaveCount(25);
  } finally {
    for (let inicio = 0; inicio < idsCriados.length; inicio += 10) {
      const loteExclusoes = await Promise.all(idsCriados.slice(inicio, inicio + 10).map(id =>
        api.delete(`${apiPagar}/${id}`, { headers: cabecalhos(sessao) })));
      expect(loteExclusoes.every(resposta => resposta.status() === 204)).toBe(true);
    }
  }
});

test('liquida em lote, sincroniza o fluxo de caixa e informa falha parcial', {
  tag: ['@financeiro', '@contas', '@settlement', '@database'],
}, async ({ page }) => {
  test.setTimeout(180_000);
  await page.goto(rota, { waitUntil: 'domcontentloaded' });
  const sessao = await lerSessao(page);
  const api: APIRequestContext = page.context().request;
  const hoje = dataIso(new Date());
  const prefixo = `QA Contas lote ${Date.now()}`;
  const descricoes = [`${prefixo} real`, `${prefixo} falha`];
  const ids: number[] = [];

  const reabrir = async (id: number) => {
    const resposta = await api.get(`${apiPagar}/${id}`, { headers: cabecalhos(sessao) });
    if (resposta.status() === 404) return;
    expect(resposta.status()).toBe(200);
    const conta = unwrapData<any>(await resposta.json());
    if (conta.status === 'PAGO' || Number(conta.valorPago || 0) > 0) {
      const reaberta = await api.put(`${apiPagar}/${id}`, {
        headers: cabecalhos(sessao),
        data: {
          descricao: conta.descricao,
          dataEmissao: conta.dataEmissao,
          dataVencimento: conta.dataVencimento,
          valorOriginal: conta.valorOriginal,
          valorPago: 0,
          saldoDevedor: conta.valorOriginal,
          status: 'ABERTO',
          tipoTitulo: conta.tipoTitulo,
          numeroTitulo: conta.numeroTitulo,
        },
      });
      expect(reaberta.status()).toBe(200);
    }
  };

  const excluirComSeguranca = async (id: number) => {
    const resposta = await api.get(`${apiPagar}/${id}`, { headers: cabecalhos(sessao) });
    if (resposta.status() === 404) return;
    expect(resposta.status()).toBe(200);
    await reabrir(id);
    const exclusao = await api.delete(`${apiPagar}/${id}`, { headers: cabecalhos(sessao) });
    expect(exclusao.status()).toBe(204);
  };

  try {
    for (let indice = 0; indice < descricoes.length; indice++) {
      const resposta = await api.post(apiPagar, {
        headers: cabecalhos(sessao),
        data: {
          descricao: descricoes[indice],
          numeroTitulo: `${prefixo}-${indice}`,
          dataEmissao: hoje,
          dataVencimento: hoje,
          valorOriginal: indice === 0 ? 0.01 : 0.02,
          status: 'ABERTO',
          tipoTitulo: 'OUTROS',
        },
      });
      expect(resposta.status()).toBe(201);
      ids.push(Number(unwrapData<any>(await resposta.json()).id));
    }

    await page.getByRole('button', { name: 'Buscar' }).click();
    const primeiraLinha = page.getByRole('row').filter({ hasText: descricoes[0] });
    await expect(primeiraLinha).toBeVisible();
    await primeiraLinha.getByRole('checkbox').check();
    await page.getByRole('button', { name: 'Quitar' }).click();
    const confirmacao = page.getByRole('dialog', { name: 'Quitar em Lote' });
    const respostaQuitacao = page.waitForResponse(resposta => resposta.request().method() === 'POST'
      && new URL(resposta.url()).pathname.endsWith(`/api/v1/financeiro/contas-pagar/${ids[0]}/quitar`));
    await confirmacao.getByRole('button', { name: 'Quitar em Lote' }).click();
    expect((await respostaQuitacao).status()).toBe(200);
    await expect(mensagemVisivel(page, 'Contas quitadas')).toBeVisible();

    const contaQuitada = unwrapData<any>(await (await api.get(`${apiPagar}/${ids[0]}`, { headers: cabecalhos(sessao) })).json());
    expect(contaQuitada.status).toBe('PAGO');
    expect(Number(contaQuitada.valorPago)).toBe(0.01);
    expect(Number(contaQuitada.saldoDevedor)).toBe(0);
    const movimento = await api.get(`${apiFluxo}?page=0&size=100&dataInicio=${hoje}&dataFim=${hoje}&tipoMovimentacao=SAIDA`, {
      headers: cabecalhos(sessao),
    });
    expect(movimento.status()).toBe(200);
    const saidas = unwrapData<any>(await movimento.json()).content ?? [];
    expect(saidas.some((item: any) => item.descricao === descricoes[0] && item.tipoMovimentacao === 'SAIDA' && Number(item.valor) === 0.01)).toBe(true);

    await reabrir(ids[0]);
    await page.getByRole('button', { name: 'Buscar' }).click();
    const segundaLinha = page.getByRole('row').filter({ hasText: descricoes[1] });
    await expect(segundaLinha).toBeVisible();
    await primeiraLinha.getByRole('checkbox').check();
    await segundaLinha.getByRole('checkbox').check();
    const urlFalha = `**/api/v1/financeiro/contas-pagar/${ids[1]}/quitar`;
    await page.route(urlFalha, route => route.fulfill({
      status: 500,
      contentType: 'application/json',
      body: JSON.stringify({ message: 'Falha sintética do teste de quitação parcial' }),
    }));
    await page.getByRole('button', { name: 'Quitar' }).click();
    const confirmacaoParcial = page.getByRole('dialog', { name: 'Quitar em Lote' });
    await expect(confirmacaoParcial).toContainText('2');
    const respostaParcial = page.waitForResponse(resposta => resposta.request().method() === 'POST'
      && new URL(resposta.url()).pathname.endsWith(`/api/v1/financeiro/contas-pagar/${ids[0]}/quitar`));
    await confirmacaoParcial.getByRole('button', { name: 'Quitar em Lote' }).click();
    expect((await respostaParcial).status()).toBe(200);
    await expect(mensagemVisivel(page, 'Quitação parcial')).toBeVisible();
    await page.unroute(urlFalha);

    const [primeira, segunda] = await Promise.all(ids.map(id => api.get(`${apiPagar}/${id}`, { headers: cabecalhos(sessao) })));
    expect(unwrapData<any>(await primeira.json()).status).toBe('PAGO');
    expect(unwrapData<any>(await segunda.json()).status).toBe('ABERTO');
  } finally {
    await page.unrouteAll({ behavior: 'ignoreErrors' });
    for (const id of ids) await excluirComSeguranca(id);
  }
});

test('exibe erro ao falhar a consulta e recupera a listagem ao tentar novamente', {
  tag: ['@financeiro', '@contas', '@error-state'],
}, async ({ page }) => {
  await page.goto(rota, { waitUntil: 'domcontentloaded' });
  await expect(page.locator('p-table')).toBeVisible();
  const urlPagar = '**/api/v1/financeiro/contas-pagar?*';
  await page.route(urlPagar, route => route.abort());
  await page.getByRole('button', { name: 'Buscar' }).click();
  await expect(mensagemVisivel(page, 'Falha ao carregar contas')).toBeVisible();
  await page.unroute(urlPagar);
  const respostaRecuperada = page.waitForResponse(resposta => resposta.request().method() === 'GET'
    && new URL(resposta.url()).pathname.endsWith('/api/v1/financeiro/contas-pagar'));
  await page.getByRole('button', { name: 'Buscar' }).click();
  expect((await respostaRecuperada).status()).toBe(200);
});

test('filtra pelo tipo do título e apresenta a tabela vazia quando não há despesas no período', {
  tag: ['@financeiro', '@contas', '@filters', '@empty-state'],
}, async ({ page }) => {
  await page.goto(rota, { waitUntil: 'domcontentloaded' });
  await expect(page.locator('p-table')).toBeVisible();
  const filtroTipo = page.getByLabel('Tipo');
  await filtroTipo.click();
  await page.getByRole('option', { name: 'Todas receitas' }).click();
  const linhasReceita = page.locator('tbody tr').filter({ has: page.locator('p-tag') });
  await expect(linhasReceita.first()).toBeVisible();
  const quantidadeReceitas = await linhasReceita.count();
  expect(quantidadeReceitas).toBeGreaterThan(0);
  for (let indice = 0; indice < quantidadeReceitas; indice++) {
    await expect(linhasReceita.nth(indice).locator('p-tag').first()).toHaveText('Receita');
  }

  await filtroTipo.click();
  await page.getByRole('option', { name: 'Todas despesas' }).click();
  await expect(page.getByText('Nenhum lançamento encontrado.')).toBeVisible();
  await filtroTipo.click();
  await page.getByRole('option', { name: 'Todas', exact: true }).click();
  await expect(page.locator('tbody tr').filter({ has: page.locator('p-tag') }).first()).toBeVisible();
});

test('aplica limites inclusivos de vencimento e o filtro de despesas em aberto', {
  tag: ['@financeiro', '@contas', '@filters', '@database'],
}, async ({ page }) => {
  await page.goto(rota, { waitUntil: 'domcontentloaded' });
  const sessao = await lerSessao(page);
  const api: APIRequestContext = page.context().request;
  const agora = new Date();
  const vencimento = new Date(agora.getFullYear(), agora.getMonth(), 15);
  const vencimentoAnterior = new Date(agora.getFullYear(), agora.getMonth(), 14);
  const vencimentoSeguinte = new Date(agora.getFullYear(), agora.getMonth(), 16);
  const isoAlvo = dataIso(vencimento);
  const formatoPt = `${String(vencimento.getDate()).padStart(2, '0')}/${String(vencimento.getMonth() + 1).padStart(2, '0')}/${vencimento.getFullYear()}`;
  const prefixo = `QA Contas filtro ${Date.now()}`;
  const numeroPrefixo = `QAF${String(Date.now()).slice(-8)}`;
  const descricoes = [`${prefixo} antes`, `${prefixo} aberto no limite`, `${prefixo} cancelado no limite`, `${prefixo} depois`];
  const datas = [vencimentoAnterior, vencimento, vencimento, vencimentoSeguinte].map(dataIso);
  const status = ['ABERTO', 'ABERTO', 'CANCELADO', 'ABERTO'];
  const ids: number[] = [];

  try {
    const anteriores = await api.get(`${apiPagar}?page=0&size=100`, { headers: cabecalhos(sessao) });
    expect(anteriores.status()).toBe(200);
    const titulosAnteriores = unwrapData<any>(await anteriores.json()).content ?? [];
    for (const titulo of titulosAnteriores.filter((item: any) => String(item.descricao).startsWith('QA Contas filtro '))) {
      const exclusaoAnterior = await api.delete(`${apiPagar}/${titulo.id}`, { headers: cabecalhos(sessao) });
      expect(exclusaoAnterior.status()).toBe(204);
    }

    for (let indice = 0; indice < descricoes.length; indice++) {
      const resposta = await api.post(apiPagar, {
        headers: cabecalhos(sessao),
        data: {
          descricao: descricoes[indice],
          numeroTitulo: `${numeroPrefixo}-${indice}`,
          dataEmissao: dataIso(vencimentoAnterior),
          dataVencimento: datas[indice],
          valorOriginal: 0.01,
          status: status[indice],
          tipoTitulo: 'OUTROS',
        },
      });
      expect(resposta.status()).toBe(201);
      ids.push(Number(unwrapData<any>(await resposta.json()).id));
    }

    await expect(page.getByLabel('Tipo')).toBeVisible();
    await expect(page.getByLabel('Venc. início')).toBeVisible();
    await expect(page.getByLabel('Venc. fim')).toBeVisible();
    const inicio = page.getByLabel('Venc. início');
    const fim = page.getByLabel('Venc. fim');
    await inicio.click();
    await inicio.press('Control+A');
    await inicio.type(formatoPt);
    await expect(inicio).toHaveValue(formatoPt);
    await inicio.press('Tab');
    await fim.click();
    await fim.press('Control+A');
    await fim.type(formatoPt);
    await expect(fim).toHaveValue(formatoPt);
    await fim.press('Tab');
    const filtroTipo = page.getByLabel('Tipo');
    await filtroTipo.click();
    await page.getByRole('option', { name: 'Despesas em aberto' }).click();
    const respostaLista = page.waitForResponse(resposta => {
      const url = new URL(resposta.url());
      return resposta.request().method() === 'GET' && url.pathname.endsWith('/api/v1/financeiro/contas-pagar')
        && url.searchParams.get('dataInicio') === isoAlvo && url.searchParams.get('dataFim') === isoAlvo;
    }, { timeout: 15_000 });
    await page.getByRole('button', { name: 'Buscar' }).click();
    const lista = await respostaLista;
    expect(lista.status()).toBe(200);
    await expect(page.getByRole('row').filter({ hasText: descricoes[1] })).toBeVisible();
    await expect(page.getByRole('row').filter({ hasText: descricoes[0] })).toHaveCount(0);
    await expect(page.getByRole('row').filter({ hasText: descricoes[2] })).toHaveCount(0);
    await expect(page.getByRole('row').filter({ hasText: descricoes[3] })).toHaveCount(0);
  } finally {
    for (const id of ids) {
      const exclusao = await api.delete(`${apiPagar}/${id}`, { headers: cabecalhos(sessao) });
      expect(exclusao.status()).toBe(204);
    }
  }
});

test('os campos de criação e a tabela se reorganizam em celular, tablet e desktop', {
  tag: ['@financeiro', '@contas', '@responsive', '@a11y'],
}, async ({ page }) => {
  await page.goto(rota, { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: 'Nova Conta' }).click();
  const dialogo = page.getByRole('dialog', { name: 'Novo lançamento' });
  await expect(page.getByLabel('Tipo')).toBeVisible();
  await expect(page.getByLabel('Venc. início')).toBeVisible();
  await expect(page.getByLabel('Venc. fim')).toBeVisible();
  await expect(page.getByLabel('Buscar por')).toBeVisible();
  await expect(page.getByLabel('Filtro', { exact: true })).toBeVisible();
  await expect(dialogo.getByLabel('Descrição *')).toBeVisible();
  await expect(dialogo.getByLabel('Data Emissão *')).toBeVisible();
  await expect(dialogo.getByLabel('Vencimento *')).toBeVisible();
  await expect(dialogo.getByLabel('Plano de Contas')).toBeVisible();
  await expect(dialogo.getByLabel('Departamento')).toBeVisible();
  await expect(dialogo.getByLabel('Conta Bancária')).toBeVisible();
  await expect(dialogo.getByLabel('Forma Pagamento')).toBeVisible();
  await expect(dialogo.getByLabel('Observações')).toBeVisible();
  await page.keyboard.press('Tab');
  expect(await dialogo.evaluate(element => element.contains(document.activeElement))).toBe(true);

  for (const width of [320, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    const semOverflowGlobal = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
    expect(semOverflowGlobal, `a rota não deve transbordar em ${width}px`).toBe(true);
  }
  await page.keyboard.press('Escape');
  await expect(dialogo).toBeHidden();
});
