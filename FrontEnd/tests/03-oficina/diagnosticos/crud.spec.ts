import { test, expect } from './../../../playwright/fixtures/index';
import AxeBuilder from '@axe-core/playwright';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

test('executa CRUD autenticado de diagnóstico com dependências TESTE_MVP isoladas', { tag: ["@regression","@write","@oficina","@multiempresa","@security"] }, async ({ page, browser }, testInfo) => {
  test.setTimeout(120_000);
  const sufixo = `${Date.now()}`.slice(-8);
  const nomeCliente = `TESTE_MVP_DIAGNOSTICO_${sufixo}`;
  const placa = `TMV${sufixo.slice(-4)}`;
  const relatoInicial = `TESTE_MVP_relato_${sufixo}`;
  const relatoAtualizado = `TESTE_MVP_atualizado_${sufixo}`;
  let clienteId: number | undefined;
  let veiculoId: number | undefined;
  let diagnosticoId: number | undefined;
  let produtoId: number | undefined;
  let produtoIndisponivelId: number | undefined;
  const nomePeca = `TESTE_MVP_Peca_Diagnostico_${sufixo}`;
  const nomePecaIndisponivel = `TESTE_MVP_Peca_Indisponivel_Diagnostico_${sufixo}`;
  const chassi = `TESTEMVPX${sufixo}`;
  let erroOriginal: unknown;

  const api = async (method: string, endpoint: string, data?: unknown) => page.evaluate(async ({ method, endpoint, data }) => {
    const token = JSON.parse(localStorage.getItem('ng-matero-token') || '{}');
    const headers: Record<string, string> = {};
    if (token.access_token) headers.Authorization = `${token.token_type || 'Bearer'} ${token.access_token}`;
    if (data !== undefined) headers['Content-Type'] = 'application/json';
    const response = await fetch(`/api${endpoint}`, {
      method,
      headers,
      body: data === undefined ? undefined : JSON.stringify(data),
    });
    const raw = await response.text();
    const body = raw ? JSON.parse(raw) : null;
    return { status: response.status, data: body?.data, message: body?.message || body?.detail || body?.error, errors: body?.errors, bodyKeys: Object.keys(body || {}) };
  }, { method, endpoint, data });

  const exige = (resultado: { status: number; message?: string; errors?: unknown; bodyKeys?: string[]; data?: unknown }, esperado: number, acao: string) => {
    const dados = String(JSON.stringify(resultado.data) ?? 'undefined').slice(0, 500);
    expect(resultado.status, `${acao}: ${resultado.status} ${resultado.message || ''} ${JSON.stringify(resultado.errors || '')} data=${dados} campos=${(resultado.bodyKeys || []).join(',')}`).toBe(esperado);
  };

  const consultarPostgres = (consulta: string): string => {
    const arquivoSenha = path.resolve(process.cwd(), '../.dev/postgres-password');
    const senha = readFileSync(arquivoSenha, 'utf8').trim();
    if (!senha) throw new Error('Senha privada do PostgreSQL DEV está vazia.');
    return execFileSync('psql', [
      '--no-password', '--host', '127.0.0.1', '--port', '5434', '--username', 'postgres',
      '--dbname', 'nerisys', '-v', 'ON_ERROR_STOP=1', '-At', '-c', consulta,
    ], { encoding: 'utf8', env: { ...process.env, PGPASSWORD: senha } }).trim();
  };

  try {
    await page.goto('/diagnostico', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('section.diagnostics-page')).toBeVisible();
    const cliente = await api('POST', '/v1/clientes', {
      tipoCliente: 'PESSOA_FISICA', nomeCompleto: nomeCliente, status: 'ATIVO',
      origemCliente: 'OUTROS', observacoesGerais: 'Fixture temporária para CRUD de diagnóstico.',
    });
    exige(cliente, 201, 'Criação do cliente sintético');
    clienteId = cliente.data.id;

    const veiculo = await api('POST', '/v1/veiculos', {
      clienteId, placa, chassi, corExterna: 'Cinza', status: 'ATIVO',
    });
    exige(veiculo, 201, 'Criação do veículo sintético');
    veiculoId = veiculo.data.id;

    const empresaId = await page.evaluate(() => {
      const token = JSON.parse(localStorage.getItem('ng-matero-token') || '{}').access_token;
      if (!token) return 0;
      const claims = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
      return Number(claims.empresaId ?? claims.tenantId ?? 0);
    });
    const usuarioId = await page.evaluate(() => {
      const token = JSON.parse(localStorage.getItem('ng-matero-token') || '{}').access_token;
      const claims = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
      return Number(claims.userId ?? 0);
    });
    expect(empresaId).toBeGreaterThan(0);
    expect(usuarioId).toBeGreaterThan(0);
    const peca = await api('POST', '/v1/produtos', {
      empresaId, codigoInterno: `TESTE_MVP_DIAGNOSTICO_${sufixo}`, nome: nomePeca,
      precoCusto: 10, precoVenda: 15, tipoProduto: 'PECA', ativo: true, disponivelDiagnostico: true,
    });
    exige(peca, 201, 'Criação da peça sintética disponível para diagnóstico');
    produtoId = peca.data.id;
    const pecaIndisponivel = await api('POST', '/v1/produtos', {
      empresaId, codigoInterno: `TESTE_MVP_DIAGNOSTICO_INDISPONIVEL_${sufixo}`, nome: nomePecaIndisponivel,
      precoCusto: 10, precoVenda: 15, tipoProduto: 'PECA', ativo: true, disponivelDiagnostico: false,
    });
    exige(pecaIndisponivel, 201, 'Criação da peça sintética indisponível para diagnóstico');
    produtoIndisponivelId = pecaIndisponivel.data.id;

    const horaLocal = new Date(Date.now() - new Date().getTimezoneOffset() * 60_000 - 3_600_000).toISOString().slice(0, 16);
    const relatoExcedido = await api('POST', '/v1/diagnosticos', {
      veiculoId, dataEntrada: horaLocal, relatoCliente: 'x'.repeat(2001), pecasNecessarias: '[]',
    });
    exige(relatoExcedido, 422, 'Rejeição do relato acima de 2000 caracteres pela API');
    const pecaIndisponivelNaApi = await api('POST', '/v1/diagnosticos', {
      veiculoId, dataEntrada: horaLocal,
      pecasNecessarias: JSON.stringify([{ id: produtoIndisponivelId, descricao: nomePecaIndisponivel, situacao: 'OK' }]),
    });
    exige(pecaIndisponivelNaApi, 400, 'Rejeição da peça não habilitada para diagnóstico pela API');
    const situacaoInvalidaNaApi = await api('POST', '/v1/diagnosticos', {
      veiculoId, dataEntrada: horaLocal,
      pecasNecessarias: JSON.stringify([{ id: produtoId, descricao: nomePeca, situacao: 'INVALIDA' }]),
    });
    exige(situacaoInvalidaNaApi, 400, 'Rejeição de situação de peça fora do domínio pela API');
    expect(consultarPostgres(`SELECT count(*) FROM diagnosticos WHERE veiculo_id = ${veiculoId}`))
      .toBe('0');

    await page.getByRole('button', { name: 'Novo diagnóstico' }).first().click();
    await expect(page.getByRole('heading', { name: 'Gerar diagnóstico' })).toBeVisible();
    await expect(page.getByText('Buscando veículos cadastrados…')).toBeHidden({ timeout: 20_000 });
    await expect(page.getByRole('button', { name: /Continuar/ })).toBeDisabled();
    const buscarVeiculo = page.getByRole('textbox', { name: 'Buscar veículo por placa ou chassi' });
    await buscarVeiculo.fill(placa);
    await expect(page.locator('.vehicle-option')).toHaveCount(1);
    await page.getByRole('button', { name: 'Chassi' }).click();
    await expect(buscarVeiculo).toHaveAttribute('placeholder', 'Informe o chassi');
    await buscarVeiculo.fill(chassi);
    await expect(page.locator('.vehicle-option')).toHaveCount(1);
    await page.locator('.vehicle-option').filter({ hasText: placa }).click();
    await page.getByRole('button', { name: /Continuar/ }).click();
    const dataEntrada = page.locator('input[type="datetime-local"]');
    await dataEntrada.fill('');
    await expect(page.getByRole('button', { name: /Continuar/ })).toBeDisabled();
    await dataEntrada.fill(horaLocal);
    const relato = page.locator('textarea');
    await expect(relato).toHaveAttribute('maxlength', '2000');
    await expect(page.getByText('0/2000 caracteres')).toBeVisible();
    await relato.fill(relatoInicial);
    await page.getByRole('button', { name: /Continuar/ }).click();
    const buscarPeca = page.getByRole('textbox', { name: 'Pesquisar peças' });
    await buscarPeca.fill(nomePeca);
    const pecaCard = page.locator('.part-card').filter({ hasText: nomePeca });
    await expect(pecaCard).toBeVisible({ timeout: 20_000 });
    await expect(page.locator('.part-card')).toHaveCount(1);
    await buscarPeca.fill(nomePecaIndisponivel);
    await expect(page.getByText('Nenhuma peça disponível para diagnóstico foi encontrada no catálogo.')).toBeVisible();
    await expect(page.locator('.part-card')).toHaveCount(0);
    await buscarPeca.fill(nomePeca);
    await pecaCard.getByRole('checkbox').check();
    const situacaoPeca = pecaCard.getByRole('combobox', { name: `Situação da peça ${nomePeca}` });
    for (const situacao of ['OK', 'REPARAR', 'SUBSTITUIR']) {
      await situacaoPeca.selectOption(situacao);
      await expect(situacaoPeca).toHaveValue(situacao);
    }
    await page.getByRole('button', { name: /Salvar diagnóstico/ }).click();

    const linha = page.locator('section.diagnostics-page tbody tr').filter({ hasText: nomeCliente });
    await expect(linha).toBeVisible({ timeout: 20_000 });
    const listagem = await api('GET', '/v1/diagnosticos?page=0&size=100&sort=dataDiagnostico,desc');
    exige(listagem, 200, 'Leitura dos diagnósticos persistidos');
    const registro = listagem.data.content.find((item: { veiculoId: number }) => item.veiculoId === veiculoId);
    expect(registro, 'O registro criado deve ser encontrado pela API após salvar no drawer.').toBeTruthy();
    diagnosticoId = registro.id;

    await linha.focus();
    await expect(linha).toBeFocused();
    await linha.press('Enter');
    await expect(page.getByText(relatoInicial)).toBeVisible({ timeout: 20_000 });
    const auditoriaDetalhe = await new AxeBuilder({ page }).include('section.detail-page').analyze();
    if (auditoriaDetalhe.violations.length) console.log(JSON.stringify(auditoriaDetalhe.violations.map(v => ({ id: v.id, nodes: v.nodes.map(n => ({ target: n.target, html: n.html, summary: n.failureSummary })) }))));
    expect(auditoriaDetalhe.violations.map(violacao => `${violacao.id}: ${violacao.help}`)).toEqual([]);
    await page.getByRole('button', { name: 'Abrir edição' }).click();
    await expect(page.getByRole('heading', { name: 'Gerar diagnóstico' })).toBeVisible();
    await page.locator('textarea').fill(relatoAtualizado);
    await page.getByRole('button', { name: /Continuar/ }).click();
    const pecaCardEdicao = page.locator('.part-card').filter({ hasText: nomePeca });
    await expect(pecaCardEdicao.getByRole('checkbox')).toBeChecked();
    await expect(pecaCardEdicao.getByRole('combobox', { name: `Situação da peça ${nomePeca}` })).toHaveValue('SUBSTITUIR');
    await page.getByRole('button', { name: /Salvar diagnóstico/ }).click();
    await expect(page.getByText(relatoAtualizado)).toBeVisible({ timeout: 20_000 });

    const descricaoAdulterada = await api('PUT', `/v1/diagnosticos/${diagnosticoId}`, {
      veiculoId, dataEntrada: horaLocal, relatoCliente: relatoAtualizado,
      pecasNecessarias: JSON.stringify([{ id: produtoId, descricao: 'DESCRIÇÃO ALTERADA PELO CLIENTE', situacao: 'SUBSTITUIR' }]),
    });
    exige(descricaoAdulterada, 200, 'Normalização de peça enviada pelo usuário');
    const descricaoNormalizada = typeof descricaoAdulterada.data.pecasNecessarias === 'string'
      ? JSON.parse(descricaoAdulterada.data.pecasNecessarias)
      : descricaoAdulterada.data.pecasNecessarias;
    expect(descricaoNormalizada).toEqual([{ id: produtoId, descricao: nomePeca, situacao: 'SUBSTITUIR' }]);

    const atualizado = await api('GET', `/v1/diagnosticos/${diagnosticoId}`);
    exige(atualizado, 200, 'Leitura do diagnóstico atualizado');
    expect(atualizado.data.relatoCliente).toBe(relatoAtualizado);
    const pecasPersistidas = typeof atualizado.data.pecasNecessarias === 'string'
      ? JSON.parse(atualizado.data.pecasNecessarias)
      : atualizado.data.pecasNecessarias;
    expect(pecasPersistidas).toEqual([{ id: produtoId, descricao: nomePeca, situacao: 'SUBSTITUIR' }]);
    const linhaPostgres = consultarPostgres(`SELECT json_build_object(
      'empresaId', empresa_id, 'veiculoId', veiculo_id, 'relatoCliente', relato_cliente, 'pecasNecessarias', pecas_necessarias,
      'criadoPor', criado_por, 'atualizadoPor', atualizado_por, 'dataCadastro', data_cadastro, 'dataAtualizacao', data_atualizacao
    )::text FROM diagnosticos WHERE id = ${diagnosticoId}`);
    const persistidoPostgres = JSON.parse(linhaPostgres);
    expect(persistidoPostgres.empresaId).toBe(empresaId);
    expect(persistidoPostgres.veiculoId).toBe(veiculoId);
    expect(persistidoPostgres.relatoCliente).toBe(relatoAtualizado);
    expect(persistidoPostgres.pecasNecessarias).toEqual([{ id: produtoId, descricao: nomePeca, situacao: 'SUBSTITUIR' }]);
    expect(persistidoPostgres.criadoPor).toBe(usuarioId);
    expect(persistidoPostgres.atualizadoPor).toBe(usuarioId);
    expect(persistidoPostgres.dataCadastro).toBeTruthy();
    expect(persistidoPostgres.dataAtualizacao).toBeTruthy();
    console.log(`PostgreSQL DEV confirmou diagnóstico ${diagnosticoId}, tenant, conteúdo e autoria/atualização pelo usuário autenticado.`);
    await expect(page.getByText(nomePeca, { exact: true })).toBeVisible();
    await expect(page.getByText('Substituir', { exact: true })).toBeVisible();

    const usuarioSemPermissao = 'qa.rel24.noaccess@neritech.test';
    const senhaUsuarioSemPermissao = process.env.PLAYWRIGHT_DEV_REPORT_ACTOR_PASSWORD;
    expect(senhaUsuarioSemPermissao, 'Credencial privada do usuário QA sem permissão').toBeTruthy();
    const contextoSemPermissao = await browser.newContext({
      baseURL: new URL(page.url()).origin,
      storageState: { cookies: [], origins: [] },
    });
    try {
      const paginaSemPermissao = await contextoSemPermissao.newPage();
      await paginaSemPermissao.goto('/auth/login', { waitUntil: 'domcontentloaded' });
      await paginaSemPermissao.locator('#email').fill(usuarioSemPermissao);
      await paginaSemPermissao.locator('#password').fill(senhaUsuarioSemPermissao!);
      const loginSemPermissao = paginaSemPermissao.waitForResponse(response =>
        response.request().method() === 'POST' && new URL(response.url()).pathname.endsWith('/api/auth/login'));
      await paginaSemPermissao.getByRole('button', { name: /acessar/i }).click();
      expect((await loginSemPermissao).status()).toBe(200);
      await paginaSemPermissao.waitForURL(url => !url.pathname.includes('/auth/login'), { timeout: 30_000 });
      const tenantSemPermissao = await paginaSemPermissao.evaluate(() => {
        const token = JSON.parse(localStorage.getItem('ng-matero-token') || '{}').access_token;
        const claims = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
        return Number(claims.empresaId ?? claims.tenantId ?? 0);
      });
      expect(tenantSemPermissao).toBe(empresaId);
      const respostasSemPermissao = await paginaSemPermissao.evaluate(async ({ diagnosticoId, veiculoId }) => {
        const token = JSON.parse(localStorage.getItem('ng-matero-token') || '{}');
        const headers = { Authorization: `${token.token_type || 'Bearer'} ${token.access_token}`, 'Content-Type': 'application/json' };
        const solicitacoes = await Promise.all([
          fetch('/api/v1/diagnosticos', { headers }),
          fetch(`/api/v1/diagnosticos/${diagnosticoId}`, { headers }),
          fetch('/api/v1/diagnosticos', { method: 'POST', headers, body: JSON.stringify({ veiculoId }) }),
          fetch(`/api/v1/diagnosticos/${diagnosticoId}`, { method: 'PUT', headers, body: JSON.stringify({ veiculoId }) }),
          fetch(`/api/v1/diagnosticos/${diagnosticoId}`, { method: 'DELETE', headers }),
        ]);
        return solicitacoes.map(resposta => resposta.status);
      }, { diagnosticoId, veiculoId });
      expect(respostasSemPermissao).toEqual([403, 403, 403, 403, 403]);
    } finally {
      await contextoSemPermissao.close();
    }

    const usuarioEmpresaB = process.env.PLAYWRIGHT_DEV_EMPRESA_B_USER;
    const senhaEmpresaB = process.env.PLAYWRIGHT_DEV_EMPRESA_B_PASSWORD;
    expect(usuarioEmpresaB, 'Usuário autorizado da empresa QA 02').toBeTruthy();
    expect(senhaEmpresaB, 'Credencial privada da empresa QA 02').toBeTruthy();
    const empresaA = await page.evaluate(() => {
      const token = JSON.parse(localStorage.getItem('ng-matero-token') || '{}').access_token;
      const claims = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
      return Number(claims.empresaId ?? claims.tenantId ?? 0);
    });
    const contextoEmpresaB = await browser.newContext({ baseURL: new URL(page.url()).origin });
    try {
      const paginaEmpresaB = await contextoEmpresaB.newPage();
      await paginaEmpresaB.goto('/auth/login', { waitUntil: 'domcontentloaded' });
      await paginaEmpresaB.locator('#email').fill(usuarioEmpresaB!);
      await paginaEmpresaB.locator('#password').fill(senhaEmpresaB!);
      const loginEmpresaB = paginaEmpresaB.waitForResponse(response =>
        response.request().method() === 'POST' && new URL(response.url()).pathname.endsWith('/api/auth/login'));
      await paginaEmpresaB.getByRole('button', { name: /acessar/i }).click();
      expect((await loginEmpresaB).status()).toBe(200);
      await paginaEmpresaB.waitForURL(url => !url.pathname.includes('/auth/login'), { timeout: 30_000 });
      const empresaB = await paginaEmpresaB.evaluate(() => {
        const token = JSON.parse(localStorage.getItem('ng-matero-token') || '{}').access_token;
        const claims = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
        return Number(claims.empresaId ?? claims.tenantId ?? 0);
      });
      expect(empresaB).toBeGreaterThan(0);
      expect(empresaB).not.toBe(empresaA);
      const diagnosticoDaEmpresaA = await paginaEmpresaB.evaluate(async ({ diagnosticoId, empresaA }) => {
        const token = JSON.parse(localStorage.getItem('ng-matero-token') || '{}');
        const response = await fetch(`/api/v1/diagnosticos/${diagnosticoId}`, {
          headers: { Authorization: `${token.token_type || 'Bearer'} ${token.access_token}`, 'X-Tenant-Id': String(empresaA) },
        });
        return response.status;
      }, { diagnosticoId, empresaA });
      expect([403, 404]).toContain(diagnosticoDaEmpresaA);
      const listaEmpresaB = await paginaEmpresaB.evaluate(async ({ empresaA }) => {
        const token = JSON.parse(localStorage.getItem('ng-matero-token') || '{}');
        const response = await fetch('/api/v1/diagnosticos?page=0&size=100', {
          headers: { Authorization: `${token.token_type || 'Bearer'} ${token.access_token}`, 'X-Tenant-Id': String(empresaA) },
        });
        return { status: response.status, body: await response.json() };
      }, { empresaA });
      expect([200, 403]).toContain(listaEmpresaB.status);
      if (listaEmpresaB.status === 200) {
        const registros = listaEmpresaB.body?.data?.content ?? [];
        expect(registros.map((item: { id: number }) => item.id)).not.toContain(diagnosticoId);
      }
    } finally {
      await contextoEmpresaB.close();
    }

    const respostaPdf = page.waitForResponse(response => response.url().includes(`/v1/relatorios/diagnostico/${diagnosticoId}`));
    const downloadPdf = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Baixar PDF' }).click();
    const response = await respostaPdf;
    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toContain('application/pdf');
    const download = await downloadPdf;
    const pdfPath = testInfo.outputPath(`diagnostico-${diagnosticoId}.pdf`);
    await download.saveAs(pdfPath);
    const pdf = await readFile(pdfPath);
    expect(pdf.subarray(0, 4).toString('ascii')).toBe('%PDF');

    await page.locator('section.detail-page .breadcrumbs').getByRole('link', { name: 'Diagnósticos' }).click();
    const linhaAtual = page.locator('section.diagnostics-page tbody tr').filter({ hasText: nomeCliente });
    await expect(linhaAtual).toBeVisible();

    const buscaDiagnostico = page.getByRole('searchbox', { name: 'Pesquisar diagnósticos' });
    await buscaDiagnostico.fill(nomeCliente);
    await expect(page.locator('section.diagnostics-page tbody tr')).toHaveCount(1);
    await page.getByRole('button', { name: 'Filtrar' }).click();
    const dataDoRegistro = horaLocal.slice(0, 10);
    await page.getByLabel('Data de entrada inicial').fill(dataDoRegistro);
    await page.getByLabel('Data de entrada final').fill(dataDoRegistro);
    await expect(linhaAtual).toBeVisible();
    const amanha = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const amanhaLocal = new Date(amanha.getTime() - amanha.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
    await page.getByLabel('Data de entrada inicial').fill(amanhaLocal);
    await page.getByLabel('Data de entrada final').fill(amanhaLocal);
    await expect(page.getByText('Nenhum diagnóstico encontrado')).toBeVisible();
    await page.getByRole('button', { name: 'Limpar filtros' }).click();
    await expect(linhaAtual).toBeVisible();
    await page.getByRole('button', { name: 'Colunas' }).click();
    const colunaCliente = page.getByRole('checkbox', { name: 'Cliente' });
    await colunaCliente.uncheck();
    await expect(page.locator('section.diagnostics-page table').getByRole('columnheader', { name: 'Cliente' })).toHaveCount(0);
    await colunaCliente.check();
    await expect(page.locator('section.diagnostics-page table').getByRole('columnheader', { name: 'Cliente' })).toBeVisible();
    await page.getByRole('button', { name: 'Colunas' }).click();

    await buscaDiagnostico.fill('não-encontrado');
    await expect(page.getByText('Nenhum diagnóstico encontrado')).toBeVisible();
    await buscaDiagnostico.fill('');
    await expect(linhaAtual).toBeVisible();
    await linhaAtual.getByRole('button', { name: 'Excluir diagnóstico' }).click();
    await expect(page.getByText(new RegExp(`Deseja excluir o diagnóstico de.*${nomeCliente}`))).toBeVisible();
    await page.getByRole('button', { name: 'Cancelar', exact: true }).click();
    await expect(linhaAtual).toBeVisible();
    await linhaAtual.getByRole('button', { name: 'Excluir diagnóstico' }).click();
    await expect(page.getByText(new RegExp(`Deseja excluir o diagnóstico de.*${nomeCliente}`))).toBeVisible();
    await page.getByRole('button', { name: 'Excluir', exact: true }).last().click();
    await expect(linhaAtual).toHaveCount(0, { timeout: 20_000 });
    const excluido = await api('GET', `/v1/diagnosticos/${diagnosticoId}`);
    exige(excluido, 404, 'Confirmação da exclusão no backend');
  } catch (erro) {
    erroOriginal = erro;
  } finally {
    const limpeza: string[] = [];
    const removerFixture = async (nome: string, endpoint: string) => {
      try {
        const resultado = await api('DELETE', endpoint);
        if (![204, 404].includes(resultado.status)) limpeza.push(`${nome}=${resultado.status}`);
      } catch {
        limpeza.push(`${nome}=falha-de-rede`);
      }
    };
    if (diagnosticoId) {
      await removerFixture('diagnóstico', `/v1/diagnosticos/${diagnosticoId}`);
      try {
        const registrosRestantes = consultarPostgres(`SELECT count(*) FROM diagnosticos WHERE id = ${diagnosticoId}`);
        if (registrosRestantes !== '0') limpeza.push(`diagnóstico-residual=${registrosRestantes}`);
      } catch {
        limpeza.push('verificação-postgres-da-limpeza-falhou');
      }
    }
    if (produtoId) {
      await removerFixture('peça', `/v1/produtos/${produtoId}`);
    }
    if (produtoIndisponivelId) {
      await removerFixture('peça-indisponível', `/v1/produtos/${produtoIndisponivelId}`);
    }
    if (veiculoId) {
      try {
        const listagem = await api('GET', '/v1/diagnosticos?page=0&size=100&sort=dataDiagnostico,desc');
        if (listagem.status !== 200) {
          limpeza.push(`busca-diagnósticos-da-fixture=${listagem.status}`);
        } else {
          const relacionados = (listagem.data?.content ?? []).filter((item: { veiculoId: number }) => item.veiculoId === veiculoId);
          for (const item of relacionados) {
            const resultado = await api('DELETE', `/v1/diagnosticos/${item.id}`);
            if (![204, 404].includes(resultado.status)) limpeza.push(`diagnóstico-da-fixture=${resultado.status}`);
          }
          const residuais = consultarPostgres(`SELECT count(*) FROM diagnosticos WHERE veiculo_id = ${veiculoId}`);
          if (residuais !== '0') limpeza.push(`diagnósticos-da-fixture-residuais=${residuais}`);
        }
      } catch {
        limpeza.push('verificação-dos-diagnósticos-da-fixture-falhou');
      }
    }
    if (veiculoId && placa.startsWith('TMV')) {
      await removerFixture('veículo', `/v1/veiculos/${veiculoId}`);
    }
    if (clienteId && nomeCliente.startsWith('TESTE_MVP_')) {
      await removerFixture('cliente', `/v1/clientes/${clienteId}`);
    }
    if (limpeza.length) {
      const mensagem = `Não foi possível remover todos os fixtures sintéticos: ${limpeza.join(', ')}`;
      const causa = erroOriginal instanceof Error ? `; falha original: ${erroOriginal.message}` : '';
      throw new Error(`${mensagem}${causa}`);
    }
  }
  if (erroOriginal) throw erroOriginal;
});
