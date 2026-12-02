import { expect, test, type Locator, type Page, type Response } from './../../../playwright/fixtures/index';
import type { Request, Route } from '@playwright/test';
import { readFile, writeFile } from 'node:fs/promises';
import { violacoesAxeWcagAaNosTemas } from './axe-helper';

async function abrirClientes(page: Page): Promise<void> {
  await page.goto('/cliente/listar', { waitUntil: 'commit' });
  await aguardarClientes(page);
}

async function aguardarClientes(page: Page): Promise<void> {
  const titulo = page.getByRole('heading', { level: 1, name: /Gerenciar clientes/ });
  try {
    await expect(titulo).toBeVisible({ timeout: 20_000 });
  } catch (erro) {
    const carregando = page.getByRole('heading', { name: 'Carregando...', exact: true });
    if (!await carregando.isVisible()) throw erro;
    await page.reload({ waitUntil: 'commit' });
    await expect(titulo).toBeVisible({ timeout: 45_000 });
  }
}

async function pesquisar(page: Page, nome: string): Promise<void> {
  const busca = page.waitForResponse(resposta => {
    const url = new URL(resposta.url());
    return resposta.request().method() === 'GET'
      && url.pathname.endsWith('/v1/clientes')
      && url.searchParams.get('busca') === nome;
  });
  await page.getByRole('searchbox', { name: 'Pesquisar clientes', exact: true }).fill(nome);
  expect((await busca).ok()).toBe(true);
}

function idDaResposta(payload: any): number {
  const id = Number(payload?.data?.id ?? payload?.id);
  expect(Number.isSafeInteger(id) && id > 0).toBe(true);
  return id;
}

function gerarCnpjValido(seed: number): string {
  const base = String(seed).replace(/\D/g, '').padStart(12, '0').slice(-12);
  const digito = (valor: string, pesos: number[]) => {
    const soma = [...valor].reduce((total, numero, index) => total + Number(numero) * pesos[index], 0);
    const resto = soma % 11;
    return resto < 2 ? '0' : String(11 - resto);
  };
  const primeiro = digito(base, [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
  return base + primeiro + digito(base + primeiro, [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
}

function formatarCnpj(cnpj: string): string {
  return `${cnpj.slice(0, 2)}.${cnpj.slice(2, 5)}.${cnpj.slice(5, 8)}/${cnpj.slice(8, 12)}-${cnpj.slice(12)}`;
}

function gerarCpfValido(seed: number): string {
  const base = String(seed).replace(/\D/g, '').padStart(9, '0').slice(-9);
  const digito = (valor: string) => {
    const soma = [...valor].reduce((total, numero, index) =>
      total + Number(numero) * (valor.length + 1 - index), 0);
    const resto = soma % 11;
    return resto < 2 ? '0' : String(11 - resto);
  };
  const primeiro = digito(base);
  return base + primeiro + digito(base + primeiro);
}

function formatarCpf(cpf: string): string {
  return `${cpf.slice(0, 3)}.${cpf.slice(3, 6)}.${cpf.slice(6, 9)}-${cpf.slice(9)}`;
}

async function fundoEscuro(elemento: Locator): Promise<boolean> {
  return elemento.evaluate(el => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1;
    const contexto = canvas.getContext('2d')!;
    contexto.fillStyle = getComputedStyle(el).backgroundColor;
    contexto.fillRect(0, 0, 1, 1);
    const [vermelho, verde, azul, alfa] = contexto.getImageData(0, 0, 1, 1).data;
    return alfa === 255 && Math.max(vermelho, verde, azul) < 110;
  });
}

test('abre Relatórios de Clientes e resume corretamente os status retornados pela API autenticada', {
  tag: ['@regression', '@navigation', '@clientes'],
}, async ({ page }) => {
  let statusApiReal = 0;
  let autenticacaoApiReal = false;
  let linhasApiReal: any[] = [];

  await page.route('**/v1/relatorios/clientes-dados**', async rota => {
    const request = rota.request();
    autenticacaoApiReal = /^Bearer\s+\S+/.test(request.headers().authorization ?? '');
    const resposta = await rota.fetch();
    statusApiReal = resposta.status();
    expect(statusApiReal).toBe(200);
    const envelopeApiReal = await resposta.json();
    linhasApiReal = envelopeApiReal?.data;
    expect(Array.isArray(linhasApiReal)).toBe(true);
    const linhasDeTeste = [
      { nome: 'Fixture relatório ativo', documento: 'QA-PF-12345678901', status: 'Ativo' },
      { nome: 'Fixture relatório inativo', documento: 'QA-PJ-123456789012', status: 'Inativo' },
      { nome: 'Fixture relatório bloqueado', documento: 'QA-PF-98765432109', status: 'Bloqueado' },
    ];
    await rota.fulfill({ response: resposta, json: { ...envelopeApiReal, data: [...linhasApiReal, ...linhasDeTeste] } });
  });

  await abrirClientes(page);
  const respostaRelatorio = page.waitForResponse(resposta => resposta.request().method() === 'GET'
    && new URL(resposta.url()).pathname.endsWith('/v1/relatorios/clientes-dados'));
  await page.getByRole('link', { name: /Relatórios/ }).click();
  expect((await respostaRelatorio).status()).toBe(200);
  expect(statusApiReal).toBe(200);
  expect(autenticacaoApiReal).toBe(true);
  expect(Array.isArray(linhasApiReal)).toBe(true);
  await expect(page.getByRole('heading', { level: 1, name: 'Relatório de Clientes' })).toBeVisible();

  const contarStatus = (status: string) => linhasApiReal.filter(linha =>
    String(linha.status ?? '').trim().toUpperCase() === status).length;
  const statusCard = (rotulo: string) => page.locator('.stat-card')
    .filter({ has: page.getByText(rotulo, { exact: true }) })
    .locator('.stat-val');
  await expect(statusCard('Total Clientes')).toHaveText(String(linhasApiReal.length + 3));
  await expect(statusCard('Ativos')).toHaveText(String(contarStatus('ATIVO') + 1));
  await expect(statusCard('Inativos')).toHaveText(String(contarStatus('INATIVO') + 1));
  await expect(statusCard('Bloqueados')).toHaveText(String(contarStatus('BLOQUEADO') + 1));
  await expect(statusCard('Pessoa Física')).toHaveText(String(linhasApiReal.filter(linha =>
    String(linha.documento ?? '').replace(/\D/g, '').length <= 11).length + 2));
  await expect(statusCard('Pessoa Jurídica')).toHaveText(String(linhasApiReal.filter(linha =>
    String(linha.documento ?? '').replace(/\D/g, '').length > 11).length + 1));
});

test('recupera a listagem de clientes após falha temporária pelo botão de retry', {
  tag: ['@regression', '@resilience', '@clientes'],
}, async ({ page }) => {
  const rotaLista = /\/v1\/clientes(?:\?.*)?$/;
  let permitirRetryReal = false;
  let falhasIniciaisSimuladas = 0;
  let retryComAutenticacao = false;

  await page.route(rotaLista, async rota => {
    if (rota.request().method() !== 'GET') {
      await rota.continue();
      return;
    }
    if (!permitirRetryReal) {
      falhasIniciaisSimuladas += 1;
      await rota.fulfill({ status: 503, contentType: 'application/json', body: '{}' });
      return;
    }
    retryComAutenticacao = /^Bearer\s+\S+/.test(rota.request().headers().authorization ?? '');
    await rota.continue();
  });

  await abrirClientes(page);
  const erro = page.locator('.nt-clients-error');
  await expect(erro).toContainText('Verifique sua conexão e tente novamente.');
  const retry = erro.getByRole('button', { name: 'Tentar novamente', exact: true });
  await expect(retry).toBeVisible();
  expect(falhasIniciaisSimuladas).toBeGreaterThan(0);

  const respostaRetry = page.waitForResponse(resposta => resposta.request().method() === 'GET'
    && new URL(resposta.url()).pathname.endsWith('/v1/clientes'));
  permitirRetryReal = true;
  await retry.click();
  expect((await respostaRetry).status()).toBe(200);
  expect(retryComAutenticacao).toBe(true);

  await expect(page.locator('.nt-clients-error')).toHaveCount(0);
  await expect(page.locator('.nt-clients-results-top p')).toContainText('clientes encontrados');
});

test('cadastro PF, pesquisa, edição persistida e exclusão confirmada', { tag: ["@regression","@write","@clientes","@business"] }, async ({ page, apiURL }, info) => {
  test.setTimeout(180_000);
  const nome = 'Pessoa Física QA ' + Date.now();
  const nomeEditado = nome + ' revisada';
  await abrirClientes(page);
  const { headers } = await autenticarApi(page);
  let clienteId: number | undefined;
  try {
    await page.getByRole('button', { name: /Abrir menu do usuário/ }).click();
    await page.getByRole('button', { name: 'Tema claro', exact: true }).click();
    await expect(page.locator('html')).not.toHaveClass(/theme-dark/);
    await page.getByRole('button', { name: 'Novo cliente', exact: true }).press('Enter');
    const cadastro = page.getByRole('dialog').filter({ hasText: 'Cadastro de cliente' });
    await expect(cadastro.getByRole('button', { name: 'Fechar cadastro de cliente', exact: true })).toBeVisible();
    const cadastrar = cadastro.getByRole('button', { name: /Cadastrar cliente$/ });
    const nomeInput = cadastro.getByPlaceholder('Informe o nome completo', { exact: true });

    await nomeInput.fill(nome);
    const pessoaJuridica = cadastro.getByRole('button', { name: 'Pessoa jurídica', exact: true });
    await pessoaJuridica.click();
    await expect(pessoaJuridica).toHaveAttribute('aria-pressed', 'true');
    await expect(cadastro.getByPlaceholder('Informe a razão social', { exact: true })).toHaveValue(nome);
    const documentoCnpj = cadastro.getByPlaceholder('Informe um CNPJ', { exact: true });
    await documentoCnpj.fill('00.000.000/0000-00');
    const validacaoCnpjInvalido = page.waitForResponse(resposta => {
      const url = new URL(resposta.url());
      return resposta.request().method() === 'GET'
        && url.pathname.endsWith('/v1/util/documentos/validar')
        && url.searchParams.get('valor') === '00.000.000/0000-00'
        && url.searchParams.get('tipo') === 'Jurídica';
    });
    const pessoaFisica = cadastro.getByRole('button', { name: 'Pessoa física', exact: true });
    await pessoaFisica.click();
    const respostaValidacaoCnpj = await validacaoCnpjInvalido;
    expect(respostaValidacaoCnpj.status()).toBe(200);
    const payloadValidacaoCnpj = await respostaValidacaoCnpj.json();
    expect(payloadValidacaoCnpj?.data ?? payloadValidacaoCnpj).toBe(false);
    await expect(pessoaFisica).toHaveAttribute('aria-pressed', 'true');
    const documento = cadastro.getByPlaceholder('Informe um CPF', { exact: true });
    await expect(documento).toHaveValue('');
    await expect(nomeInput).toHaveValue(nome);
    await page.screenshot({ path: info.outputPath('cliente-pessoa-fisica-alternado.png') });
    await documento.fill('111.111.111-11');
    await cadastrar.click();
    await expect(page.locator('.nt-toast-config').getByText('CPF Inválido', { exact: true }))
      .toBeVisible();
    await expect(cadastro).toBeVisible();
    await documento.clear();
    await expect(page.locator('.nt-toast-config .p-toast-message')).toHaveCount(0, { timeout: 10_000 });

    const cpf = gerarCpfValido(Date.now());
    const cpfFormatado = formatarCpf(cpf);
    await documento.fill(cpfFormatado);
    await expect(documento).toHaveValue(cpfFormatado);
    const validacaoCpf = page.waitForResponse(resposta => {
      const url = new URL(resposta.url());
      return resposta.request().method() === 'GET'
        && url.pathname.endsWith('/v1/util/documentos/validar')
        && url.searchParams.get('valor') === cpfFormatado
        && url.searchParams.get('tipo') === 'Física';
    });
    await nomeInput.focus();
    const respostaValidacaoCpf = await validacaoCpf;
    expect(respostaValidacaoCpf.status()).toBe(200);
    const payloadValidacaoCpf = await respostaValidacaoCpf.json();
    expect(payloadValidacaoCpf?.data ?? payloadValidacaoCpf).toBe(true);
    await page.screenshot({ path: info.outputPath('cliente-cpf-validado.png'), mask: [documento], maskColor: '#dce6f1' });

    const nomeCpfInvalidoApi = `${nome} CPF inválido API`;
    const rejeicaoCpfInvalido = await page.request.post(`${apiURL}/v1/clientes`, {
      headers,
      data: { tipoCliente: 'PESSOA_FISICA', nomeCompleto: nomeCpfInvalidoApi, cpf: '11111111111' },
    });
    expect(rejeicaoCpfInvalido.status()).toBe(400);
    const consultaCpfInvalido = await page.request.get(`${apiURL}/v1/clientes`, {
      headers,
      params: { busca: nomeCpfInvalidoApi },
    });
    expect(consultaCpfInvalido.status()).toBe(200);
    const payloadConsultaCpfInvalido = await consultaCpfInvalido.json();
    const paginaCpfInvalido = payloadConsultaCpfInvalido?.data ?? payloadConsultaCpfInvalido;
    expect(paginaCpfInvalido.totalElements).toBe(0);

    await cadastro.getByRole('combobox', { name: 'Gênero', exact: true }).selectOption({ label: 'Feminino' });
    const documentoEstrangeiro = `QA-EXT-${Date.now().toString(36)}`.padEnd(80, 'X').slice(0, 80);
    const campoDocumentoEstrangeiro = cadastro.getByPlaceholder('Informe um Doc. identificação estrangeiro', { exact: true });
    await expect(campoDocumentoEstrangeiro).toHaveAttribute('maxlength', '80');
    await campoDocumentoEstrangeiro.fill(documentoEstrangeiro);
    await expect(campoDocumentoEstrangeiro).toHaveValue(documentoEstrangeiro);
    await page.screenshot({ path: info.outputPath('cliente-documento-estrangeiro-80.png') });

    for (const width of [320, 375, 390, 768, 1024, 1280, 1440, 1920]) {
      await page.setViewportSize({ width, height: 900 });
      const caixa = await cadastrar.boundingBox();
      expect(caixa).not.toBeNull();
      expect(caixa!.x).toBeGreaterThanOrEqual(0);
      expect(caixa!.x + caixa!.width).toBeLessThanOrEqual(width);
      expect(caixa!.y + caixa!.height).toBeLessThanOrEqual(900);
      await page.screenshot({ path: info.outputPath(`cadastro-pf-${width}.png`), animations: 'disabled' });
    }

    const criacao = page.waitForResponse(resposta => resposta.request().method() === 'POST'
      && new URL(resposta.url()).pathname.endsWith('/v1/clientes'));
    await cadastrar.click();
    const respostaCriacao = await criacao;
    expect(respostaCriacao.status()).toBe(201);
    expect(respostaCriacao.request().postDataJSON()?.cpf).toBe(cpf);
    expect(respostaCriacao.request().postDataJSON()?.sexo).toBe('F');
    expect(respostaCriacao.request().postDataJSON()?.documentoEstrangeiro).toBe(documentoEstrangeiro);
    clienteId = idDaResposta(await respostaCriacao.json());
    const leituraClienteCriado = await page.request.get(`${apiURL}/v1/clientes/${clienteId}`, { headers });
    expect(leituraClienteCriado.status()).toBe(200);
    const clienteCriado = await leituraClienteCriado.json();
    expect((clienteCriado?.data ?? clienteCriado).cpf).toBe(cpf);
    expect((clienteCriado?.data ?? clienteCriado).sexo).toBe('F');
    expect((clienteCriado?.data ?? clienteCriado).documentoEstrangeiro).toBe(documentoEstrangeiro);
    await expect(cadastro).toBeHidden({ timeout: 20_000 });

    const abrirFiltro = page.locator('main button.nt-clients-outline[aria-expanded]');
    const filtro = page.getByRole('dialog', { name: 'Filtro avançado de clientes', exact: true });
    await abrirFiltro.click();
    const genero = filtro.getByRole('combobox', { name: 'Gênero', exact: true });
    await genero.selectOption('F');
    const buscaGeneroFeminino = page.waitForResponse(resposta => {
      const url = new URL(resposta.url());
      return resposta.request().method() === 'GET' && url.pathname.endsWith('/v1/clientes')
        && url.searchParams.get('sexo') === 'F' && !url.searchParams.has('busca');
    });
    await filtro.getByRole('button', { name: /Filtrar$/ }).click();
    const respostaGeneroFeminino = await buscaGeneroFeminino;
    expect(respostaGeneroFeminino.status()).toBe(200);
    expect(respostaGeneroFeminino.request().headers().authorization).toMatch(/^Bearer\s+\S+/);
    const payloadGeneroFeminino = await respostaGeneroFeminino.json();
    const paginaGeneroFeminino = payloadGeneroFeminino?.data ?? payloadGeneroFeminino;
    expect(paginaGeneroFeminino.totalElements).toBeGreaterThan(0);
    expect((paginaGeneroFeminino.content ?? []).every((cliente: any) => cliente.sexo === 'F')).toBe(true);

    const buscaNomeFeminino = page.waitForResponse(resposta => {
      const url = new URL(resposta.url());
      return resposta.request().method() === 'GET' && url.pathname.endsWith('/v1/clientes')
        && url.searchParams.get('busca') === nome && url.searchParams.get('sexo') === 'F';
    });
    await page.getByRole('searchbox', { name: 'Pesquisar clientes', exact: true }).fill(nome);
    const respostaNomeFeminino = await buscaNomeFeminino;
    expect(respostaNomeFeminino.status()).toBe(200);
    const payloadNomeFeminino = await respostaNomeFeminino.json();
    const paginaNomeFeminino = payloadNomeFeminino?.data ?? payloadNomeFeminino;
    expect(paginaNomeFeminino.totalElements).toBe(1);
    expect((paginaNomeFeminino.content ?? []).map((cliente: any) => Number(cliente.id))).toEqual([clienteId]);
    expect(paginaNomeFeminino.content[0]?.sexo).toBe('F');

    await abrirFiltro.click();
    await genero.selectOption('M');
    const buscaNomeMasculino = page.waitForResponse(resposta => {
      const url = new URL(resposta.url());
      return resposta.request().method() === 'GET' && url.pathname.endsWith('/v1/clientes')
        && url.searchParams.get('busca') === nome && url.searchParams.get('sexo') === 'M';
    });
    await filtro.getByRole('button', { name: /Filtrar$/ }).click();
    const respostaNomeMasculino = await buscaNomeMasculino;
    expect(respostaNomeMasculino.status()).toBe(200);
    const payloadNomeMasculino = await respostaNomeMasculino.json();
    const paginaNomeMasculino = payloadNomeMasculino?.data ?? payloadNomeMasculino;
    expect(paginaNomeMasculino.totalElements).toBe(0);

    await abrirFiltro.click();
    const resetGenero = page.waitForResponse(resposta => {
      const url = new URL(resposta.url());
      return resposta.request().method() === 'GET' && url.pathname.endsWith('/v1/clientes')
        && url.searchParams.get('busca') === nome && !url.searchParams.has('sexo');
    });
    await filtro.getByRole('button', { name: 'Resetar', exact: true }).click();
    const respostaResetGenero = await resetGenero;
    expect(respostaResetGenero.status()).toBe(200);
    const payloadResetGenero = await respostaResetGenero.json();
    const paginaResetGenero = payloadResetGenero?.data ?? payloadResetGenero;
    expect(paginaResetGenero.totalElements).toBe(1);
    expect((paginaResetGenero.content ?? []).map((cliente: any) => Number(cliente.id))).toEqual([clienteId]);
    await filtro.getByRole('button', { name: 'Cancelar', exact: true }).click();

    await page.getByRole('button', { name: nome, exact: true }).click();
    await expect(page).toHaveURL(/\/cliente\/editar\/\d+/);
    const nomeEdicao = page.getByPlaceholder('Informe um nome completo', { exact: true });
    await expect(nomeEdicao).toHaveValue(nome, { timeout: 20_000 });
    await nomeEdicao.fill(nomeEditado);
    const edicao = page.waitForResponse(resposta => resposta.request().method() === 'PUT'
      && /\/v1\/clientes\/\d+$/.test(new URL(resposta.url()).pathname));
    await page.getByRole('button', { name: 'Salvar cliente', exact: true }).click();
    expect((await edicao).ok()).toBe(true);
    const leituraClienteEditado = await page.request.get(`${apiURL}/v1/clientes/${clienteId}`, { headers });
    expect(leituraClienteEditado.status()).toBe(200);
    const clienteEditado = await leituraClienteEditado.json();
    expect((clienteEditado?.data ?? clienteEditado).cpf).toBe(cpf);
    await abrirClientes(page);
    await pesquisar(page, nomeEditado);
    await expect(page.getByRole('button', { name: nomeEditado, exact: true })).toBeVisible();

    const lixeira = page.getByRole('button', { name: 'Excluir cliente ' + nomeEditado, exact: true });
    await lixeira.click();
    const confirmar = page.getByRole('dialog', { name: 'Excluir cliente', exact: true });
    await expect(confirmar.getByText(nomeEditado, { exact: false })).toBeVisible();
    await confirmar.getByRole('button', { name: 'Cancelar', exact: true }).click();
    await expect(lixeira).toBeVisible();
    await lixeira.click();
    const exclusao = page.waitForResponse(resposta => resposta.request().method() === 'DELETE'
      && /\/v1\/clientes\/\d+$/.test(new URL(resposta.url()).pathname));
    await confirmar.getByRole('button', { name: 'Excluir cliente', exact: true }).click();
    expect((await exclusao).status()).toBe(204);
    await expect(page.getByRole('heading', { name: 'Nenhum resultado encontrado' })).toBeVisible();
  } finally {
    if (clienteId) {
      const limpeza = await page.request.delete(`${apiURL}/v1/clientes/${clienteId}`, { headers });
      expect([204, 404]).toContain(limpeza.status());
    }
  }
});

test('cadastro PJ, filtro por nome fantasia e vínculos com contato e veículo', { tag: ["@regression","@write","@clientes"] }, async ({ page, apiURL }, info) => {
  test.setTimeout(180_000);
  page.setDefaultTimeout(20_000);
  const nomeFantasiaBase = 'Oficina PJ QA ' + Date.now();
  const nomeFantasia = `${nomeFantasiaBase} ${'F'.repeat(255 - nomeFantasiaBase.length - 1)}`;
  const razao = nomeFantasiaBase + ' Ltda';
  const emailContato = `contato-pj-${Date.now()}@example.test`;
  const termoContato = emailContato.slice(0, emailContato.indexOf('@')).toUpperCase();
  const cnpj = gerarCnpjValido(Date.now());
  const cnpjFormatado = formatarCnpj(cnpj);
  const inscricaoMunicipal = `IM-QA-${Date.now().toString(36)}`.padEnd(20, '7').slice(0, 20);
  const inscricaoEstadual = `IE-QA-${Date.now().toString(36)}`.padEnd(20, '8').slice(0, 20);
  const numeroApolice = `POL-QA-${Date.now().toString(36)}`.padEnd(80, '9').slice(0, 80);
  let consultasBrasilApi = 0;
  await page.route('https://brasilapi.com.br/api/cnpj/v1/**', async rota => {
    consultasBrasilApi++;
    await rota.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
  });
  await abrirClientes(page);
  const { headers } = await autenticarApi(page);
  const temaInicialEscuro = await page.locator('html').evaluate(element => element.classList.contains('theme-dark'));
  if (temaInicialEscuro) {
    await page.getByRole('button', { name: /Abrir menu do usuário/ }).click();
    await page.getByRole('button', { name: 'Tema claro', exact: true }).click();
  }
  await expect(page.locator('html')).not.toHaveClass(/theme-dark/);
  let clienteId: number | undefined;
  let placa: string | undefined;
  let criacoesCliente = 0;
  let gravacoesContatoPorId = 0;
  page.on('request', requisicao => {
    const caminho = new URL(requisicao.url()).pathname;
    if (requisicao.method() === 'POST' && caminho.endsWith('/v1/clientes')) criacoesCliente++;
    if (/\/v1\/clientes\/\d+\/contatos(?:\/\d+)?$/.test(caminho)
      && ['POST', 'PUT', 'DELETE'].includes(requisicao.method())) gravacoesContatoPorId++;
  });
  try {
    const nomeFantasiaAcimaDoLimite = `Cliente fantasia limite QA ${Date.now()}`;
    const rejeicaoNomeFantasiaAcimaDoLimite = await page.request.post(`${apiURL}/v1/clientes`, {
      headers,
      data: {
        tipoCliente: 'PESSOA_JURIDICA',
        nomeCompleto: nomeFantasiaAcimaDoLimite,
        razaoSocial: nomeFantasiaAcimaDoLimite,
        nomeFantasia: 'F'.repeat(256),
      },
    });
    expect(rejeicaoNomeFantasiaAcimaDoLimite.status()).toBe(422);
    const buscaNomeFantasiaAcimaDoLimite = await page.request.get(`${apiURL}/v1/clientes`, {
      headers,
      params: { busca: nomeFantasiaAcimaDoLimite },
    });
    expect(buscaNomeFantasiaAcimaDoLimite.status()).toBe(200);
    const payloadNomeFantasiaAcimaDoLimite = await buscaNomeFantasiaAcimaDoLimite.json();
    const paginaNomeFantasiaAcimaDoLimite = payloadNomeFantasiaAcimaDoLimite?.data ?? payloadNomeFantasiaAcimaDoLimite;
    expect(paginaNomeFantasiaAcimaDoLimite.totalElements).toBe(0);

    await page.getByRole('button', { name: 'Novo cliente', exact: true }).click();
    let cadastro = page.getByRole('dialog').filter({ hasText: 'Cadastro de cliente' });
    const nomeCancelado = `Rascunho cancelado QA ${Date.now()}`;
    await cadastro.getByPlaceholder('Informe o nome completo', { exact: true }).fill(nomeCancelado);
    await cadastro.getByRole('button', { name: /Adicionar contato$/ }).click();
    const contatoCancelado = page.getByRole('dialog', { name: 'Criação do contato', exact: true });
    await contatoCancelado.getByRole('textbox', { name: /^Nome/ }).fill('Contato descartado');
    await contatoCancelado.getByRole('button', { name: /Adicionar contato$/ }).click();
    await contatoCancelado.getByRole('combobox', { name: /Tipo de contato/ }).selectOption({ label: 'Outros' });
    await contatoCancelado.getByPlaceholder('Informe o contato').fill(`cancelado-${Date.now()}@example.test`);
    await contatoCancelado.getByRole('button', { name: /Cadastrar contato$/ }).click();
    await expect(contatoCancelado).toBeHidden();
    await cadastro.getByRole('button', { name: 'Cancelar', exact: true }).click();
    await expect(cadastro).toBeHidden();
    expect(criacoesCliente).toBe(0);
    expect(gravacoesContatoPorId).toBe(0);

    await page.getByRole('button', { name: 'Novo cliente', exact: true }).click();
    cadastro = page.getByRole('dialog').filter({ hasText: 'Cadastro de cliente' });
    await expect(cadastro.getByPlaceholder('Informe o nome completo', { exact: true })).toHaveValue('');
    await expect(cadastro.locator('.nt-ref-contact-row')).toHaveCount(0);
    await cadastro.getByRole('button', { name: 'Pessoa jurídica', exact: true }).click();
    const tipoContribuinte = cadastro.getByRole('combobox', { name: 'Tipo de contribuinte', exact: true });
    await expect(tipoContribuinte).toHaveValue('CONTRIBUINTE_ICMS');
    for (const valor of ['NAO_CONTRIBUINTE', 'CONTRIBUINTE_ICMS', 'CONTRIBUINTE_ISENTO']) {
      await tipoContribuinte.selectOption(valor);
      await expect(tipoContribuinte).toHaveValue(valor);
    }
    await page.screenshot({ path: info.outputPath('cliente-pj-indicador-isencao.png') });
    await cadastro.getByPlaceholder('Informe a razão social', { exact: true }).fill(razao);
    const campoNomeFantasia = cadastro.getByPlaceholder('Informe o nome fantasia', { exact: true });
    await expect(campoNomeFantasia).toHaveAttribute('maxlength', '255');
    expect(nomeFantasia).toHaveLength(255);
    await campoNomeFantasia.fill(nomeFantasia);
    await expect(campoNomeFantasia).toHaveValue(nomeFantasia);
    await campoNomeFantasia.press('Home');
    await expect(page.locator('.nt-toast-config .p-toast-message')).toHaveCount(0, { timeout: 10_000 });
    await page.screenshot({ path: info.outputPath('cliente-nome-fantasia-255.png') });
    await campoNomeFantasia.pressSequentially('X');
    await expect(campoNomeFantasia).toHaveValue(nomeFantasia);
    const campoInscricaoMunicipal = cadastro.getByPlaceholder('Informe a inscrição municipal', { exact: true });
    await expect(campoInscricaoMunicipal).toHaveAttribute('maxlength', '20');
    await campoInscricaoMunicipal.fill(inscricaoMunicipal);
    await expect(campoInscricaoMunicipal).toHaveValue(inscricaoMunicipal);
    await page.screenshot({ path: info.outputPath('cliente-inscricao-municipal-20.png') });
    const campoInscricaoEstadual = cadastro.getByPlaceholder('Informe a inscrição estadual', { exact: true });
    await expect(campoInscricaoEstadual).toHaveAttribute('maxlength', '20');
    await campoInscricaoEstadual.fill(inscricaoEstadual);
    await expect(campoInscricaoEstadual).toHaveValue(inscricaoEstadual);
    await campoInscricaoEstadual.scrollIntoViewIfNeeded();
    await page.screenshot({ path: info.outputPath('cliente-inscricao-estadual-20.png') });
    const campoNumeroApolice = cadastro.getByPlaceholder('Informe o número da apólice', { exact: true });
    await expect(campoNumeroApolice).toHaveAttribute('maxlength', '80');
    expect(numeroApolice).toHaveLength(80);
    await campoNumeroApolice.fill(numeroApolice);
    await expect(campoNumeroApolice).toHaveValue(numeroApolice);
    await campoNumeroApolice.scrollIntoViewIfNeeded();
    await page.screenshot({ path: info.outputPath('cliente-numero-apolice-80.png') });
    const selecionarOpcaoLegal = async (rotulo: string, opcoes: ('Sim' | 'Não')[]) => {
      const linha = cadastro.locator('.nt-ref-legal-row').filter({ hasText: rotulo });
      const botaoSim = linha.getByRole('button', { name: 'Sim', exact: true });
      const botaoNao = linha.getByRole('button', { name: 'Não', exact: true });
      for (const opcao of opcoes) {
        const selecionado = opcao === 'Sim' ? botaoSim : botaoNao;
        const outro = opcao === 'Sim' ? botaoNao : botaoSim;
        await selecionado.click();
        await expect(selecionado).toHaveClass(/active/);
        await expect(outro).not.toHaveClass(/active/);
      }
    };
    await selecionarOpcaoLegal('É um órgão público?', ['Sim', 'Não', 'Sim']);
    await selecionarOpcaoLegal('Haverá retenção de ISS para o cliente?', ['Sim', 'Não', 'Sim']);
    await selecionarOpcaoLegal('Haverá retenção de IRRF/CSLL para o cliente?', ['Sim', 'Não', 'Sim']);
    await selecionarOpcaoLegal('Mostrar alerta de LGPD ao editar/salvar a ordem de serviço?', ['Sim', 'Não', 'Sim']);
    const autorizacaoLgpd = cadastro.locator('.nt-ref-legal-row').filter({ hasText: 'Autoriza uso de dados (LGPD)' });
    const semDecisaoLgpd = autorizacaoLgpd.getByRole('button', { name: 'Sem decisão', exact: true });
    const simLgpd = autorizacaoLgpd.getByRole('button', { name: 'Sim', exact: true });
    const naoLgpd = autorizacaoLgpd.getByRole('button', { name: 'Não', exact: true });
    await expect(semDecisaoLgpd).toHaveClass(/active/);
    await simLgpd.click();
    await expect(simLgpd).toHaveClass(/active/);
    await expect(semDecisaoLgpd).not.toHaveClass(/active/);
    await naoLgpd.click();
    await expect(naoLgpd).toHaveClass(/active/);
    await expect(simLgpd).not.toHaveClass(/active/);
    await semDecisaoLgpd.click();
    await expect(semDecisaoLgpd).toHaveClass(/active/);
    await expect(naoLgpd).not.toHaveClass(/active/);
    await autorizacaoLgpd.scrollIntoViewIfNeeded();
    await page.screenshot({ path: info.outputPath('cliente-opcoes-legais-pj.png') });
    const documentoCnpj = cadastro.getByPlaceholder('Informe um CNPJ', { exact: true });
    const cnpjInvalido = '00.000.000/0000-00';
    await documentoCnpj.fill(cnpjInvalido);
    await expect(documentoCnpj).toHaveValue(cnpjInvalido);
    const validacaoCnpjInvalido = page.waitForResponse(resposta => {
      const url = new URL(resposta.url());
      return url.pathname.endsWith('/v1/util/documentos/validar')
        && url.searchParams.get('valor') === cnpjInvalido
        && url.searchParams.get('tipo') === 'Jurídica';
    });
    await documentoCnpj.blur();
    const respostaValidacaoCnpjInvalido = await validacaoCnpjInvalido;
    expect(respostaValidacaoCnpjInvalido.status()).toBe(200);
    const corpoValidacaoCnpjInvalido = await respostaValidacaoCnpjInvalido.json();
    expect(corpoValidacaoCnpjInvalido?.data ?? corpoValidacaoCnpjInvalido).toBe(false);
    await expect(page.locator('.nt-toast-config').getByText('O CNPJ informado não parece ser válido.', { exact: true }))
      .toBeVisible();
    expect(consultasBrasilApi).toBe(0);

    const nomeCnpjInvalidoApi = `Cliente PJ CNPJ inválido QA ${Date.now()}`;
    const rejeicaoCnpjInvalido = await page.request.post(`${apiURL}/v1/clientes`, {
      headers,
      data: {
        tipoCliente: 'PESSOA_JURIDICA',
        nomeCompleto: nomeCnpjInvalidoApi,
        razaoSocial: nomeCnpjInvalidoApi,
        cnpj: '00000000000000',
      },
    });
    expect(rejeicaoCnpjInvalido.status()).toBe(400);
    const consultaCnpjInvalido = await page.request.get(`${apiURL}/v1/clientes`, {
      headers,
      params: { busca: nomeCnpjInvalidoApi },
    });
    expect(consultaCnpjInvalido.status()).toBe(200);
    const payloadConsultaCnpjInvalido = await consultaCnpjInvalido.json();
    const paginaCnpjInvalido = payloadConsultaCnpjInvalido?.data ?? payloadConsultaCnpjInvalido;
    expect(paginaCnpjInvalido.totalElements).toBe(0);

    const validacaoCnpj = page.waitForResponse(resposta => {
      const url = new URL(resposta.url());
      return url.pathname.endsWith('/v1/util/documentos/validar')
        && url.searchParams.get('valor') === cnpjFormatado
        && url.searchParams.get('tipo') === 'Jurídica';
    });
    const buscaBrasilApi = page.waitForRequest(requisicao =>
      requisicao.url().startsWith('https://brasilapi.com.br/api/cnpj/v1/'));
    await documentoCnpj.fill(cnpjFormatado);
    await documentoCnpj.blur();
    const respostaValidacaoCnpj = await validacaoCnpj;
    expect(respostaValidacaoCnpj.status()).toBe(200);
    const corpoValidacaoCnpj = await respostaValidacaoCnpj.json();
    expect(corpoValidacaoCnpj?.data ?? corpoValidacaoCnpj).toBe(true);
    await buscaBrasilApi;
    expect(consultasBrasilApi).toBe(1);
    await expect(documentoCnpj).toHaveValue(cnpjFormatado);
    await documentoCnpj.evaluate(element => element.scrollIntoView({ block: 'center', inline: 'nearest' }));
    await expect(page.locator('.nt-toast-config .p-toast-message')).toHaveCount(0, { timeout: 10_000 });
    await page.screenshot({ path: info.outputPath('cliente-cnpj-validado.png'), mask: [documentoCnpj], maskColor: '#dce6f1' });
    await cadastro.getByRole('button', { name: /Adicionar contato$/ }).click();
    const contato = page.getByRole('dialog', { name: 'Criação do contato', exact: true });
    await contato.getByRole('textbox', { name: /^Nome/ }).fill('Contato fictício');
    await contato.getByRole('button', { name: /Adicionar contato$/ }).click();
    await contato.getByRole('combobox', { name: /Tipo de contato/ }).selectOption({ label: 'Outros' });
    await contato.getByPlaceholder('Informe o contato').fill(emailContato);
    await contato.getByRole('button', { name: /Cadastrar contato$/ }).click();
    await expect(contato).toBeHidden();
    const contatoOriginal = cadastro.locator('.nt-ref-contact-row').filter({ hasText: emailContato });
    await expect(contatoOriginal).toBeVisible();
    await contatoOriginal.getByRole('button', { name: 'Editar', exact: true }).click();
    const editarContatoPendente = page.getByRole('dialog', { name: 'Editar contato', exact: true });
    await expect(editarContatoPendente.getByPlaceholder('Informe o contato', { exact: true })).toHaveValue(emailContato);
    await editarContatoPendente.getByRole('textbox', { name: /^Nome/ }).fill('Contato fictício editado');
    await editarContatoPendente.getByRole('button', { name: 'Salvar alterações', exact: true }).click();
    await expect(editarContatoPendente).toBeHidden();
    await expect(contatoOriginal).toContainText('Contato fictício editado');

    const emailContatoRemovido = `remover-pj-${Date.now()}@example.test`;
    await cadastro.getByRole('button', { name: /Adicionar contato$/ }).click();
    const contatoRemovido = page.getByRole('dialog', { name: 'Criação do contato', exact: true });
    await contatoRemovido.getByRole('textbox', { name: /^Nome/ }).fill('Contato temporário');
    await contatoRemovido.getByRole('button', { name: /Adicionar contato$/ }).click();
    await contatoRemovido.getByRole('combobox', { name: /Tipo de contato/ }).selectOption({ label: 'Outros' });
    await contatoRemovido.getByPlaceholder('Informe o contato').fill(emailContatoRemovido);
    await contatoRemovido.getByRole('button', { name: /Cadastrar contato$/ }).click();
    await expect(contatoRemovido).toBeHidden();
    const linhaContatoRemovido = cadastro.locator('.nt-ref-contact-row').filter({ hasText: emailContatoRemovido });
    await expect(linhaContatoRemovido).toBeVisible();
    await linhaContatoRemovido.getByRole('button', { name: 'Remover contato', exact: true }).click();
    await expect(linhaContatoRemovido).toHaveCount(0);
    await expect(cadastro.locator('.nt-ref-contact-row')).toHaveCount(1);
    expect(gravacoesContatoPorId).toBe(0);
    await cadastro.locator('section.nt-ref-client-section').filter({ hasText: 'Contato fictício editado' })
      .screenshot({ path: info.outputPath('cliente-contato-editado-removido.png') });

    const criacaoContatoApi = page.waitForResponse(resposta => resposta.request().method() === 'POST'
      && /\/v1\/clientes\/\d+\/contatos$/.test(new URL(resposta.url()).pathname));
    const criacao = page.waitForResponse(resposta => resposta.request().method() === 'POST'
      && new URL(resposta.url()).pathname.endsWith('/v1/clientes'));
    await cadastro.getByRole('button', { name: /Cadastrar cliente$/ }).click();
    const respostaCriacao = await criacao;
    expect(respostaCriacao.status()).toBe(201);
    expect(respostaCriacao.request().postDataJSON()?.cnpj).toBe(cnpj);
    expect(respostaCriacao.request().postDataJSON()?.nomeFantasia).toBe(nomeFantasia);
    expect(respostaCriacao.request().postDataJSON()?.indicadorIsencao).toBe('CONTRIBUINTE_ISENTO');
    expect(respostaCriacao.request().postDataJSON()?.inscricaoMunicipal).toBe(inscricaoMunicipal);
    expect(respostaCriacao.request().postDataJSON()?.inscricaoEstadual).toBe(inscricaoEstadual);
    expect(respostaCriacao.request().postDataJSON()?.numeroApolice).toBe(numeroApolice);
    expect(respostaCriacao.request().postDataJSON()).toMatchObject({
      orgaoPublico: true, retencaoIss: true, retencaoIrrfCsll: true, alertaLgpd: true, autorizacaoLgpd: null,
    });
    clienteId = idDaResposta(await respostaCriacao.json());
    const leituraCnpj = await page.request.get(`${apiURL}/v1/clientes/${clienteId}`, { headers });
    expect(leituraCnpj.status()).toBe(200);
    const clienteCnpj = await leituraCnpj.json();
    expect(String((clienteCnpj?.data ?? clienteCnpj)?.cnpj ?? '').replace(/\D/g, '')).toBe(cnpj);
    expect((clienteCnpj?.data ?? clienteCnpj).nomeFantasia).toBe(nomeFantasia);
    expect((clienteCnpj?.data ?? clienteCnpj).indicadorIsencao).toBe('CONTRIBUINTE_ISENTO');
    expect((clienteCnpj?.data ?? clienteCnpj).inscricaoMunicipal).toBe(inscricaoMunicipal);
    expect((clienteCnpj?.data ?? clienteCnpj).inscricaoEstadual).toBe(inscricaoEstadual);
    expect((clienteCnpj?.data ?? clienteCnpj).numeroApolice).toBe(numeroApolice);
    expect(clienteCnpj?.data ?? clienteCnpj).toMatchObject({
      orgaoPublico: true, retencaoIss: true, retencaoIrrfCsll: true, alertaLgpd: true, autorizacaoLgpd: null,
    });
    await expect(cadastro).toBeHidden({ timeout: 20_000 });
    const respostaContatoCriado = await criacaoContatoApi;
    expect(respostaContatoCriado.status()).toBe(201);
    expect(criacoesCliente).toBe(1);
    expect(gravacoesContatoPorId).toBe(1);
    const consultaContatosCliente = await page.request.get(`${apiURL}/v1/clientes/${clienteId}/contatos`, { headers });
    expect(consultaContatosCliente.status()).toBe(200);
    const payloadContatosCliente = await consultaContatosCliente.json();
    const listaContatosCliente = payloadContatosCliente?.data?.content ?? payloadContatosCliente?.content ?? payloadContatosCliente?.data ?? [];
    expect(listaContatosCliente).toHaveLength(1);
    expect(listaContatosCliente[0]?.nome).toBe('Contato fictício editado');
    expect(listaContatosCliente[0]?.contato ?? listaContatosCliente[0]?.valor).toBe(emailContato);
    await page.reload({ waitUntil: 'commit' });
    await aguardarClientes(page);

    const abrirFiltro = page.locator('main button.nt-clients-outline[aria-expanded]');
    await abrirFiltro.click();
    const filtro = page.getByRole('dialog', { name: 'Filtro avançado de clientes', exact: true });
    await expect(abrirFiltro).toHaveAttribute('aria-expanded', 'true');
    await page.screenshot({ path: info.outputPath('filtro-avancado-fechamento.png') });
    await filtro.getByPlaceholder('Informe um nome fantasia').click();
    await expect(filtro).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(filtro).toBeHidden();
    await expect(abrirFiltro).toHaveAttribute('aria-expanded', 'false');
    await abrirFiltro.click();
    await filtro.getByRole('button', { name: 'Fechar filtro', exact: true }).click();
    await expect(filtro).toBeHidden();
    await expect(abrirFiltro).toHaveAttribute('aria-expanded', 'false');
    await abrirFiltro.click();
    await filtro.getByRole('button', { name: 'Cancelar', exact: true }).click();
    await expect(filtro).toBeHidden();
    await abrirFiltro.click();
    await page.locator('.nt-ref-drawer-mask').click({ position: { x: 4, y: 4 } });
    await expect(filtro).toBeHidden();
    await abrirFiltro.click();
    await filtro.getByPlaceholder('Informe um cpf ou cnpj', { exact: true }).fill(cnpjFormatado);
    const buscaPorCnpj = page.waitForResponse(resposta => {
      const url = new URL(resposta.url());
      return resposta.request().method() === 'GET' && url.pathname.endsWith('/v1/clientes')
        && url.searchParams.get('cpf') === cnpjFormatado;
    });
    await filtro.getByRole('button', { name: /Filtrar$/ }).click();
    const respostaBuscaCnpj = await buscaPorCnpj;
    expect(respostaBuscaCnpj.status()).toBe(200);
    expect(respostaBuscaCnpj.request().headers().authorization).toMatch(/^Bearer\s+\S+/);
    const payloadBuscaCnpj = await respostaBuscaCnpj.json();
    const paginaBuscaCnpj = payloadBuscaCnpj?.data ?? payloadBuscaCnpj;
    const clientesBuscaCnpj = paginaBuscaCnpj?.content ?? paginaBuscaCnpj?.data?.content ?? [];
    expect(paginaBuscaCnpj.totalElements).toBe(1);
    expect(clientesBuscaCnpj.map((cliente: any) => Number(cliente.id))).toEqual([clienteId]);
    expect(String(clientesBuscaCnpj[0]?.cnpj ?? '').replace(/\D/g, '')).toBe(cnpj);
    await expect(page.getByRole('button', { name: razao, exact: true })).toBeVisible();

    await abrirFiltro.click();
    await filtro.getByPlaceholder('Informe um cpf ou cnpj', { exact: true }).fill(cnpj.slice(0, 8));
    const buscaDocumentoParcial = page.waitForResponse(resposta => {
      const url = new URL(resposta.url());
      return resposta.request().method() === 'GET' && url.pathname.endsWith('/v1/clientes')
        && url.searchParams.get('cpf') === cnpj.slice(0, 8);
    });
    await filtro.getByRole('button', { name: /Filtrar$/ }).click();
    const respostaBuscaParcial = await buscaDocumentoParcial;
    expect(respostaBuscaParcial.status()).toBe(200);
    const payloadBuscaParcial = await respostaBuscaParcial.json();
    const paginaBuscaParcial = payloadBuscaParcial?.data ?? payloadBuscaParcial;
    const clientesBuscaParcial = paginaBuscaParcial?.content ?? paginaBuscaParcial?.data?.content ?? [];
    expect(paginaBuscaParcial.totalElements).toBe(0);
    expect(clientesBuscaParcial).toHaveLength(0);

    await abrirFiltro.click();
    await filtro.getByPlaceholder('Informe um cpf ou cnpj', { exact: true }).clear();
    await filtro.getByPlaceholder('Contato', { exact: true }).fill(termoContato);
    const buscaPorContato = page.waitForResponse(resposta => {
      const url = new URL(resposta.url());
      return resposta.request().method() === 'GET' && url.pathname.endsWith('/v1/clientes')
        && url.searchParams.get('contato') === termoContato;
    });
    await filtro.getByRole('button', { name: /Filtrar$/ }).click();
    const respostaBuscaContato = await buscaPorContato;
    expect(respostaBuscaContato.status()).toBe(200);
    expect(respostaBuscaContato.request().headers().authorization).toMatch(/^Bearer\s+\S+/);
    const payloadBuscaContato = await respostaBuscaContato.json();
    const paginaBuscaContato = payloadBuscaContato?.data ?? payloadBuscaContato;
    const clientesBuscaContato = paginaBuscaContato?.content ?? paginaBuscaContato?.data?.content ?? [];
    expect(paginaBuscaContato.totalElements).toBe(1);
    expect(clientesBuscaContato.map((cliente: any) => Number(cliente.id))).toEqual([clienteId]);

    await abrirFiltro.click();
    const contatoInexistente = `contato-inexistente-${Date.now()}`;
    await filtro.getByPlaceholder('Contato', { exact: true }).fill(contatoInexistente);
    const buscaContatoInexistente = page.waitForResponse(resposta => {
      const url = new URL(resposta.url());
      return resposta.request().method() === 'GET' && url.pathname.endsWith('/v1/clientes')
        && url.searchParams.get('contato') === contatoInexistente;
    });
    await filtro.getByRole('button', { name: /Filtrar$/ }).click();
    const respostaContatoInexistente = await buscaContatoInexistente;
    expect(respostaContatoInexistente.status()).toBe(200);
    const payloadContatoInexistente = await respostaContatoInexistente.json();
    const paginaContatoInexistente = payloadContatoInexistente?.data ?? payloadContatoInexistente;
    expect(paginaContatoInexistente.totalElements).toBe(0);

    await abrirFiltro.click();
    await filtro.getByPlaceholder('Contato', { exact: true }).clear();
    await filtro.getByPlaceholder('Informe um cpf ou cnpj', { exact: true }).fill(cnpjFormatado);
    const tipoPessoa = filtro.getByRole('combobox', { name: 'Tipo de pessoa', exact: true });
    await tipoPessoa.selectOption({ label: 'Pessoa Jurídica' });
    const buscaPorTipoJuridico = page.waitForResponse(resposta => {
      const url = new URL(resposta.url());
      return resposta.request().method() === 'GET' && url.pathname.endsWith('/v1/clientes')
        && url.searchParams.get('cpf') === cnpjFormatado
        && url.searchParams.get('tipoCliente') === 'PESSOA_JURIDICA';
    });
    await filtro.getByRole('button', { name: /Filtrar$/ }).click();
    const respostaTipoJuridico = await buscaPorTipoJuridico;
    expect(respostaTipoJuridico.status()).toBe(200);
    expect(respostaTipoJuridico.request().headers().authorization).toMatch(/^Bearer\s+\S+/);
    const payloadTipoJuridico = await respostaTipoJuridico.json();
    const paginaTipoJuridico = payloadTipoJuridico?.data ?? payloadTipoJuridico;
    const clientesTipoJuridico = paginaTipoJuridico?.content ?? paginaTipoJuridico?.data?.content ?? [];
    expect(paginaTipoJuridico.totalElements).toBe(1);
    expect(clientesTipoJuridico.map((cliente: any) => Number(cliente.id))).toEqual([clienteId]);
    expect(clientesTipoJuridico[0]?.tipoCliente).toBe('PESSOA_JURIDICA');

    await abrirFiltro.click();
    await tipoPessoa.selectOption({ label: 'Pessoa Física' });
    const buscaTipoFisicoDivergente = page.waitForResponse(resposta => {
      const url = new URL(resposta.url());
      return resposta.request().method() === 'GET' && url.pathname.endsWith('/v1/clientes')
        && url.searchParams.get('cpf') === cnpjFormatado
        && url.searchParams.get('tipoCliente') === 'PESSOA_FISICA';
    });
    await filtro.getByRole('button', { name: /Filtrar$/ }).click();
    const respostaTipoFisicoDivergente = await buscaTipoFisicoDivergente;
    expect(respostaTipoFisicoDivergente.status()).toBe(200);
    const payloadTipoFisicoDivergente = await respostaTipoFisicoDivergente.json();
    const paginaTipoFisicoDivergente = payloadTipoFisicoDivergente?.data ?? payloadTipoFisicoDivergente;
    expect(paginaTipoFisicoDivergente.totalElements).toBe(0);

    await abrirFiltro.click();
    await filtro.getByPlaceholder('Informe um cpf ou cnpj', { exact: true }).clear();
    await tipoPessoa.selectOption({ label: 'Selecione um tipo de pessoa' });
    await filtro.getByPlaceholder('Contato', { exact: true }).clear();
    await filtro.getByPlaceholder('Informe um nome fantasia').fill(nomeFantasia);
    await expect(filtro).toBeVisible();
    const filtragem = page.waitForResponse(resposta => {
      const url = new URL(resposta.url());
      return url.pathname.endsWith('/v1/clientes') && url.searchParams.get('nomeFantasia') === nomeFantasia;
    });
    await filtro.getByRole('button', { name: /Filtrar$/ }).click();
    expect((await filtragem).ok()).toBe(true);
    const cadastroPj = page.getByRole('button', { name: razao, exact: true });
    await expect(cadastroPj).toBeVisible();
    const listaVeiculosVaziaPromise = page.waitForResponse(resposta => {
      const url = new URL(resposta.url());
      return resposta.request().method() === 'GET' && url.pathname.endsWith('/v1/veiculos')
        && url.searchParams.get('clienteId') === String(clienteId);
    });
    const categoria = page.getByRole('row').filter({ has: cadastroPj }).locator('.nt-ref-category-picker');
    const categoriaCabeNaColuna = await categoria.evaluate(botao => {
      const coluna = botao.closest('td')!.getBoundingClientRect();
      const caixa = botao.getBoundingClientRect();
      return caixa.width > 0 && caixa.left >= coluna.left && caixa.right <= coluna.right;
    });
    expect(categoriaCabeNaColuna).toBe(true);
    await page.screenshot({ path: info.outputPath('listagem-pj-filtrada.png') });
    await cadastroPj.click();
    await expect(page.getByPlaceholder('Informe a razão social', { exact: true })).toHaveValue(razao, { timeout: 20_000 });
    const respostaVeiculosVazios = await listaVeiculosVaziaPromise;
    expect(respostaVeiculosVazios.status()).toBe(200);
    expect(respostaVeiculosVazios.request().headers().authorization).toMatch(/^Bearer\s+\S+/);
    const payloadVeiculosVazios = await respostaVeiculosVazios.json();
    expect(payloadVeiculosVazios?.data ?? payloadVeiculosVazios).toEqual([]);
    await page.getByRole('tab', { name: 'Contatos', exact: true }).click();
    await expect(page.getByRole('cell', { name: emailContato, exact: true })).toBeVisible({ timeout: 20_000 });
    await page.getByRole('tab', { name: 'Veículos', exact: true }).click();
    const painelVeiculos = page.locator('.nt-client-vehicles');
    await expect(painelVeiculos.getByText('Nenhum veículo vinculado a este cliente.', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Novo veículo', exact: true }).click();
    const veiculo = page.getByRole('dialog').filter({ has: page.getByRole('heading', { name: 'Criação do veículo' }) });
    placa = 'QAC' + String(Date.now() % 10000).padStart(4, '0');
    await expect(veiculo.getByRole('heading', { name: 'Criação do veículo', exact: true })).toBeVisible();
    await expect(veiculo.locator('.nt-ref-customer-trigger')).toContainText(nomeFantasiaBase);
    await veiculo.getByRole('combobox', { name: 'Identificação do veículo' }).selectOption({ label: 'Preencher manualmente' });
    await veiculo.getByPlaceholder('ABC1D23', { exact: true }).fill(placa);
    await veiculo.getByRole('textbox', { name: 'Marca', exact: true }).fill('Marca QA');
    await veiculo.getByRole('textbox', { name: 'Modelo', exact: true }).fill('Modelo QA cadastrado no cliente');
    const criacaoVeiculo = page.waitForResponse(resposta => resposta.request().method() === 'POST'
      && new URL(resposta.url()).pathname.endsWith('/v1/veiculos'));
    const recargaVeiculos = page.waitForResponse(resposta => {
      const url = new URL(resposta.url());
      return resposta.request().method() === 'GET' && url.pathname.endsWith('/v1/veiculos')
        && url.searchParams.get('clienteId') === String(clienteId);
    });
    await veiculo.getByRole('button', { name: /Salvar$/ }).click();
    const respostaCriacaoVeiculo = await criacaoVeiculo;
    expect(respostaCriacaoVeiculo.status()).toBe(201);
    expect(respostaCriacaoVeiculo.request().postDataJSON()).toMatchObject({ placa, clienteId });
    const respostaRecargaVeiculos = await recargaVeiculos;
    expect(respostaRecargaVeiculos.status()).toBe(200);
    expect(respostaRecargaVeiculos.request().headers().authorization).toMatch(/^Bearer\s+\S+/);
    const payloadVeiculosPersistidos = await respostaRecargaVeiculos.json();
    const veiculosPersistidos = payloadVeiculosPersistidos?.data ?? payloadVeiculosPersistidos;
    expect(veiculosPersistidos).toHaveLength(1);
    expect(veiculosPersistidos[0]).toMatchObject({ placa, clienteId });
    const veiculoId = Number(veiculosPersistidos[0].id);
    expect(Number.isSafeInteger(veiculoId) && veiculoId > 0).toBe(true);
    await expect(veiculo).toBeHidden({ timeout: 20_000 });
    await expect(page.getByRole('button', { name: new RegExp(placa) })).toBeVisible();
    const toastVeiculoSalvo = page.locator('.nt-toast-config .p-toast-message');
    await expect(toastVeiculoSalvo).toContainText('Veículo salvo com sucesso!');
    await toastVeiculoSalvo.locator('button').click();
    await expect(toastVeiculoSalvo).toHaveCount(0);
    await page.screenshot({ path: info.outputPath('veiculo-vinculado.png') });

    const buscaVeiculo = painelVeiculos.getByRole('searchbox', { name: 'Buscar por placa', exact: true });
    await buscaVeiculo.fill(placa.toLowerCase());
    await expect(painelVeiculos.getByRole('button', { name: new RegExp(placa) })).toBeVisible();
    await painelVeiculos.getByRole('button', { name: 'Filtrar', exact: true }).click();
    await expect(painelVeiculos.getByRole('button', { name: new RegExp(placa) })).toBeVisible();
    await page.screenshot({ path: info.outputPath('cliente-veiculo-busca-relatorio.png') });
    const csvVeiculosPromise = page.waitForEvent('download');
    await painelVeiculos.getByRole('button', { name: /Gerar relatório/ }).click();
    const csvVeiculos = await csvVeiculosPromise;
    expect(csvVeiculos.suggestedFilename()).toBe('relatorio-veiculos-cliente.csv');
    const caminhoCsvVeiculos = await csvVeiculos.path();
    expect(caminhoCsvVeiculos).not.toBeNull();
    const conteudoCsvVeiculos = await readFile(caminhoCsvVeiculos!, 'utf8');
    expect(conteudoCsvVeiculos.startsWith('\uFEFF')).toBe(true);
    expect(conteudoCsvVeiculos).toContain('"Modelo do veículo";"Placa";"Marca";"Ano de fabricação";"Ano do modelo"');
    expect(conteudoCsvVeiculos).toContain(`"Modelo QA cadastrado no cliente";"${placa}";"Marca QA"`);

    await painelVeiculos.getByRole('searchbox', { name: 'Buscar por placa', exact: true }).fill(`nao-${placa.toLowerCase()}`);
    await painelVeiculos.getByRole('searchbox', { name: 'Buscar por placa', exact: true }).press('Enter');
    await expect(painelVeiculos.getByText('Nenhum veículo encontrado.', { exact: true })).toBeVisible();
    await painelVeiculos.getByRole('searchbox', { name: 'Buscar por placa', exact: true }).clear();
    await painelVeiculos.getByRole('button', { name: 'Filtrar', exact: true }).click();
    const botaoVeiculo = painelVeiculos.getByRole('button', { name: new RegExp(placa) });
    await expect(botaoVeiculo).toBeVisible();
    await botaoVeiculo.click();
    await expect(page.getByRole('heading', { name: 'Edição do veículo', exact: true })).toBeVisible();
    await expect(page.getByPlaceholder('ABC1D23', { exact: true })).toHaveValue(placa);
    await page.getByRole('button', { name: 'Fechar cadastro', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Edição do veículo', exact: true })).toBeHidden();

    await abrirClientes(page);
    await abrirFiltro.click();
    const filtroPlaca = page.getByRole('dialog', { name: 'Filtro avançado de clientes', exact: true });
    const campoPlaca = filtroPlaca.getByPlaceholder('Informe uma placa', { exact: true });
    await campoPlaca.fill(placa.toLowerCase());
    await expect(campoPlaca).toHaveValue(placa.toUpperCase());
    const buscaPlaca = page.waitForResponse(resposta => {
      const url = new URL(resposta.url());
      return resposta.request().method() === 'GET' && url.pathname.endsWith('/v1/clientes')
        && url.searchParams.get('placa') === placa.toUpperCase();
    });
    await filtroPlaca.getByRole('button', { name: /Filtrar$/ }).click();
    const respostaBuscaPlaca = await buscaPlaca;
    expect(respostaBuscaPlaca.status()).toBe(200);
    expect(respostaBuscaPlaca.request().headers().authorization).toMatch(/^Bearer\s+\S+/);
    const payloadBuscaPlaca = await respostaBuscaPlaca.json();
    const paginaBuscaPlaca = payloadBuscaPlaca?.data ?? payloadBuscaPlaca;
    expect(paginaBuscaPlaca.totalElements).toBe(1);
    expect((paginaBuscaPlaca.content ?? []).map((cliente: any) => Number(cliente.id))).toEqual([clienteId]);

    await abrirFiltro.click();
    const placaInexistente = `NEN${Date.now().toString(36).slice(-5)}`;
    await campoPlaca.fill(placaInexistente.toLowerCase());
    const buscaPlacaInexistente = page.waitForResponse(resposta => {
      const url = new URL(resposta.url());
      return resposta.request().method() === 'GET' && url.pathname.endsWith('/v1/clientes')
        && url.searchParams.get('placa') === placaInexistente.toUpperCase();
    });
    await filtroPlaca.getByRole('button', { name: /Filtrar$/ }).click();
    const respostaPlacaInexistente = await buscaPlacaInexistente;
    expect(respostaPlacaInexistente.status()).toBe(200);
    const payloadPlacaInexistente = await respostaPlacaInexistente.json();
    const paginaPlacaInexistente = payloadPlacaInexistente?.data ?? payloadPlacaInexistente;
    expect(paginaPlacaInexistente.totalElements).toBe(0);

    const recargaClientesSemFiltros = page.waitForResponse(resposta => {
      const url = new URL(resposta.url());
      return resposta.request().method() === 'GET' && url.pathname.endsWith('/v1/clientes')
        && !url.searchParams.has('placa') && !url.searchParams.has('nomeFantasia');
    });
    await page.locator('.nt-clients-toolbar').getByRole('button', { name: 'Limpar filtros', exact: true }).click();
    expect((await recargaClientesSemFiltros).status()).toBe(200);
    await pesquisar(page, razao);
    await expect(cadastroPj).toBeVisible();
    await cadastroPj.click();
    await expect(page.getByPlaceholder('Informe a razão social', { exact: true })).toHaveValue(razao, { timeout: 20_000 });
    await page.getByRole('tab', { name: 'Veículos', exact: true }).click();
    const linhaVeiculo = page.locator('.nt-client-vehicles').getByRole('row').filter({ hasText: placa! });
    await expect(linhaVeiculo).toBeVisible();
    await linhaVeiculo.getByRole('button', { name: 'Excluir veículo', exact: true }).click();
    const confirmacaoExclusaoVeiculo = page.getByRole('dialog', { name: 'Excluir veículo', exact: true });
    await expect(confirmacaoExclusaoVeiculo).toContainText(`Deseja excluir o veículo “Modelo QA cadastrado no cliente”?`);
    await confirmacaoExclusaoVeiculo.getByRole('button', { name: 'Cancelar', exact: true }).click();
    await expect(linhaVeiculo).toBeVisible();
    await linhaVeiculo.getByRole('button', { name: 'Excluir veículo', exact: true }).click();
    const exclusaoVeiculo = page.waitForResponse(resposta => resposta.request().method() === 'DELETE'
      && new URL(resposta.url()).pathname.endsWith(`/v1/veiculos/${veiculoId}`));
    const recargaAposExclusaoVeiculo = page.waitForResponse(resposta => {
      const url = new URL(resposta.url());
      return resposta.request().method() === 'GET' && url.pathname.endsWith('/v1/veiculos')
        && url.searchParams.get('clienteId') === String(clienteId);
    });
    await page.getByRole('dialog', { name: 'Excluir veículo', exact: true })
      .getByRole('button', { name: 'Excluir veículo', exact: true }).click();
    expect((await exclusaoVeiculo).status()).toBe(204);
    expect((await recargaAposExclusaoVeiculo).status()).toBe(200);
    await expect(page.locator('.nt-client-vehicles').getByText('Nenhum veículo vinculado a este cliente.', { exact: true })).toBeVisible();
    const leituraVeiculoExcluido = await page.request.get(`${apiURL}/v1/veiculos/${veiculoId}`, { headers });
    expect(leituraVeiculoExcluido.status()).toBe(404);
  } finally {
    if (clienteId) {
      const listaVeiculos = await page.request.get(`${apiURL}/v1/veiculos`, {
        headers,
        params: { clienteId },
      });
      if (listaVeiculos.ok()) {
        const body = await listaVeiculos.json();
        const veiculos = Array.isArray(body) ? body : body?.data?.content ?? body?.data ?? [];
        for (const veiculo of veiculos) {
          if (placa && String(veiculo.placa ?? '').toUpperCase() === placa.toUpperCase()) {
            const limpezaVeiculo = await page.request.delete(`${apiURL}/v1/veiculos/${veiculo.id}`, { headers });
            expect(limpezaVeiculo.status()).toBe(204);
          }
        }
      }
      const limpezaCliente = await page.request.delete(`${apiURL}/v1/clientes/${clienteId}`, { headers });
      expect([204, 404]).toContain(limpezaCliente.status());
    }
  }
});

test('edita dados cadastrais e conclui CRUD de contatos e endereços pela tela do cliente', {
  tag: ['@regression', '@write', '@clientes', '@business'],
}, async ({ page, apiURL }, info) => {
  test.setTimeout(240_000);
  page.setDefaultTimeout(15_000);
  page.setDefaultNavigationTimeout(45_000);
  await abrirClientes(page);
  const { headers } = await autenticarApi(page);
  const sufixo = Date.now().toString(36);
  const clienteInicial = `Cliente edição QA ${sufixo}`;
  const clienteEditado = `${clienteInicial} atualizado`;
  const apiCliente = `${apiURL}/v1/clientes`;
  let clienteId: number | undefined;
  let contatoId: number | undefined;
  let enderecoId: number | undefined;
  let categoriaRapidaId: number | undefined;
  let postsCategoriaRapida = 0;
  const descricaoCategoriaRapida = `Categoria rápida QA ${sufixo}`;
  page.on('request', requisicao => {
    if (requisicao.method() === 'POST'
      && new URL(requisicao.url()).pathname.endsWith('/v1/itens-configuracao')) postsCategoriaRapida++;
  });

  await page.route('https://viacep.com.br/ws/01310100/json/', route => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({
      cep: '01310-100', logradouro: 'Avenida Paulista', complemento: '', unidade: '',
      bairro: 'Bela Vista', localidade: 'São Paulo', uf: 'SP', estado: 'São Paulo',
      regiao: 'Sudeste', ibge: '3550308', gia: '1004', ddd: '11', siafi: '7107',
    }),
  }));

  try {
    const criado = await page.request.post(apiCliente, {
      headers,
      data: { tipoCliente: 'PESSOA_FISICA', nomeCompleto: clienteInicial, status: 'ATIVO' },
    });
    expect(criado.status()).toBe(201);
    clienteId = idDaResposta(await criado.json());

    await page.goto(`/cliente/editar/${clienteId}`, { waitUntil: 'commit' });
    const nome = page.getByPlaceholder('Informe um nome completo', { exact: true });
    await expect(nome).toHaveValue(clienteInicial, { timeout: 20_000 });

    const grupoSituacaoCliente = page.getByRole('group', { name: 'Situação do cliente', exact: true });
    const botaoAtivarCliente = grupoSituacaoCliente.getByRole('button', { name: 'Ativado', exact: true });
    const botaoDesativarCliente = grupoSituacaoCliente.getByRole('button', { name: 'Desativado', exact: true });
    await botaoDesativarCliente.click();
    await expect(botaoDesativarCliente).toHaveAttribute('aria-pressed', 'true');
    await expect(botaoAtivarCliente).toHaveAttribute('aria-pressed', 'false');
    await page.screenshot({ path: info.outputPath('cliente-situacao-desativada.png') });
    const atualizacaoSituacaoInativa = page.waitForResponse(resposta => resposta.request().method() === 'PUT'
      && new URL(resposta.url()).pathname.endsWith(`/v1/clientes/${clienteId}`));
    await page.getByRole('button', { name: 'Salvar cliente', exact: true }).click();
    expect((await atualizacaoSituacaoInativa).status()).toBe(200);
    const consultaSituacaoInativa = await page.request.get(`${apiCliente}/${clienteId}`, { headers });
    expect(consultaSituacaoInativa.status()).toBe(200);
    expect((await consultaSituacaoInativa.json())?.data?.status).toBe('INATIVO');

    await botaoAtivarCliente.click();
    await expect(botaoAtivarCliente).toHaveAttribute('aria-pressed', 'true');
    await expect(botaoDesativarCliente).toHaveAttribute('aria-pressed', 'false');
    const atualizacaoSituacaoAtiva = page.waitForResponse(resposta => resposta.request().method() === 'PUT'
      && new URL(resposta.url()).pathname.endsWith(`/v1/clientes/${clienteId}`));
    await page.getByRole('button', { name: 'Salvar cliente', exact: true }).click();
    expect((await atualizacaoSituacaoAtiva).status()).toBe(200);
    const consultaSituacaoAtiva = await page.request.get(`${apiCliente}/${clienteId}`, { headers });
    expect(consultaSituacaoAtiva.status()).toBe(200);
    expect((await consultaSituacaoAtiva.json())?.data?.status).toBe('ATIVO');
    await page.screenshot({ path: info.outputPath('cliente-situacao-ativada.png') });

    const gatilhoCategoria = page.locator('.nt-client-category-trigger');
    const carregamentoCategorias = page.waitForResponse(resposta => {
      const url = new URL(resposta.url());
      return resposta.request().method() === 'GET'
        && url.pathname.endsWith('/v1/itens-configuracao')
        && url.searchParams.get('grupo') === 'CLIENTE_CATEGORIA';
    });
    await gatilhoCategoria.click();
    const respostaCategorias = await carregamentoCategorias;
    expect(respostaCategorias.status()).toBe(200);
    expect(respostaCategorias.request().headers().authorization).toMatch(/^Bearer\s+\S+/);
    await expect(gatilhoCategoria).toHaveAttribute('aria-expanded', 'true');
    const popoverCategoria = page.getByRole('group', { name: 'Categorias do cliente', exact: true });
    await expect(popoverCategoria).toBeVisible();
    await gatilhoCategoria.click();
    await expect(gatilhoCategoria).toHaveAttribute('aria-expanded', 'false');
    await gatilhoCategoria.click();
    await expect(popoverCategoria).toBeVisible();
    await popoverCategoria.locator('.nt-client-category-create-trigger').click();

    const formularioCategoriaRapida = popoverCategoria.locator('.nt-client-category-create-form');
    const campoCategoriaRapida = formularioCategoriaRapida.getByPlaceholder('Nome da categoria', { exact: true });
    const botaoCriarCategoriaRapida = formularioCategoriaRapida.getByRole('button', { name: 'Criar e selecionar', exact: true });
    await expect(gatilhoCategoria).toHaveAttribute('aria-expanded', 'true');
    await expect(formularioCategoriaRapida).toBeVisible();
    await expect(campoCategoriaRapida).toHaveAttribute('maxlength', '100');
    await campoCategoriaRapida.fill('A');
    await expect(botaoCriarCategoriaRapida).toBeDisabled();
    await campoCategoriaRapida.fill(`Rascunho categoria QA ${sufixo}`);
    await formularioCategoriaRapida.getByRole('button', { name: 'Cancelar', exact: true }).click();
    await expect(formularioCategoriaRapida).toBeHidden();
    expect(postsCategoriaRapida).toBe(0);

    await popoverCategoria.locator('.nt-client-category-create-trigger').click();
    await expect(formularioCategoriaRapida).toBeVisible();
    await expect(campoCategoriaRapida).toHaveValue('');
    const grupoCores = formularioCategoriaRapida.getByRole('group', { name: 'Cor da categoria', exact: true });
    const corPadrao = grupoCores.getByRole('button', { name: 'Selecionar cor #4367E8', exact: true });
    const corSelecionada = grupoCores.getByRole('button', { name: 'Selecionar cor #12B886', exact: true });
    await expect(corPadrao).toHaveAttribute('aria-pressed', 'true');
    await campoCategoriaRapida.fill(descricaoCategoriaRapida);
    await corSelecionada.click();
    await expect(corSelecionada).toHaveAttribute('aria-pressed', 'true');
    await expect(corPadrao).toHaveAttribute('aria-pressed', 'false');
    const criacaoCategoriaRapida = page.waitForResponse(resposta => resposta.request().method() === 'POST'
      && new URL(resposta.url()).pathname.endsWith('/v1/itens-configuracao'));
    await botaoCriarCategoriaRapida.click();
    const respostaCategoriaRapida = await criacaoCategoriaRapida;
    expect(respostaCategoriaRapida.status()).toBe(201);
    expect(respostaCategoriaRapida.request().headers().authorization).toMatch(/^Bearer\s+\S+/);
    expect(respostaCategoriaRapida.request().postDataJSON()).toEqual({
      grupo: 'CLIENTE_CATEGORIA', descricao: descricaoCategoriaRapida, cor: '#12B886',
    });
    expect(postsCategoriaRapida).toBe(1);
    categoriaRapidaId = idDaResposta(await respostaCategoriaRapida.json());
    await expect(popoverCategoria).toBeHidden();
    await expect(gatilhoCategoria).toContainText(descricaoCategoriaRapida);
    await expect(gatilhoCategoria.locator('.nt-client-category-color')).toHaveCSS('background-color', 'rgb(18, 184, 134)');
    await gatilhoCategoria.click();
    const opcaoCategoriaRapida = popoverCategoria.getByRole('option', { name: descricaoCategoriaRapida, exact: true });
    await expect(opcaoCategoriaRapida).toHaveAttribute('aria-selected', 'true');
    await page.screenshot({ path: info.outputPath('cliente-categoria-rapida.png') });
    await opcaoCategoriaRapida.click();
    await expect(gatilhoCategoria).toHaveAttribute('aria-expanded', 'false');

    await nome.fill(clienteEditado);
    await page.getByLabel('País do cliente').selectOption('Portugal');
    const nascimento = page.getByRole('combobox', { name: 'Data de nascimento', exact: true });
    await nascimento.pressSequentially('14/05/1985');
    await nascimento.press('Tab');
    await page.getByPlaceholder('Informe um RG', { exact: true }).fill('123456789');
    await page.getByRole('combobox', { name: 'Estado civil' }).selectOption({ label: 'Casado(a)' });
    await page.getByRole('combobox', { name: 'Gênero' }).selectOption({ label: 'Feminino' });
    await page.getByPlaceholder('Informe uma Observação', { exact: true }).fill('Preferência de atendimento pela manhã.');
    await page.getByPlaceholder('Informe uma profissão', { exact: true }).fill('Engenheira');
    await page.getByPlaceholder('Informe um número apólice', { exact: true }).fill(`AP-${sufixo}`);
    await page.getByPlaceholder('Informe um limite de crédito', { exact: true }).fill('350.75');
    await page.getByRole('combobox', { name: 'Como nos conheceu?' }).selectOption('SITE');
    await page.getByPlaceholder('https://meusite.com', { exact: true }).fill('https://qa.example.test/clientes');
    await page.getByLabel('Locadora de veículo?', { exact: true }).check();

    const legal = page.locator('section.cliente-edicao-legal');
    const escolher = async (rotulo: string, opcoes: string[]) => {
      const linha = legal.locator('.cliente-edicao-linha-legal').filter({ hasText: rotulo });
      for (const opcao of opcoes) {
        await linha.getByRole('button', { name: opcao, exact: true }).click();
        await expect(linha.locator('button.ativa')).toHaveCount(1);
      }
    };
    await escolher('É um órgão público?', ['Sim', 'Não']);
    await escolher('Haverá retenção de ISS para o cliente?', ['Sim', 'Não']);
    await escolher('Haverá retenção de IRRF/CSLL para o cliente?', ['Sim', 'Não']);
    await escolher('Mostrar alerta de LGPD ao editar/salvar a ordem de serviço?', ['Sim', 'Não']);
    await escolher('Autoriza uso de dados (LGPD)', ['Sem decisão', 'Não', 'Sim']);

    const atualizacao = page.waitForResponse(resposta => resposta.request().method() === 'PUT'
      && new URL(resposta.url()).pathname.endsWith(`/v1/clientes/${clienteId}`));
    await page.getByRole('button', { name: 'Salvar cliente', exact: true }).click();
    expect((await atualizacao).status()).toBe(200);

    const consultaCliente = await page.request.get(`${apiCliente}/${clienteId}`, { headers });
    expect(consultaCliente.status()).toBe(200);
    const payloadCliente = await consultaCliente.json();
    expect(payloadCliente?.data ?? payloadCliente).toMatchObject({
      nomeCompleto: clienteEditado,
      categoria: descricaoCategoriaRapida,
      pais: 'Portugal',
      dataNascimento: '1985-05-14',
      rg: '123456789',
      estadoCivil: 'CASADO',
      sexo: 'F',
      observacoesGerais: 'Preferência de atendimento pela manhã.',
      profissao: 'Engenheira',
      numeroApolice: `AP-${sufixo}`,
      limiteCredito: 350.75,
      comoNosConheceu: 'SITE',
      site: 'https://qa.example.test/clientes',
      locadoraVeiculos: true,
      orgaoPublico: false,
      retencaoIss: false,
      retencaoIrrfCsll: false,
      alertaLgpd: false,
      autorizacaoLgpd: true,
    });

    await gatilhoCategoria.click();
    const removerCategoria = popoverCategoria.getByRole('option', { name: 'Remover categoria', exact: true });
    await expect(removerCategoria).toBeVisible();
    await removerCategoria.click();
    await expect(gatilhoCategoria).toHaveAttribute('aria-expanded', 'false');
    await expect(gatilhoCategoria).toContainText('Selecionar');
    await page.screenshot({ path: info.outputPath('cliente-categoria-removida.png') });
    const salvamentoSemCategoria = page.waitForResponse(resposta => resposta.request().method() === 'PUT'
      && new URL(resposta.url()).pathname.endsWith(`/v1/clientes/${clienteId}`));
    await page.getByRole('button', { name: 'Salvar cliente', exact: true }).click();
    expect((await salvamentoSemCategoria).status()).toBe(200);
    const consultaSemCategoria = await page.request.get(`${apiCliente}/${clienteId}`, { headers });
    expect(consultaSemCategoria.status()).toBe(200);
    const clienteSemCategoria = await consultaSemCategoria.json();
    expect((clienteSemCategoria?.data ?? clienteSemCategoria).categoria).toBeFalsy();

    const linhaAutorizacao = legal.locator('.cliente-edicao-linha-legal').filter({ hasText: 'Autoriza uso de dados (LGPD)' });
    await linhaAutorizacao.getByRole('button', { name: 'Não', exact: true }).click();
    await expect(linhaAutorizacao.locator('button.ativa')).toHaveCount(1);
    const salvarNegacaoConsentimento = page.waitForResponse(resposta => resposta.request().method() === 'PUT'
      && new URL(resposta.url()).pathname.endsWith(`/v1/clientes/${clienteId}`));
    await page.getByRole('button', { name: 'Salvar cliente', exact: true }).click();
    expect((await salvarNegacaoConsentimento).status()).toBe(200);
    const consultaNegacaoConsentimento = await page.request.get(`${apiCliente}/${clienteId}`, { headers });
    expect(consultaNegacaoConsentimento.status()).toBe(200);
    const payloadNegacaoConsentimento = await consultaNegacaoConsentimento.json();
    expect((payloadNegacaoConsentimento?.data ?? payloadNegacaoConsentimento).autorizacaoLgpd).toBe(false);

    await linhaAutorizacao.getByRole('button', { name: 'Sem decisão', exact: true }).click();
    await expect(linhaAutorizacao.locator('button.ativa')).toHaveCount(1);
    const salvarSemDecisaoConsentimento = page.waitForResponse(resposta => resposta.request().method() === 'PUT'
      && new URL(resposta.url()).pathname.endsWith(`/v1/clientes/${clienteId}`));
    await page.getByRole('button', { name: 'Salvar cliente', exact: true }).click();
    expect((await salvarSemDecisaoConsentimento).status()).toBe(200);
    const consultaSemDecisaoConsentimento = await page.request.get(`${apiCliente}/${clienteId}`, { headers });
    expect(consultaSemDecisaoConsentimento.status()).toBe(200);
    const payloadSemDecisaoConsentimento = await consultaSemDecisaoConsentimento.json();
    expect((payloadSemDecisaoConsentimento?.data ?? payloadSemDecisaoConsentimento).autorizacaoLgpd).toBeNull();

    await page.getByRole('tab', { name: 'Contatos', exact: true }).click();
    const tabelaContatos = page.locator('.nt-client-record-contacts-table');
    await expect(tabelaContatos).toBeVisible({ timeout: 20_000 });
    const clienteContatos = `${apiCliente}/${clienteId}/contatos`;
    const listarContatosDoCliente = async () => {
      const resposta = await page.request.get(clienteContatos, { headers, params: { page: 0, size: 100 } });
      expect(resposta.status()).toBe(200);
      const corpo = await resposta.json();
      return corpo?.data?.content ?? corpo?.content ?? corpo?.data ?? [];
    };
    expect(await listarContatosDoCliente()).toHaveLength(0);
    await page.getByRole('button', { name: '+ Adicionar Contato', exact: true }).click();
    const contatoCancelado = page.getByRole('dialog', { name: 'Criação do contato', exact: true });
    await contatoCancelado.getByRole('textbox', { name: /^Nome/ }).fill(`Rascunho de contato ${sufixo}`);
    await contatoCancelado.getByRole('button', { name: 'Cancelar', exact: true }).click();
    await expect(contatoCancelado).toBeHidden();
    expect(await listarContatosDoCliente()).toHaveLength(0);

    await page.getByRole('button', { name: '+ Adicionar Contato', exact: true }).click();
    const contatoDialog = page.getByRole('dialog', { name: 'Criação do contato', exact: true });
    await expect(contatoDialog).toBeVisible();
    expect(await violacoesAxeWcagAaNosTemas(page, ['.nt-ref-contact-dialog']),
      'axe-core WCAG 2.2 AA do drawer de criação de contato').toEqual({ claro: [], escuro: [] });
    await contatoDialog.getByRole('button', { name: /Adicionar contato/ }).click();
    await contatoDialog.getByRole('button', { name: 'Remover meio de contato', exact: true }).click();
    await expect(contatoDialog.getByRole('button', { name: /Adicionar contato/ })).toBeVisible();
    await contatoDialog.getByRole('button', { name: /Adicionar contato/ }).click();
    await contatoDialog.getByRole('textbox', { name: /^Nome/ }).fill(`Contato QA ${sufixo}`);
    await contatoDialog.getByRole('combobox', { name: 'Sexo' }).selectOption('F');
    await contatoDialog.getByLabel('Data de nascimento do contato').fill('1990-11-23');
    await contatoDialog.getByLabel('Grupo de contato principal?').check();
    await contatoDialog.getByRole('combobox', { name: 'Tipo de contato' }).selectOption({ label: 'WhatsApp' });
    await contatoDialog.getByPlaceholder('Informe o contato', { exact: true }).fill('11987654321');
    const criacaoContato = page.waitForResponse(resposta => resposta.request().method() === 'POST'
      && new URL(resposta.url()).pathname.endsWith(`/v1/clientes/${clienteId}/contatos`));
    await contatoDialog.getByRole('button', { name: /Cadastrar contato/ }).click();
    const respostaContato = await criacaoContato;
    expect(respostaContato.status()).toBe(201);
    const payloadContato = await respostaContato.json();
    contatoId = Number(payloadContato?.data?.id ?? payloadContato?.id);
    expect(Number.isSafeInteger(contatoId) && contatoId > 0).toBe(true);
    const contatosCriados = await page.request.get(clienteContatos, { headers, params: { page: 0, size: 100 } });
    expect(contatosCriados.status()).toBe(200);
    const listaContatos = await contatosCriados.json();
    const contatoPersistido = (listaContatos?.data?.content ?? listaContatos?.content ?? []).find((item: any) => item.id === contatoId);
    expect(contatoPersistido).toMatchObject({
      tipoContato: 'WHATSAPP', contato: '11987654321', nome: `Contato QA ${sufixo}`,
      sexo: 'F', dataNascimento: '1990-11-23', grupoPrincipal: true,
    });

    const nomeContatoAtualizado = `Contato QA editado ${sufixo}`;
    const linhaContato = tabelaContatos.locator('tbody tr').filter({ hasText: '98765-4321' });
    await linhaContato.locator('button[title="Editar Contato"]').click();
    const editarContato = page.getByRole('dialog', { name: 'Editar contato', exact: true });
    expect(await violacoesAxeWcagAaNosTemas(page, ['.nt-ref-contact-dialog']),
      'axe-core WCAG 2.2 AA do drawer de edição de contato').toEqual({ claro: [], escuro: [] });
    const nomeContato = editarContato.getByRole('textbox', { name: /^Nome/ });
    const valorContato = editarContato.getByPlaceholder('Informe o contato', { exact: true });
    await nomeContato.fill(nomeContatoAtualizado);
    await expect(nomeContato).toHaveValue(nomeContatoAtualizado);
    await valorContato.fill('11987654322');
    await expect(valorContato).toHaveValue('11987654322');
    const atualizacaoContato = page.waitForResponse(resposta => resposta.request().method() === 'PUT'
      && new URL(resposta.url()).pathname.endsWith(`/v1/clientes/${clienteId}/contatos/${contatoId}`));
    await editarContato.getByRole('button', { name: 'Salvar alterações', exact: true }).click();
    const respostaAtualizacaoContato = await atualizacaoContato;
    expect(respostaAtualizacaoContato.status()).toBe(200);
    expect(respostaAtualizacaoContato.request().postDataJSON()).toMatchObject({
      nome: nomeContatoAtualizado, contato: '11987654322', tipoContato: 'WHATSAPP',
    });

    const contatosAtualizados = await page.request.get(clienteContatos, { headers, params: { page: 0, size: 100 } });
    expect(contatosAtualizados.status()).toBe(200);
    const listaAtualizada = await contatosAtualizados.json();
    expect((listaAtualizada?.data?.content ?? listaAtualizada?.content ?? []).find((item: any) => item.id === contatoId))
      .toMatchObject({ nome: nomeContatoAtualizado, contato: '11987654322' });
    const linhaContatoAtualizada = tabelaContatos.locator('tbody tr').filter({ hasText: '98765-4322' });
    await linhaContatoAtualizada.locator('button[title="Excluir Contato"]').click();
    const confirmacao = page.locator('.nt-confirmacao-global');
    await expect(confirmacao).toBeVisible();
    const exclusaoContato = page.waitForResponse(resposta => resposta.request().method() === 'DELETE'
      && new URL(resposta.url()).pathname.endsWith(`/v1/clientes/${clienteId}/contatos/${contatoId}`));
    await confirmacao.getByRole('button', { name: 'Excluir contato', exact: true }).click();
    expect((await exclusaoContato).status()).toBe(204);
    contatoId = undefined;
    await expect(linhaContatoAtualizada).toBeHidden();

    await page.getByRole('tab', { name: 'Endereço', exact: true }).click();
    await page.getByRole('button', { name: /Novo endereço/ }).click();
    let enderecoDialog = page.getByRole('dialog', { name: 'Cadastro de endereço', exact: true });
    expect(await violacoesAxeWcagAaNosTemas(page, ['.nt-client-address-dialog']),
      'axe-core WCAG 2.2 AA do drawer de cadastro de endereço').toEqual({ claro: [], escuro: [] });
    await enderecoDialog.getByPlaceholder('Nome da rua, avenida ou estrada', { exact: true }).fill('Rascunho não salvo');
    await enderecoDialog.getByRole('button', { name: 'Cancelar', exact: true }).click();
    await expect(enderecoDialog).toBeHidden();

    await page.getByRole('button', { name: /Novo endereço/ }).click();
    enderecoDialog = page.getByRole('dialog', { name: 'Cadastro de endereço', exact: true });
    await expect(enderecoDialog.getByPlaceholder('Nome da rua, avenida ou estrada', { exact: true })).toHaveValue('');
    await enderecoDialog.getByLabel('CEP obrigatório').fill('123');
    await enderecoDialog.getByPlaceholder('Número do imóvel', { exact: true }).fill('1000');
    await enderecoDialog.getByRole('button', { name: /Cadastrar$/ }).click();
    await expect(page.locator('.nt-toast-config').getByText('CEP inválido', { exact: true })).toBeVisible();

    await enderecoDialog.getByLabel('CEP obrigatório').fill('01310-100');
    await expect(enderecoDialog.getByLabel('CEP obrigatório')).toHaveValue('01310-100');
    await expect(enderecoDialog.getByPlaceholder('Nome da rua, avenida ou estrada', { exact: true }))
      .toHaveValue('Avenida Paulista');
    await expect(enderecoDialog.getByPlaceholder('Nome do bairro', { exact: true })).toHaveValue('Bela Vista');
    await expect(enderecoDialog.getByPlaceholder('Informe a cidade', { exact: true })).toHaveValue('São Paulo');
    await enderecoDialog.getByPlaceholder('Número do imóvel', { exact: true }).fill('1000');
    await enderecoDialog.getByPlaceholder('Apartamento, bloco, sala, etc.', { exact: true }).fill('Conjunto 42');
    await enderecoDialog.getByPlaceholder('Informações adicionais para facilitar a localização', { exact: true })
      .fill('Acesso pela portaria da Avenida Paulista.');
    await enderecoDialog.locator('.nt-client-address-settings > div').filter({ hasText: 'Utilizar como endereço de entrega' })
      .getByRole('button', { name: 'Não', exact: true }).click();
    await enderecoDialog.locator('.nt-client-address-settings > div').filter({ hasText: 'Utilizar como endereço de entrega' })
      .getByRole('button', { name: 'Sim', exact: true }).click();
    await enderecoDialog.locator('.nt-client-address-settings > div').filter({ hasText: 'Definir como endereço principal' })
      .getByRole('button', { name: 'Não', exact: true }).click();
    await enderecoDialog.locator('.nt-client-address-settings > div').filter({ hasText: 'Definir como endereço principal' })
      .getByRole('button', { name: 'Sim', exact: true }).click();
    const criacaoEndereco = page.waitForResponse(resposta => resposta.request().method() === 'POST'
      && new URL(resposta.url()).pathname.endsWith(`/v1/clientes/${clienteId}/enderecos`));
    await enderecoDialog.getByRole('button', { name: /Cadastrar$/ }).click();
    const respostaEndereco = await criacaoEndereco;
    expect(respostaEndereco.status()).toBe(201);
    const payloadEndereco = await respostaEndereco.json();
    enderecoId = Number(payloadEndereco?.data?.id ?? payloadEndereco?.id);
    expect(Number.isSafeInteger(enderecoId) && enderecoId > 0).toBe(true);

    const clienteEnderecos = `${apiCliente}/${clienteId}/enderecos`;
    const enderecosCriados = await page.request.get(clienteEnderecos, { headers, params: { page: 0, size: 100 } });
    expect(enderecosCriados.status()).toBe(200);
    const listaEnderecos = await enderecosCriados.json();
    expect((listaEnderecos?.data?.content ?? listaEnderecos?.content ?? []).find((item: any) => item.id === enderecoId))
      .toMatchObject({
        cep: '01310100', logradouro: 'Avenida Paulista', numero: '1000', complemento: 'Conjunto 42',
        bairro: 'Bela Vista', cidade: 'São Paulo', estado: 'SP', descricao: 'Acesso pela portaria da Avenida Paulista.',
        enderecoEntrega: true, principal: true,
      });

    await page.getByRole('button', { name: /Editar endereço: Avenida Paulista/ }).click();
    enderecoDialog = page.getByRole('dialog', { name: 'Edição de endereço', exact: true });
    expect(await violacoesAxeWcagAaNosTemas(page, ['.nt-client-address-dialog']),
      'axe-core WCAG 2.2 AA do drawer de edição de endereço').toEqual({ claro: [], escuro: [] });
    await enderecoDialog.getByPlaceholder('Apartamento, bloco, sala, etc.', { exact: true }).fill('Sala 84');
    await enderecoDialog.locator('.nt-client-address-settings > div').filter({ hasText: 'Utilizar como endereço de entrega' })
      .getByRole('button', { name: 'Não', exact: true }).click();
    await enderecoDialog.locator('.nt-client-address-settings > div').filter({ hasText: 'Definir como endereço principal' })
      .getByRole('button', { name: 'Não', exact: true }).click();
    const atualizacaoEndereco = page.waitForResponse(resposta => resposta.request().method() === 'PUT'
      && new URL(resposta.url()).pathname.endsWith(`/v1/clientes/${clienteId}/enderecos/${enderecoId}`));
    await enderecoDialog.getByRole('button', { name: 'Salvar alterações', exact: true }).click();
    expect((await atualizacaoEndereco).status()).toBe(200);

    const enderecosAtualizados = await page.request.get(clienteEnderecos, { headers, params: { page: 0, size: 100 } });
    expect(enderecosAtualizados.status()).toBe(200);
    const listaAtualizadaEndereco = await enderecosAtualizados.json();
    const enderecoAtualizado = (listaAtualizadaEndereco?.data?.content ?? listaAtualizadaEndereco?.content ?? [])
      .find((item: any) => item.id === enderecoId);
    expect(enderecoAtualizado).toMatchObject({ complemento: 'Sala 84', enderecoEntrega: false, principal: false });

    const linhaEndereco = page.getByRole('button', { name: /Editar endereço: Avenida Paulista/ }).locator('xpath=ancestor::tr');
    const origem = new URL(page.url()).origin;
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write'], { origin: origem });
    await linhaEndereco.getByRole('button', { name: 'Copiar endereço', exact: true }).click();
    await expect(page.locator('.nt-toast-config').getByText('Endereço copiado', { exact: true })).toBeVisible();
    const enderecoCopiado = await page.evaluate(() => navigator.clipboard.readText());
    expect(enderecoCopiado).toBe([
      enderecoAtualizado.logradouro, enderecoAtualizado.numero, enderecoAtualizado.complemento,
      enderecoAtualizado.bairro, enderecoAtualizado.cidade, enderecoAtualizado.estado,
      enderecoAtualizado.cep, enderecoAtualizado.pais,
    ].filter(Boolean).join(', '));

    await page.evaluate(() => {
      (window as any).__qaMapUrl = '';
      window.open = ((url: string | URL) => {
        (window as any).__qaMapUrl = String(url);
        return null;
      }) as typeof window.open;
    });
    await linhaEndereco.getByRole('button', { name: 'Ver localização', exact: true }).click();
    const mapa = new URL(await page.evaluate(() => (window as any).__qaMapUrl as string));
    expect(mapa.origin).toBe('https://www.google.com');
    expect(mapa.pathname).toBe('/maps/search/');
    expect(mapa.searchParams.get('query')).toBe([
      enderecoAtualizado.logradouro, enderecoAtualizado.numero, enderecoAtualizado.bairro,
      enderecoAtualizado.cidade, enderecoAtualizado.estado, enderecoAtualizado.cep,
    ].filter(Boolean).join(', '));

    await linhaEndereco.getByRole('button', { name: 'Excluir endereço', exact: true }).click();
    const confirmacaoEndereco = page.locator('.nt-confirmacao-global');
    await expect(confirmacaoEndereco).toBeVisible();
    const exclusaoEndereco = page.waitForResponse(resposta => resposta.request().method() === 'DELETE'
      && new URL(resposta.url()).pathname.endsWith(`/v1/clientes/${clienteId}/enderecos/${enderecoId}`));
    await confirmacaoEndereco.getByRole('button', { name: 'Excluir endereço', exact: true }).click();
    expect((await exclusaoEndereco).status()).toBe(204);
    enderecoId = undefined;
    await expect(page.getByRole('button', { name: /Editar endereço: Avenida Paulista/ })).toBeHidden();
    await page.screenshot({ path: info.outputPath('cliente-enderecos-e-contatos-crud.png'), animations: 'disabled' });

    await page.locator('.nt-client-record-remove').click();
    const confirmacaoExclusaoCliente = page.locator('.nt-confirmacao-global');
    await expect(confirmacaoExclusaoCliente).toBeVisible();
    await expect(confirmacaoExclusaoCliente.getByText('Deseja excluir o cliente', { exact: false })).toBeVisible();
    await page.screenshot({ path: info.outputPath('cliente-exclusao-confirmacao.png') });
    const exclusaoClientePelaTela = page.waitForResponse(resposta => resposta.request().method() === 'DELETE'
      && new URL(resposta.url()).pathname.endsWith(`/v1/clientes/${clienteId}`));
    await confirmacaoExclusaoCliente.getByRole('button', { name: 'Excluir cliente', exact: true }).click();
    expect((await exclusaoClientePelaTela).status()).toBe(204);
    await expect(page).toHaveURL(/\/cliente\/listar(?:\?.*)?$/);
    const consultaClienteExcluido = await page.request.get(`${apiCliente}/${clienteId}`, { headers });
    expect(consultaClienteExcluido.status()).toBe(404);
    clienteId = undefined;
  } finally {
    if (clienteId) {
      for (const recurso of ['contatos', 'enderecos']) {
        const caminho = `${apiCliente}/${clienteId}/${recurso}`;
        const listagem = await page.request.get(caminho, { headers, params: { page: 0, size: 100 } });
        if (!listagem.ok()) continue;
        const corpo = await listagem.json();
        const itens = corpo?.data?.content ?? corpo?.content ?? corpo?.data ?? [];
        if (!Array.isArray(itens)) continue;
        for (const item of itens) {
          const limpeza = await page.request.delete(`${caminho}/${item.id}`, { headers });
          expect([204, 404]).toContain(limpeza.status());
        }
      }
      const limpezaCliente = await page.request.delete(`${apiCliente}/${clienteId}`, { headers });
      expect([204, 404]).toContain(limpezaCliente.status());
    }
    if (categoriaRapidaId) {
      const limpezaCategoria = await page.request.delete(`${apiURL}/v1/itens-configuracao/${categoriaRapidaId}`, {
        headers,
        params: { grupo: 'CLIENTE_CATEGORIA' },
      });
      expect([204, 404]).toContain(limpezaCategoria.status());
    }
  }
});

test('protege o rascunho ao voltar do cadastro e preserva os filtros da listagem', {
  tag: ['@regression', '@navigation', '@clientes'],
}, async ({ page }, info) => {
  let requisicoesDeCriacao = 0;
  page.on('request', request => {
    const url = new URL(request.url());
    if (request.method() === 'POST' && url.pathname.endsWith('/v1/clientes')) requisicoesDeCriacao++;
  });

  await page.goto('/cliente/cadastro?busca=QA-RASCUNHO-155&status=INATIVO', { waitUntil: 'commit' });
  await expect(page.getByRole('heading', { name: 'Novo Cliente', exact: true })).toBeVisible({ timeout: 20_000 });
  const nome = page.getByPlaceholder('Informe um nome completo', { exact: true });
  await nome.fill('Rascunho QA de navegação sem salvar');
  const voltar = page.getByRole('button', { name: 'Voltar para lista de clientes', exact: true });

  await voltar.click();
  const confirmacao = page.locator('.nt-confirmacao-global');
  await expect(confirmacao).toBeVisible({ timeout: 3_000 });
  await expect(confirmacao.getByText('serão perdidos', { exact: false })).toBeVisible();
  await page.screenshot({ path: info.outputPath('cliente-voltar-rascunho-confirmacao.png') });

  await confirmacao.getByRole('button', { name: 'Continuar editando', exact: true }).click();
  await expect(voltar).toBeVisible();
  await expect(nome).toHaveValue('Rascunho QA de navegação sem salvar');
  expect(requisicoesDeCriacao).toBe(0);

  await voltar.click();
  await expect(confirmacao).toBeVisible();
  await confirmacao.getByRole('button', { name: 'Descartar cadastro', exact: true }).click();
  await expect(page).toHaveURL(/\/cliente\/listar(?:\?.*)?$/);
  const destino = new URL(page.url());
  expect(destino.searchParams.get('busca')).toBe('QA-RASCUNHO-155');
  expect(destino.searchParams.get('status')).toBe('INATIVO');
  expect(requisicoesDeCriacao).toBe(0);
});

test('anexa, baixa e exclui documentos pela tela do cliente', {
  tag: ['@regression', '@write', '@clientes', '@security'],
}, async ({ page, apiURL }, info) => {
  test.setTimeout(180_000);
  page.setDefaultTimeout(15_000);
  await abrirClientes(page);
  const { headers } = await autenticarApi(page);
  const nomeCliente = `Cliente anexos QA ${Date.now().toString(36)}`;
  const apiClientes = `${apiURL}/v1/clientes`;
  let clienteId: number | undefined;
  try {
    const criado = await page.request.post(apiClientes, {
      headers,
      data: { tipoCliente: 'PESSOA_FISICA', nomeCompleto: nomeCliente, status: 'ATIVO' },
    });
    expect(criado.status()).toBe(201);
    clienteId = idDaResposta(await criado.json());
    const documentosUrl = `${apiClientes}/${clienteId}/documentos`;

    await page.goto(`/cliente/editar/${clienteId}`, { waitUntil: 'commit' });
    await expect(page.getByPlaceholder('Informe um nome completo', { exact: true }))
      .toHaveValue(nomeCliente, { timeout: 20_000 });
    await page.getByRole('button', { name: 'Anexos', exact: true }).click();
    const anexos = page.getByRole('dialog', { name: 'Anexos do cliente', exact: true });
    await expect(anexos.getByText('Não há dados', { exact: true })).toBeVisible();
    expect(await violacoesAxeWcagAaNosTemas(page, ['.nt-client-attachments-dialog']),
      'axe-core WCAG 2.2 AA do drawer de anexos').toEqual({ claro: [], escuro: [] });
    const seletorArquivo = anexos.locator('input[type="file"]');

    await seletorArquivo.setInputFiles({
      name: 'anexo-invalido.txt', mimeType: 'text/plain', buffer: Buffer.from('conteúdo não permitido'),
    });
    await expect(page.locator('.nt-toast-config').getByText('Envie PDF, JPG ou PNG com até 5 MB.', { exact: true }))
      .toBeVisible();
    const documentosAposArquivoInvalido = await page.request.get(documentosUrl, { headers });
    expect(documentosAposArquivoInvalido.status()).toBe(200);
    const documentosVazios = await documentosAposArquivoInvalido.json();
    expect(documentosVazios?.data?.totalElements ?? documentosVazios?.totalElements).toBe(0);

    const tamanhoMaximoAnexo = 5 * 1024 * 1024;
    const arquivoAcimaDoLimite = Buffer.alloc(tamanhoMaximoAnexo + 1, 0x20);
    Buffer.from('%PDF-1.4\n').copy(arquivoAcimaDoLimite);
    let uploadsPelaInterface = 0;
    const contarUploadPelaInterface = (requisicao: Request) => {
      if (requisicao.method() === 'POST' && new URL(requisicao.url()).pathname === `${new URL(documentosUrl).pathname}/upload`) {
        uploadsPelaInterface++;
      }
    };
    page.on('request', contarUploadPelaInterface);
    await seletorArquivo.setInputFiles({
      name: 'anexo-acima-de-5mb.pdf', mimeType: 'application/pdf', buffer: arquivoAcimaDoLimite,
    });
    await expect(page.locator('.nt-toast-config').getByText('Envie PDF, JPG ou PNG com até 5 MB.', { exact: true }).last())
      .toBeVisible();
    expect(uploadsPelaInterface).toBe(0);

    const uploadAcimaDoLimiteNoServidor = await page.request.post(`${documentosUrl}/upload`, {
      headers,
      multipart: {
        tipoDocumento: 'OUTROS',
        file: { name: 'anexo-acima-de-5mb.pdf', mimeType: 'application/pdf', buffer: arquivoAcimaDoLimite },
      },
    });
    expect(uploadAcimaDoLimiteNoServidor.status()).toBe(400);
    expect((await page.request.get(documentosUrl, { headers })).status()).toBe(200);

    const conteudoFalsoPdf = Buffer.from('isto não é um PDF');
    const uploadFalso = page.waitForResponse(resposta => resposta.request().method() === 'POST'
      && new URL(resposta.url()).pathname === `${new URL(documentosUrl).pathname}/upload`);
    await seletorArquivo.setInputFiles({
      name: 'arquivo-falso.pdf', mimeType: 'application/pdf', buffer: conteudoFalsoPdf,
    });
    expect((await uploadFalso).status()).toBe(400);
    await expect(page.locator('.nt-toast-config').getByText('Envio incompleto', { exact: true })).toBeVisible();
    await expect(anexos.getByText('Não há dados', { exact: true })).toBeVisible();

    const pdf = Buffer.alloc(tamanhoMaximoAnexo, 0x20);
    Buffer.from('%PDF-1.4\n1 0 obj <<>> endobj\n').copy(pdf);
    Buffer.from('\n%%EOF\n').copy(pdf, pdf.length - Buffer.byteLength('\n%%EOF\n'));
    const uploadValido = page.waitForResponse(resposta => resposta.request().method() === 'POST'
      && new URL(resposta.url()).pathname === `${new URL(documentosUrl).pathname}/upload`);
    await seletorArquivo.setInputFiles({
      name: 'contrato-cliente-qa.pdf', mimeType: 'application/pdf', buffer: pdf,
    });
    expect((await uploadValido).status()).toBe(201);

    const linhaDocumento = anexos.getByRole('row').filter({ hasText: 'contrato-cliente-qa.pdf' });
    await expect(linhaDocumento).toBeVisible();
    expect(await violacoesAxeWcagAaNosTemas(page, ['.nt-client-attachments-dialog']),
      'axe-core WCAG 2.2 AA do drawer de anexos preenchido').toEqual({ claro: [], escuro: [] });
    const documentosPersistidos = await page.request.get(documentosUrl, { headers, params: { page: 0, size: 10 } });
    expect(documentosPersistidos.status()).toBe(200);
    const respostaDocumentos = await documentosPersistidos.json();
    const documento = (respostaDocumentos?.data?.content ?? respostaDocumentos?.content ?? []).find(
      (item: any) => item.arquivoNome === 'contrato-cliente-qa.pdf',
    );
    expect(documento).toMatchObject({ arquivoTipo: 'application/pdf', arquivoTamanho: pdf.length });

    const downloadPromise = page.waitForEvent('download');
    await linhaDocumento.getByRole('button', { name: 'Baixar', exact: true }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toBe('contrato-cliente-qa.pdf');
    const caminhoDownload = await download.path();
    expect(caminhoDownload).not.toBeNull();
    expect(await readFile(caminhoDownload!)).toEqual(pdf);

    await linhaDocumento.getByRole('button', { name: 'Excluir', exact: true }).click();
    const confirmacao = page.locator('.nt-confirmacao-global');
    await expect(confirmacao).toBeVisible();
    const exclusao = page.waitForResponse(resposta => resposta.request().method() === 'DELETE'
      && new URL(resposta.url()).pathname === `${new URL(documentosUrl).pathname}/${documento.id}`);
    await confirmacao.getByRole('button', { name: 'Excluir documento', exact: true }).click();
    expect((await exclusao).status()).toBe(204);
    await expect(linhaDocumento).toBeHidden();

    const arquivoParcialPersistido = {
      name: 'parcial-persistido.pdf', mimeType: 'application/pdf',
      buffer: Buffer.from('%PDF-1.4\nparcial\n%%EOF\n'),
    };
    const arquivoParcialPendente = {
      name: 'parcial-pendente.png', mimeType: 'image/png',
      buffer: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]),
    };
    const respostaPdfPersistido = page.waitForResponse(resposta => resposta.request().method() === 'POST'
      && new URL(resposta.url()).pathname === `${new URL(documentosUrl).pathname}/upload`
      && resposta.request().postData()?.includes('filename="parcial-persistido.pdf"'));
    let uploadsParciaisInterceptados = 0;
    const rotaUploadParcial = async (rota: Route) => {
      uploadsParciaisInterceptados++;
      const nomeArquivo = /filename="([^"]+)"/.exec(rota.request().postData() ?? '')?.[1];
      if (nomeArquivo === 'parcial-persistido.pdf') {
        await rota.continue();
        return;
      }
      expect(nomeArquivo, 'a resposta simulada deve corresponder ao arquivo pendente').toBe('parcial-pendente.png');
      await respostaPdfPersistido;
      await rota.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ message: 'Falha simulada' }) });
    };
    const rotaDocumentos = '**/documentos/upload*';
    await page.route(rotaDocumentos, rotaUploadParcial);
    await seletorArquivo.setInputFiles([arquivoParcialPersistido, arquivoParcialPendente]);
    await expect(page.locator('.nt-toast-config').getByText('Envio incompleto', { exact: true })).toBeVisible();
    expect(uploadsParciaisInterceptados).toBe(2);

    const aposFalhaParcial = await page.request.get(documentosUrl, { headers, params: { page: 0, size: 10 } });
    expect(aposFalhaParcial.status()).toBe(200);
    const documentosParciais = (await aposFalhaParcial.json())?.data?.content ?? [];
    expect(documentosParciais.map((documento: any) => documento.arquivoNome)).toContain('parcial-persistido.pdf');
    expect(documentosParciais.map((documento: any) => documento.arquivoNome)).not.toContain('parcial-pendente.png');

    await page.unroute(rotaDocumentos, rotaUploadParcial);
    const recuperacaoParcial = page.waitForResponse(resposta => resposta.request().method() === 'POST'
      && new URL(resposta.url()).pathname === `${new URL(documentosUrl).pathname}/upload`);
    await seletorArquivo.setInputFiles(arquivoParcialPendente);
    expect((await recuperacaoParcial).status()).toBe(201);
    const aposRecuperacaoParcial = await page.request.get(documentosUrl, { headers, params: { page: 0, size: 10 } });
    expect(aposRecuperacaoParcial.status()).toBe(200);
    const documentosRecuperados = (await aposRecuperacaoParcial.json())?.data?.content ?? [];
    expect(documentosRecuperados.map((documento: any) => documento.arquivoNome)).toEqual(expect.arrayContaining([
      'parcial-persistido.pdf', 'parcial-pendente.png',
    ]));
    await expect(anexos.getByRole('row').filter({ hasText: 'parcial-persistido.pdf' })).toBeVisible();
    await expect(anexos.getByRole('row').filter({ hasText: 'parcial-pendente.png' })).toBeVisible();

    const screenshot = info.outputPath('cliente-anexos-ui.png');
    await page.screenshot({ path: screenshot, animations: 'disabled' });
    page.off('request', contarUploadPelaInterface);
  } finally {
    if (clienteId) {
      const listagem = await page.request.get(`${apiClientes}/${clienteId}/documentos`, {
        headers, params: { page: 0, size: 100 },
      });
      if (listagem.ok()) {
        const resposta = await listagem.json();
        const documentos = resposta?.data?.content ?? resposta?.content ?? [];
        for (const documento of documentos) {
          const limpeza = await page.request.delete(`${apiClientes}/${clienteId}/documentos/${documento.id}`, { headers });
          expect([204, 404]).toContain(limpeza.status());
        }
      }
      const limpezaCliente = await page.request.delete(`${apiClientes}/${clienteId}`, { headers });
      expect([204, 404]).toContain(limpezaCliente.status());
    }
  }
});

test('aplica o tema escuro e mantém o toast acima do cadastro', { tag: ["@regression","@write","@clientes","@visual"] }, async ({ page }, info) => {
  test.setTimeout(110_000);
  await abrirClientes(page);
  const menu = page.getByRole('button', { name: /Abrir menu do usuário/ });
  const html = page.locator('html');
  if (!(await html.getAttribute('class'))?.includes('tema-texto-negrito')) {
    await menu.click();
    await page.getByRole('menuitem', { name: 'Texto em negrito', exact: true }).click();
    await expect(html).toHaveClass(/tema-texto-negrito/);
  }
  await expect(page.getByRole('searchbox', { name: 'Pesquisar clientes', exact: true }))
    .toHaveCSS('font-weight', '550');
  await menu.click();
  await page.getByRole('button', { name: 'Tema escuro', exact: true }).click();
  await expect(page.locator('html')).toHaveClass(/theme-dark/);
  const listagem = page.getByRole('region', { name: 'Clientes cadastrados', exact: true });
  await expect.poll(() => fundoEscuro(listagem)).toBe(true);
  await expect.poll(() => fundoEscuro(page.getByRole('navigation', { name: 'Áreas de Clientes' }))).toBe(true);
  await expect.poll(() => fundoEscuro(page.getByRole('button', { name: /Filtrar$/ }))).toBe(true);
  await page.screenshot({ path: info.outputPath('listagem-escura.png'), animations: 'disabled' });

  await page.getByRole('button', { name: 'Novo cliente', exact: true }).click();
  const cadastro = page.getByRole('dialog').filter({ hasText: 'Cadastro de cliente' });
  await expect.poll(() => fundoEscuro(cadastro.locator('main.nt-client-form-page'))).toBe(true);
  await cadastro.getByPlaceholder('Informe o nome completo', { exact: true }).fill('Pessoa QA');
  await cadastro.getByPlaceholder('Informe um CPF', { exact: true }).fill('111.111.111-11');
  await cadastro.getByRole('button', { name: /Cadastrar cliente$/ }).click();
  const toast = page.locator('.nt-toast-config').getByText('CPF Inválido', { exact: true });
  await expect(toast).toBeVisible();
  await expect.poll(() => toast.evaluate(el => {
    const caixa = el.getBoundingClientRect();
    const primeiro = document.elementFromPoint(caixa.x + caixa.width / 2, caixa.y + caixa.height / 2);
    return !!primeiro?.closest('.nt-toast-config');
  })).toBe(true);
  await page.screenshot({ path: info.outputPath('cadastro-escuro-toast.png'), animations: 'disabled' });
});

async function autenticarApi(page: Page) {
  const credenciais = await page.evaluate(() => {
    const token = JSON.parse(localStorage.getItem('ng-matero-token') ?? 'null');
    const tenant = JSON.parse(localStorage.getItem('tenantId') ?? 'null');
    return {
      token: token?.access_token,
      tenantId: typeof tenant === 'object' ? tenant?.id ?? tenant?.empresaId ?? tenant?.tenantId : tenant,
    };
  });
  expect(Boolean(credenciais.token)).toBe(true);
  expect(Number(credenciais.tenantId)).toBeGreaterThan(0);
  const headers = {
    Authorization: `Bearer ${credenciais.token}`,
    'X-Tenant-Id': String(credenciais.tenantId),
  };
  return { headers, empresaId: Number(credenciais.tenantId) };
}

test('API de clientes exige autenticação para consulta e cadastro', {
  tag: ['@regression', '@security', '@clientes'],
}, async ({ page, apiURL }) => {
  const consulta = await page.request.get(`${apiURL}/v1/clientes`, {
    params: { page: 0, size: 10 },
  });
  expect([401, 403]).toContain(consulta.status());

  const cadastro = await page.request.post(`${apiURL}/v1/clientes`, {
    data: { tipoCliente: 'PESSOA_FISICA', nomeCompleto: `Cliente sem sessão QA ${Date.now()}` },
  });
  expect([401, 403]).toContain(cadastro.status());
});

test('sessões de empresas diferentes não consultam clientes umas das outras', {
  tag: ['@regression', '@security', '@multiempresa', '@clientes'],
}, async ({ page, browser, apiURL }) => {
  await abrirClientes(page);
  const empresaA = await autenticarApi(page);
  const nome = `Cliente isolamento QA ${Date.now()}`;
  const criado = await page.request.post(`${apiURL}/v1/clientes`, {
    headers: empresaA.headers,
    data: { tipoCliente: 'PESSOA_FISICA', nomeCompleto: nome, status: 'ATIVO' },
  });
  expect(criado.status()).toBe(201);
  const clienteId = idDaResposta(await criado.json());
  const baseURL = process.env.E2E_BASE_URL ?? process.env.PLAYWRIGHT_DEV_URL ?? 'http://127.0.0.1:4200';
  const emailB = process.env.PLAYWRIGHT_DEV_EMPRESA_B_USER;
  const senhaB = process.env.PLAYWRIGHT_DEV_EMPRESA_B_PASSWORD;
  expect(Boolean(emailB && senhaB)).toBe(true);
  const contextoEmpresaB = await browser.newContext({ baseURL });
  try {
    const paginaB = await contextoEmpresaB.newPage();
    await paginaB.goto('/auth/login', { waitUntil: 'domcontentloaded' });
    await paginaB.locator('#email').fill(emailB!);
    await paginaB.locator('#password').fill(senhaB!);
    const login = paginaB.waitForResponse(resposta =>
      resposta.request().method() === 'POST' && new URL(resposta.url()).pathname.endsWith('/api/auth/login'));
    await paginaB.getByRole('button', { name: /acessar/i }).click();
    expect((await login).status()).toBe(200);
    await paginaB.waitForURL(url => !url.pathname.includes('/auth/login'), { timeout: 30_000 });
    const empresaB = await paginaB.waitForFunction(() => {
      const token = JSON.parse(localStorage.getItem('ng-matero-token') ?? 'null');
      const tenant = JSON.parse(localStorage.getItem('tenantId') ?? 'null');
      const id = typeof tenant === 'object' ? tenant?.id ?? tenant?.empresaId ?? tenant?.tenantId : tenant;
      return token?.access_token && Number(id) > 0 ? { token: token.access_token, id: Number(id) } : false;
    }, undefined, { timeout: 30_000 }).then(handle => handle.jsonValue() as Promise<{ token: string; id: number }>);
    expect(empresaB.id).not.toBe(empresaA.empresaId);
    await paginaB.goto('/cliente/listar', { waitUntil: 'commit' });
    await expect(paginaB.getByRole('heading', { level: 1, name: /Gerenciar clientes/ })).toBeVisible();

    const headersB = { Authorization: `Bearer ${empresaB.token}`, 'X-Tenant-Id': String(empresaB.id) };
    const consulta = await paginaB.request.get(`${apiURL}/v1/clientes/${clienteId}`, { headers: headersB });
    expect(consulta.status()).toBe(404);
    const busca = await paginaB.request.get(`${apiURL}/v1/clientes`, {
      headers: headersB,
      params: { busca: nome, page: 0, size: 10 },
    });
    expect(busca.status()).toBe(200);
    const lista = await busca.json();
    expect(lista?.data?.content ?? lista?.content ?? []).toHaveLength(0);

    const tentativaTenantForjado = await paginaB.request.get(`${apiURL}/v1/clientes/${clienteId}`, {
      headers: { ...headersB, 'X-Tenant-Id': String(empresaA.empresaId) },
    });
    expect(tentativaTenantForjado.ok()).toBe(false);
  } finally {
    await contextoEmpresaB.close();
    const limpeza = await page.request.delete(`${apiURL}/v1/clientes/${clienteId}`, { headers: empresaA.headers });
    expect([204, 404]).toContain(limpeza.status());
  }
});

test('pagina resultados, aplica filtro de situação e persiste colunas pessoais', {
  tag: ['@regression', '@write', '@clientes', '@pagination', '@preferences'],
}, async ({ page, apiURL }, info) => {
  test.setTimeout(180_000);
  await abrirClientes(page);
  const temaEscuro = page.locator('html');
  if (!(await temaEscuro.evaluate(element => element.classList.contains('theme-dark')))) {
    await page.getByRole('button', { name: /Abrir menu do usuário/ }).click();
    await page.getByRole('button', { name: 'Tema escuro', exact: true }).click();
  }
  await expect(temaEscuro).toHaveClass(/theme-dark/);
  const { headers } = await autenticarApi(page);
  const prefixo = `Clientes pagina QA ${Date.now()}`;
  const nomes = Array.from({ length: 11 }, (_, indice) => `${prefixo} ${String(indice + 1).padStart(2, '0')}`);
  const ids: number[] = [];
  try {
    for (const [indice, nome] of nomes.entries()) {
      const resposta = await page.request.post(`${apiURL}/v1/clientes`, {
        headers,
        data: {
          tipoCliente: 'PESSOA_FISICA',
          nomeCompleto: nome,
          status: indice === 10 ? 'INATIVO' : 'ATIVO',
        },
      });
      expect(resposta.status()).toBe(201);
      ids.push(idDaResposta(await resposta.json()));
    }

    await abrirClientes(page);
    await pesquisar(page, prefixo);
    const seletorOrdenacao = page.getByRole('combobox', { name: 'Ordenar por', exact: true });
    const linhasOrdenadas = page.locator('.nt-clients-table-wrap .nt-clients-person-name');
    await expect(seletorOrdenacao.locator('option')).toHaveCount(4);
    await expect(seletorOrdenacao).toHaveValue('nomeCompleto,asc');
    await expect(page.locator('.nt-clients-sort-control')).toHaveCSS('color', 'rgb(203, 213, 225)');
    await expect(seletorOrdenacao).toHaveCSS('background-color', 'rgb(43, 43, 43)');
    await expect(linhasOrdenadas).toHaveText(nomes.slice(0, 10));
    const respostaOrdenacaoDescPromise = page.waitForResponse(resposta => {
      const url = new URL(resposta.url());
      return resposta.request().method() === 'GET' && url.pathname.endsWith('/v1/clientes')
        && url.searchParams.get('busca') === prefixo && url.searchParams.get('sort') === 'nomeCompleto,desc';
    });
    await seletorOrdenacao.selectOption('nomeCompleto,desc');
    const respostaOrdenacaoDesc = await respostaOrdenacaoDescPromise;
    expect(respostaOrdenacaoDesc.status()).toBe(200);
    const payloadOrdenacaoDesc = await respostaOrdenacaoDesc.json();
    const paginaOrdenacaoDesc = payloadOrdenacaoDesc?.data?.content ?? payloadOrdenacaoDesc?.content ?? [];
    expect(paginaOrdenacaoDesc.map((cliente: any) => cliente.nomeCompleto)).toEqual(nomes.slice(1).reverse());
    await expect(seletorOrdenacao).toHaveValue('nomeCompleto,desc');
    await expect(linhasOrdenadas).toHaveText(nomes.slice(1).reverse().slice(0, 10));
    await page.screenshot({ path: info.outputPath('cliente-listagem-ordenada-desc.png') });
    const respostaOrdenacaoAscPromise = page.waitForResponse(resposta => {
      const url = new URL(resposta.url());
      return resposta.request().method() === 'GET' && url.pathname.endsWith('/v1/clientes')
        && url.searchParams.get('busca') === prefixo && url.searchParams.get('sort') === 'nomeCompleto,asc';
    });
    await seletorOrdenacao.selectOption('nomeCompleto,asc');
    expect((await respostaOrdenacaoAscPromise).status()).toBe(200);
    await expect(linhasOrdenadas).toHaveText(nomes.slice(0, 10));
    const respostaCadastroRecentePromise = page.waitForResponse(resposta => {
      const url = new URL(resposta.url());
      return resposta.request().method() === 'GET' && url.pathname.endsWith('/v1/clientes')
        && url.searchParams.get('busca') === prefixo && url.searchParams.get('sort') === 'dataCadastro,desc';
    });
    await seletorOrdenacao.selectOption('dataCadastro,desc');
    const respostaCadastroRecente = await respostaCadastroRecentePromise;
    expect(respostaCadastroRecente.status()).toBe(200);
    const payloadCadastroRecente = await respostaCadastroRecente.json();
    const paginaCadastroRecente = payloadCadastroRecente?.data?.content ?? payloadCadastroRecente?.content ?? [];
    const datasCadastro = paginaCadastroRecente.map((cliente: any) => cliente.dataCadastro);
    expect(datasCadastro.every((data: unknown) => typeof data === 'string' && !Number.isNaN(Date.parse(data)))).toBe(true);
    expect(datasCadastro).toEqual([...datasCadastro].sort((a: string, b: string) => Date.parse(b) - Date.parse(a)));
    await expect(linhasOrdenadas).toHaveText(paginaCadastroRecente.map((cliente: any) => cliente.nomeCompleto).slice(0, 10));
    const respostaStatusPromise = page.waitForResponse(resposta => {
      const url = new URL(resposta.url());
      return resposta.request().method() === 'GET' && url.pathname.endsWith('/v1/clientes')
        && url.searchParams.get('busca') === prefixo && url.searchParams.get('sort') === 'status,asc';
    });
    await seletorOrdenacao.selectOption('status,asc');
    const respostaStatus = await respostaStatusPromise;
    expect(respostaStatus.status()).toBe(200);
    const payloadStatus = await respostaStatus.json();
    const paginaStatus = payloadStatus?.data?.content ?? payloadStatus?.content ?? [];
    const statusOrdenados = paginaStatus.map((cliente: any) => cliente.status);
    expect(statusOrdenados).toEqual(Array(10).fill('ATIVO'));
    await expect(linhasOrdenadas).toHaveText(paginaStatus.map((cliente: any) => cliente.nomeCompleto).slice(0, 10));
    const respostaStatusSegundaPaginaPromise = page.waitForResponse(resposta => {
      const url = new URL(resposta.url());
      return resposta.request().method() === 'GET' && url.pathname.endsWith('/v1/clientes')
        && url.searchParams.get('busca') === prefixo && url.searchParams.get('sort') === 'status,asc'
        && url.searchParams.get('page') === '1';
    });
    await page.getByRole('button', { name: 'Próxima', exact: true }).click();
    const respostaStatusSegundaPagina = await respostaStatusSegundaPaginaPromise;
    expect(respostaStatusSegundaPagina.status()).toBe(200);
    const payloadStatusSegundaPagina = await respostaStatusSegundaPagina.json();
    const clientesStatusSegundaPagina = payloadStatusSegundaPagina?.data?.content ?? payloadStatusSegundaPagina?.content ?? [];
    expect(clientesStatusSegundaPagina.map((cliente: any) => cliente.status)).toEqual(['INATIVO']);
    await expect(linhasOrdenadas).toHaveText([nomes[10]]);
    const respostaStatusPrimeiraPaginaPromise = page.waitForResponse(resposta => {
      const url = new URL(resposta.url());
      return resposta.request().method() === 'GET' && url.pathname.endsWith('/v1/clientes')
        && url.searchParams.get('busca') === prefixo && url.searchParams.get('sort') === 'status,asc'
        && url.searchParams.get('page') === '0';
    });
    await page.getByRole('button', { name: 'Anterior', exact: true }).click();
    expect((await respostaStatusPrimeiraPaginaPromise).status()).toBe(200);
    const respostaOrdenacaoAscFinalPromise = page.waitForResponse(resposta => {
      const url = new URL(resposta.url());
      return resposta.request().method() === 'GET' && url.pathname.endsWith('/v1/clientes')
        && url.searchParams.get('busca') === prefixo && url.searchParams.get('sort') === 'nomeCompleto,asc';
    });
    await seletorOrdenacao.selectOption('nomeCompleto,asc');
    expect((await respostaOrdenacaoAscFinalPromise).status()).toBe(200);
    await expect(page.getByText('Mostrando 1–10 de 11', { exact: true })).toBeVisible();
    await expect(page.getByText('Página 1 de 2', { exact: true })).toBeVisible();
    const proxima = page.getByRole('button', { name: 'Próxima', exact: true });
    await expect(proxima).toBeEnabled();
    const segundaPagina = page.waitForResponse(resposta => {
      const url = new URL(resposta.url());
      return url.pathname.endsWith('/v1/clientes') && url.searchParams.get('page') === '1';
    });
    await proxima.click();
    expect((await segundaPagina).ok()).toBe(true);
    await expect(page.getByText('Mostrando 11–11 de 11', { exact: true })).toBeVisible();
    await expect(page.getByText('Página 2 de 2', { exact: true })).toBeVisible();
    const anterior = page.getByRole('button', { name: 'Anterior', exact: true });
    const primeiraPagina = page.waitForResponse(resposta => {
      const url = new URL(resposta.url());
      return url.pathname.endsWith('/v1/clientes') && url.searchParams.get('page') === '0';
    });
    await anterior.click();
    expect((await primeiraPagina).ok()).toBe(true);

    const pagina25 = page.waitForResponse(resposta => {
      const url = new URL(resposta.url());
      return url.pathname.endsWith('/v1/clientes') && url.searchParams.get('size') === '25';
    });
    await page.getByLabel('Por página').selectOption('25');
    expect((await pagina25).ok()).toBe(true);
    await expect(page.getByText('Mostrando 1–11 de 11', { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Próxima', exact: true })).toBeDisabled();

    await page.getByRole('button', { name: /Filtrar$/ }).click();
    const filtro = page.getByRole('dialog', { name: 'Filtro avançado de clientes', exact: true });
    await filtro.getByLabel('Situação').selectOption({ label: 'Inativo' });
    const filtroStatus = page.waitForResponse(resposta => {
      const url = new URL(resposta.url());
      return url.pathname.endsWith('/v1/clientes') && url.searchParams.get('status') === 'INATIVO';
    });
    await filtro.getByRole('button', { name: /Filtrar$/ }).click();
    expect((await filtroStatus).ok()).toBe(true);
    await expect(page.getByRole('button', { name: nomes[10], exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: nomes[0], exact: true })).toHaveCount(0);
    const filtroLimpo = page.waitForResponse(resposta => {
      const url = new URL(resposta.url());
      return url.pathname.endsWith('/v1/clientes')
        && !url.searchParams.has('busca')
        && !url.searchParams.has('status');
    });
    await page.getByRole('button', { name: 'Limpar filtros', exact: true }).click();
    const respostaSemFiltros = await filtroLimpo;
    expect(respostaSemFiltros.ok()).toBe(true);
    const clientesSemFiltros = await respostaSemFiltros.json();
    expect((clientesSemFiltros?.data?.content ?? clientesSemFiltros?.content ?? []).length).toBeGreaterThan(0);
    await expect(page.getByRole('button', { name: 'Limpar filtros', exact: true })).toHaveCount(0);

    await page.getByRole('button', { name: /Colunas/ }).click();
    const colunas = page.getByRole('dialog', { name: 'Colunas de clientes', exact: true });
    await expect(colunas).toBeVisible();
    await colunas.getByText('Selecione e ordene as colunas que deseja exibir nesta tabela.', { exact: true }).click();
    await expect(colunas).toBeVisible();
    await colunas.getByRole('button', { name: 'Fechar', exact: true }).click();
    await expect(colunas).toBeHidden();
    await page.getByRole('button', { name: /Colunas/ }).click();

    const buscaOpcoesColunas = colunas.getByRole('searchbox', { name: 'Buscar coluna', exact: true });
    const buscaSelecionadas = colunas.getByRole('searchbox', { name: 'Buscar colunas selecionadas', exact: true });
    await buscaOpcoesColunas.fill('Veículos');
    await expect(colunas.getByLabel('Veículos', { exact: true })).toBeVisible();
    await expect(colunas.locator('.nt-ref-columns-content > section').first().locator('label')).toHaveCount(1);
    await colunas.getByLabel('Veículos', { exact: true }).check();
    await buscaOpcoesColunas.clear();
    await buscaOpcoesColunas.fill('Contato');
    await colunas.getByLabel('Contato', { exact: true }).check();
    await buscaOpcoesColunas.clear();

    await buscaSelecionadas.fill('Contato');
    await expect(colunas.locator('.nt-ref-column-choice')).toHaveCount(1);
    await expect(colunas.locator('.nt-ref-column-choice')).toContainText('Contato');
    await buscaSelecionadas.clear();

    const itensOrdemColunas = colunas.locator('.nt-ref-column-choice > span:nth-child(2)');
    const ordemColunas = async () => (await itensOrdemColunas.allTextContents()).map(texto => texto.trim());
    const ordemInicialColunas = await ordemColunas();
    const indiceInicialVeiculos = ordemInicialColunas.indexOf('Veículos');
    expect(indiceInicialVeiculos).toBeGreaterThan(0);
    await colunas.getByRole('button', { name: 'Mover Veículos para cima', exact: true }).click();
    const ordemAposMoverParaCima = [...ordemInicialColunas];
    [ordemAposMoverParaCima[indiceInicialVeiculos - 1], ordemAposMoverParaCima[indiceInicialVeiculos]] =
      [ordemAposMoverParaCima[indiceInicialVeiculos], ordemAposMoverParaCima[indiceInicialVeiculos - 1]];
    await expect(itensOrdemColunas).toHaveText(ordemAposMoverParaCima);
    await colunas.getByRole('button', { name: 'Mover Veículos para baixo', exact: true }).click();
    await expect(itensOrdemColunas).toHaveText(ordemInicialColunas);
    await colunas.getByRole('button', { name: 'Salvar', exact: true }).click();
    await expect(page.getByRole('columnheader', { name: 'Contato', exact: true })).toBeVisible();
    await expect(page.getByRole('columnheader', { name: 'Veículos', exact: true })).toBeVisible();
    await page.reload({ waitUntil: 'commit' });
    await aguardarClientes(page);
    await expect(page.getByRole('columnheader', { name: 'Contato', exact: true })).toBeVisible();
    await expect(page.getByRole('columnheader', { name: 'Veículos', exact: true })).toBeVisible();
    const titulosColunas = await page.getByRole('columnheader').allTextContents();
    expect(titulosColunas.indexOf('Veículos')).toBeLessThan(titulosColunas.indexOf('Contato'));

    await page.getByRole('button', { name: /Colunas/ }).click();
    await colunas.getByRole('button', { name: 'Restaurar padrão', exact: true }).click();
    expect(await ordemColunas()).toEqual(['Cliente', 'CPF/CNPJ', 'Categoria', 'Tipo de pessoa', 'Criação']);
    await colunas.getByRole('button', { name: 'Cancelar', exact: true }).click();
    await expect(colunas).toBeHidden();
    await expect(page.getByRole('columnheader', { name: 'Contato', exact: true })).toBeVisible();

    await page.getByRole('button', { name: /Colunas/ }).click();
    const caixaColunas = await colunas.boundingBox();
    expect(caixaColunas).not.toBeNull();
    await page.locator('.nt-ref-modal-mask').filter({ has: colunas }).click({
      position: { x: caixaColunas!.x - 8, y: caixaColunas!.y + 100 },
    });
    await expect(colunas).toBeHidden();
    await page.evaluate(() => localStorage.removeItem('neritech-clients-column-order'));

    const downloadReady = page.waitForEvent('download');
    await page.getByRole('button', { name: /Baixar modelo CSV/ }).click();
    expect((await downloadReady).suggestedFilename()).toBe('neritech-modelo-clientes.csv');
  } finally {
    for (const id of ids) {
      const limpeza = await page.request.delete(`${apiURL}/v1/clientes/${id}`, { headers });
      expect([204, 404]).toContain(limpeza.status());
    }
    await page.evaluate(() => localStorage.removeItem('neritech-clients-column-order')).catch(() => undefined);
  }
});

test('importa CSV de clientes, registra erros por linha e persiste os registros válidos', {
  tag: ['@regression', '@write', '@clientes', '@business'],
}, async ({ page, apiURL }, info) => {
  test.setTimeout(180_000);
  await abrirClientes(page);
  const { headers } = await autenticarApi(page);
  const sufixo = Date.now().toString(36);
  const prefixo = `Importação CSV QA ${sufixo}`;
  const apiClientes = `${apiURL}/v1/clientes`;
  const respostasCriacao = new Map<string, number>();
  const receberResposta = (resposta: Response) => {
    const requisicao = resposta.request();
    if (requisicao.method() !== 'POST' || !new URL(requisicao.url()).pathname.endsWith('/v1/clientes')) return;
    try {
      const payload = requisicao.postDataJSON();
      if (String(payload?.nomeCompleto ?? '').includes(prefixo)) respostasCriacao.set(payload.nomeCompleto, resposta.status());
    } catch { /* Uma requisição sem corpo JSON não pertence à importação CSV. */ }
  };
  page.on('response', receberResposta);

  const csvInput = page.getByLabel('Selecionar arquivo CSV', { exact: true });
  try {
    await csvInput.setInputFiles({ name: 'clientes.txt', mimeType: 'text/plain', buffer: Buffer.from('arquivo inválido') });
    await expect(page.locator('.nt-clients-csv-feedback')).toContainText('selecione um arquivo CSV');
    expect(respostasCriacao.size).toBe(0);

    await csvInput.setInputFiles({
      name: 'cabecalho-invalido.csv', mimeType: 'text/csv',
      buffer: Buffer.from('cliente;nome\nPF;Incompleto\n'),
    });
    await expect(page.locator('.nt-clients-csv-feedback')).toContainText('O cabeçalho deve conter exatamente');
    expect(respostasCriacao.size).toBe(0);

    const campos = ['tipoCliente', 'nomeCompleto', 'razaoSocial', 'nomeFantasia', 'cpf', 'cnpj', 'email', 'status'];
    const serializarLinha = (valores: string[]) => valores.map(valor => /[;"\r\n]/.test(valor)
      ? `"${valor.replace(/"/g, '""')}"` : valor).join(';');
    const conteudoCsv = [
      campos.join(';'),
      serializarLinha(['PESSOA_FISICA', `${prefixo}; Pessoa`, '', '', '', '', `pf.${sufixo}@qa.example.test`, 'ATIVO']),
      serializarLinha(['PESSOA_JURIDICA', '', `${prefixo} Ltda`, `${prefixo} Fantasia`, '', '', `pj.${sufixo}@qa.example.test`, 'INATIVO']),
      serializarLinha(['PESSOA_FISICA', '', '', '', '', '', '', 'ATIVO']),
      serializarLinha(['PESSOA_FISICA', `${prefixo}; CPF inválido`, '', '', '00000000000', '', `cpf.${sufixo}@qa.example.test`, 'ATIVO']),
      `${serializarLinha(['PESSOA_FISICA', `${prefixo}; coluna extra`, '', '', '', '', '', 'ATIVO'])};VALOR EXTRA`,
    ].join('\r\n') + '\r\n';
    await csvInput.setInputFiles({
      name: 'clientes-qa.csv', mimeType: 'text/csv', buffer: Buffer.from(`\uFEFF${conteudoCsv}`, 'utf8'),
    });

    const feedback = page.locator('.nt-clients-csv-feedback');
    await expect(feedback).toContainText('Importação concluída: 2 cliente(s) criado(s); 3 linha(s) com erro.', { timeout: 30_000 });
    await expect(feedback).toContainText('Linha 4: nomeCompleto é obrigatório para pessoa física.');
    await expect(feedback).toContainText('Linha 5: dados rejeitados pela validação do servidor.');
    await expect(feedback).toContainText('Linha 6: há mais valores que colunas no cabeçalho.');
    expect(respostasCriacao.get(`${prefixo}; Pessoa`)).toBe(201);
    expect(respostasCriacao.get(`${prefixo} Ltda`)).toBe(201);
    expect(respostasCriacao.get(`${prefixo}; CPF inválido`)).toBe(400);

    const buscaApi = await page.request.get(apiClientes, { headers, params: { busca: prefixo, page: 0, size: 100 } });
    expect(buscaApi.status()).toBe(200);
    const respostaBusca = await buscaApi.json();
    const importados = respostaBusca?.data?.content ?? respostaBusca?.content ?? [];
    expect(importados).toHaveLength(2);
    expect(importados).toEqual(expect.arrayContaining([
      expect.objectContaining({ nomeCompleto: `${prefixo}; Pessoa`, status: 'ATIVO' }),
      expect.objectContaining({ nomeCompleto: `${prefixo} Ltda`, razaoSocial: `${prefixo} Ltda`, nomeFantasia: `${prefixo} Fantasia`, status: 'INATIVO' }),
    ]));

    await pesquisar(page, prefixo);
    await expect(page.getByRole('button', { name: `${prefixo}; Pessoa`, exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: `${prefixo} Ltda`, exact: true })).toBeVisible();
    const fecharAvisos = page.locator('.nt-toast-config .p-toast-icon-close');
    while (await fecharAvisos.count()) await fecharAvisos.first().click();
    await expect(fecharAvisos).toHaveCount(0);
    await page.screenshot({ path: info.outputPath('importacao-csv-clientes.png'), animations: 'disabled' });

    page.off('response', receberResposta);
    let simularFalhaDeRede = true;
    let chamadasCsvIntercepadas = 0;
    const responderPostsCsv = async (rota: Route) => {
      if (rota.request().method() !== 'POST') {
        await rota.continue();
        return;
      }
      chamadasCsvIntercepadas++;
      if (simularFalhaDeRede) {
        await rota.abort('failed');
        return;
      }
      await rota.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify({ data: { id: 900_000 + chamadasCsvIntercepadas } }),
      });
    };
    await page.route('**/api/v1/clientes', responderPostsCsv);

    const csvUmaPessoa = `${campos.join(';')}\r\n${serializarLinha([
      'PESSOA_FISICA', `${prefixo} recuperação de rede`, '', '', '', '', '', 'ATIVO',
    ])}\r\n`;
    await csvInput.setInputFiles({
      name: 'falha-rede.csv', mimeType: 'text/csv', buffer: Buffer.from(csvUmaPessoa, 'utf8'),
    });
    await expect(feedback).toContainText('Importação concluída: 0 cliente(s) criado(s); 1 linha(s) com erro.');
    await expect(feedback).toContainText('Linha 2: falha de conexão.');
    expect(chamadasCsvIntercepadas).toBe(1);

    simularFalhaDeRede = false;
    await csvInput.setInputFiles({
      name: 'recuperacao-rede.csv', mimeType: 'text/csv', buffer: Buffer.from(csvUmaPessoa, 'utf8'),
    });
    await expect(feedback).toContainText('Importação concluída: 1 cliente(s) criado(s); 0 linha(s) com erro.');
    expect(chamadasCsvIntercepadas).toBe(2);

    const csvAspasAbertas = `${campos.join(';')}\r\nPESSOA_FISICA;"${prefixo} sem fechamento\r\n`;
    const chamadasAntesCsvInvalido = chamadasCsvIntercepadas;
    await csvInput.setInputFiles({
      name: 'aspas-sem-fechamento.csv', mimeType: 'text/csv', buffer: Buffer.from(csvAspasAbertas, 'utf8'),
    });
    await expect(feedback).toContainText('CSV não importado: O CSV contém aspas sem fechamento.');
    expect(chamadasCsvIntercepadas).toBe(chamadasAntesCsvInvalido);

    const dozeLinhasInvalidas = [campos.join(';'), ...Array.from({ length: 12 }, () => 'PESSOA_FISICA;;;;;;;ATIVO')]
      .join('\r\n') + '\r\n';
    await csvInput.setInputFiles({
      name: 'muitas-linhas-invalidas.csv', mimeType: 'text/csv', buffer: Buffer.from(dozeLinhasInvalidas, 'utf8'),
    });
    await expect(feedback).toContainText('Importação concluída: 0 cliente(s) criado(s); 12 linha(s) com erro.');
    await expect(page.locator('.nt-clients-csv-feedback ul li')).toHaveCount(10);
    await expect(feedback).toContainText('Linha 11: nomeCompleto é obrigatório para pessoa física.');
    expect(chamadasCsvIntercepadas).toBe(chamadasAntesCsvInvalido);

    const tamanhoMaximoCsv = 5 * 1024 * 1024;
    const chamadasAntesArquivoGrande = chamadasCsvIntercepadas;
    await csvInput.setInputFiles({
      name: 'acima-de-5mb.csv', mimeType: 'text/csv', buffer: Buffer.alloc(tamanhoMaximoCsv + 1, 0x20),
    });
    await expect(feedback).toContainText('Arquivo não importado: o tamanho máximo é 5 MB.');
    expect(chamadasCsvIntercepadas).toBe(chamadasAntesArquivoGrande);

    const linhaLimiteBytes = serializarLinha([
      'PESSOA_FISICA', `${prefixo} limite bytes`, '', '', '', '', '', 'ATIVO',
    ]);
    const csvBase5Mb = Buffer.from(`${campos.join(';')}\r\n${linhaLimiteBytes}\r\n`, 'utf8');
    expect(csvBase5Mb.length).toBeLessThan(tamanhoMaximoCsv);
    const csvExatamente5Mb = Buffer.alloc(tamanhoMaximoCsv, 0x20);
    csvBase5Mb.copy(csvExatamente5Mb);
    await csvInput.setInputFiles({ name: 'limite-5mb.csv', mimeType: 'text/csv', buffer: csvExatamente5Mb });
    await expect(feedback).toContainText('Importação concluída: 1 cliente(s) criado(s); 0 linha(s) com erro.', { timeout: 30_000 });
    expect(chamadasCsvIntercepadas).toBe(chamadasAntesArquivoGrande + 1);

    const linhasCsv500: string[] = [campos.join(';')];
    for (let indice = 1; indice <= 500; indice++) {
      linhasCsv500.push(serializarLinha([
        'PESSOA_FISICA', `${prefixo} limite linhas ${String(indice).padStart(3, '0')}`, '', '', '', '', '', 'ATIVO',
      ]));
      if (indice % 100 === 0) linhasCsv500.push('');
    }
    const csv500Clientes = Buffer.from(linhasCsv500.join('\r\n') + '\r\n', 'utf8');
    const chamadasAntes500Clientes = chamadasCsvIntercepadas;
    await csvInput.setInputFiles({ name: 'limite-500-clientes.csv', mimeType: 'text/csv', buffer: csv500Clientes });
    await expect(feedback).toContainText('Importação concluída: 500 cliente(s) criado(s); 0 linha(s) com erro.', { timeout: 90_000 });
    expect(chamadasCsvIntercepadas - chamadasAntes500Clientes).toBe(500);

    const linhasCsv501 = [campos.join(';'), ...Array.from({ length: 501 }, (_, indice) => serializarLinha([
      'PESSOA_FISICA', `${prefixo} acima limite linhas ${String(indice + 1).padStart(3, '0')}`, '', '', '', '', '', 'ATIVO',
    ]))];
    const csv501Clientes = Buffer.from(linhasCsv501.join('\r\n') + '\r\n', 'utf8');
    const chamadasAntes501Clientes = chamadasCsvIntercepadas;
    await csvInput.setInputFiles({ name: 'acima-de-500-clientes.csv', mimeType: 'text/csv', buffer: csv501Clientes });
    await expect(feedback).toContainText('CSV não importado: O CSV excede o limite de 500 clientes por arquivo.');
    expect(chamadasCsvIntercepadas).toBe(chamadasAntes501Clientes);
    await page.unroute('**/api/v1/clientes', responderPostsCsv);
  } finally {
    page.off('response', receberResposta);
    const listagem = await page.request.get(apiClientes, { headers, params: { busca: prefixo, page: 0, size: 100 } });
    if (listagem.ok()) {
      const resposta = await listagem.json();
      const importados = resposta?.data?.content ?? resposta?.content ?? [];
      for (const cliente of importados) {
        const limpeza = await page.request.delete(`${apiClientes}/${cliente.id}`, { headers });
        expect([204, 404]).toContain(limpeza.status());
      }
    }
  }
});

test('filtra, configura, persiste e imprime etiquetas de clientes com escape seguro', {
  tag: ['@regression', '@write', '@clientes', '@business'],
}, async ({ page, apiURL }, info) => {
  test.setTimeout(180_000);
  page.setDefaultTimeout(12_000);
  await abrirClientes(page);
  const { headers, empresaId } = await autenticarApi(page);
  const respostaPerfilUsuario = await page.request.get(`${apiURL}/usuarios/me`, { headers });
  expect(respostaPerfilUsuario.status()).toBe(200);
  const corpoPerfilUsuario = await respostaPerfilUsuario.json();
  const perfilUsuario = corpoPerfilUsuario?.data ?? corpoPerfilUsuario;
  const nomeUsuarioAutenticado = String(perfilUsuario?.nomeCompleto ?? perfilUsuario?.name ?? '').trim();
  expect(nomeUsuarioAutenticado.length).toBeGreaterThan(0);
  const nomeUsuarioEscapado = nomeUsuarioAutenticado.replace(/[&<>"']/g, char =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' } as Record<string, string>)[char]);
  const apiClientes = `${apiURL}/v1/clientes`;
  const prefixo = `Etiqueta QA ${Date.now()}`;
  const nomeComMarkup = `${prefixo} <img src=x onerror=alert(1)> & cliente`;
  const nomes = [nomeComMarkup, `${prefixo} pessoa masculina`, `${prefixo} empresa`];
  const razao = `${prefixo} Ltda`;
  const dados = [
    { tipoCliente: 'PESSOA_FISICA', nomeCompleto: nomeComMarkup, sexo: 'F', status: 'ATIVO' },
    { tipoCliente: 'PESSOA_FISICA', nomeCompleto: nomes[1], sexo: 'M', status: 'ATIVO' },
    { tipoCliente: 'PESSOA_JURIDICA', nomeCompleto: razao, razaoSocial: razao, nomeFantasia: nomes[2], status: 'INATIVO' },
  ];
  const clientesMultipagina = Array.from({ length: 47 }, (_, index) => ({
    tipoCliente: 'PESSOA_FISICA',
    nomeCompleto: `${prefixo} etiqueta multipágina ${String(index + 1).padStart(2, '0')}`,
    sexo: 'M',
    status: 'ATIVO',
  }));
  const ids: number[] = [];
  const enderecosCriados: Array<{ clienteId: number; enderecoId: number }> = [];
  const chaveLayout = 'neritech-client-label-layout-v1';
  const layoutAnterior = await page.evaluate(chave => localStorage.getItem(chave), chaveLayout);
  const contatosEmpresaTeste = [
    { tipoContato: 'EMAIL', contato: 'etiquetas.qa@example.test' },
    { tipoContato: 'TELEFONE', contato: '(11) 4000-1234' },
    { tipoContato: 'EMAIL', contato: 'qa <img src=x onerror=alert(1)>@example.test' },
  ];
  const caminhoEmpresa = (url: URL) => url.pathname === `/api/v1/empresas/${empresaId}`;
  const caminhoContatoCliente = (url: URL) => url.pathname === `/api/v1/clientes/${ids[0]}/contatos`
    && url.searchParams.get('sort') === 'principal,desc';

  try {
    for (const dadosCliente of [...dados, ...clientesMultipagina]) {
      const resposta = await page.request.post(apiClientes, { headers, data: dadosCliente });
      expect(resposta.status()).toBe(201);
      ids.push(idDaResposta(await resposta.json()));
    }
    const enderecosTeste = [
      { clienteId: ids[0], dados: { cep: '01310-100', logradouro: 'Rua Secundária QA', numero: '10', complemento: 'Fundos', bairro: 'Bela Vista', cidade: 'São Paulo', estado: 'SP', pais: 'Brasil', principal: false } },
      { clienteId: ids[0], dados: { cep: '01001-000', logradouro: 'Rua Principal QA', numero: '42', complemento: 'Sala <img src=x onerror=alert(1)>', bairro: 'Centro', cidade: 'São Paulo', estado: 'SP', pais: 'Brasil', principal: true } },
      { clienteId: ids[1], dados: { cep: '13000-000', logradouro: 'Rua de Cliente QA', numero: '88', complemento: 'Casa 2', bairro: 'Cambuí', cidade: 'Campinas', estado: 'SP', pais: 'Brasil', principal: true } },
    ];
    for (const endereco of enderecosTeste) {
      const resposta = await page.request.post(`${apiClientes}/${endereco.clienteId}/enderecos`, { headers, data: endereco.dados });
      expect(resposta.status()).toBe(201);
      const corpo = await resposta.json();
      enderecosCriados.push({ clienteId: endereco.clienteId, enderecoId: Number(corpo?.data?.id ?? corpo?.id) });
    }
    const contatoSecundario = { tipoContato: 'CELULAR', contato: `${prefixo} secundário`, nome: 'Contato secundário QA', principal: false };
    const contatoPrincipal = {
      tipoContato: 'WHATSAPP', contato: `${prefixo} <img src=x onerror=alert(1)>`, nome: 'Contato principal QA', principal: true,
    };
    for (const contato of [contatoSecundario, contatoPrincipal]) {
      const resposta = await page.request.post(`${apiClientes}/${ids[0]}/contatos`, { headers, data: contato });
      expect(resposta.status()).toBe(201);
    }
    const leituraContatoPrincipal = await page.request.get(
      `${apiClientes}/${ids[0]}/contatos?page=0&size=1&sort=principal,desc`, { headers });
    expect(leituraContatoPrincipal.status()).toBe(200);
    const corpoContatosOrdenados = await leituraContatoPrincipal.json();
    const contatosOrdenados = corpoContatosOrdenados?.data ?? corpoContatosOrdenados;
    expect(contatosOrdenados.content).toHaveLength(1);
    expect(contatosOrdenados.content[0]).toMatchObject({ contato: contatoPrincipal.contato, principal: true });

    const consultaEmpresaReal = await page.request.get(`${apiURL}/v1/empresas/${empresaId}`, { headers });
    expect(consultaEmpresaReal.status()).toBe(200);
    const corpoEmpresaReal = await consultaEmpresaReal.json();
    const dadosEmpresaReal = corpoEmpresaReal?.data ?? corpoEmpresaReal;
    expect(Array.isArray(dadosEmpresaReal?.contatos)).toBe(true);
    await page.route(caminhoEmpresa, async rota => {
      const resposta = await rota.fetch();
      const corpo = await resposta.json();
      const envelope = corpo && typeof corpo === 'object' && 'data' in corpo;
      const empresa = envelope ? corpo.data : corpo;
      const empresaSintetica = {
        ...empresa,
        razaoSocial: 'Oficina QA etiquetas',
        nomeFantasia: 'Oficina QA etiquetas',
        cnpj: '00.000.000/0000-00',
        logoPath: null,
        contatos: contatosEmpresaTeste,
      };
      await rota.fulfill({
        response: resposta,
        json: envelope
          ? { ...corpo, data: empresaSintetica }
          : empresaSintetica,
      });
    });

    await pesquisar(page, prefixo);
    const carregarPaginaCompleta = page.waitForResponse(resposta => {
      const url = new URL(resposta.url());
      return resposta.request().method() === 'GET'
        && url.pathname === '/api/v1/clientes'
        && url.searchParams.get('busca') === prefixo
        && url.searchParams.get('size') === '50';
    });
    await page.locator('#nt-client-page-size').selectOption('50');
    expect((await carregarPaginaCompleta).status()).toBe(200);
    await expect(page.locator('.nt-clients-table tbody tr')).toHaveCount(50);
    await expect(page.getByRole('button', { name: nomeComMarkup, exact: true })).toBeVisible();
    const caminhoEnderecoComFalha = new RegExp(`/v1/clientes/${ids[0]}/enderecos(?:\\?.*)?$`);
    let falharPrimeiraConsultaContato = true;
    let contatoPrincipalAutenticado = false;
    await page.route(caminhoContatoCliente, async rota => {
      if (!falharPrimeiraConsultaContato) {
        await rota.continue();
        return;
      }
      const respostaReal = await rota.fetch();
      expect(respostaReal.status()).toBe(200);
      contatoPrincipalAutenticado = /^Bearer\s+\S+/.test(rota.request().headers().authorization ?? '');
      falharPrimeiraConsultaContato = false;
      await rota.fulfill({ status: 503, contentType: 'application/json', body: '{}' });
    });
    let falharPrimeiraConsultaEndereco = true;
    await page.route(caminhoEnderecoComFalha, async rota => {
      if (falharPrimeiraConsultaEndereco) {
        falharPrimeiraConsultaEndereco = false;
        await rota.fulfill({ status: 503, contentType: 'application/json', body: '{}' });
        return;
      }
      await rota.continue();
    });
    const consultaEmpresaTela = page.waitForResponse(resposta => resposta.request().method() === 'GET'
      && caminhoEmpresa(new URL(resposta.url())));
    const acionadorEtiquetas = page.getByRole('button', { name: /Etiquetas/ });
    await acionadorEtiquetas.focus();
    await page.keyboard.press('Enter');
    expect((await consultaEmpresaTela).status()).toBe(200);
    const etiquetas = page.getByRole('dialog', { name: 'Etiquetas de clientes', exact: true });
    await expect(etiquetas).toBeVisible();
    const botaoFecharEtiquetas = etiquetas.locator('header').getByRole('button', { name: 'Fechar', exact: true });
    const botaoFecharNoRodape = etiquetas.locator('footer').getByRole('button', { name: 'Fechar', exact: true });
    await expect(botaoFecharEtiquetas).toBeFocused();
    await page.screenshot({ path: info.outputPath('etiquetas-clientes-teclado.png'), animations: 'disabled' });
    await page.keyboard.press('Shift+Tab');
    await expect(botaoFecharNoRodape).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(botaoFecharEtiquetas).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(etiquetas).toBeHidden();
    await expect(acionadorEtiquetas).toBeFocused();
    // O diálogo de teclado já consultou os endereços; repita a falha no fluxo de retry.
    falharPrimeiraConsultaEndereco = true;
    const consultaEmpresaReabertura = page.waitForResponse(resposta => resposta.request().method() === 'GET'
      && caminhoEmpresa(new URL(resposta.url())));
    await acionadorEtiquetas.click();
    expect((await consultaEmpresaReabertura).status()).toBe(200);
    await expect(etiquetas).toBeVisible();
    const contador = etiquetas.locator('.nt-ref-label-counter');
    await expect(contador).toContainText('49 clientes nas etiquetas');
    await expect(etiquetas.getByRole('alert')).toContainText('Não foi possível consultar todos os endereços');
    const imprimir = etiquetas.locator('footer').getByRole('button', { name: /Imprimir$/ });
    await expect(imprimir).toBeDisabled();
    await etiquetas.getByRole('button', { name: 'Tentar novamente', exact: true }).click();
    await expect(etiquetas.getByRole('alert')).toHaveCount(0);
    await expect(imprimir).toBeEnabled();
    await page.unroute(caminhoEnderecoComFalha);
    await etiquetas.getByRole('button', { name: /Padrões/ }).click();
    await expect(contador).toContainText('49 clientes nas etiquetas');
    await expect(etiquetas.locator('.nt-ref-label-viewer-toolbar')).toContainText('100%');

    // O clique dentro do diálogo não propaga para a máscara e não o fecha.
    await etiquetas.getByText('Filtre os clientes, ajuste o layout e imprima as etiquetas.', { exact: true }).click();
    await expect(etiquetas).toBeVisible();
    const caixaEtiquetas = await etiquetas.boundingBox();
    expect(caixaEtiquetas).not.toBeNull();
    await page.locator('.nt-ref-label-modal').click({ position: { x: caixaEtiquetas!.x - 8, y: caixaEtiquetas!.y + 120 } });
    await expect(etiquetas).toBeHidden();
    await page.getByRole('button', { name: /Etiquetas/ }).click();
    await expect(etiquetas).toBeVisible();
    const secaoFiltros = etiquetas.getByRole('button', { name: /Filtros dos clientes/ });
    await secaoFiltros.click();
    await expect(etiquetas.getByRole('combobox', { name: 'Tipo de pessoa', exact: true })).toBeHidden();
    await secaoFiltros.click();
    await expect(etiquetas.getByRole('combobox', { name: 'Tipo de pessoa', exact: true })).toBeVisible();

    const filtroTipo = etiquetas.getByRole('combobox', { name: 'Tipo de pessoa', exact: true });
    const filtroStatus = etiquetas.getByRole('combobox', { name: 'Situação', exact: true });
    const filtroGenero = etiquetas.getByRole('combobox', { name: 'Gênero', exact: true });
    const datasCadastro = etiquetas.locator('.nt-ref-label-fields input[type="date"]');
    await filtroTipo.selectOption({ label: 'Pessoa jurídica' });
    await expect(contador).toContainText('0 clientes nas etiquetas');
    await filtroStatus.selectOption({ label: 'Todas' });
    await expect(contador).toContainText('1 clientes nas etiquetas');
    await filtroTipo.selectOption({ label: 'Selecione um tipo' });
    await filtroGenero.selectOption('F');
    await expect(contador).toContainText('1 clientes nas etiquetas');
    await filtroGenero.selectOption({ label: 'Selecione um gênero' });
    await datasCadastro.nth(0).fill('2099-01-01');
    await expect(contador).toContainText('0 clientes nas etiquetas');
    await datasCadastro.nth(0).clear();
    await datasCadastro.nth(1).fill('2000-01-01');
    await expect(contador).toContainText('0 clientes nas etiquetas');
    await datasCadastro.nth(1).clear();
    await etiquetas.getByRole('button', { name: /Limpar filtros/ }).click();
    await expect(contador).toContainText('49 clientes nas etiquetas');

    await etiquetas.getByRole('button', { name: /Layout da página/ }).click();
    await etiquetas.getByRole('combobox', { name: 'Modo de impressão', exact: true }).selectOption('CARTA');
    await etiquetas.getByRole('combobox', { name: 'Orientação', exact: true }).selectOption('landscape');
    await etiquetas.getByRole('spinbutton', { name: 'Colunas', exact: true }).fill('4');
    await etiquetas.getByRole('spinbutton', { name: 'Espaço entre colunas (mm)', exact: true }).fill('6');

    await etiquetas.getByRole('button', { name: /Margens da folha/ }).click();
    const margem = etiquetas.getByRole('textbox', { name: 'Todos os lados (mm)', exact: true });
    await margem.fill('12,50');
    await margem.press('Tab');
    await expect(margem).toHaveValue('12,50');
    await expect(etiquetas.getByRole('textbox', { name: 'Superior (mm)', exact: true })).toHaveValue('12,50');

    await etiquetas.getByRole('button', { name: /Conteúdo da etiqueta/ }).click();
    await etiquetas.getByRole('combobox', { name: 'Alinhamento', exact: true }).selectOption('center');
    await etiquetas.getByRole('spinbutton', { name: 'Texto (pt)', exact: true }).fill('11');
    await etiquetas.getByRole('spinbutton', { name: 'Caracteres do nome', exact: true }).fill('255');
    const colunasEndereco = etiquetas.getByRole('spinbutton', { name: 'Colunas do endereço', exact: true });
    await expect(colunasEndereco).toBeEnabled();
    await colunasEndereco.fill('1');
    await expect(colunasEndereco).toHaveValue('1');
    await colunasEndereco.fill('3');
    const incluirContatoPrincipal = etiquetas.getByRole('checkbox', { name: 'Contato principal do cliente', exact: true });
    await expect(incluirContatoPrincipal).not.toBeChecked();
    await expect(etiquetas.locator('.nt-ref-label-contact')).toHaveCount(0);
    await incluirContatoPrincipal.check();
    await expect(etiquetas.getByRole('alert')).toContainText('Não foi possível consultar os contatos principais');
    await expect(etiquetas.locator('footer').getByRole('button', { name: /Imprimir$/ })).toBeDisabled();
    await etiquetas.getByRole('button', { name: 'Tentar novamente', exact: true }).click();
    await expect(etiquetas.getByRole('alert')).toHaveCount(0);
    await expect(etiquetas.locator('footer').getByRole('button', { name: /Imprimir$/ })).toBeEnabled();
    expect(contatoPrincipalAutenticado).toBe(true);
    const linhaContatoPrincipal = etiquetas.locator('.nt-ref-label-cell').filter({ hasText: nomeComMarkup }).locator('.nt-ref-label-contact');
    await expect(linhaContatoPrincipal).toHaveText(`WhatsApp: ${contatoPrincipal.contato}`);
    await expect(etiquetas.locator('.nt-ref-label-contact')).not.toContainText(contatoSecundario.contato);
    await incluirContatoPrincipal.uncheck();
    await expect(etiquetas.locator('.nt-ref-label-contact')).toHaveCount(0);
    await incluirContatoPrincipal.check();
    await expect(linhaContatoPrincipal).toContainText(contatoPrincipal.contato);
    const enderecoPrevisualizado = etiquetas.locator('.nt-ref-label-cell').filter({ hasText: nomeComMarkup }).locator('.nt-ref-label-address');
    await expect(enderecoPrevisualizado).toContainText('Rua Principal QA');
    await expect(enderecoPrevisualizado).not.toContainText('Rua Secundária QA');
    await expect(enderecoPrevisualizado).toContainText('São Paulo/SP');
    await expect(etiquetas.locator('.nt-ref-label-cell').filter({ hasText: nomes[1] }).locator('.nt-ref-label-address')).toContainText('Rua de Cliente QA');
    const alturaAutomatica = etiquetas.getByRole('checkbox', { name: 'Altura automática', exact: true });
    await alturaAutomatica.uncheck();
    await etiquetas.getByRole('spinbutton', { name: 'Altura da etiqueta (mm)', exact: true }).fill('40');
    const bordaEtiqueta = etiquetas.getByRole('checkbox', { name: 'Borda na etiqueta', exact: true });
    await bordaEtiqueta.uncheck();
    await expect(etiquetas.locator('.nt-ref-label-cell').first()).toHaveClass(/no-border/);
    await bordaEtiqueta.check();
    await expect(etiquetas.locator('.nt-ref-label-cell').first()).not.toHaveClass(/no-border/);
    await etiquetas.getByRole('checkbox', { name: 'Exibir CPF/CNPJ', exact: true }).uncheck();
    await expect(etiquetas.locator('.nt-ref-label-cell')).toHaveCount(49);
    await expect(etiquetas.locator('.nt-ref-label-cell strong').first()).toHaveText(nomeComMarkup);

    const zoom = etiquetas.locator('.nt-ref-label-viewer-toolbar');
    for (let i = 0; i < 8; i++) await zoom.getByRole('button', { name: 'Ampliar zoom', exact: true }).click();
    await expect(zoom).toContainText('150%');
    for (let i = 0; i < 8; i++) await zoom.getByRole('button', { name: 'Reduzir zoom', exact: true }).click();
    await expect(zoom).toContainText('70%');

    await etiquetas.getByRole('button', { name: /Personalizar layout/ }).click();
    const personalizar = page.getByRole('dialog', { name: 'Personalizar layout', exact: true });
    await expect(personalizar).toBeVisible();
    await expect(personalizar.getByRole('button', { name: 'Fechar personalização', exact: true })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(personalizar).toBeHidden();
    await expect(etiquetas).toBeVisible();
    await expect(etiquetas.getByRole('button', { name: /Personalizar layout/ })).toBeFocused();
    await etiquetas.getByRole('button', { name: /Personalizar layout/ }).click();
    await expect(personalizar).toBeVisible();
    await personalizar.getByText('Aparência', { exact: true }).click();
    await personalizar.getByRole('button', { name: 'Dividido', exact: true }).click();
    await personalizar.getByRole('button', { name: 'Centralizado', exact: true }).click();
    await personalizar.getByRole('button', { name: 'M', exact: true }).click();
    await personalizar.getByRole('button', { name: 'G', exact: true }).click();
    await personalizar.getByRole('button', { name: 'Cor #4265ed', exact: true }).click();
    await personalizar.locator('input[type="color"]').evaluate((element: HTMLInputElement) => {
      element.value = '#123456';
      element.dispatchEvent(new Event('input', { bubbles: true }));
      element.dispatchEvent(new Event('change', { bubbles: true }));
    });
    const nomeEmpresa = personalizar.getByRole('checkbox', { name: 'Razão social', exact: true });
    await expect(nomeEmpresa).toBeEnabled();
    await nomeEmpresa.uncheck();
    await nomeEmpresa.check();
    const logoEmpresa = personalizar.getByRole('checkbox', { name: 'Logo da empresa', exact: true });
    await expect(logoEmpresa).toBeEnabled();
    await logoEmpresa.uncheck();
    await logoEmpresa.check();
    const cnpjEmpresa = personalizar.getByRole('checkbox', { name: 'CNPJ da empresa', exact: true });
    await cnpjEmpresa.uncheck();
    const contatosDaEmpresa = personalizar.getByRole('checkbox', { name: 'Telefone e e-mail da empresa', exact: true });
    await expect(contatosDaEmpresa).toBeEnabled();
    const linhasContatoEmpresa = personalizar.locator('.nt-ref-layout-company-line').filter({ hasText: /^(E-mail|Telefone):/ });
    await expect(linhasContatoEmpresa).toHaveCount(0);
    await contatosDaEmpresa.check();
    await expect(linhasContatoEmpresa).toHaveText([
      'E-mail: etiquetas.qa@example.test',
      'Telefone: (11) 4000-1234',
      'E-mail: qa <img src=x onerror=alert(1)>@example.test',
    ]);
    await expect(personalizar.locator('.nt-ref-layout-company-line img')).toHaveCount(0);
    await page.screenshot({ path: info.outputPath('etiquetas-clientes-contatos-empresa.png'), animations: 'disabled' });
    await contatosDaEmpresa.uncheck();
    await expect(linhasContatoEmpresa).toHaveCount(0);
    await contatosDaEmpresa.check();
    const respostaEnderecosEmpresa = page.waitForResponse(resposta => resposta.request().method() === 'GET'
      && new URL(resposta.url()).pathname === `/api/v1/enderecos-empresa/empresa/${empresaId}`);
    await personalizar.getByRole('checkbox', { name: 'Endereço da empresa', exact: true }).check();
    expect((await respostaEnderecosEmpresa).status()).toBe(200);
    const dataEmissao = personalizar.getByRole('checkbox', { name: 'Data e hora de emissão', exact: true });
    await dataEmissao.uncheck();
    const usuarioEmissor = personalizar.getByRole('checkbox', { name: 'Usuário que emitiu', exact: true });
    await expect(usuarioEmissor).toBeEnabled();
    const linhaUsuarioEmissor = personalizar.locator('.nt-ref-layout-company-line').filter({ hasText: /^Emitido por:/ });
    await expect(linhaUsuarioEmissor).toHaveCount(0);
    await usuarioEmissor.check();
    await expect(linhaUsuarioEmissor).toHaveText(`Emitido por: ${nomeUsuarioAutenticado}`);
    await usuarioEmissor.uncheck();
    await expect(linhaUsuarioEmissor).toHaveCount(0);
    await usuarioEmissor.check();
    const linhaDivisoria = personalizar.getByRole('checkbox', { name: 'Linha divisória', exact: true });
    await linhaDivisoria.uncheck();
    await personalizar.getByRole('button', { name: 'Salvar', exact: true }).click();
    await expect(personalizar).toBeHidden();

    const layoutSalvo = await page.evaluate(chave => JSON.parse(localStorage.getItem(chave) || '{}'), chaveLayout);
    expect(layoutSalvo).toMatchObject({
      columns: 4, sheet: 'CARTA', orientation: 'landscape', gap: 6, margin: 12.5,
      font: 11, align: 'center', nameChars: 255, addressColumns: 3, automaticHeight: false, height: 40,
      document: false, layoutType: 'centralizado', headerSize: 'G', highlight: '#123456', showDate: false,
      showName: true, showCnpj: false, headerDivider: false, showContacts: true, showBy: true,
      showCustomerContact: true,
    });

    await etiquetas.getByRole('button', { name: 'Fechar', exact: true }).first().click();
    await expect(etiquetas).toBeHidden();
    await page.getByRole('button', { name: /Etiquetas/ }).click();
    await expect(etiquetas).toBeVisible();
    await expect(etiquetas.getByRole('checkbox', { name: 'Contato principal do cliente', exact: true })).toBeChecked();
    await expect(etiquetas.locator('.nt-ref-label-contact').filter({ hasText: contatoPrincipal.contato })).toHaveCount(1);
    await etiquetas.getByRole('button', { name: /Layout da página/ }).click();
    await expect(etiquetas.getByRole('combobox', { name: 'Modo de impressão', exact: true })).toHaveValue('CARTA');
    await expect(etiquetas.getByRole('spinbutton', { name: 'Colunas', exact: true })).toHaveValue('4');
    await etiquetas.getByRole('button', { name: /Conteúdo da etiqueta/ }).click();
    await expect(etiquetas.getByRole('checkbox', { name: 'Altura automática', exact: true })).not.toBeChecked();
    await expect(etiquetas.getByRole('spinbutton', { name: 'Colunas do endereço', exact: true })).toHaveValue('3');
    await etiquetas.getByRole('button', { name: /Personalizar layout/ }).click();
    const personalizarPersistido = page.getByRole('dialog', { name: 'Personalizar layout', exact: true });
    await expect(personalizarPersistido.getByRole('checkbox', { name: 'Telefone e e-mail da empresa', exact: true })).toBeChecked();
    await expect(personalizarPersistido.getByRole('checkbox', { name: 'Usuário que emitiu', exact: true })).toBeChecked();
    await expect(personalizarPersistido.locator('.nt-ref-layout-company-line').filter({ hasText: /^Emitido por:/ })).toHaveText(`Emitido por: ${nomeUsuarioAutenticado}`);
    await expect(personalizarPersistido.locator('.nt-ref-layout-company-line').filter({ hasText: /^(E-mail|Telefone):/ })).toHaveText([
      'E-mail: etiquetas.qa@example.test',
      'Telefone: (11) 4000-1234',
      'E-mail: qa <img src=x onerror=alert(1)>@example.test',
    ]);
    await personalizarPersistido.getByRole('button', { name: 'Fechar personalização', exact: true }).click();
    await expect(personalizarPersistido).toBeHidden();

    await page.evaluate(() => {
      const root = window as any;
      root.__neritechPrintEvidence = [];
      const instrumentar = () => {
        document.querySelectorAll<HTMLIFrameElement>('iframe[title="Impressão de etiquetas"]').forEach(frame => {
          const janela = frame.contentWindow as any;
          if (!janela || janela.__neritechPrintHooked) return;
          janela.__neritechPrintHooked = true;
          janela.print = () => {
            const documento = janela.document;
            root.__neritechPrintEvidence.push({
              html: documento.documentElement.outerHTML,
              nomes: Array.from(documento.querySelectorAll('main article strong')).map((item: any) => item.textContent),
              nomeHtml: documento.querySelector('main article strong')?.innerHTML || '',
            });
          };
        });
      };
      const observer = new MutationObserver(instrumentar);
      observer.observe(document.body, { childList: true, subtree: true });
      root.__neritechPrintObserver = observer;
    });
    const printEvidence = async (expectedCount: number) => {
      await expect.poll(async () => page.evaluate(() => (window as any).__neritechPrintEvidence?.length || 0), { timeout: 10_000 }).toBe(expectedCount);
      return page.evaluate(count => (window as any).__neritechPrintEvidence[count - 1], expectedCount);
    };
    await etiquetas.locator('.nt-ref-label-viewer-toolbar').getByRole('button', { name: 'Imprimir etiquetas', exact: true }).click();
    const impressaoToolbar = await printEvidence(1);
    await etiquetas.locator('footer').getByRole('button', { name: /Imprimir$/ }).click();
    await printEvidence(2);
    await etiquetas.locator('footer').getByRole('button', { name: /Salvar PDF/ }).click();
    const impressao = await printEvidence(3);
    expect(impressao.html).toContain('@page{size:letter landscape');
    expect(impressao.html).toContain('grid-template-columns:repeat(4');
    expect(impressao.html).toContain('grid-template-columns:repeat(3,minmax(0,1fr))');
    expect(impressao.html).toContain('Rua Principal QA');
    expect(impressao.html).not.toContain('Rua Secundária QA');
    expect(impressao.html).toContain('Rua de Cliente QA');
    expect(impressao.html).toContain('E-mail: etiquetas.qa@example.test');
    expect(impressao.html).toContain('Telefone: (11) 4000-1234');
    expect(impressao.html).toContain(`Emitido por: ${nomeUsuarioEscapado}`);
    expect(impressao.html).not.toContain('Emitido em ');
    expect(impressao.html).toContain('qa &lt;img src=x onerror=alert(1)&gt;@example.test');
    expect(impressao.html).not.toContain('qa <img src=x onerror=alert(1)>@example.test');
    expect(impressao.html).toContain('Sala &lt;img src=x onerror=alert(1)&gt;');
    expect(impressao.html).not.toContain('Sala <img src=x onerror=alert(1)>');
    expect(impressao.html).toContain('&lt;img src=x onerror=alert(1)&gt;');
    expect(impressao.html).not.toContain('<img src=x onerror=alert(1)>');
    expect(impressao.nomes).toHaveLength(49);
    expect(impressao.nomes).toContain(nomeComMarkup);
    expect(impressao.nomeHtml).toContain('&lt;img');
    expect(impressaoToolbar.html).toBe(impressao.html);

    const paginaPdfEtiquetas = await page.context().newPage();
    try {
      await paginaPdfEtiquetas.setContent(impressao.html, { waitUntil: 'load' });
      const pdfEtiquetas = await paginaPdfEtiquetas.pdf({ preferCSSPageSize: true, printBackground: true });
      expect(pdfEtiquetas.subarray(0, 5).toString()).toBe('%PDF-');
      const conteudoPdf = pdfEtiquetas.toString('latin1');
      const paginasPdf = conteudoPdf.match(/\/Type\s*\/Page\b/g) ?? [];
      const caixasPdf = [...conteudoPdf.matchAll(/\/MediaBox\s*\[\s*0\s+0\s+([\d.]+)\s+([\d.]+)\s*\]/g)];
      expect(paginasPdf.length).toBeGreaterThan(3);
      expect(caixasPdf).toHaveLength(paginasPdf.length);
      for (const caixa of caixasPdf) {
        expect(Number(caixa[1])).toBeCloseTo(792, 0);
        expect(Number(caixa[2])).toBeCloseTo(612, 0);
      }
      await writeFile(info.outputPath('etiquetas-clientes.pdf'), pdfEtiquetas);
    } finally {
      await paginaPdfEtiquetas.close();
    }

    await etiquetas.getByRole('button', { name: /Layout da página/ }).click();
    await etiquetas.getByRole('spinbutton', { name: 'Colunas', exact: true }).fill('2');
    await etiquetas.getByRole('button', { name: /Conteúdo da etiqueta/ }).click();
    await etiquetas.getByRole('spinbutton', { name: 'Colunas do endereço', exact: true }).fill('1');
    for (let i = 0; i < 3; i++) await etiquetas.locator('.nt-ref-label-viewer-toolbar').getByRole('button', { name: 'Ampliar zoom', exact: true }).click();
    await page.screenshot({ path: info.outputPath('etiquetas-clientes-configuradas.png'), animations: 'disabled' });
    await etiquetas.locator('footer').getByRole('button', { name: 'Fechar', exact: true }).click();
    await expect(etiquetas).toBeHidden();
  } finally {
    await page.unroute(caminhoEmpresa).catch(() => undefined);
    await page.unroute(caminhoContatoCliente).catch(() => undefined);
    await page.evaluate(() => {
      (window as any).__neritechPrintObserver?.disconnect();
      document.querySelectorAll('iframe[title="Impressão de etiquetas"]').forEach(frame => frame.remove());
    }).catch(() => undefined);
    await page.evaluate(({ chave, valor }) => {
      if (valor === null) localStorage.removeItem(chave);
      else localStorage.setItem(chave, valor);
    }, { chave: chaveLayout, valor: layoutAnterior }).catch(() => undefined);
    for (const endereco of enderecosCriados.reverse()) {
      const limpezaEndereco = await page.request.delete(`${apiClientes}/${endereco.clienteId}/enderecos/${endereco.enderecoId}`, { headers });
      expect([204, 404]).toContain(limpezaEndereco.status());
    }
    for (const id of ids) {
      const limpeza = await page.request.delete(`${apiClientes}/${id}`, { headers });
      expect([204, 404]).toContain(limpeza.status());
    }
  }
});

test('cria e atribui categoria da empresa e permite removê-la', {
  tag: ['@regression', '@write', '@clientes', '@business'],
}, async ({ page, apiURL }) => {
  test.setTimeout(90_000);
  await abrirClientes(page);
  const { headers } = await autenticarApi(page);
  const nome = `Cliente categoria QA ${Date.now()}`;
  const descricao = `Categoria QA ${Date.now()}`;
  const criado = await page.request.post(`${apiURL}/v1/clientes`, {
    headers,
    data: { tipoCliente: 'PESSOA_FISICA', nomeCompleto: nome, status: 'ATIVO' },
  });
  expect(criado.status()).toBe(201);
  const clienteId = idDaResposta(await criado.json());
  let categoriaId: number | undefined;
  try {
    await abrirClientes(page);
    await pesquisar(page, nome);
    const linha = page.getByRole('row').filter({ has: page.getByRole('button', { name: nome, exact: true }) });
    await linha.locator('.nt-ref-category-picker').click();
    await page.locator('.nt-ref-category-popover').getByRole('button', { name: /Nova categoria/ }).click();
    const modal = page.getByRole('dialog', { name: 'Criação da categoria', exact: true });
    const postsDeCategoria: string[] = [];
    page.on('request', request => {
      if (request.method() === 'POST' && new URL(request.url()).pathname.endsWith('/v1/itens-configuracao')) {
        postsDeCategoria.push(request.url());
      }
    });
    await modal.getByLabel('Descrição da categoria').fill(`Rascunho descartado ${Date.now()}`);
    await modal.getByRole('button', { name: 'Fechar', exact: true }).click();
    await expect(modal).toBeHidden();
    expect(postsDeCategoria).toHaveLength(0);
    await expect(page.locator('.nt-ref-category-popover')).toBeVisible();
    await page.locator('.nt-ref-category-popover').getByRole('button', { name: /Nova categoria/ }).click();
    await expect(modal).toBeVisible();
    await modal.getByLabel('Descrição da categoria').fill(descricao);
    await modal.getByRole('button', { name: /Selecionar cor/ }).nth(2).click();
    const respostaCategoria = page.waitForResponse(resposta =>
      resposta.request().method() === 'POST' && new URL(resposta.url()).pathname.endsWith('/v1/itens-configuracao'));
    await modal.getByRole('button', { name: 'Salvar', exact: true }).click();
    const resposta = await respostaCategoria;
    expect(resposta.status()).toBe(201);
    expect(postsDeCategoria).toHaveLength(1);
    categoriaId = idDaResposta(await resposta.json());

    const opcaoCategoria = page.locator('.nt-ref-category-options').getByRole('button', { name: descricao, exact: true });
    const buscaCategoria = page.getByRole('searchbox', { name: 'Pesquisar categoria', exact: true });
    let falhaBuscaInjetada = false;
    let buscaRealAutenticada = false;
    await page.route('**/v1/itens-configuracao**', async rota => {
      const url = new URL(rota.request().url());
      if (rota.request().method() === 'GET'
          && url.searchParams.get('busca') === descricao
          && !falhaBuscaInjetada) {
        buscaRealAutenticada = /^Bearer\s+\S+/.test(rota.request().headers().authorization ?? '');
        const respostaReal = await rota.fetch();
        expect(respostaReal.status()).toBe(200);
        falhaBuscaInjetada = true;
        await rota.fulfill({ status: 503, contentType: 'application/json', body: '{}' });
        return;
      }
      await rota.continue();
    });
    const respostaBuscaComFalha = page.waitForResponse(respostaApi => {
      const url = new URL(respostaApi.url());
      return respostaApi.request().method() === 'GET'
        && url.pathname.endsWith('/v1/itens-configuracao')
        && url.searchParams.get('busca') === descricao;
    });
    await buscaCategoria.fill(descricao);
    expect((await respostaBuscaComFalha).status()).toBe(503);
    expect(buscaRealAutenticada).toBe(true);
    await expect(page.locator('.nt-ref-category-popover').getByRole('alert'))
      .toHaveText('Não foi possível carregar as categorias.');

    const respostaListaCompleta = page.waitForResponse(respostaApi => {
      const url = new URL(respostaApi.url());
      return respostaApi.request().method() === 'GET'
        && url.pathname.endsWith('/v1/itens-configuracao')
        && !url.searchParams.has('busca');
    });
    await buscaCategoria.clear();
    expect((await respostaListaCompleta).status()).toBe(200);

    const respostaBuscaCategorias = page.waitForResponse(respostaApi => {
      const url = new URL(respostaApi.url());
      return respostaApi.request().method() === 'GET'
        && url.pathname.endsWith('/v1/itens-configuracao')
        && url.searchParams.get('busca') === descricao;
    });
    await buscaCategoria.fill(descricao);
    const respostaBusca = await respostaBuscaCategorias;
    expect(respostaBusca.status()).toBe(200);
    expect(/^Bearer\s+\S+/.test(respostaBusca.request().headers().authorization ?? '')).toBe(true);
    const envelopeBusca = await respostaBusca.json();
    expect(Array.isArray(envelopeBusca.data)).toBe(true);
    expect(envelopeBusca.data.map((item: { descricao: string }) => item.descricao)).toContain(descricao);
    await expect(opcaoCategoria).toBeVisible();
    const atribuicao = page.waitForResponse(respostaApi =>
      respostaApi.request().method() === 'PATCH' && new URL(respostaApi.url()).pathname.endsWith(`/v1/clientes/${clienteId}/categoria`));
    await opcaoCategoria.click();
    expect((await atribuicao).status()).toBe(200);
    await expect(linha.locator('.nt-ref-category-picker')).toContainText(descricao);

    await linha.locator('.nt-ref-category-picker').click();
    const remocao = page.waitForResponse(respostaApi =>
      respostaApi.request().method() === 'PATCH' && new URL(respostaApi.url()).pathname.endsWith(`/v1/clientes/${clienteId}/categoria`));
    await page.locator('.nt-ref-category-options').getByRole('button', { name: 'Remover categoria', exact: true }).click();
    expect((await remocao).status()).toBe(200);
    await expect(linha.locator('.nt-ref-category-picker')).toContainText('Selecionar');
  } finally {
    await page.request.patch(`${apiURL}/v1/clientes/${clienteId}/categoria`, {
      headers,
      data: { categoria: null },
    });
    if (categoriaId) {
      const limpezaCategoria = await page.request.delete(`${apiURL}/v1/itens-configuracao/${categoriaId}`, {
        headers,
        params: { grupo: 'CLIENTE_CATEGORIA' },
      });
      expect([204, 404]).toContain(limpezaCategoria.status());
    }
    const limpezaCliente = await page.request.delete(`${apiURL}/v1/clientes/${clienteId}`, { headers });
    expect([204, 404]).toContain(limpezaCliente.status());
  }
});

test('API autenticada valida campos e filtra após inativação e reativação', {
  tag: ['@regression', '@write', '@clientes', '@business'],
}, async ({ page, apiURL }) => {
  await abrirClientes(page);
  const { headers } = await autenticarApi(page);
  const clientes = `${apiURL}/v1/clientes`;
  const cadastro = {
    tipoCliente: 'PESSOA_FISICA',
    nomeCompleto: `Cliente status QA ${Date.now()}`,
    status: 'ATIVO',
  };
  const criacao = await page.request.post(clientes, { headers, data: cadastro });
  expect(criacao.status()).toBe(201);
  const { data: { id } } = await criacao.json();
  const cliente = `${clientes}/${id}`;
  try {
    for (const data of [
      { ...cadastro, nomeCompleto: '  ' },
      { ...cadastro, email: 'email inválido' },
      { ...cadastro, categoria: 'X'.repeat(61) },
      { ...cadastro, limiteCredito: 1.001 },
      { ...cadastro, dataNascimento: '2999-01-01' },
    ]) {
      expect((await page.request.put(cliente, { headers, data })).status()).toBe(422);
    }

    for (const status of ['INATIVO', 'ATIVO']) {
      expect((await page.request.put(cliente, { headers, data: { ...cadastro, status } })).status()).toBe(200);
      const listagem = await page.request.get(clientes, {
        headers,
        params: { busca: cadastro.nomeCompleto, status, page: 0, size: 1, sort: 'nomeCompleto,asc' },
      });
      expect(listagem.status()).toBe(200);
      const { data: { content, totalElements } } = await listagem.json();
      expect(totalElements).toBe(1);
      expect(content).toMatchObject([{ id, status }]);
      const consulta = await page.request.get(cliente, { headers });
      expect(consulta.status()).toBe(200);
      expect(await consulta.json()).toMatchObject({ data: { id, status, nomeCompleto: cadastro.nomeCompleto } });
    }
  } finally {
    expect((await page.request.delete(cliente, { headers })).status()).toBe(204);
  }
});

test('cliente e endereço persistidos preservam OS e histórico e cancelam edição vinculada', {
  tag: ['@regression', '@write', '@clientes', '@business'],
}, async ({ page, apiURL }, info) => {
  await abrirClientes(page);
  const { headers, empresaId } = await autenticarApi(page);
  const api = page.request;
  const sufixo = Date.now().toString(36);
  const cadastro = { tipoCliente: 'PESSOA_FISICA', nomeCompleto: `Cliente OS QA ${sufixo}`, status: 'ATIVO' };
  const criado = await api.post(`${apiURL}/v1/clientes`, { headers, data: cadastro });
  expect(criado.status()).toBe(201);
  const { data: { id: clienteId } } = await criado.json();
  const cliente = `${apiURL}/v1/clientes/${clienteId}`;
  let ordem: string | undefined;
  try {
    const endereco = {
      cep: '01001-000', logradouro: 'Praça da Sé', numero: '1', bairro: 'Sé',
      cidade: 'São Paulo', estado: 'SP', pais: 'Brasil', principal: true,
    };
    for (const cep of ['ABCDE-123', '00000-000', '0100100']) {
      const invalido = await api.post(`${cliente}/enderecos`, { headers, data: { ...endereco, cep } });
      expect(invalido.status()).toBe(422);
    }
    expect((await api.post(`${cliente}/enderecos`, { headers, data: endereco })).status()).toBe(201);

    const numeroOS = `QA-${sufixo}`;
    const criada = await api.post(`${apiURL}/v1/ordens-servico`, {
      headers, data: { empresaId, numeroOS, clienteId, tipoOS: 'MANUTENCAO', valorTotal: 0 },
    });
    expect(criada.status()).toBe(201);
    const { data: { id: ordemId } } = await criada.json();
    ordem = `${apiURL}/v1/ordens-servico/${ordemId}`;

    await page.goto(`/os/visualizar-os/${ordemId}`, { waitUntil: 'commit' });
    await expect(page.getByRole('heading', { name: numeroOS, exact: true })).toBeVisible({ timeout: 30_000 });
    const dadosVinculados = page.getByRole('region', { name: 'Dados do cliente e veículo', exact: true });
    await dadosVinculados.getByRole('button', { name: 'Editar cliente', exact: true }).click();
    const painelEdicaoCliente = page.getByRole('dialog', { name: 'Editar cliente', exact: true });
    await expect(painelEdicaoCliente).toBeVisible();
    const nomeCliente = painelEdicaoCliente.getByPlaceholder('Informe um nome completo', { exact: true });
    await expect(nomeCliente).toHaveValue(cadastro.nomeCompleto, { timeout: 20_000 });
    await nomeCliente.fill(`${cadastro.nomeCompleto} rascunho`);
    await page.screenshot({ path: info.outputPath('cliente-edicao-os-rascunho.png') });
    let atualizacoesCliente = 0;
    page.on('request', request => {
      if (request.method() === 'PUT' && new URL(request.url()).pathname.endsWith(`/v1/clientes/${clienteId}`)) {
        atualizacoesCliente += 1;
      }
    });
    await painelEdicaoCliente.getByRole('button', { name: 'Fechar edição do cliente', exact: true }).click();
    await expect(painelEdicaoCliente).toBeHidden();
    expect(atualizacoesCliente).toBe(0);
    const clienteAposCancelar = await api.get(cliente, { headers });
    expect(clienteAposCancelar.status()).toBe(200);
    const dadosClienteAposCancelar = await clienteAposCancelar.json();
    expect((dadosClienteAposCancelar?.data ?? dadosClienteAposCancelar).nomeCompleto).toBe(cadastro.nomeCompleto);

    expect((await api.delete(cliente, { headers })).status()).toBe(409);
    const enderecos = await api.get(`${cliente}/enderecos`, { headers });
    expect(enderecos.status()).toBe(200);
    expect(await enderecos.json()).toMatchObject({ data: { content: [endereco] } });
    expect((await api.put(cliente, { headers, data: { ...cadastro, status: 'INATIVO' } })).status()).toBe(200);
    const historico = await api.get(ordem, { headers });
    expect(historico.status()).toBe(200);
    expect(await historico.json()).toMatchObject({ data: { clienteId, numeroOS } });
    const pdf = await api.get(`${apiURL}/v1/relatorios/os/${ordemId}`, { headers });
    expect(pdf.status()).toBe(200);
    expect(pdf.headers()['content-type']).toContain('application/pdf');
    const bytes = await pdf.body();
    expect(bytes.subarray(0, 4).toString()).toBe('%PDF');

    const documentos = `${cliente}/documentos`;
    const upload = await api.post(`${documentos}/upload`, {
      headers,
      multipart: {
        tipoDocumento: 'ORDEM_SERVICO',
        file: { name: 'ordem-qa.pdf', mimeType: 'application/pdf', buffer: bytes },
      },
    });
    expect(upload.status()).toBe(201);
    const { data: { id: documentoId } } = await upload.json();
    const arquivo = await api.get(`${documentos}/${documentoId}/download`, { headers });
    expect(arquivo.status()).toBe(200);
    expect(arquivo.headers()['x-content-type-options']).toBe('nosniff');
    expect(await arquivo.body()).toEqual(bytes);
    expect((await api.delete(`${documentos}/${documentoId}`, { headers })).status()).toBe(204);
  } finally {
    if (ordem) expect((await api.delete(ordem, { headers })).status()).toBe(204);
    expect((await api.delete(cliente, { headers })).status()).toBe(204);
  }
});
