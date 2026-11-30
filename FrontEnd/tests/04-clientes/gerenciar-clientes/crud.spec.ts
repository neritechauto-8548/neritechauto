import { expect, test, type Locator, type Page } from './../../../playwright/fixtures/index';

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

test('cadastro PF, pesquisa, edição persistida e exclusão confirmada', { tag: ["@regression","@write","@clientes","@business"] }, async ({ page }, info) => {
  test.setTimeout(180_000);
  const nome = 'Pessoa Física QA ' + Date.now();
  const nomeEditado = nome + ' revisada';
  await abrirClientes(page);
  await page.getByRole('button', { name: /Abrir menu do usuário/ }).click();
  await page.getByRole('button', { name: 'Tema claro', exact: true }).click();
  await expect(page.locator('html')).not.toHaveClass(/theme-dark/);
  await page.getByRole('button', { name: 'Novo cliente', exact: true }).press('Enter');
  const cadastro = page.getByRole('dialog').filter({ hasText: 'Cadastro de cliente' });
  await expect(cadastro.getByRole('button', { name: 'Fechar cadastro de cliente', exact: true })).toBeVisible();
  const cadastrar = cadastro.getByRole('button', { name: /Cadastrar cliente$/ });
  const nomeInput = cadastro.getByPlaceholder('Informe o nome completo', { exact: true });

  await nomeInput.fill(nome);
  const documento = cadastro.getByPlaceholder('Informe um CPF', { exact: true });
  await documento.fill('111.111.111-11');
  await cadastrar.click();
  await expect(page.locator('.nt-toast-config').getByText('CPF Inválido', { exact: true }))
    .toBeVisible();
  await expect(cadastro).toBeVisible();
  await documento.clear();
  await expect(page.locator('.nt-toast-config .p-toast-message')).toHaveCount(0, { timeout: 10_000 });

  for (const width of [320, 768, 1440]) {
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
  expect((await criacao).status()).toBe(201);
  await expect(cadastro).toBeHidden({ timeout: 20_000 });
  await pesquisar(page, nome);
  await page.getByRole('button', { name: nome, exact: true }).click();
  await expect(page).toHaveURL(/\/cliente\/editar\/\d+/);
  const nomeEdicao = page.getByPlaceholder('Informe um nome completo', { exact: true });
  await expect(nomeEdicao).toHaveValue(nome, { timeout: 20_000 });
  await nomeEdicao.fill(nomeEditado);
  const edicao = page.waitForResponse(resposta => resposta.request().method() === 'PUT'
    && /\/v1\/clientes\/\d+$/.test(new URL(resposta.url()).pathname));
  await page.getByRole('button', { name: 'Salvar cliente', exact: true }).click();
  expect((await edicao).ok()).toBe(true);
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
});

test('cadastro PJ, filtro por nome fantasia e vínculos com contato e veículo', { tag: ["@regression","@write","@clientes"] }, async ({ page }, info) => {
  test.setTimeout(180_000);
  const nomeFantasia = 'Oficina PJ QA ' + Date.now();
  const razao = nomeFantasia + ' Ltda';
  const emailContato = 'contato-pj@t.invalid';
  await abrirClientes(page);
  await page.getByRole('button', { name: 'Novo cliente', exact: true }).click();
  const cadastro = page.getByRole('dialog').filter({ hasText: 'Cadastro de cliente' });
  await cadastro.getByRole('button', { name: 'Pessoa jurídica', exact: true }).click();
  await cadastro.getByPlaceholder('Informe a razão social', { exact: true }).fill(razao);
  await cadastro.getByPlaceholder('Informe o nome fantasia', { exact: true }).fill(nomeFantasia);
  await cadastro.getByRole('button', { name: /Adicionar contato$/ }).click();
  const contato = page.getByRole('dialog', { name: 'Criação do contato', exact: true });
  await contato.getByRole('textbox', { name: /^Nome/ }).fill('Contato fictício');
  await contato.getByRole('button', { name: /Adicionar contato$/ }).click();
  await contato.getByRole('combobox', { name: /Tipo de contato/ }).selectOption({ label: 'Outros' });
  await contato.getByPlaceholder('Informe o contato').fill(emailContato);
  await contato.getByRole('button', { name: /Cadastrar contato$/ }).click();
  await expect(contato).toBeHidden();
  const criacao = page.waitForResponse(resposta => resposta.request().method() === 'POST'
    && new URL(resposta.url()).pathname.endsWith('/v1/clientes'));
  await cadastro.getByRole('button', { name: /Cadastrar cliente$/ }).click();
  expect((await criacao).status()).toBe(201);
  await expect(cadastro).toBeHidden({ timeout: 20_000 });
  await page.reload({ waitUntil: 'commit' });
  await aguardarClientes(page);

  await page.getByRole('button', { name: /Filtrar$/ }).click();
  const filtro = page.getByRole('dialog', { name: 'Filtro avançado de clientes', exact: true });
  await filtro.getByPlaceholder('Informe um nome fantasia').fill(nomeFantasia);
  const filtragem = page.waitForResponse(resposta => {
    const url = new URL(resposta.url());
    return url.pathname.endsWith('/v1/clientes') && url.searchParams.get('nomeFantasia') === nomeFantasia;
  });
  await filtro.getByRole('button', { name: /Filtrar$/ }).click();
  expect((await filtragem).ok()).toBe(true);
  const cadastroPj = page.getByRole('button', { name: razao, exact: true });
  await expect(cadastroPj).toBeVisible();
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
  await page.getByRole('tab', { name: 'Contatos', exact: true }).click();
  await expect(page.getByRole('cell', { name: emailContato, exact: true })).toBeVisible({ timeout: 20_000 });
  await page.getByRole('tab', { name: 'Veículos', exact: true }).click();
  await page.getByRole('button', { name: 'Novo veículo', exact: true }).click();
  const veiculo = page.getByRole('dialog').filter({ has: page.getByRole('heading', { name: 'Criação do veículo' }) });
  const placa = 'QAC' + String(Date.now() % 10000).padStart(4, '0');
  await veiculo.getByRole('combobox', { name: 'Identificação do veículo' }).selectOption({ label: 'Preencher manualmente' });
  await veiculo.getByPlaceholder('ABC1D23', { exact: true }).fill(placa);
  await veiculo.getByRole('textbox', { name: 'Marca', exact: true }).fill('Marca QA');
  await veiculo.getByRole('textbox', { name: 'Modelo', exact: true }).fill('Modelo QA cadastrado no cliente');
  await veiculo.getByRole('button', { name: /Salvar$/ }).click();
  await expect(veiculo).toBeHidden({ timeout: 20_000 });
  await expect(page.getByRole('button', { name: new RegExp(placa) })).toBeVisible();
  await page.screenshot({ path: info.outputPath('veiculo-vinculado.png') });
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

test('cliente e endereço persistidos preservam a ordem de serviço e o histórico', {
  tag: ['@regression', '@write', '@clientes', '@business'],
}, async ({ page, apiURL }) => {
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
