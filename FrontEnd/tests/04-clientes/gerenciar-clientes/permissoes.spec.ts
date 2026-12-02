import { randomBytes } from 'node:crypto';
import { expect, test, type APIRequestContext, type Browser, type BrowserContext, type Page } from '../../../playwright/fixtures';
import { request as playwrightRequest } from '@playwright/test';

const PERMISSOES = {
  visualizarClientes: 10053,
  adicionarClientes: 10054,
  editarClientes: 10042,
  excluirClientes: 10046,
  relatoriosClientes: 10041,
  excluirVeiculo: 10043,
  visualizarVeiculo: 10044,
  criarVeiculo: 10045,
  editarVeiculo: 10051,
  adicionarCategoria: 10552,
  editarCategoria: 10553,
  excluirCategoria: 10554,
  visualizarCategoria: 10555,
} as const;

type GrupoQa = {
  id: number;
  nome: string;
  descricao: string;
  versao: number;
};

type UsuarioQa = {
  id: number;
  nomeCompleto: string;
  login: string;
  email: string;
  ativo: boolean;
  bloqueado: boolean;
  grupoId: number;
  versao: number;
};

type SessaoQa = {
  context: BrowserContext;
  page: Page;
  api: APIRequestContext;
};

function cpfValido(seed: string): string {
  const numericSeed = Number.parseInt(seed, 16) % 1_000_000_000;
  const base = String(numericSeed === 0 ? 783_456_129 : numericSeed).padStart(9, '0');
  const digito = (prefixo: string, pesoInicial: number) => {
    const soma = [...prefixo].reduce((total, numero, indice) => total + Number(numero) * (pesoInicial - indice), 0);
    const resto = soma % 11;
    return resto < 2 ? '0' : String(11 - resto);
  };
  return `${base}${digito(base, 10)}${digito(`${base}${digito(base, 10)}`, 11)}`;
}

function clienteQa(nomeCompleto: string, cpf: string) {
  return {
    tipoCliente: 'PESSOA_FISICA',
    nomeCompleto,
    cpf,
    status: 'ATIVO',
    origemCliente: 'INDICACAO',
  };
}

async function tokenDaPagina(page: Page): Promise<string> {
  await page.waitForFunction(() => {
    const token = JSON.parse(localStorage.getItem('ng-matero-token') ?? 'null');
    return typeof token?.access_token === 'string' && token.access_token.length > 20;
  }, undefined, { timeout: 30_000 });
  return page.evaluate(() => JSON.parse(localStorage.getItem('ng-matero-token') ?? 'null').access_token as string);
}

async function apiComToken(apiUrl: string, token: string): Promise<APIRequestContext> {
  return playwrightRequest.newContext({
    baseURL: `${apiUrl.replace(/\/$/, '')}/`,
    extraHTTPHeaders: token ? { Authorization: `Bearer ${token}` } : {},
  });
}

function payload<T>(body: any): T {
  return (body?.data ?? body) as T;
}

async function autenticarUsuario(
  browser: Browser,
  baseUrl: string,
  apiUrl: string,
  email: string,
  senha: string,
): Promise<{ session: SessaoQa; loginStatus: number }> {
  const context = await browser.newContext({ baseURL: baseUrl, locale: 'pt-BR' });
  const page = await context.newPage();
  await page.goto('/auth/login', { waitUntil: 'domcontentloaded' });
  await page.locator('#email').fill(email);
  await page.locator('#password').fill(senha);
  const loginResponsePromise = page.waitForResponse(response =>
    response.request().method() === 'POST' && new URL(response.url()).pathname.endsWith('/api/auth/login'));
  await page.getByRole('button', { name: /acessar/i }).click();
  const loginResponse = await loginResponsePromise;
  if (loginResponse.status() === 200) {
    await page.waitForURL(url => !url.pathname.includes('/auth/login'), { timeout: 30_000 });
    const token = await tokenDaPagina(page);
    return { session: { context, page, api: await apiComToken(apiUrl, token) }, loginStatus: 200 };
  }
  return { session: { context, page, api: await apiComToken(apiUrl, '') }, loginStatus: loginResponse.status() };
}

test('perfis de clientes aplicam permissões na interface e na API com usuário real', {
  tag: ['@permissions', '@write', '@clientes', '@security', '@multiempresa'],
}, async ({ page, browser, apiURL, ambiente }, testInfo) => {
  test.skip(ambiente !== 'dev', 'Provisionamento de perfis sintéticos permitido somente no DEV isolado.');

  const baseUrl = String(testInfo.project.use.baseURL ?? process.env.E2E_BASE_URL ?? 'http://127.0.0.1:4200');
  const runId = randomBytes(4).toString('hex');
  const suffix = runId.toUpperCase();
  const groupName = `QA Clientes ${suffix}`;
  const userEmail = `qa.clientes.${runId}@neritech.test`;
  const userLogin = `qa-cli-${runId}`;
  const userPassword = `${randomBytes(18).toString('hex')}Qa1!`;
  const clienteBaseName = `QA Perfil Clientes ${suffix}`;
  const cpfBase = cpfValido(runId);
  const clienteBase = clienteQa(clienteBaseName, cpfBase);
  const clienteCriadoPerfil = clienteQa(`${clienteBaseName} Parcial`, cpfValido(`${runId}1`));

  const sessoes: SessaoQa[] = [];
  const clientesCriados: number[] = [];
  const veiculosCriados: number[] = [];
  const categoriasCriadas: number[] = [];
  const cleanupErrors: string[] = [];
  let adminApi: APIRequestContext | undefined;
  let grupo: GrupoQa | undefined;
  let usuario: UsuarioQa | undefined;
  let grupoAdminId: number | undefined;

  try {
    const consultaAdmin = page.waitForResponse(response =>
      response.request().method() === 'GET' && new URL(response.url()).pathname.endsWith('/api/v1/clientes'));
    await page.goto('/cliente/listar', { waitUntil: 'commit' });
    expect((await consultaAdmin).status(), 'a sessão QA inicial deve ser real e autorizada').toBe(200);
    adminApi = await apiComToken(apiURL, await tokenDaPagina(page));

    const gruposResponse = await adminApi.get('v1/grupos-usuarios?page=0&size=100');
    expect(gruposResponse.status()).toBe(200);
    const gruposPayload = payload<any>(await gruposResponse.json());
    const grupoAdmin = (gruposPayload.content ?? []).find((item: any) =>
      String(item.nome ?? '').toUpperCase() === 'ADMINISTRADOR_GERAL' && item.sistema === true);
    expect(grupoAdmin, 'o tenant DEV de QA deve manter o grupo administrativo original').toBeTruthy();
    grupoAdminId = Number(grupoAdmin.id);

    const grupoResponse = await adminApi.post('v1/grupos-usuarios', {
      data: { nome: groupName, descricao: 'Grupo sintético temporário de homologação de clientes', ativo: true,
        permissaoIds: [PERMISSOES.visualizarClientes] },
    });
    expect(grupoResponse.status(), 'o administrador QA pode criar o grupo sintético pelo endpoint real').toBe(201);
    grupo = payload<GrupoQa>(await grupoResponse.json());
    expect(Number.isSafeInteger(grupo.id) && grupo.id > 0).toBe(true);

    const usuarioResponse = await adminApi.post('usuarios', {
      data: {
        nomeCompleto: `QA Permissões Clientes ${suffix}`,
        login: userLogin,
        email: userEmail,
        senha: userPassword,
        ativo: true,
        bloqueado: false,
        grupoId: grupo.id,
      },
    });
    expect(usuarioResponse.status(), 'o administrador QA pode provisionar o perfil pelo endpoint real').toBe(200);
    usuario = payload<UsuarioQa>(await usuarioResponse.json());
    expect(Number.isSafeInteger(usuario.id) && usuario.id > 0).toBe(true);

    const clienteAdminResponse = await adminApi.post('v1/clientes', { data: clienteBase });
    expect(clienteAdminResponse.status()).toBe(201);
    const clienteAdmin = payload<any>(await clienteAdminResponse.json());
    const clienteAdminId = Number(clienteAdmin.id);
    expect(Number.isSafeInteger(clienteAdminId) && clienteAdminId > 0).toBe(true);
    clientesCriados.push(clienteAdminId);
    const placaVeiculoPerfil = `QAR1${suffix.slice(0, 1)}23`;
    const vehicleFixture = await adminApi.post('v1/veiculos', {
      data: {
        clienteId: clienteAdminId,
        placa: placaVeiculoPerfil,
        status: 'ATIVO',
        dadosManuais: { marca: 'QA', modelo: `Veículo de perfil ${suffix}` },
      },
    });
    expect(vehicleFixture.status(), 'o admin QA cria a fixture vinculada ao cliente').toBe(201);
    const vehicleFixturePayload = payload<any>(await vehicleFixture.json());
    const vehicleFixtureId = Number(vehicleFixturePayload.id);
    expect(Number.isSafeInteger(vehicleFixtureId) && vehicleFixtureId > 0).toBe(true);
    veiculosCriados.push(vehicleFixtureId);

    const readonlyLogin = await autenticarUsuario(browser, baseUrl, apiURL, userEmail, userPassword);
    sessoes.push(readonlyLogin.session);
    expect(readonlyLogin.loginStatus, 'o usuário somente leitura autentica no formulário real').toBe(200);
    const readonlyListResponsePromise = readonlyLogin.session.page.waitForResponse(response =>
      response.request().method() === 'GET' && new URL(response.url()).pathname.endsWith('/api/v1/clientes'));
    await readonlyLogin.session.page.goto('/cliente/listar', { waitUntil: 'commit' });
    const readonlyListResponse = await readonlyListResponsePromise;
    expect(readonlyListResponse.status()).toBe(200);
    const readonlyList = payload<any>(await readonlyListResponse.json());
    const readonlyRows = readonlyList?.content ?? readonlyList?.data?.content ?? [];
    expect(readonlyRows.some((row: any) => Number(row.id ?? row.uuid) === clienteAdminId || row.nomeCompleto === clienteBaseName),
      'a carteira deve mostrar o cliente persistido no mesmo tenant').toBe(true);
    await expect(readonlyLogin.session.page.getByRole('heading', { level: 1, name: /Gerenciar clientes/i })).toBeVisible();
    await expect(readonlyLogin.session.page.getByRole('button', { name: /novo cliente/i })).toHaveCount(0);
    await expect(readonlyLogin.session.page.locator('.nt-clients-csv-import')).toHaveCount(0);
    await expect(readonlyLogin.session.page.locator('.nt-ref-category-picker')).toHaveCount(0);
    const readonlyClient = await readonlyLogin.session.api.get(`v1/clientes/${clienteAdminId}`);
    expect(readonlyClient.status()).toBe(200);
    expect(payload<any>(await readonlyClient.json()).nomeCompleto).toBe(clienteBaseName);
    expect((await readonlyLogin.session.api.get('v1/itens-configuracao?grupo=CLIENTE_CATEGORIA')).status(),
      'ler clientes não concede leitura das categorias').toBe(403);
    expect((await readonlyLogin.session.api.post('v1/itens-configuracao', {
      data: { grupo: 'CLIENTE_CATEGORIA', descricao: `Categoria negada ${suffix}`, cor: '#12B886' },
    })).status(), 'ler clientes não concede criação de categorias').toBe(403);
    expect((await readonlyLogin.session.api.get(`v1/clientes/${clienteAdminId}/documentos`)).status(),
      'a permissão de leitura de clientes autoriza consultar os anexos').toBe(200);
    expect((await readonlyLogin.session.api.post(`v1/clientes/${clienteAdminId}/documentos/upload?tipoDocumento=OUTROS`, {
      multipart: { file: { name: 'qa-sem-permissao.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4\nQA permission fixture') } },
    })).status(), 'a permissão de leitura não autoriza enviar anexos').toBe(403);
    expect((await readonlyLogin.session.api.delete(`v1/clientes/${clienteAdminId}/documentos/999999999`)).status(),
      'a permissão de leitura não autoriza excluir anexos').toBe(403);

    await readonlyLogin.session.page.goto(`/cliente/editar/${clienteAdminId}`, { waitUntil: 'commit' });
    await expect(readonlyLogin.session.page.getByText(/pode consultar este cliente, mas não possui permissão/i)).toBeVisible();
    await expect(readonlyLogin.session.page.locator('button.nt-client-form-save').first()).toBeDisabled();
    await expect(readonlyLogin.session.page.locator('button.nt-client-record-remove')).toHaveCount(0);
    await expect(readonlyLogin.session.page.locator('button.nt-client-record-attachments')).toBeDisabled();
    await readonlyLogin.session.page.screenshot({ path: testInfo.outputPath('perfil-clientes-somente-leitura.png'), fullPage: true });

    const deniedCreate = await readonlyLogin.session.api.post('v1/clientes', { data: clienteCriadoPerfil });
    expect(deniedCreate.status(), 'a permissão de leitura não libera criação no backend').toBe(403);
    const deniedUpdate = await readonlyLogin.session.api.put(`v1/clientes/${clienteAdminId}`, {
      data: { ...clienteBase, nomeCompleto: `${clienteBaseName} Não alterado` },
    });
    expect(deniedUpdate.status(), 'a permissão de leitura não libera edição no backend').toBe(403);
    const deniedDelete = await readonlyLogin.session.api.delete(`v1/clientes/${clienteAdminId}`);
    expect(deniedDelete.status(), 'a permissão de leitura não libera exclusão no backend').toBe(403);
    const deniedVehicleRead = await readonlyLogin.session.api.get(
      `v1/veiculos/pagina?clienteId=${clienteAdminId}&page=0&size=10`,
    );
    expect(deniedVehicleRead.status(), 'a permissão de leitura de clientes não libera leitura de veículos').toBe(403);
    expect((await readonlyLogin.session.api.get(`v1/veiculos/${vehicleFixtureId}`)).status())
      .toBe(403);
    for (const rota of ['v1/historicos-veiculos', `v1/historicos-veiculos/${vehicleFixtureId}`,
      `v1/historicos-veiculos/${vehicleFixtureId}/ordens`, `v1/historicos-veiculos/relatorio?veiculoId=${vehicleFixtureId}`]) {
      expect((await readonlyLogin.session.api.get(rota)).status(), `sem permissão de veículo: ${rota}`).toBe(403);
    }
    await readonlyLogin.session.page.goto('/cliente/historico-veiculos', { waitUntil: 'domcontentloaded' });
    await expect(readonlyLogin.session.page).toHaveURL(/\/403$/);
    expect((await readonlyLogin.session.api.put(`v1/veiculos/${vehicleFixtureId}`, {
      data: {
        clienteId: clienteAdminId, placa: placaVeiculoPerfil, status: 'ATIVO',
        dadosManuais: { marca: 'QA', modelo: `Veículo de perfil ${suffix}` },
      },
    })).status(), 'a permissão de leitura de clientes não libera edição de veículos').toBe(403);
    expect((await readonlyLogin.session.api.delete(`v1/veiculos/${vehicleFixtureId}`)).status(),
      'a permissão de leitura de clientes não libera exclusão de veículos').toBe(403);
    const deniedVehicleCreate = await readonlyLogin.session.api.post('v1/veiculos', {
      data: { clienteId: clienteAdminId, placa: `QAR1${suffix.slice(0, 1)}23`, status: 'ATIVO' },
    });
    expect(deniedVehicleCreate.status(), 'a permissão de leitura não libera criação de veículos').toBe(403);
    await readonlyLogin.session.page.goto('/veiculo', { waitUntil: 'domcontentloaded' });
    await expect(readonlyLogin.session.page).toHaveURL(/\/403$/);

    await readonlyLogin.session.context.close();
    await readonlyLogin.session.api.dispose();

    const vehicleViewOnlyGroup = await adminApi.put(`v1/grupos-usuarios/${grupo.id}`, {
      data: { nome: groupName, descricao: 'Grupo sintético temporário de homologação de clientes', ativo: true,
        permissaoIds: [PERMISSOES.visualizarClientes, PERMISSOES.visualizarVeiculo], versao: grupo.versao },
    });
    expect(vehicleViewOnlyGroup.status(), 'o grupo de leitura de veículos deve ser atualizado').toBe(200);
    grupo = payload<GrupoQa>(await vehicleViewOnlyGroup.json());
    const vehicleViewLogin = await autenticarUsuario(browser, baseUrl, apiURL, userEmail, userPassword);
    sessoes.push(vehicleViewLogin.session);
    expect(vehicleViewLogin.loginStatus, 'o perfil com visualização específica de veículo autentica').toBe(200);
    const vehiclePageResponse = vehicleViewLogin.session.page.waitForResponse(response =>
      response.request().method() === 'GET' && new URL(response.url()).pathname.endsWith('/api/v1/veiculos/pagina'));
    await vehicleViewLogin.session.page.goto('/veiculo', { waitUntil: 'domcontentloaded' });
    expect((await vehiclePageResponse).status(), 'visualização específica permite abrir a listagem').toBe(200);
    await expect(vehicleViewLogin.session.page.getByRole('heading', { level: 1, name: /Gerenciar veículos/i })).toBeVisible();
    await expect(vehicleViewLogin.session.page.getByRole('button', { name: /Novo veículo/ })).toHaveCount(0);
    expect((await vehicleViewLogin.session.api.get(`v1/veiculos/${vehicleFixtureId}`)).status()).toBe(200);
    expect((await vehicleViewLogin.session.api.get(`v1/historicos-veiculos/${vehicleFixtureId}`)).status()).toBe(200);
    expect((await vehicleViewLogin.session.api.get(`v1/historicos-veiculos/${vehicleFixtureId}/ordens`)).status()).toBe(200);
    expect((await vehicleViewLogin.session.api.post('v1/veiculos', {
      data: { clienteId: clienteAdminId, placa: `QAR2${suffix.slice(0, 1)}24`, status: 'ATIVO' },
    })).status(), 'visualizar veículo não libera criação').toBe(403);
    expect((await vehicleViewLogin.session.api.put(`v1/veiculos/${vehicleFixtureId}`, {
      data: { clienteId: clienteAdminId, placa: placaVeiculoPerfil, status: 'ATIVO', observacoes: 'sem autorização' },
    })).status(), 'visualizar veículo não libera edição').toBe(403);
    expect((await vehicleViewLogin.session.api.delete(`v1/veiculos/${vehicleFixtureId}`)).status(),
      'visualizar veículo não libera exclusão').toBe(403);
    await vehicleViewLogin.session.page.goto('/cliente/historico-veiculos', { waitUntil: 'domcontentloaded' });
    await expect(vehicleViewLogin.session.page.getByRole('heading', { level: 1, name: /Histórico de veículos/i })).toBeVisible();
    await vehicleViewLogin.session.context.close();
    await vehicleViewLogin.session.api.dispose();

    await adminApi.put(`v1/grupos-usuarios/${grupo.id}`, {
      data: { nome: groupName, descricao: 'Grupo sintético temporário de homologação de clientes', ativo: true,
        permissaoIds: [
          PERMISSOES.visualizarClientes, PERMISSOES.adicionarClientes,
          PERMISSOES.visualizarVeiculo, PERMISSOES.criarVeiculo,
          PERMISSOES.editarVeiculo, PERMISSOES.excluirVeiculo,
          PERMISSOES.visualizarCategoria, PERMISSOES.adicionarCategoria,
        ], versao: grupo.versao },
    }).then(async response => {
      expect(response.status()).toBe(200);
      grupo = payload<GrupoQa>(await response.json());
    });

    const createLogin = await autenticarUsuario(browser, baseUrl, apiURL, userEmail, userPassword);
    sessoes.push(createLogin.session);
    expect(createLogin.loginStatus).toBe(200);
    await createLogin.session.page.addInitScript(() => {
      localStorage.setItem('neritech-clients-column-order', JSON.stringify(['cliente', 'cpf', 'categoria', 'tipo', 'criacao', 'veiculos']));
    });
    const createListPromise = createLogin.session.page.waitForResponse(response =>
      response.request().method() === 'GET' && new URL(response.url()).pathname.endsWith('/api/v1/clientes'));
    await createLogin.session.page.goto('/cliente/listar', { waitUntil: 'commit' });
    expect((await createListPromise).status()).toBe(200);
    await expect(createLogin.session.page.getByRole('button', { name: /novo cliente/i })).toBeVisible();
    await expect(createLogin.session.page.locator('.nt-clients-csv-import')).toBeVisible();
    const buscarClienteCategoria = createLogin.session.page.waitForResponse(response => {
      const url = new URL(response.url());
      return response.request().method() === 'GET' && url.pathname.endsWith('/api/v1/clientes')
        && url.searchParams.get('busca') === clienteBaseName;
    });
    await createLogin.session.page.getByRole('searchbox', { name: 'Pesquisar clientes', exact: true }).fill(clienteBaseName);
    expect((await buscarClienteCategoria).status()).toBe(200);
    const linhaClienteCategoria = createLogin.session.page.getByRole('row').filter({
      has: createLogin.session.page.getByRole('button', { name: clienteBaseName, exact: true }),
    });
    await expect(linhaClienteCategoria).toBeVisible();
    await expect(linhaClienteCategoria.locator('.nt-ref-category-picker')).toBeVisible();
    const carregarCategorias = createLogin.session.page.waitForResponse(response =>
      response.request().method() === 'GET' && new URL(response.url()).pathname.endsWith('/api/v1/itens-configuracao')
        && new URL(response.url()).searchParams.get('grupo') === 'CLIENTE_CATEGORIA');
    await linhaClienteCategoria.locator('.nt-ref-category-picker').click();
    expect((await carregarCategorias).status(), 'visualizar categoria permite abrir o seletor').toBe(200);
    await expect(createLogin.session.page.locator('.nt-ref-category-popover').getByRole('button', { name: /Nova categoria/i })).toBeVisible();
    const categoriaNome = `Categoria Perfil ${suffix}`;
    await createLogin.session.page.locator('.nt-ref-category-popover').getByRole('button', { name: /Nova categoria/i }).click();
    const modalCategoria = createLogin.session.page.getByRole('dialog', { name: 'Criação da categoria', exact: true });
    await modalCategoria.getByLabel('Descrição da categoria').fill(categoriaNome);
    const respostaCriacaoCategoriaPromise = createLogin.session.page.waitForResponse(response =>
      response.request().method() === 'POST' && new URL(response.url()).pathname.endsWith('/api/v1/itens-configuracao'));
    await modalCategoria.getByRole('button', { name: 'Salvar', exact: true }).click();
    const respostaCriacaoCategoria = await respostaCriacaoCategoriaPromise;
    expect(respostaCriacaoCategoria.status(), 'permissão específica permite criar categoria pela interface').toBe(201);
    const categoriaCriada = payload<any>(await respostaCriacaoCategoria.json());
    const categoriaId = Number(categoriaCriada.id);
    expect(Number.isSafeInteger(categoriaId) && categoriaId > 0).toBe(true);
    categoriasCriadas.push(categoriaId);
    const listaCategoriasCriacao = await createLogin.session.api.get('v1/itens-configuracao?grupo=CLIENTE_CATEGORIA');
    expect(listaCategoriasCriacao.status()).toBe(200);
    expect(payload<any[]>(await listaCategoriasCriacao.json()).some(item => Number(item.id) === categoriaId)).toBe(true);
    expect((await createLogin.session.api.put(`v1/itens-configuracao/${categoriaId}`, {
      data: { grupo: 'CLIENTE_CATEGORIA', descricao: `${categoriaNome} alterada`, cor: '#12B886' },
    })).status(), 'criar categoria não concede edição').toBe(403);
    expect((await createLogin.session.api.delete(`v1/itens-configuracao/${categoriaId}?grupo=CLIENTE_CATEGORIA`)).status(),
      'criar categoria não concede exclusão').toBe(403);
    expect((await createLogin.session.api.patch(`v1/clientes/${clienteAdminId}/categoria`, {
      data: { categoria: categoriaNome },
    })).status(), 'criar categoria sem editar cliente não permite atribuí-la').toBe(403);
    const abrirVeiculos = createLogin.session.page.locator('.nt-clients-vehicles').first();
    await expect(abrirVeiculos, 'o perfil com permissão de veículos deve receber a ação na carteira').toBeVisible();
    const paginaVeiculos = createLogin.session.page.waitForResponse(response =>
      response.request().method() === 'GET' && new URL(response.url()).pathname.endsWith('/api/v1/veiculos/pagina'));
    await abrirVeiculos.click();
    expect((await paginaVeiculos).status(), 'a rota e a API permitem consultar veículos sem GERAL_USUARIO').toBe(200);
    await expect(createLogin.session.page).toHaveURL(/\/veiculo\?/);
    const historicoPermitido = await createLogin.session.api.get(`v1/historicos-veiculos/${vehicleFixtureId}`);
    expect(historicoPermitido.status()).toBe(200);
    expect(payload<any>(await historicoPermitido.json())).toMatchObject({ id: vehicleFixtureId, clienteId: clienteAdminId });
    expect((await createLogin.session.api.get(`v1/historicos-veiculos/${vehicleFixtureId}/ordens`)).status()).toBe(200);
    await createLogin.session.page.goto('/cliente/historico-veiculos', { waitUntil: 'domcontentloaded' });
    await expect(createLogin.session.page.getByRole('heading', { level: 1, name: /Histórico de veículos/i })).toBeVisible();
    await createLogin.session.page.goto('/cliente/listar', { waitUntil: 'domcontentloaded' });
    const createdByPartial = await createLogin.session.api.post('v1/clientes', { data: clienteCriadoPerfil });
    expect(createdByPartial.status(), 'visualizar + adicionar autoriza a criação no backend').toBe(201);
    const createdByPartialPayload = payload<any>(await createdByPartial.json());
    const createdByPartialId = Number(createdByPartialPayload.id);
    expect(Number.isSafeInteger(createdByPartialId) && createdByPartialId > 0).toBe(true);
    clientesCriados.push(createdByPartialId);
    const placaVeiculo = `Q${String.fromCharCode(65 + Number.parseInt(runId[0], 16))}${String.fromCharCode(65 + Number.parseInt(runId[1], 16))}${Number.parseInt(runId[2], 16) % 10}A${String(Number.parseInt(runId.slice(3, 7), 16) % 100).padStart(2, '0')}`;
    const createdVehicle = await createLogin.session.api.post('v1/veiculos', {
      data: {
        clienteId: clienteAdminId,
        placa: placaVeiculo,
        status: 'ATIVO',
        dadosManuais: { marca: 'QA', modelo: `Veículo de permissão ${suffix}` },
      },
    });
    expect(createdVehicle.status(), 'a permissão específica autoriza a criação de veículo').toBe(201);
    const createdVehiclePayload = payload<any>(await createdVehicle.json());
    const createdVehicleId = Number(createdVehiclePayload.id);
    expect(Number.isSafeInteger(createdVehicleId) && createdVehicleId > 0).toBe(true);
    veiculosCriados.push(createdVehicleId);
    const readVehicle = await createLogin.session.api.get(`v1/veiculos/${createdVehicleId}`);
    expect(readVehicle.status(), 'visualizar veículo autoriza consulta individual sem acesso geral').toBe(200);
    expect(payload<any>(await readVehicle.json())).toMatchObject({ id: createdVehicleId, placa: placaVeiculo });
    const updateVehicle = await createLogin.session.api.put(`v1/veiculos/${createdVehicleId}`, {
      data: {
        clienteId: clienteAdminId,
        placa: placaVeiculo,
        status: 'ATIVO',
        observacoes: 'Atualizado pelo perfil sintético de QA.',
        dadosManuais: { marca: 'QA', modelo: `Veículo de permissão ${suffix}` },
      },
    });
    expect(updateVehicle.status(), 'a permissão específica autoriza edição de veículo').toBe(200);
    expect(payload<any>(await (await createLogin.session.api.get(`v1/veiculos/${createdVehicleId}`)).json()).observacoes)
      .toBe('Atualizado pelo perfil sintético de QA.');
    const deleteVehicle = await createLogin.session.api.delete(`v1/veiculos/${createdVehicleId}`);
    expect(deleteVehicle.status(), 'a permissão específica autoriza exclusão de veículo').toBe(204);
    veiculosCriados.splice(veiculosCriados.indexOf(createdVehicleId), 1);
    expect((await createLogin.session.api.get(`v1/veiculos/${createdVehicleId}`)).status()).toBe(404);
    const deleteVehicleFixture = await adminApi.delete(`v1/veiculos/${vehicleFixtureId}`);
    expect(deleteVehicleFixture.status(), 'o fixture administrativo é removido após concluir a verificação de permissões de veículo').toBe(204);
    veiculosCriados.splice(veiculosCriados.indexOf(vehicleFixtureId), 1);
    const deniedPartialUpdate = await createLogin.session.api.put(`v1/clientes/${createdByPartialId}`, {
      data: { ...clienteCriadoPerfil, nomeCompleto: `${clienteCriadoPerfil.nomeCompleto} Não alterado` },
    });
    expect(deniedPartialUpdate.status(), 'visualizar + adicionar não libera edição').toBe(403);
    const deniedPartialDelete = await createLogin.session.api.delete(`v1/clientes/${createdByPartialId}`);
    expect(deniedPartialDelete.status(), 'visualizar + adicionar não libera exclusão').toBe(403);

    await createLogin.session.context.close();
    await createLogin.session.api.dispose();
    const updateGroup = await adminApi.put(`v1/grupos-usuarios/${grupo.id}`, {
      data: { nome: groupName, descricao: 'Grupo sintético temporário de homologação de clientes', ativo: true,
        permissaoIds: [PERMISSOES.visualizarClientes, PERMISSOES.editarClientes,
          PERMISSOES.visualizarCategoria, PERMISSOES.editarCategoria], versao: grupo.versao },
    });
    expect(updateGroup.status()).toBe(200);
    grupo = payload<GrupoQa>(await updateGroup.json());

    const editLogin = await autenticarUsuario(browser, baseUrl, apiURL, userEmail, userPassword);
    sessoes.push(editLogin.session);
    expect(editLogin.loginStatus).toBe(200);
    const editListPromise = editLogin.session.page.waitForResponse(response =>
      response.request().method() === 'GET' && new URL(response.url()).pathname.endsWith('/api/v1/clientes'));
    await editLogin.session.page.goto('/cliente/listar', { waitUntil: 'commit' });
    expect((await editListPromise).status()).toBe(200);
    await expect(editLogin.session.page.getByRole('button', { name: /novo cliente/i })).toHaveCount(0);
    await editLogin.session.page.goto(`/cliente/editar/${clienteAdminId}`, { waitUntil: 'commit' });
    await expect(editLogin.session.page.locator('button.nt-client-form-save').first()).toBeEnabled();
    await expect(editLogin.session.page.locator('button.nt-client-record-remove')).toHaveCount(0);
    const allowedEdit = await editLogin.session.api.put(`v1/clientes/${clienteAdminId}`, {
      data: { ...clienteBase, nomeCompleto: `${clienteBaseName} Editado` },
    });
    expect(allowedEdit.status(), 'visualizar + editar autoriza a atualização no backend').toBe(200);
    expect(payload<any>(await (await editLogin.session.api.get(`v1/clientes/${clienteAdminId}`)).json()).nomeCompleto)
      .toBe(`${clienteBaseName} Editado`);
    const deniedEditDelete = await editLogin.session.api.delete(`v1/clientes/${clienteAdminId}`);
    expect(deniedEditDelete.status(), 'visualizar + editar não libera exclusão').toBe(403);
    const categoriasVisiveisEditor = await editLogin.session.api.get('v1/itens-configuracao?grupo=CLIENTE_CATEGORIA');
    expect(categoriasVisiveisEditor.status()).toBe(200);
    const categoriaEditada = `${categoriaNome} editada`;
    const editarCategoria = await editLogin.session.api.put(`v1/itens-configuracao/${categoriaId}`, {
      data: { grupo: 'CLIENTE_CATEGORIA', descricao: categoriaEditada, cor: '#2585DA' },
    });
    expect(editarCategoria.status(), 'permissão específica permite editar categoria').toBe(200);
    expect(payload<any>(await editarCategoria.json())).toMatchObject({ id: categoriaId, descricao: categoriaEditada, cor: '#2585DA' });
    expect((await editLogin.session.api.delete(`v1/itens-configuracao/${categoriaId}?grupo=CLIENTE_CATEGORIA`)).status(),
      'editar categoria não concede exclusão').toBe(403);
    const atribuirCategoria = await editLogin.session.api.patch(`v1/clientes/${clienteAdminId}/categoria`, {
      data: { categoria: categoriaEditada },
    });
    expect(atribuirCategoria.status(), 'edição do cliente permite atribuir categoria').toBe(200);
    expect(payload<any>(await (await editLogin.session.api.get(`v1/clientes/${clienteAdminId}`)).json()).categoria)
      .toBe(categoriaEditada);
    const removerAtribuicao = await editLogin.session.api.patch(`v1/clientes/${clienteAdminId}/categoria`, {
      data: { categoria: null },
    });
    expect(removerAtribuicao.status()).toBe(200);

    await editLogin.session.context.close();
    await editLogin.session.api.dispose();
    const deletePermissionUpdate = await adminApi.put(`v1/grupos-usuarios/${grupo.id}`, {
      data: { nome: groupName, descricao: 'Grupo sintético temporário de homologação de clientes', ativo: true,
        permissaoIds: [PERMISSOES.visualizarClientes, PERMISSOES.excluirClientes,
          PERMISSOES.excluirCategoria], versao: grupo.versao },
    });
    expect(deletePermissionUpdate.status()).toBe(200);
    grupo = payload<GrupoQa>(await deletePermissionUpdate.json());

    const deleteLogin = await autenticarUsuario(browser, baseUrl, apiURL, userEmail, userPassword);
    sessoes.push(deleteLogin.session);
    expect(deleteLogin.loginStatus).toBe(200);
    await deleteLogin.session.page.goto(`/cliente/editar/${clienteAdminId}`, { waitUntil: 'commit' });
    await expect(deleteLogin.session.page.locator('button.nt-client-form-save').first()).toBeDisabled();
    await expect(deleteLogin.session.page.locator('button.nt-client-record-remove')).toBeVisible();
    const deniedDeleteCreate = await deleteLogin.session.api.post('v1/clientes', { data: clienteCriadoPerfil });
    expect(deniedDeleteCreate.status(), 'visualizar + excluir não libera criação').toBe(403);
    const deletedByPartial = await deleteLogin.session.api.delete(`v1/clientes/${clienteAdminId}`);
    expect(deletedByPartial.status(), 'visualizar + excluir autoriza a exclusão no backend').toBe(204);
    const absentAfterDelete = await adminApi.get(`v1/clientes/${clienteAdminId}`);
    expect(absentAfterDelete.status()).toBe(404);
    const categoriaExcluida = await deleteLogin.session.api.delete(`v1/itens-configuracao/${categoriaId}?grupo=CLIENTE_CATEGORIA`);
    expect(categoriaExcluida.status(), 'permissão específica permite excluir categoria').toBe(204);
    categoriasCriadas.splice(categoriasCriadas.indexOf(categoriaId), 1);
    expect((await deleteLogin.session.api.get('v1/itens-configuracao?grupo=CLIENTE_CATEGORIA')).status(),
      'excluir categoria não concede consulta da lista').toBe(403);

    await deleteLogin.session.context.close();
    await deleteLogin.session.api.dispose();
    const noPermissionUpdate = await adminApi.put(`v1/grupos-usuarios/${grupo.id}`, {
      data: { nome: groupName, descricao: 'Grupo sintético temporário de homologação de clientes', ativo: true,
        permissaoIds: [PERMISSOES.relatoriosClientes], versao: grupo.versao },
    });
    expect(noPermissionUpdate.status()).toBe(200);
    grupo = payload<GrupoQa>(await noPermissionUpdate.json());

    const noPermissionLogin = await autenticarUsuario(browser, baseUrl, apiURL, userEmail, userPassword);
    sessoes.push(noPermissionLogin.session);
    expect(noPermissionLogin.loginStatus).toBe(200);
    const deniedListPromise = noPermissionLogin.session.page.waitForResponse(response =>
      response.request().method() === 'GET' && new URL(response.url()).pathname.endsWith('/api/v1/clientes'));
    await noPermissionLogin.session.page.goto('/cliente/listar', { waitUntil: 'commit' });
    expect((await deniedListPromise).status(), 'permissão de relatórios não libera leitura da carteira').toBe(403);
    await expect(noPermissionLogin.session.page.locator('section.nt-clients-error[role="alert"]')).toBeVisible();
    await expect(noPermissionLogin.session.page.getByRole('button', { name: /novo cliente/i })).toHaveCount(0);
    await noPermissionLogin.session.page.screenshot({ path: testInfo.outputPath('perfil-clientes-sem-permissao.png'), fullPage: true });
    const deniedDetail = await noPermissionLogin.session.api.get(`v1/clientes/${createdByPartialId}`);
    expect(deniedDetail.status()).toBe(403);

    await noPermissionLogin.session.context.close();
    await noPermissionLogin.session.api.dispose();
    const disableUser = await adminApi.patch(`usuarios/${usuario.id}/situacao`, { data: { ativo: false } });
    expect(disableUser.status()).toBe(200);
    const inactiveLogin = await autenticarUsuario(browser, baseUrl, apiURL, userEmail, userPassword);
    sessoes.push(inactiveLogin.session);
    expect(inactiveLogin.loginStatus, 'conta inativa deve ser recusada pelo login real').not.toBe(200);
    await expect(inactiveLogin.session.page).toHaveURL(/\/auth\/login/);
  } finally {
    for (const session of sessoes) {
      await session.context.close().catch(() => undefined);
      await session.api.dispose().catch(() => undefined);
    }

    if (adminApi && usuario && grupoAdminId !== undefined) {
      const currentUserResponse = await adminApi.get(`usuarios/${usuario.id}`).catch(() => undefined);
      if (currentUserResponse?.ok()) {
        const currentUser = payload<UsuarioQa>(await currentUserResponse.json());
        if (currentUser.ativo) {
          const disableResponse = await adminApi.patch(`usuarios/${usuario.id}/situacao`, { data: { ativo: false } }).catch(() => undefined);
          if (!disableResponse?.ok()) cleanupErrors.push('não foi possível desativar a conta QA temporária');
        }
        const refreshUser = await adminApi.get(`usuarios/${usuario.id}`).catch(() => undefined);
        const inactiveUser = refreshUser?.ok() ? payload<UsuarioQa>(await refreshUser.json()) : currentUser;
        if (inactiveUser.grupoId !== grupoAdminId && inactiveUser.ativo === false) {
          const transfer = await adminApi.put(`usuarios/${usuario.id}`, {
            data: {
              nomeCompleto: inactiveUser.nomeCompleto,
              login: inactiveUser.login,
              email: inactiveUser.email,
              ativo: false,
              bloqueado: false,
              grupoId: grupoAdminId,
              versao: inactiveUser.versao,
            },
          }).catch(() => undefined);
          if (!transfer?.ok()) cleanupErrors.push('não foi possível transferir a conta desativada ao grupo predefinido');
        }
        const deletedUser = await adminApi.delete(`usuarios/${usuario.id}`).catch(() => undefined);
        if (deletedUser && deletedUser.status() !== 204 && deletedUser.status() !== 404) {
          cleanupErrors.push('não foi possível excluir logicamente a conta QA temporária');
        }
      }
    }

    if (adminApi && grupo) {
      const deleteGroup = await adminApi.delete(`v1/grupos-usuarios/${grupo.id}`).catch(() => undefined);
      if (deleteGroup && deleteGroup.status() !== 204 && deleteGroup.status() !== 404) {
        cleanupErrors.push('não foi possível remover o grupo QA temporário');
      }
    }

    if (adminApi) {
      for (const veiculoId of veiculosCriados) {
        const deleteVehicle = await adminApi.delete(`v1/veiculos/${veiculoId}`).catch(() => undefined);
        if (deleteVehicle && deleteVehicle.status() !== 204 && deleteVehicle.status() !== 404) {
          cleanupErrors.push(`não foi possível remover o veículo QA ${veiculoId}`);
        }
      }
      for (const clienteId of clientesCriados) {
        const deleteClient = await adminApi.delete(`v1/clientes/${clienteId}`).catch(() => undefined);
        if (deleteClient && deleteClient.status() !== 204 && deleteClient.status() !== 404) {
          cleanupErrors.push(`não foi possível remover o cliente QA ${clienteId}`);
        }
      }
      for (const categoriaId of categoriasCriadas) {
        const deleteCategory = await adminApi.delete(`v1/itens-configuracao/${categoriaId}?grupo=CLIENTE_CATEGORIA`).catch(() => undefined);
        if (deleteCategory && deleteCategory.status() !== 204 && deleteCategory.status() !== 404) {
          cleanupErrors.push(`não foi possível remover a categoria QA ${categoriaId}`);
        }
      }
      await adminApi.dispose().catch(() => undefined);
    }

    if (cleanupErrors.length) {
      testInfo.annotations.push({ type: 'cleanup', description: cleanupErrors.join('; ') });
      console.error(`Limpeza QA incompleta: ${cleanupErrors.join('; ')}`);
    }
  }
  expect(cleanupErrors, 'as entidades funcionais sintéticas devem ser removidas pela API').toEqual([]);
});
