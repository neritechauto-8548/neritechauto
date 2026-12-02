import { expect, test, type Page } from './../../../playwright/fixtures/index';
import { execFileSync } from 'node:child_process';
import { violacoesAxeWcagAaNosTemas } from '../gerenciar-clientes/axe-helper';

async function abrirVeiculos(page: Page): Promise<void> {
  await page.goto('/veiculo', { waitUntil: 'commit' });
  const titulo = page.getByRole('heading', { level: 1, name: /Gerenciar veículos/ });
  try {
    await expect(titulo).toBeVisible({ timeout: 20_000 });
  } catch (erro) {
    const carregando = page.getByRole('heading', { name: 'Carregando...', exact: true });
    if (!await carregando.or(page.getByRole('progressbar')).first().isVisible()) throw erro;
    await page.reload({ waitUntil: 'commit' });
    await expect(titulo).toBeVisible({ timeout: 35_000 });
  }
}

async function abrirClientes(page: Page): Promise<void> {
  await page.goto('/cliente/listar', { waitUntil: 'commit' });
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

test('navega de clientes aos veículos e cadastra, pesquisa, edita e exclui um veículo fictício', { tag: ["@regression","@write","@clientes","@crud"] }, async ({ page, apiURL }, info) => {
  test.setTimeout(180_000);
  await abrirVeiculos(page);
  const credenciais = await page.evaluate(() => {
    const token = JSON.parse(localStorage.getItem('ng-matero-token') ?? 'null');
    const tenant = JSON.parse(localStorage.getItem('tenantId') ?? 'null');
    const tenantId = typeof tenant === 'object' ? tenant?.id ?? tenant?.empresaId ?? tenant?.tenantId : tenant;
    return { token: token?.access_token, tenantId: Number(tenantId) };
  });
  expect(Boolean(credenciais.token)).toBe(true);
  expect(credenciais.tenantId).toBeGreaterThan(0);
  const headers = { Authorization: `Bearer ${credenciais.token}`, 'X-Tenant-Id': String(credenciais.tenantId) };
  const clienteNome = 'Cliente Veículos QA ' + Date.now();
  const respostaCliente = await page.request.post(`${apiURL}/v1/clientes`, {
    headers,
    data: { tipoCliente: 'PESSOA_FISICA', nomeCompleto: clienteNome, status: 'ATIVO' },
  });
  expect(respostaCliente.status()).toBe(201);
  const clientePayload = await respostaCliente.json();
  const clienteId = Number(clientePayload?.data?.id ?? clientePayload?.id);
  expect(Number.isSafeInteger(clienteId) && clienteId > 0).toBe(true);
  let placa: string | undefined;
  let colunasAnteriores: string | null = null;
  let preferenciasCapturadas = false;
  try {
    colunasAnteriores = await page.evaluate(() => localStorage.getItem('neritech-clients-column-order'));
    preferenciasCapturadas = true;
    await page.evaluate(() => localStorage.setItem('neritech-clients-column-order', JSON.stringify([
      'cliente', 'cpf', 'categoria', 'tipo', 'criacao', 'veiculos',
    ])));
    await abrirClientes(page);
    const buscaCliente = page.getByRole('searchbox', { name: 'Pesquisar clientes', exact: true });
    const respostaBuscaCliente = page.waitForResponse(resposta => {
      const url = new URL(resposta.url());
      return resposta.request().method() === 'GET'
        && url.pathname.endsWith('/v1/clientes')
        && url.searchParams.get('busca') === clienteNome;
    });
    await buscaCliente.fill(clienteNome);
    expect((await respostaBuscaCliente).status()).toBe(200);
    const linhaCliente = page.getByRole('row').filter({
      has: page.getByRole('button', { name: clienteNome, exact: true }),
    });
    await expect(linhaCliente).toBeVisible();
    await expect(linhaCliente.locator('.nt-clients-vehicles')).toContainText('0 veículos');
    const respostaListaVeiculos = page.waitForResponse(resposta => {
      const url = new URL(resposta.url());
      return resposta.request().method() === 'GET'
        && url.pathname.endsWith('/v1/veiculos/pagina')
        && url.searchParams.get('clienteId') === String(clienteId);
    });
    await linhaCliente.locator('.nt-clients-vehicles').click();
    const respostaVeiculos = await respostaListaVeiculos;
    expect(respostaVeiculos.status()).toBe(200);
    expect(/^Bearer\s+\S+/.test(respostaVeiculos.request().headers().authorization ?? '')).toBe(true);
    await expect(page).toHaveURL(new RegExp(`/veiculo\\?clienteId=${clienteId}`));
    await expect(page.getByRole('heading', { level: 1, name: /Gerenciar veículos/ })).toBeVisible();
    await expect(page.getByRole('status')).toContainText('Nenhum veículo encontrado');
    await page.evaluate((valorAnterior) => {
      const chave = 'neritech-clients-column-order';
      if (valorAnterior === null) localStorage.removeItem(chave);
      else localStorage.setItem(chave, valorAnterior);
    }, colunasAnteriores);

    await abrirVeiculos(page);
    await page.getByRole('button', { name: /Abrir menu do usuário/ }).click();
    await page.getByRole('menuitem', { name: 'Texto em negrito', exact: true }).click();
    await expect(page.locator('html')).toHaveClass(/tema-texto-negrito/);
    const pesquisa = page.getByRole('searchbox', { name: 'Pesquisar veículos' });
    await expect(pesquisa).toHaveCSS('font-weight', '550');
    placa = 'QAV' + String(Date.now() % 10000).padStart(4, '0');
    const modelo = 'Modelo QA ' + placa;
    const novo = page.getByRole('button', { name: /Novo veículo/ });
    await novo.click();
    const cadastro = page.getByRole('dialog', { name: 'Cadastro de veículo', exact: true });
    await cadastro.getByRole('button', { name: 'Selecionar cliente', exact: true }).click();
    await cadastro.getByRole('searchbox', { name: /Pesquisar cliente/ }).fill(clienteNome);
    await cadastro.getByRole('option', { name: new RegExp(clienteNome) }).click();
    await cadastro.getByRole('combobox', { name: 'Identificação do veículo' }).selectOption({ label: 'Preencher manualmente' });
    await cadastro.getByPlaceholder('ABC1D23', { exact: true }).fill(placa);
    const marca = cadastro.getByRole('textbox', { name: 'Marca', exact: true });
    await expect(marca).toHaveCSS('font-weight', '550');
    await marca.fill('Marca QA');
    await cadastro.getByRole('textbox', { name: 'Modelo', exact: true }).fill(modelo);
    await cadastro.getByRole('textbox', { name: 'Versão', exact: true }).fill('Versão QA');
    await expect(cadastro.getByText('Foto indisponível')).toBeVisible();
    const foto = cadastro.getByLabel('Selecionar imagem do veículo');
    await foto.setInputFiles({ name: 'invalido.txt', mimeType: 'text/plain', buffer: Buffer.from('não é imagem') });
    await expect(page.locator('.nt-toast-config').getByText('Selecione PNG ou JPG de até 5 MB.')).toBeVisible();
    await expect(cadastro.getByText('Foto indisponível')).toBeVisible();
    await foto.setInputFiles({ name: 'veiculo-qa.png', mimeType: 'image/png', buffer: Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/Z1kAAAAASUVORK5CYII=', 'base64',
    ) });
    await expect(cadastro.getByRole('img', { name: 'Foto do veículo da oficina' })).toBeVisible();
    const salvar = cadastro.getByRole('button', { name: /Salvar$/ });
    await expect(salvar).toBeEnabled();

    for (const width of [320, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      const retangulo = await salvar.boundingBox();
      expect(retangulo).not.toBeNull();
      expect(retangulo!.x).toBeGreaterThanOrEqual(0);
      expect(retangulo!.x + retangulo!.width).toBeLessThanOrEqual(width);
      await page.screenshot({ path: info.outputPath(`cadastro-${width}.png`) });
    }

    const uploadFoto = page.waitForResponse(resposta => resposta.request().method() === 'POST'
      && /\/v1\/veiculos\/\d+\/foto$/.test(new URL(resposta.url()).pathname));
    await salvar.click();
    const respostaFoto = await uploadFoto;
    expect(respostaFoto.status()).toBe(204);
    const idComFoto = Number(new URL(respostaFoto.url()).pathname.split('/').at(-2));
    const fotoSalva = await page.request.get(`${apiURL}/v1/veiculos/${idComFoto}/foto`, { headers });
    expect(fotoSalva.status()).toBe(200);
    expect((await fotoSalva.body()).subarray(0, 8)).toEqual(Buffer.from('89504e470d0a1a0a', 'hex'));
    for (const arquivo of [
      { name: 'imagem-falsa.png', mimeType: 'image/png', buffer: Buffer.from('conteúdo inválido') },
      { name: 'imagem-grande.png', mimeType: 'image/png', buffer: Buffer.alloc(5 * 1024 * 1024 + 1) },
    ]) {
      const rejeitada = await page.request.post(`${apiURL}/v1/veiculos/${idComFoto}/foto`, {
        headers, multipart: { arquivo },
      });
      expect(rejeitada.status(), `a API deve rejeitar ${arquivo.name}`).toBe(400);
    }
    expect((await page.request.get(`${apiURL}/v1/veiculos/${idComFoto}/foto`, { headers })).status()).toBe(200);
    await expect(cadastro).toBeHidden({ timeout: 20_000 });
    await page.goto('/cliente/historico-veiculos', { waitUntil: 'commit' });
    await expect(page.getByRole('heading', { level: 1, name: /Histórico de veículos/ })).toBeVisible();
    const buscaHistorico = page.getByRole('searchbox', { name: /Pesquisar/ }).first();
    await buscaHistorico.fill(placa);
    const linhaHistorico = page.getByRole('row').filter({ hasText: placa });
    await expect(linhaHistorico).toBeVisible();
    await linhaHistorico.getByRole('link').first().click();
    await expect(page.getByRole('heading', { level: 1, name: new RegExp(placa) })).toBeVisible();
    await expect(page.getByText('Não há dados de passagem do veículo')).toBeVisible();
    await page.evaluate(() => localStorage.setItem('neritech-clients-column-order', JSON.stringify([
      'cliente', 'cpf', 'categoria', 'tipo', 'criacao', 'veiculos',
    ])));
    await abrirClientes(page);
    const pesquisarClienteComVeiculo = page.getByRole('searchbox', { name: 'Pesquisar clientes', exact: true });
    const respostaClienteComVeiculo = page.waitForResponse(resposta => {
      const url = new URL(resposta.url());
      return resposta.request().method() === 'GET'
        && url.pathname.endsWith('/v1/clientes')
        && url.searchParams.get('busca') === clienteNome;
    });
    await pesquisarClienteComVeiculo.fill(clienteNome);
    expect((await respostaClienteComVeiculo).status()).toBe(200);
    const linhaClienteComVeiculo = page.getByRole('row').filter({
      has: page.getByRole('button', { name: clienteNome, exact: true }),
    });
    await expect(linhaClienteComVeiculo.locator('.nt-clients-vehicles')).toContainText('1 veículos');
    const respostaVeiculoDoCliente = page.waitForResponse(resposta => {
      const url = new URL(resposta.url());
      return resposta.request().method() === 'GET'
        && url.pathname.endsWith('/v1/veiculos/pagina')
        && url.searchParams.get('clienteId') === String(clienteId);
    });
    await linhaClienteComVeiculo.locator('.nt-clients-vehicles').click();
    const respostaListaDoCliente = await respostaVeiculoDoCliente;
    expect(respostaListaDoCliente.status()).toBe(200);
    expect(/^Bearer\s+\S+/.test(respostaListaDoCliente.request().headers().authorization ?? '')).toBe(true);
    await expect(page.getByRole('row').filter({ hasText: placa! })).toBeVisible();

    await abrirVeiculos(page);
    const consulta = page.waitForResponse(resposta => {
      const url = new URL(resposta.url());
      return url.pathname.endsWith('/v1/veiculos/pagina') && url.searchParams.get('busca') === placa;
    });
    await pesquisa.fill(placa);
    expect((await consulta).ok()).toBe(true);
    const editar = page.getByRole('button', { name: modelo, exact: true });
    await editar.click();
    const versao = cadastro.getByRole('textbox', { name: 'Versão', exact: true });
    await expect(versao).toHaveValue('Versão QA', { timeout: 20_000 });
    await versao.fill('Versão QA revisada');
    await salvar.click();
    await expect(cadastro).toBeHidden({ timeout: 20_000 });
    await expect(page.getByRole('row').filter({ has: editar })).toContainText('Versão QA revisada');
    await page.getByRole('button', { name: 'Excluir veículo ' + placa, exact: true }).click();
    await page.getByRole('dialog', { name: 'Excluir veículo', exact: true })
      .getByRole('button', { name: 'Excluir veículo', exact: true }).click();
    await expect(editar).toHaveCount(0);
    expect((await page.request.get(`${apiURL}/v1/veiculos/${idComFoto}/foto`, { headers })).status()).toBe(404);
  } finally {
    if (preferenciasCapturadas) {
      await page.evaluate((valorAnterior) => {
        const chave = 'neritech-clients-column-order';
        if (valorAnterior === null) localStorage.removeItem(chave);
        else localStorage.setItem(chave, valorAnterior);
      }, colunasAnteriores).catch(() => undefined);
    }
    const respostaVeiculos = await page.request.get(`${apiURL}/v1/veiculos`, {
      headers,
      params: { clienteId },
    });
    if (respostaVeiculos.ok()) {
      const body = await respostaVeiculos.json();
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
});

// Fixture DEV autorizada e preservada pela regra de retenção de OS.
test('consulta histórico e relatório de OS autorizada preservada no DEV', { tag: ['@clientes', '@historico'] }, async ({ page, apiURL }) => {
  const numeroOS = 'QA-HV-mx6jgieu';
  const veiculoId = 165;
  await page.goto(`/cliente/historico-veiculos/${veiculoId}`, { waitUntil: 'commit' });
  await expect(page.locator('.hv-detail')).toBeVisible();
  await expect(page.locator('.hv-detail').getByRole('heading', { level: 1 })).toBeVisible();
  expect(await violacoesAxeWcagAaNosTemas(page, ['.hv-detail']), 'acessibilidade do detalhe em claro e escuro').toEqual({ claro: [], escuro: [] });
  const sessao = await page.evaluate(() => {
    const token = JSON.parse(localStorage.getItem('ng-matero-token') ?? 'null');
    const tenant = JSON.parse(localStorage.getItem('tenantId') ?? 'null');
    return { token: token?.access_token, tenantId: typeof tenant === 'object' ? tenant?.id ?? tenant?.empresaId ?? tenant?.tenantId : tenant };
  });
  expect(Boolean(sessao.token) && Number(sessao.tenantId) > 0).toBe(true);
  const headers = { Authorization: `Bearer ${sessao.token}`, 'X-Tenant-Id': String(sessao.tenantId) };
  const url = `${apiURL}/v1/historicos-veiculos/${veiculoId}/ordens`;
  const consultar = async (incluirAutorizados: boolean) => {
    const resposta = await page.request.get(url, { headers, params: { incluirAutorizados, busca: numeroOS } });
    expect(resposta.status()).toBe(200);
    const payload = await resposta.json();
    return (payload?.data ?? payload).content;
  };
  expect(await consultar(false)).toEqual([]);
  expect(await consultar(true)).toEqual(expect.arrayContaining([
    expect.objectContaining({ id: 65, numero: numeroOS, autorizada: true, problema: 'Histórico QA' }),
  ]));
  const inexistente = await page.request.get(url, { headers, params: { incluirAutorizados: true, busca: 'QA-SEM-RESULTADO-999' } });
  expect(inexistente.status()).toBe(200);
  const inexistentePayload = await inexistente.json();
  expect((inexistentePayload?.data ?? inexistentePayload).content).toEqual([]);
  await page.getByRole('button', { name: 'Fechados / Autorizados' }).click();
  await expect(page.getByText(`OS ${numeroOS}`, { exact: true })).toBeVisible();
  const pesquisa = page.getByRole('searchbox', { name: 'Pesquisar descrições e OS' });
  await pesquisa.fill('QA-SEM-RESULTADO-999');
  await expect(page.getByText('Não há dados de passagem do veículo')).toBeVisible();
  await pesquisa.fill(numeroOS);
  await expect(page.getByText(`OS ${numeroOS}`, { exact: true })).toBeVisible();
  const pdf = await page.request.get(`${apiURL}/v1/historicos-veiculos/relatorio`, {
    headers, params: { veiculoId, soAutorizadas: true, mostrarValores: true },
  });
  expect(pdf.status()).toBe(200);
  expect(pdf.headers()['content-type']).toContain('application/pdf');
  const pdfBytes = await pdf.body();
  expect(pdfBytes.subarray(0, 4).toString()).toBe('%PDF');
  const conteudoPdf = execFileSync('pdftotext', ['-', '-'], { input: pdfBytes, encoding: 'utf8' });
  expect(conteudoPdf).toContain(numeroOS);
  expect(conteudoPdf).toContain('Total OS:');
  const pdfSemValores = await page.request.get(`${apiURL}/v1/historicos-veiculos/relatorio`, {
    headers, params: { veiculoId, soAutorizadas: true, mostrarValores: false },
  });
  expect(pdfSemValores.status()).toBe(200);
  const textoSemValores = execFileSync('pdftotext', ['-', '-'], { input: await pdfSemValores.body(), encoding: 'utf8' });
  expect(textoSemValores).toContain(numeroOS);
  expect(textoSemValores).not.toContain('Total OS:');
  const jasper = await page.request.get(`${apiURL}/v1/relatorios/historico-veiculos/pdf`, {
    headers, params: { soAutorizadas: true, mostrarValores: true, mostrarComissionado: false },
  });
  expect(jasper.status()).toBe(200);
  expect(jasper.headers()['content-type']).toContain('application/pdf');
  const jasperBytes = await jasper.body();
  expect(jasperBytes.subarray(0, 4).toString()).toBe('%PDF');
  const textoJasper = execFileSync('pdftotext', ['-', '-'], { input: jasperBytes, encoding: 'utf8' });
  expect(textoJasper).toContain(numeroOS);
  expect(textoJasper.replace(/\s+/g, ' ')).toContain('Sem itens cadastrados');
  expect(textoJasper).not.toContain('null');
  await page.goto('/cliente/historico-veiculos', { waitUntil: 'commit' });
  await expect(page.getByRole('heading', { level: 1, name: /Histórico de veículos/ })).toBeVisible();
  expect(await violacoesAxeWcagAaNosTemas(page, ['.hv-page']), 'acessibilidade da listagem em claro e escuro').toEqual({ claro: [], escuro: [] });
  const listagemUrl = `${apiURL}/v1/historicos-veiculos`;
  for (const ordem of ['AZ', 'ZA', 'PLACA']) {
    const resposta = await page.request.get(listagemUrl, { headers, params: { busca: 'QAV2489', ordem, page: 0, size: 10 } });
    expect(resposta.status()).toBe(200);
    const dados = await resposta.json();
    expect((dados?.data ?? dados).content).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: veiculoId, placa: 'QAV2489' }),
    ]));
  }
  for (const params of [{ page: -1, size: 10 }, { page: 0, size: 0 }, { page: 0, size: 101 }]) {
    expect((await page.request.get(listagemUrl, { headers, params })).status()).toBe(400);
  }
  const campoBusca = page.getByRole('searchbox', { name: 'Pesquisar cliente, modelo ou placa' });
  await campoBusca.fill('QAV2489');
  await expect(page.getByRole('row').filter({ hasText: 'QAV2489' })).toBeVisible();
  const seletorOrdem = page.getByRole('combobox', { name: 'Ordenar histórico' });
  for (const ordem of ['ZA', 'PLACA', 'AZ']) {
    const resposta = page.waitForResponse(r => r.request().method() === 'GET'
      && new URL(r.url()).pathname.endsWith('/v1/historicos-veiculos')
      && new URL(r.url()).searchParams.get('ordem') === ordem);
    await seletorOrdem.selectOption(ordem);
    expect((await resposta).status()).toBe(200);
    await expect(page.getByRole('row').filter({ hasText: 'QAV2489' })).toBeVisible();
  }
  const filtro = page.getByRole('dialog', { name: 'Filtro avançado de veículos' });
  await page.getByRole('button', { name: /Filtrar/ }).first().click();
  await expect(filtro).toBeVisible();
  await filtro.getByRole('button', { name: 'Resetar' }).click();
  await expect(filtro).toBeHidden();
  await expect(campoBusca).toHaveValue('');
  await expect(seletorOrdem).toHaveValue('AZ');
  const chaveColunas = `neritech-historico-colunas:${sessao.tenantId}`;
  const preferenciaAnterior = await page.evaluate(chave => localStorage.getItem(chave), chaveColunas);
  try {
    const colunas = page.getByRole('dialog', { name: /Colunas de histórico de veículos/ });
    await page.getByRole('button', { name: /Colunas/ }).click();
    await expect(colunas).toBeVisible();
    const cliente = colunas.getByRole('checkbox', { name: 'Cliente' });
    const placa = colunas.getByRole('checkbox', { name: 'Placa' });
    await expect(cliente).toBeDisabled();
    await colunas.getByRole('button', { name: 'Restaurar padrão' }).click();
    await placa.uncheck();
    await colunas.getByRole('button', { name: 'Salvar', exact: false }).click();
    await expect(page.locator('.hv-table th')).toHaveCount(1);
    await page.reload({ waitUntil: 'commit' });
    await expect(page.locator('.hv-table th')).toHaveCount(1);
    await page.getByRole('button', { name: /Colunas/ }).click();
    await colunas.getByRole('button', { name: 'Restaurar padrão' }).click();
    await colunas.getByRole('button', { name: 'Salvar', exact: false }).click();
    await expect(page.locator('.hv-table th')).toHaveCount(2);
  } finally {
    await page.evaluate(({ chave, valor }) => {
      if (valor === null) localStorage.removeItem(chave); else localStorage.setItem(chave, valor);
    }, { chave: chaveColunas, valor: preferenciaAnterior });
  }
});

test('histórico não expõe veículo de outra empresa QA', { tag: ['@clientes', '@historico', '@multiempresa'] }, async ({ browser, apiURL }, info) => {
  const usuario = process.env.PLAYWRIGHT_DEV_EMPRESA_B_USER;
  const senha = process.env.PLAYWRIGHT_DEV_EMPRESA_B_PASSWORD;
  expect(usuario && senha, 'credenciais da segunda empresa QA DEV são necessárias').toBeTruthy();
  const context = await browser.newContext({ baseURL: String(info.project.use.baseURL), locale: 'pt-BR' });
  try {
    const page = await context.newPage();
    await page.goto('/auth/login', { waitUntil: 'domcontentloaded' });
    await page.locator('#email').fill(usuario!);
    await page.locator('#password').fill(senha!);
    const respostaLogin = page.waitForResponse(response => response.request().method() === 'POST'
      && new URL(response.url()).pathname.endsWith('/api/auth/login'));
    await page.getByRole('button', { name: /acessar/i }).click();
    expect((await respostaLogin).status()).toBe(200);
    await page.waitForURL(url => !url.pathname.includes('/auth/login'));
    const sessao = await page.evaluate(() => {
      const token = JSON.parse(localStorage.getItem('ng-matero-token') ?? 'null');
      const tenant = JSON.parse(localStorage.getItem('tenantId') ?? 'null');
      return { token: token?.access_token, tenantId: typeof tenant === 'object' ? tenant?.id ?? tenant?.empresaId ?? tenant?.tenantId : tenant };
    });
    expect(Boolean(sessao.token) && Number(sessao.tenantId) > 0).toBe(true);
    const headers = { Authorization: `Bearer ${sessao.token}`, 'X-Tenant-Id': String(sessao.tenantId) };
    for (const rota of ['/165', '/165/ordens', '/relatorio?veiculoId=165']) {
      expect((await page.request.get(`${apiURL}/v1/historicos-veiculos${rota}`, { headers })).status()).toBe(404);
    }
    await page.goto('/cliente/historico-veiculos/165', { waitUntil: 'commit' });
    await expect(page.locator('.hv-status[role="alert"]')).toContainText('Veículo não encontrado nesta empresa');
  } finally {
    await context.close();
  }
});

test('recupera histórico após falha de rede e fecha diálogos pelo teclado', { tag: ['@clientes', '@historico', '@resilience', '@a11y'] }, async ({ page }) => {
  let falhas = 0;
  await page.route(/\/v1\/historicos-veiculos(?:\?.*)?$/, async route => {
    if (falhas++ === 0) await route.fulfill({ status: 503, contentType: 'application/json', body: '{}' });
    else await route.continue();
  });
  await page.goto('/cliente/historico-veiculos', { waitUntil: 'commit' });
  const erro = page.locator('.hv-status[role="alert"]');
  await expect(erro).toContainText('Não foi possível consultar os veículos');
  const retry = page.waitForResponse(response => response.request().method() === 'GET'
    && new URL(response.url()).pathname.endsWith('/v1/historicos-veiculos') && response.status() === 200);
  await erro.getByRole('button', { name: 'Tentar novamente' }).click();
  expect((await retry).status()).toBe(200);
  await expect(erro).toHaveCount(0);
  for (const [acionador, nome] of [
    ['Filtrar', 'Filtro avançado de veículos'],
    ['Colunas', 'Colunas de histórico de veículos'],
    ['Relatórios', 'Relatórios'],
  ]) {
    const botao = page.locator('.hv-page').getByRole('button', { name: new RegExp(acionador) }).first();
    await botao.focus();
    await botao.press('Enter');
    const dialogo = page.getByRole('dialog', { name: new RegExp(nome) });
    await expect(dialogo).toBeVisible();
    await expect(dialogo).toHaveAttribute('aria-modal', 'true');
    await page.keyboard.press('Escape');
    await expect(dialogo).toBeHidden();
    await expect(botao, `o foco retorna ao botão ${acionador}`).toBeFocused();
  }
});
