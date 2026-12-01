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

function idDaResposta(payload: any): number {
  const id = Number(payload?.data?.id ?? payload?.id);
  expect(Number.isSafeInteger(id) && id > 0).toBe(true);
  return id;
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
    const documento = cadastro.getByPlaceholder('Informe um CPF', { exact: true });
    await documento.fill('111.111.111-11');
    await cadastrar.click();
    await expect(page.locator('.nt-toast-config').getByText('CPF Inválido', { exact: true }))
      .toBeVisible();
    await expect(cadastro).toBeVisible();
    await documento.clear();
    await expect(page.locator('.nt-toast-config .p-toast-message')).toHaveCount(0, { timeout: 10_000 });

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
    clienteId = idDaResposta(await respostaCriacao.json());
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
  } finally {
    if (clienteId) {
      const limpeza = await page.request.delete(`${apiURL}/v1/clientes/${clienteId}`, { headers });
      expect([204, 404]).toContain(limpeza.status());
    }
  }
});

test('cadastro PJ, filtro por nome fantasia e vínculos com contato e veículo', { tag: ["@regression","@write","@clientes"] }, async ({ page, apiURL }, info) => {
  test.setTimeout(180_000);
  const nomeFantasia = 'Oficina PJ QA ' + Date.now();
  const razao = nomeFantasia + ' Ltda';
  const emailContato = `contato-pj-${Date.now()}@example.test`;
  await abrirClientes(page);
  const { headers } = await autenticarApi(page);
  let clienteId: number | undefined;
  let placa: string | undefined;
  try {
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
    const respostaCriacao = await criacao;
    expect(respostaCriacao.status()).toBe(201);
    clienteId = idDaResposta(await respostaCriacao.json());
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
    placa = 'QAC' + String(Date.now() % 10000).padStart(4, '0');
    await veiculo.getByRole('combobox', { name: 'Identificação do veículo' }).selectOption({ label: 'Preencher manualmente' });
    await veiculo.getByPlaceholder('ABC1D23', { exact: true }).fill(placa);
    await veiculo.getByRole('textbox', { name: 'Marca', exact: true }).fill('Marca QA');
    await veiculo.getByRole('textbox', { name: 'Modelo', exact: true }).fill('Modelo QA cadastrado no cliente');
    await veiculo.getByRole('button', { name: /Salvar$/ }).click();
    await expect(veiculo).toBeHidden({ timeout: 20_000 });
    await expect(page.getByRole('button', { name: new RegExp(placa) })).toBeVisible();
    await page.screenshot({ path: info.outputPath('veiculo-vinculado.png') });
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
}, async ({ page, apiURL }) => {
  test.setTimeout(180_000);
  await abrirClientes(page);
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
    await colunas.getByLabel('Contato', { exact: true }).check();
    await colunas.getByLabel('Veículos', { exact: true }).check();
    await colunas.getByRole('button', { name: 'Salvar', exact: true }).click();
    await expect(page.getByRole('columnheader', { name: 'Contato', exact: true })).toBeVisible();
    await expect(page.getByRole('columnheader', { name: 'Veículos', exact: true })).toBeVisible();
    await page.reload({ waitUntil: 'commit' });
    await aguardarClientes(page);
    await expect(page.getByRole('columnheader', { name: 'Contato', exact: true })).toBeVisible();
    await expect(page.getByRole('columnheader', { name: 'Veículos', exact: true })).toBeVisible();
    await page.evaluate(() => localStorage.removeItem('neritech-clients-column-order'));

    const downloadReady = page.waitForEvent('download');
    await page.getByRole('button', { name: /Importar CSV/ }).click();
    expect((await downloadReady).suggestedFilename()).toBe('neritech-modelo-clientes.csv');
  } finally {
    for (const id of ids) {
      const limpeza = await page.request.delete(`${apiURL}/v1/clientes/${id}`, { headers });
      expect([204, 404]).toContain(limpeza.status());
    }
    await page.evaluate(() => localStorage.removeItem('neritech-clients-column-order')).catch(() => undefined);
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
    await modal.getByLabel('Descrição da categoria').fill(descricao);
    await modal.getByRole('button', { name: /Selecionar cor/ }).nth(2).click();
    const respostaCategoria = page.waitForResponse(resposta =>
      resposta.request().method() === 'POST' && new URL(resposta.url()).pathname.endsWith('/v1/itens-configuracao'));
    await modal.getByRole('button', { name: 'Salvar', exact: true }).click();
    const resposta = await respostaCategoria;
    expect(resposta.status()).toBe(201);
    categoriaId = idDaResposta(await resposta.json());

    const opcaoCategoria = page.locator('.nt-ref-category-options').getByRole('button', { name: descricao, exact: true });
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
