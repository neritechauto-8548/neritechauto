import { expect, test, type Page } from '../../../playwright/fixtures/index';
import AxeBuilder from '@axe-core/playwright';
import fs from 'node:fs';
import path from 'node:path';

type Linha = { funcionario: string; area: string; horasReais: number; horasPrevistas: number; ordens: number; itens: number };
type Resultado = { empresa: string; periodo: string; custoPorFuncionario: number; linhas: Linha[] };
type Opcoes = { empresaNome: string; funcionarios: Array<{ id: number; nome: string }>; subareas: Array<{ id: number; nome: string }> };

const apiPath = '/v1/relatorios/custo-hora';
const routePath = '/relatorios/custo-hora';
const todosEstados = ['ABERTOS', 'AUTORIZADOS', 'FECHADOS', 'CANCELADOS'];
const todosTipos = ['MANUTENCAO', 'REPARO', 'REVISAO', 'DIAGNOSTICO', 'ORCAMENTO', 'GARANTIA', 'RECALL', 'VENDA_PRODUTO', 'CORTESIA', 'PERDA_TOTAL'];
const funcionarioFormula = '=1+1 QA24 Mecânicos';
const isEndpoint = (url: URL) => url.pathname.replace(/\/$/, '').endsWith(apiPath);

function query(overrides: Record<string, string | string[]> = {}): string {
  const values: Record<string, string | string[]> = {
    dataInicio: '2026-04-01', dataFim: '2026-04-30', dataReferencia: 'AUTORIZACAO',
    custoPorFuncionario: '125.50', situacoes: ['AUTORIZADOS'], tiposOS: todosTipos,
    ...overrides,
  };
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) {
    for (const item of Array.isArray(value) ? value : [value]) params.append(key, item);
  }
  return params.toString();
}

async function body(response: { json(): Promise<any> }): Promise<any> {
  const json = await response.json();
  return json?.data ?? json;
}

async function token(page: Page): Promise<string> {
  return page.evaluate(() => {
    const session = JSON.parse(localStorage.getItem('ng-matero-token') ?? 'null');
    return String(session?.access_token ?? '');
  });
}

async function apiGet(page: Page, apiURL: string, params: string) {
  return page.request.get(`${apiURL.replace(/\/$/, '')}${apiPath}?${params}`, {
    headers: { Authorization: `Bearer ${await token(page)}`, 'X-Tenant-Id': '1' },
  });
}

async function consultar(page: Page): Promise<Resultado> {
  const pending = page.waitForResponse(response => isEndpoint(new URL(response.url()))
    && response.request().method() === 'GET' && !new URL(response.url()).pathname.endsWith('/opcoes'));
  await page.getByRole('button', { name: /Visualizar/ }).click();
  const response = await pending;
  expect(response.status(), response.status() === 200 ? undefined : await response.text()).toBe(200);
  return await body(response) as Resultado;
}

test('Relatório Custo da hora — situações, filtros, CSV seguro, PDF, acessibilidade e tenant', {
  tag: ['@regression', '@relatorios', '@integration', '@security', '@multiempresa'],
}, async ({ page, browser, request, apiURL }) => {
  test.setTimeout(240_000);
  page.setDefaultTimeout(15_000);
  const api = apiURL.replace(/\/$/, '');
  const artifacts = path.resolve(process.cwd(), 'playwright/artifacts');
  fs.mkdirSync(artifacts, { recursive: true });

  const anonymous = await request.get(api + apiPath + '/opcoes');
  expect([401, 403]).toContain(anonymous.status());
  const optionsPending = page.waitForResponse(response => new URL(response.url()).pathname.endsWith(apiPath + '/opcoes'));
  await page.goto(routePath, { waitUntil: 'domcontentloaded' });
  const optionsResponse = await optionsPending;
  expect(optionsResponse.status()).toBe(200);
  const options = await body(optionsResponse) as Opcoes;
  expect(options.empresaNome).toBeTruthy();
  const funcionario = options.funcionarios.find(item => item.nome === funcionarioFormula);
  expect(funcionario).toBeTruthy();

  const datas = await page.evaluate(() => {
    const iso = (data: Date) => `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, '0')}-${String(data.getDate()).padStart(2, '0')}`;
    const hoje = new Date();
    hoje.setHours(0, 0, 0, 0);
    const voltar = (dias: number) => { const data = new Date(hoje); data.setDate(data.getDate() - dias); return iso(data); };
    const primeiroMes = new Date(hoje.getFullYear(), hoje.getMonth(), 1);
    const ultimoMes = new Date(hoje.getFullYear(), hoje.getMonth() + 1, 0);
    return { hoje: iso(hoje), ontem: voltar(1), inicio7: voltar(6), inicio30: voltar(29), inicioMes: iso(primeiroMes), fimMes: iso(ultimoMes) };
  });
  const atalhos: Array<[string, string, string]> = [
    ['Hoje', datas.hoje, datas.hoje], ['Ontem', datas.ontem, datas.ontem],
    ['Últimos 7 dias', datas.inicio7, datas.hoje], ['Últimos 30 dias', datas.inicio30, datas.hoje],
    ['Este mês', datas.inicioMes, datas.fimMes],
  ];
  for (const [atalho, inicio, fim] of atalhos) {
    await page.getByRole('button', { name: atalho, exact: true }).click();
    await expect(page.getByLabel('Data inicial')).toHaveValue(inicio);
    await expect(page.getByLabel('Data final')).toHaveValue(fim);
  }
  await page.getByRole('button', { name: /Filtros avançados/ }).click();
  await expect(page.getByLabel('Filtrar por funcionários')).toBeHidden();
  await page.getByRole('button', { name: /Filtros avançados/ }).click();
  await expect(page.getByLabel('Filtrar por funcionários')).toBeVisible();
  await page.getByRole('button', { name: 'Ontem', exact: true }).click();
  await page.getByRole('radio', { name: 'Entrada' }).check();
  await page.getByLabel(/Custo por funcionário/).fill('87.65');
  await page.getByRole('button', { name: /Fechados/ }).click();
  await page.getByRole('button', { name: /Orçamento$/ }).click();
  await page.getByLabel('Filtrar por funcionários').selectOption({ label: funcionarioFormula });
  await page.getByRole('button', { name: /Resetar filtros/ }).click();
  await expect(page.getByLabel('Data inicial')).toHaveValue(datas.inicioMes);
  await expect(page.getByLabel('Data final')).toHaveValue(datas.hoje);
  await expect(page.getByRole('radio', { name: 'Autorização' })).toBeChecked();
  await expect(page.getByLabel(/Custo por funcionário/)).toHaveValue('');
  await expect(page.getByRole('button', { name: /Autorizados/ })).toHaveClass(/selected/);
  await expect(page.getByRole('button', { name: /Fechados/ })).not.toHaveClass(/selected/);
  await expect(page.getByRole('button', { name: /Orçamento$/ })).toHaveClass(/selected/);
  const funcionariosSelecionados = await page.getByLabel('Filtrar por funcionários')
    .evaluate(element => Array.from((element as HTMLSelectElement).selectedOptions).map(option => option.value));
  expect(funcionariosSelecionados).toEqual([]);

  const adminToken = await token(page);
  const adminHeaders = { Authorization: `Bearer ${adminToken}`, 'X-Tenant-Id': '1' };
  const reportActorPassword = process.env.PLAYWRIGHT_DEV_REPORT_ACTOR_PASSWORD;
  expect(reportActorPassword, 'credencial sintética de ator QA de relatório ausente').toBeTruthy();
  const grupoResponse = await request.get(`${api}/v1/grupos-usuarios?page=0&size=20`, { headers: adminHeaders });
  expect(grupoResponse.status()).toBe(200);
  const grupoPage = await body(grupoResponse) as { content: Array<any> };
  const gruposQa = grupoPage.content ?? [];
  const ensureGroup = async (nome: string, permissaoId: number, permissao: string) => {
    let grupo = gruposQa.find(item => item.nome === nome);
    if (!grupo) {
      const response = await request.post(`${api}/v1/grupos-usuarios`, {
        headers: adminHeaders,
        data: { nome, descricao: `Grupo sintético DEV para validar autorização de Relatórios (${nome}).`, ativo: true, permissaoIds: [permissaoId] },
      });
      expect(response.status(), `criação do grupo QA ${nome}`).toBe(201);
      grupo = await body(response);
      gruposQa.push(grupo);
    }
    expect(grupo.ativo, `grupo QA ${nome} ativo`).toBe(true);
    expect(grupo.sistema, `grupo QA ${nome} não administrativo`).toBe(false);
    expect(grupo.permissoes.map((item: { valor: string }) => item.valor).sort()).toEqual([permissao]);
    return grupo;
  };
  const grupoRelatorios = await ensureGroup('QA REL24 REPORT VIEWER', 10384, 'perm_relatorio_visualizar_relatorios');
  const grupoSemRelatorios = await ensureGroup('QA REL24 NO REPORT', 10040, 'perm_subarea_visualizar_subareas');

  const usuariosResponse = await request.get(`${api}/usuarios`, { headers: adminHeaders });
  expect(usuariosResponse.status()).toBe(200);
  const usuariosQa = await body(usuariosResponse) as Array<any>;
  const ensureUser = async (login: string, email: string, nome: string, grupoId: number, permissao: string) => {
    let usuario = usuariosQa.find(item => item.email.toLowerCase() === email);
    if (!usuario) {
      const response = await request.post(`${api}/usuarios`, {
        headers: adminHeaders,
        data: {
          nomeCompleto: nome, login, email, senha: reportActorPassword, ativo: true, bloqueado: false,
          grupoId, cargo: 'QA', departamento: 'QA',
        },
      });
      expect(response.status(), `criação do usuário QA ${login}`).toBe(200);
      usuario = await body(response);
      usuariosQa.push(usuario);
    }
    expect(usuario.ativo, `usuário QA ${login} ativo`).toBe(true);
    expect(usuario.bloqueado, `usuário QA ${login} desbloqueado`).toBe(false);
    expect(usuario.administrador, `usuário QA ${login} não administrador`).toBe(false);
    expect(usuario.grupoId, `grupo do usuário QA ${login}`).toBe(grupoId);
    expect(usuario.permissions).toContain(permissao);
    if (permissao !== 'perm_relatorio_visualizar_relatorios') {
      expect(usuario.permissions).not.toContain('perm_relatorio_visualizar_relatorios');
    }
    return usuario;
  };
  await ensureUser('qa.rel24.viewer', 'qa.rel24.viewer@neritech.test', 'QA Relatório autorizado', grupoRelatorios.id, 'perm_relatorio_visualizar_relatorios');
  await ensureUser('qa.rel24.noaccess', 'qa.rel24.noaccess@neritech.test', 'QA Relatório sem permissão', grupoSemRelatorios.id, 'perm_subarea_visualizar_subareas');

  const validarAcessoAtor = async (email: string, statusEsperado: number) => {
    const contextoAtor = await browser.newContext({ baseURL: new URL(page.url()).origin });
    try {
      const paginaAtor = await contextoAtor.newPage();
      await paginaAtor.goto('/auth/login', { waitUntil: 'domcontentloaded' });
      await paginaAtor.locator('#email').fill(email);
      await paginaAtor.locator('#password').fill(reportActorPassword!);
      const loginAtor = paginaAtor.waitForResponse(response => response.request().method() === 'POST'
        && new URL(response.url()).pathname.endsWith('/api/auth/login'));
      await paginaAtor.getByRole('button', { name: /acessar/i }).click();
      expect((await loginAtor).status(), `login real de ${email}`).toBe(200);
      await paginaAtor.waitForURL(url => !url.pathname.includes('/auth/login'));
      const tokenAtor = await token(paginaAtor);
      const acesso = await request.get(`${api}${apiPath}/opcoes`, {
        headers: { Authorization: `Bearer ${tokenAtor}`, 'X-Tenant-Id': '1' },
      });
      expect(acesso.status(), `acesso ao relatório de ${email}`).toBe(statusEsperado);
      const logout = await request.post(`${api}/auth/logout`, {
        headers: { Authorization: `Bearer ${tokenAtor}`, 'X-Tenant-Id': '1' },
      });
      expect(logout.status()).toBe(204);
      return acesso.status();
    } finally {
      await contextoAtor.close();
    }
  };
  const atorPermissionadoStatus = await validarAcessoAtor('qa.rel24.viewer@neritech.test', 200);
  const atorSemPermissaoStatus = await validarAcessoAtor('qa.rel24.noaccess@neritech.test', 403);

  await expect(page.getByRole('heading', { name: 'Custo da hora', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: /Exportar CSV/ })).toBeDisabled();
  await expect(page.getByRole('button', { name: /Baixar PDF/ })).toBeDisabled();
  await expect(page.getByLabel('Subáreas')).toBeDisabled();

  const axeInicial = await new AxeBuilder({ page }).include('.ch-page').analyze();
  expect(axeInicial.violations, JSON.stringify(axeInicial.violations, null, 2)).toEqual([]);

  await page.getByLabel('Data inicial').fill('2026-04-01');
  await page.getByLabel('Data final').fill('2026-04-30');
  await page.getByLabel(/Custo por funcionário/).fill('125.50');
  const autorizada = await consultar(page);
  expect(autorizada.empresa).toBe('NERITECH QA 01');
  expect(autorizada.periodo).toBe('01/04/2026 a 30/04/2026');
  expect(autorizada.custoPorFuncionario).toBe(125.5);
  expect(autorizada.linhas).toHaveLength(1);
  expect(autorizada.linhas[0]).toMatchObject({
    funcionario: funcionarioFormula, area: 'QA24 Área', horasPrevistas: 0.5, horasReais: 1, ordens: 1, itens: 1,
  });
  const resultRegion = page.getByRole('region', { name: 'Resultado' });
  await resultRegion.focus();
  await expect(resultRegion).toBeFocused();
  const axeResultado = await new AxeBuilder({ page }).include('.ch-page').analyze();
  expect(axeResultado.violations, JSON.stringify(axeResultado.violations, null, 2)).toEqual([]);

  await page.getByRole('button', { name: /Fechados/ }).click();
  await expect(page.getByRole('heading', { name: 'Resultado', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Exportar CSV/ })).toBeDisabled();
  const autorizadaEFechada = await consultar(page);
  expect(autorizadaEFechada.linhas).toHaveLength(1);
  expect(autorizadaEFechada.linhas[0].ordens).toBe(2);
  expect(autorizadaEFechada.linhas[0].horasReais).toBe(2.5);
  await page.getByRole('button', { name: /Fechados/ }).click();

  await page.getByLabel(/Custo por funcionário/).fill('250.00');
  await expect(page.getByRole('heading', { name: 'Resultado', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Exportar CSV/ })).toBeDisabled();
  expect((await consultar(page)).custoPorFuncionario).toBe(250);
  await page.getByLabel(/Custo por funcionário/).fill('125.50');
  const finalPopulated = await consultar(page);
  expect(finalPopulated.linhas[0].ordens).toBe(1);

  await page.getByRole('button', { name: /Retorno/ }).click();
  await expect(page.getByRole('heading', { name: 'Resultado', exact: true })).toHaveCount(0);
  expect((await consultar(page)).linhas).toEqual([]);
  await page.getByRole('button', { name: /Retorno/ }).click();
  expect((await consultar(page)).linhas).toHaveLength(1);

  await page.getByLabel('Filtrar por funcionários').selectOption({ label: funcionarioFormula });
  await expect(page.getByRole('heading', { name: 'Resultado', exact: true })).toHaveCount(0);
  const filtered = await consultar(page);
  expect(filtered.linhas).toHaveLength(1);
  expect(filtered.linhas[0].funcionario).toBe(funcionarioFormula);

  const csvPath = path.join(artifacts, 'relatorio-custo-hora-24.csv');
  const csvDownload = page.waitForEvent('download');
  await page.getByRole('button', { name: /Exportar CSV/ }).click();
  await (await csvDownload).saveAs(csvPath);
  const csv = fs.readFileSync(csvPath, 'utf8');
  expect(csv.charCodeAt(0)).toBe(0xfeff);
  for (const coluna of ['Funcionário', 'Área', 'Horas previstas', 'Horas reais registradas', 'Ordens', 'Serviços', 'Custo informado por funcionário']) {
    expect(csv).toContain(coluna);
  }
  expect(csv).toContain("'=1+1 QA24 Mecânicos");
  expect(csv).toContain('125.5');

  const estados = [
    { nome: 'ABERTOS', horasReais: 0.5 },
    { nome: 'AUTORIZADOS', horasReais: 1 },
    { nome: 'FECHADOS', horasReais: 1.5 },
    { nome: 'CANCELADOS', horasReais: 2 },
  ];
  const porEstado: Record<string, Linha> = {};
  for (const estado of estados) {
    const response = await apiGet(page, api, query({ situacoes: [estado.nome] }));
    expect(response.status(), `situação ${estado.nome}`).toBe(200);
    const result = await body(response) as Resultado;
    expect(result.linhas, `situação ${estado.nome}`).toHaveLength(1);
    expect(result.linhas[0].ordens, `ordens ${estado.nome}`).toBe(1);
    expect(result.linhas[0].horasReais, `horas ${estado.nome}`).toBe(estado.horasReais);
    porEstado[estado.nome] = result.linhas[0];
  }
  const reparo = await apiGet(page, api, query({ situacoes: ['AUTORIZADOS'], tiposOS: ['REPARO'] }));
  expect(reparo.status()).toBe(200);
  const porTipo = await body(reparo) as Resultado;
  expect(porTipo.linhas).toHaveLength(1);
  expect(porTipo.linhas[0].ordens).toBe(1);
  const tipoSemCorrespondencia = await apiGet(page, api, query({ situacoes: ['AUTORIZADOS'], tiposOS: ['GARANTIA'] }));
  expect(tipoSemCorrespondencia.status()).toBe(200);
  expect((await body(tipoSemCorrespondencia) as Resultado).linhas).toEqual([]);

  const referencias = [
    ['ENTRADA', '2026-04-03'], ['AUTORIZACAO', '2026-04-10'],
    ['FECHAMENTO', '2026-04-15'], ['SAIDA', '2026-04-20'],
  ] as const;
  for (const [dataReferencia, data] of referencias) {
    const response = await apiGet(page, api, query({
      dataReferencia, dataInicio: data, dataFim: data, situacoes: ['AUTORIZADOS'],
    }));
    expect(response.status(), `data de referência ${dataReferencia}`).toBe(200);
    expect((await body(response) as Resultado).linhas).toHaveLength(1);
  }

  const funcionarioFiltrado = await apiGet(page, api, query({ funcionarioIds: [String(funcionario!.id)] }));
  expect(funcionarioFiltrado.status()).toBe(200);
  expect((await body(funcionarioFiltrado) as Resultado).linhas).toHaveLength(1);
  const semFuncionario = await apiGet(page, api, query({ funcionarioIds: ['999999999'] }));
  expect(semFuncionario.status()).toBe(200);
  expect((await body(semFuncionario) as Resultado).linhas).toEqual([]);

  const invalidos = [
    { dataInicio: '2026-04-30', dataFim: '2026-04-01' },
    { dataInicio: '2025-01-01', dataFim: '2026-01-01' },
    { dataReferencia: 'INVALIDA' }, { situacoes: ['INVALIDA'] }, { tiposOS: ['INVALIDO'] },
    { custoPorFuncionario: '-0.01' }, { subareaIds: ['1'] },
  ];
  for (const invalid of invalidos) {
    const response = await apiGet(page, api, query(invalid));
    expect(response.status(), JSON.stringify(invalid)).toBe(400);
  }

  const viewports = [320, 375, 390, 768, 1024, 1280, 1440, 1920];
  for (const width of viewports) {
    await page.setViewportSize({ width, height: 900 });
    const dimensions = await page.evaluate(() => ({
      scroll: document.documentElement.scrollWidth, viewport: document.documentElement.clientWidth,
    }));
    expect(dimensions.scroll, `overflow em ${width}px`).toBeLessThanOrEqual(dimensions.viewport + 1);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: path.join(artifacts, 'relatorio-custo-hora-24-mobile.png'), fullPage: true });

  const pdfPath = path.join(artifacts, 'relatorio-custo-hora-24.pdf');
  const pdfDownload = page.waitForEvent('download');
  const pdfResponsePending = page.waitForResponse(response => new URL(response.url()).pathname.endsWith(apiPath + '/pdf'));
  await page.getByRole('button', { name: /Baixar PDF/ }).click();
  const pdfResponse = await pdfResponsePending;
  expect(pdfResponse.status(), pdfResponse.status() === 200 ? undefined : await pdfResponse.text()).toBe(200);
  await (await pdfDownload).saveAs(pdfPath);
  expect(fs.readFileSync(pdfPath).subarray(0, 5).toString('ascii')).toBe('%PDF-');

  await page.getByLabel('Data inicial').fill('2099-02-01');
  await page.getByLabel('Data final').fill('2099-02-28');
  const empty = await consultar(page);
  expect(empty.linhas).toEqual([]);
  await expect(page.getByText('Nenhum apontamento encontrado para os filtros.')).toBeVisible();
  const axeVazio = await new AxeBuilder({ page }).include('.ch-page').analyze();
  expect(axeVazio.violations, JSON.stringify(axeVazio.violations, null, 2)).toEqual([]);
  const emptyPdfPath = path.join(artifacts, 'relatorio-custo-hora-24-vazio.pdf');
  const emptyPdfDownload = page.waitForEvent('download');
  const emptyPdfResponsePending = page.waitForResponse(response => new URL(response.url()).pathname.endsWith(apiPath + '/pdf'));
  await page.getByRole('button', { name: /Baixar PDF/ }).click();
  const emptyPdfResponse = await emptyPdfResponsePending;
  expect(emptyPdfResponse.status()).toBe(200);
  await (await emptyPdfDownload).saveAs(emptyPdfPath);
  expect(fs.readFileSync(emptyPdfPath).subarray(0, 5).toString('ascii')).toBe('%PDF-');

  const userB = process.env.PLAYWRIGHT_DEV_EMPRESA_B_USER;
  const passwordB = process.env.PLAYWRIGHT_DEV_EMPRESA_B_PASSWORD;
  if (userB && passwordB) {
    const contextB = await browser.newContext({ baseURL: new URL(page.url()).origin });
    try {
      const pageB = await contextB.newPage();
      await pageB.goto('/auth/login', { waitUntil: 'domcontentloaded' });
      await pageB.locator('#email').fill(userB);
      await pageB.locator('#password').fill(passwordB);
      const login = pageB.waitForResponse(response => response.request().method() === 'POST'
        && new URL(response.url()).pathname.endsWith('/api/auth/login'));
      await pageB.getByRole('button', { name: /acessar/i }).click();
      expect((await login).status()).toBe(200);
      await pageB.waitForURL(url => !url.pathname.includes('/auth/login'));
      const optionsPendingB = pageB.waitForResponse(response => new URL(response.url()).pathname.endsWith(apiPath + '/opcoes'));
      await pageB.goto(routePath, { waitUntil: 'domcontentloaded' });
      expect((await optionsPendingB).status()).toBe(200);
      const sessionB = await pageB.evaluate(() => {
        const value = JSON.parse(localStorage.getItem('ng-matero-token') ?? 'null');
        return String(value?.access_token ?? '');
      });
      const otherTenant = await request.get(`${api}${apiPath}?${query({ empresaId: '1', situacoes: todosEstados })}`, {
        headers: { Authorization: `Bearer ${sessionB}`, 'X-Tenant-Id': '2' },
      });
      expect(otherTenant.status()).toBe(200);
      const resultB = await body(otherTenant) as Resultado;
      expect(resultB.linhas).toEqual([]);
      const optionsB = await body(await request.get(api + apiPath + '/opcoes', {
        headers: { Authorization: `Bearer ${sessionB}`, 'X-Tenant-Id': '2' },
      })) as Opcoes;
      expect(optionsB.funcionarios.some(item => item.nome === funcionarioFormula)).toBe(false);
    } finally {
      await contextB.close();
    }
  }

  fs.writeFileSync(path.join(artifacts, 'relatorio-custo-hora-24-counts.json'), JSON.stringify({
    porEstado, porTipo: porTipo.linhas, referenciasTestadas: referencias.map(([dataReferencia]) => dataReferencia),
    acessibilidade: { axeInicial: axeInicial.violations.length, axeResultado: axeResultado.violations.length, axeVazio: axeVazio.violations.length },
    viewports, tenantBVerificado: Boolean(userB && passwordB),
    atalhosTestados: atalhos.map(([nome]) => nome), resetFiltros: true, alternanciaFiltrosAvancados: true,
    permissoes: { anonimo: anonymous.status(), admin: optionsResponse.status(), explicita: atorPermissionadoStatus, semPermissao: atorSemPermissaoStatus },
  }));
});
