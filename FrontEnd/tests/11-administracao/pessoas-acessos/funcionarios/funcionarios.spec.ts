import { expect as verificar, test, type Page } from './../../../../playwright/fixtures/index';

const expect = verificar.configure({ timeout: 25_000 });
const rota = '/configuracoes/colaboradores';
const api = /\/v1\/rh\/funcionarios(?:\?|$)/;

test.use({ actionTimeout: 25_000 });

function gerarCpf(): string {
  const base = Array.from({ length: 9 }, () => Math.floor(Math.random() * 10));
  if (base.every(n => n === base[0])) base[0] = (base[0] + 1) % 10;
  for (const peso of [10, 11]) {
    const resto = base.reduce((soma, n, i) => soma + n * (peso - i), 0) % 11;
    base.push(resto < 2 ? 0 : 11 - resto);
  }
  return base.join('');
}

async function abrirFuncionarioDeTeste(page: Page, empresaId: number, nomeCompleto: string) {
  await page.goto(rota);
  await expect(page.getByRole('textbox', { name: 'Pesquisar funcionários' })).toBeVisible();
  const sessao = await page.evaluate(() => {
    const tenant = JSON.parse(localStorage.getItem('tenantId') ?? 'null');
    const token = JSON.parse(localStorage.getItem('ng-matero-token') ?? 'null')?.access_token as string;
    return { empresa: Number(typeof tenant === 'object' ? tenant?.id ?? tenant?.empresaId ?? tenant?.tenantId : tenant), token };
  });
  expect(sessao.empresa).toBe(empresaId);
  expect(Boolean(sessao.token)).toBe(true);
  const headers = { Authorization: 'Bearer ' + sessao.token, 'X-Tenant-Id': String(empresaId) };
  const criado = await page.request.post('/api/v1/rh/funcionarios', {
    headers, data: { empresaId, nomeCompleto, cpf: gerarCpf() }
  });
  expect(criado.status()).toBe(201);
  const id: number = (await criado.json()).data.id;
  await page.getByRole('textbox', { name: 'Pesquisar funcionários' }).fill(nomeCompleto);
  await page.getByRole('button', { name: nomeCompleto, exact: true }).click();
  return { id, headers };
}

test('valida, cadastra, pesquisa, edita, inativa, reativa e remove um colaborador de teste', { tag: ["@regression","@write","@admin","@crud","@forms"] }, async ({ page, baseURL }) => {
  test.setTimeout(240_000);
  const empresaTeste = Number(process.env.PLAYWRIGHT_COLABORADORES_EMPRESA_TESTE);
  test.skip(!empresaTeste || !baseURL || !['localhost', '127.0.0.1'].includes(new URL(baseURL).hostname),
    'Informe a empresa da instância local isolada antes de gravar dados de teste.');
  const erros: string[] = [];
  page.on('pageerror', erro => erros.push(erro.message));
  page.on('response', resposta => {
    if (resposta.url().includes('/v1/rh/funcionarios') && resposta.status() >= 500) {
      erros.push(resposta.request().method() + ' ' + resposta.status());
    }
  });

  const nome = 'QA Colaboradores ' + Date.now();
  const cpf = gerarCpf();
  const cpfComMascara = cpf.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, '$1.$2.$3-$4');
  const busca = page.getByRole('textbox', { name: 'Pesquisar funcionários' });
  const abrir = page.getByRole('button', { name: /Novo funcionário/ });
  await page.goto(rota);
  await expect(abrir).toBeVisible({ timeout: 60_000 });
  await expect.poll(() => page.evaluate(() => {
    const armazenado = JSON.parse(localStorage.getItem('tenantId') ?? 'null');
    return Number(typeof armazenado === 'object' ? armazenado?.id ?? armazenado?.empresaId ?? armazenado?.tenantId : armazenado);
  })).toBe(empresaTeste);

  const painel = page.getByRole('dialog', { name: 'Cadastro de funcionário' });
  for (const width of [320, 768, 1440]) {
    await page.setViewportSize({ width, height: 850 });
    await abrir.click();
    await expect(painel).toBeVisible();
    await painel.getByRole('button', { name: 'Fechar cadastro' }).focus();
    await page.keyboard.press('Shift+Tab');
    const botaoFinal = painel.getByRole('button', { name: 'Cadastrar funcionário', exact: true });
    await expect(botaoFinal).toBeFocused();
    await expect(botaoFinal).toBeInViewport();
    await page.keyboard.press('Tab');
    await expect(painel.getByRole('button', { name: 'Fechar cadastro' })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(painel).toBeHidden();
  }
  await abrir.click();
  const cadastrar = painel.getByRole('button', { name: 'Cadastrar funcionário' });
  await cadastrar.click();
  await expect(painel.getByText('Informe um CPF válido.')).toBeVisible();
  await painel.locator('[formControlName="nomeCompleto"]').fill(nome);
  await painel.locator('[formControlName="cpf"]').fill(cpf);
  await expect(painel.locator('[formControlName="cpf"]')).toHaveValue(cpfComMascara);
  await painel.locator('[formControlName="cep"]').fill('60000000');
  await expect(painel.locator('[formControlName="cep"]')).toHaveValue('60000-000');
  const criado = page.waitForResponse(resposta => api.test(resposta.url()) && resposta.request().method() === 'POST');
  await cadastrar.click();
  expect((await criado).status()).toBe(201);
  await expect(painel).toBeHidden();

  const pesquisado = page.waitForResponse(resposta => api.test(resposta.url())
    && resposta.request().method() === 'GET'
    && new URL(resposta.url()).searchParams.get('nomeCompleto') === nome, { timeout: 30_000 });
  await busca.fill(nome);
  expect((await pesquisado).status()).toBe(200);
  const colaborador = page.getByRole('button', { name: nome, exact: false }).filter({ hasText: nome }).first();
  await expect(colaborador).toBeVisible({ timeout: 15_000 });
  await busca.fill('');
  await page.getByRole('button', { name: 'Filtrar funcionários' }).click();
  const filtros = page.getByRole('dialog', { name: 'Filtro avançado de funcionários' });
  await filtros.getByRole('textbox', { name: 'Nome' }).fill(nome);
  await filtros.getByRole('button', { name: 'Filtrar', exact: true }).click();
  await expect(filtros).toBeHidden();
  await expect(page.getByRole('button', { name: 'Filtrar, 1 filtros ativos' })).toBeVisible();
  await page.getByRole('button', { name: 'Colunas', exact: true }).click();
  const colunas = page.getByRole('dialog', { name: 'Colunas de funcionários' });
  await colunas.getByRole('checkbox', { name: 'Situação' }).check();
  await colunas.getByRole('button', { name: 'Salvar', exact: true }).click();
  await expect(page.getByRole('columnheader', { name: 'Situação' })).toBeVisible({ timeout: 15_000 });
  await colaborador.click();
  await expect(page.locator('[formControlName="cpf"]')).toHaveValue(cpfComMascara);
  await page.reload();
  await expect(page.locator('[formControlName="nomeCompleto"]')).toHaveValue(nome);

  const atualizado = nome + " D'Ávila";
  await page.context().setOffline(true);
  await page.locator('[formControlName="nomeCompleto"]').fill(atualizado);
  await page.getByRole('button', { name: 'Salvar alterações' }).click();
  await expect(page.getByText('Erro ao salvar funcionário')).toBeVisible();
  await page.getByRole('alert').filter({ hasText: 'Erro ao salvar funcionário' })
    .getByRole('button', { name: 'Close' }).click();
  await page.context().setOffline(false);
  await expect(page.locator('[formControlName="nomeCompleto"]')).toHaveValue(atualizado);
  await page.locator('[formControlName="nomeCompleto"]').fill(atualizado);
  const editado = page.waitForResponse(resposta => /\/v1\/rh\/funcionarios\/\d+$/.test(resposta.url())
    && resposta.request().method() === 'PUT');
  await page.getByRole('button', { name: 'Salvar alterações' }).click();
  expect((await editado).status()).toBe(200);
  await expect(page.getByRole('heading', { name: atualizado })).toBeVisible();

  await page.getByRole('button', { name: 'Desativar', exact: true }).click();
  await page.getByRole('button', { name: 'Cancelar', exact: true }).last().click();
  await expect(page.getByRole('button', { name: 'Desativar', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Desativar', exact: true }).click();
  await page.getByRole('button', { name: 'Inativar', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Ativar', exact: true })).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: 'Ativar', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Desativar', exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Remover', exact: false }).click();
  await page.getByRole('button', { name: 'Excluir', exact: true }).click();
  await expect(page).toHaveURL(new RegExp(rota + '$'));
  await busca.fill(atualizado);
  await expect(page.getByText('Nenhum funcionário encontrado para os filtros aplicados.')).toBeVisible();
  expect(erros).toEqual([]);
});

test('pagina, ordena, exporta e edita dados profissionais e contatos', { tag: ["@regression","@write","@admin","@crud"] }, async ({ page, baseURL }) => {
  test.setTimeout(240_000);
  const empresaId = Number(process.env.PLAYWRIGHT_COLABORADORES_EMPRESA_TESTE);
  test.skip(!empresaId || !baseURL || !['localhost', '127.0.0.1'].includes(new URL(baseURL).hostname),
    'Informe a empresa da instância local isolada antes de gravar dados de teste.');
  await page.goto(rota);
  const busca = page.getByRole('textbox', { name: 'Pesquisar funcionários' });
  await expect(busca).toBeVisible();
  const sessao = await page.evaluate(() => {
    const tenant = JSON.parse(localStorage.getItem('tenantId') ?? 'null');
    return {
      empresa: Number(typeof tenant === 'object' ? tenant?.id ?? tenant?.empresaId ?? tenant?.tenantId : tenant),
      token: JSON.parse(localStorage.getItem('ng-matero-token') ?? 'null')?.access_token as string | undefined
    };
  });
  expect(sessao.empresa).toBe(empresaId);
  expect(sessao.token).toBeTruthy();
  const url = '/api/v1/rh/funcionarios';
  const headers = { Authorization: `Bearer ${sessao.token}`, 'X-Tenant-Id': String(empresaId) };
  const prefixo = 'QA Colaboradores Página ' + Date.now();
  const ids: number[] = [];
  const criar = async (n: number) => {
    const nomeCompleto = prefixo + ' ' + String(n).padStart(2, '0');
    const resposta = await page.request.post(url, { headers, data: { empresaId, nomeCompleto, cpf: gerarCpf() } });
    expect(resposta.status()).toBe(201);
    ids.push((await resposta.json()).data.id);
  };

  try {
    for (let n = 1; n <= 21; n += 4) {
      await Promise.all(Array.from({ length: Math.min(4, 22 - n) }, (_, i) => criar(n + i)));
    }
    await busca.fill(prefixo);
    const linhas = page.locator('tbody tr');
    await expect(linhas).toHaveCount(20);
    await page.getByRole('button', { name: 'Próximo', exact: true }).click();
    await expect(linhas).toHaveCount(1);
    await expect(linhas.first()).toContainText(prefixo + ' 21');
    await page.getByRole('button', { name: 'Anterior', exact: true }).click();
    await expect(linhas).toHaveCount(20);
    await page.getByRole('heading', { name: 'Funcionários', exact: true }).scrollIntoViewIfNeeded();
    const ordem = page.getByRole('columnheader', { name: /^Funcionário/ }).first();
    await ordem.getByRole('button').click();
    await expect(ordem).toHaveAttribute('aria-sort', 'descending');
    await expect(linhas.first()).toContainText(prefixo + ' 21');
    const lista = page.getByRole('region', { name: 'Listagem de funcionários' });
    const [csv] = await Promise.all([
      page.waitForEvent('download', { timeout: 25_000 }),
      lista.getByRole('button', { name: 'Relatórios', exact: true }).click()
    ]);
    expect(csv.suggestedFilename()).toBe('neritech-funcionarios-pagina-1.csv');
    const partes: Buffer[] = [];
    for await (const parte of await csv.createReadStream()) partes.push(parte);
    const linhasCsv = Buffer.concat(partes).toString('utf8').trimEnd().split(/\r?\n/);
    expect(linhasCsv).toHaveLength(21);
    expect(linhasCsv[1]).toContain(prefixo + ' 21');

    await expect(lista.getByRole('button', { name: /^Inativar / })).toHaveCount(0);
    await linhas.first().getByRole('button', { name: prefixo + ' 21', exact: true }).click();
    await page.getByRole('button', { name: 'Desativar', exact: true }).click();
    await page.getByRole('dialog', { name: 'Inativar funcionário' })
      .getByRole('button', { name: 'Inativar', exact: true }).click();
    await page.getByRole('button', { name: 'Ativar', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Desativar', exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Dados Profissionais', exact: true }).click();
    await page.locator('[formControlName="registroProfissional"]').fill('QA-REGISTRO');
    await page.locator('[formControlName="salarioBase"]').fill('1500.50');
    await page.getByRole('button', { name: 'Salvar alterações' }).click();
    await expect(page.getByText('Funcionário salvo com sucesso.')).toBeVisible();
    await page.reload();
    await page.getByRole('button', { name: 'Dados Profissionais', exact: true }).click();
    await expect(page.locator('[formControlName="registroProfissional"]')).toHaveValue('QA-REGISTRO');
    await expect(page.locator('[formControlName="salarioBase"]')).toHaveValue('1500.5');

    await page.getByRole('button', { name: 'Contatos', exact: true }).click();
    await page.getByRole('button', { name: /Novo contato/ }).click();
    const novo = page.getByRole('dialog', { name: 'Criação do contato' });
    await novo.locator('input[name="nome"]').fill('QA Pessoa de contato');
    await novo.getByRole('button', { name: /Adicionar contato/ }).click();
    const telefone = novo.getByRole('textbox', { name: 'Informe o contato', exact: true });
    await telefone.fill('85999991111');
    await expect(telefone).toHaveValue('(85) 99999-1111');
    await novo.getByRole('button', { name: 'Cadastrar contato', exact: true }).click();
    const contato = page.getByRole('row').filter({ hasText: 'QA Pessoa de contato' });
    await expect(contato).toContainText('(85) 99999-1111');
    await contato.getByRole('button', { name: 'Editar', exact: true }).click();
    const editar = page.getByRole('dialog', { name: 'Edição do contato' });
    await editar.locator('input[name="nome"]').fill('QA Pessoa de contato editada');
    await editar.getByRole('button', { name: 'Salvar contato', exact: true }).click();
    const alterado = page.getByRole('row').filter({ hasText: 'QA Pessoa de contato editada' });
    await alterado.getByRole('button', { name: 'Excluir', exact: true }).click();
    await page.getByRole('dialog', { name: 'Excluir contato' }).getByRole('button', { name: 'Excluir', exact: true }).click();
    await expect(alterado).toBeHidden();
  } finally {
    for (const id of ids) {
      const resposta = await page.request.delete(`${url}/${id}`, { headers });
      expect([204, 404]).toContain(resposta.status());
    }
  }
});

test('salva uma foto válida e carrega o arquivo autenticado após recarregar', { tag: ["@regression","@write","@admin","@crud","@security"] }, async ({ page, baseURL }) => {
  test.setTimeout(150_000);
  const empresa = Number(process.env.PLAYWRIGHT_COLABORADORES_EMPRESA_TESTE);
  test.skip(!empresa || !baseURL || !['localhost', '127.0.0.1'].includes(new URL(baseURL).hostname),
    'Informe a empresa da instância local isolada para validar a foto.');
  const { id } = await abrirFuncionarioDeTeste(page, empresa, 'QA Foto Funcionário ' + Date.now());
  await page.getByLabel('Escolher foto de perfil').setInputFiles({
    name: 'foto-qa.png', mimeType: 'image/png',
    buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAEElEQVR4AQEFAPr/ABZeqv8DygIe6N3bngAAAABJRU5ErkJggg==', 'base64')
  });
  const rotaFoto = '/api/v1/rh/funcionarios/' + id + '/foto';
  const enviado = page.waitForResponse(r => new URL(r.url()).pathname === rotaFoto && r.request().method() === 'POST');
  await page.getByRole('button', { name: 'Salvar alterações', exact: true }).click();
  expect((await enviado).status()).toBe(200);
  const baixado = page.waitForResponse(r => new URL(r.url()).pathname === rotaFoto && r.request().method() === 'GET');
  await page.reload();
  const foto = await baixado;
  expect(foto.status()).toBe(200);
  expect(foto.headers()['content-type']).toContain('image/png');
  const abrirFoto = page.getByRole('button', { name: 'Ampliar foto do funcionário' });
  const miniatura = abrirFoto.locator('img');
  await expect(miniatura).toBeVisible();
  await expect.poll(() => miniatura.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
  await abrirFoto.press('Enter');
  const ampliada = page.getByRole('dialog', { name: 'Foto do funcionário em tela cheia' });
  await expect(ampliada).toBeVisible();
  await ampliada.getByRole('button', { name: 'Fechar', exact: true }).click();
  await expect(ampliada).toBeHidden();
  await expect(abrirFoto).toBeFocused();
});

test('cria a conta opcional pelo cadastro e bloqueia a sessão ao inativar', { tag: ["@regression","@write","@admin","@crud","@business"] }, async ({ page, browser, baseURL }) => {
  test.setTimeout(150_000);
  const empresa = Number(process.env.PLAYWRIGHT_COLABORADORES_EMPRESA_TESTE);
  const grupo = process.env.PLAYWRIGHT_COLABORADORES_GRUPO_LIMITADO;
  test.skip(!empresa || !grupo || !baseURL || !['localhost', '127.0.0.1'].includes(new URL(baseURL).hostname),
    'Informe a empresa isolada e o grupo de teste sem permissões.');
  const sufixo = String(Date.now());
  const funcionario = 'QA Acesso Funcionário ' + sufixo;
  const { id, headers } = await abrirFuncionarioDeTeste(page, empresa, funcionario);
  await page.getByRole('button', { name: /Criar usuário/ }).click();
  const modal = page.getByRole('dialog', { name: 'Cadastrar um usuário' });
  const email = 'qa-acesso-' + sufixo + '@neritech.test';
  const senha = 'Qa!Acesso-' + crypto.randomUUID();
  await modal.locator('[name="login"]').fill('qa-acesso-' + sufixo);
  await modal.locator('[name="email"]').fill(email);
  await modal.locator('[name="senha"]').fill(senha);
  await modal.locator('[name="confirmarSenha"]').fill(senha);
  await modal.locator('[name="grupoId"]').selectOption({ label: grupo! });
  const criado = page.waitForResponse(r => new URL(r.url()).pathname === '/api/usuarios' && r.request().method() === 'POST');
  await modal.getByRole('button', { name: 'Salvar', exact: true }).click();
  expect((await criado).ok()).toBe(true);
  await expect(page.getByText(/Usuário vinculado/)).toBeVisible();
  const acesso = await browser.newContext({ baseURL });
  try {
    const login = await acesso.request.post('/api/auth/login', { headers: { 'X-Tenant-Id': String(empresa) }, data: { email, senha } });
    expect(login.status()).toBe(200);
    const token = (await login.json()).accessToken;
    expect(Boolean(token)).toBe(true);
    const usuario = { Authorization: 'Bearer ' + token, 'X-Tenant-Id': String(empresa) };
    expect((await acesso.request.get('/api/usuarios/me', { headers: usuario })).status()).toBe(200);
    expect((await acesso.request.get('/api/v1/rh/funcionarios', {
      headers: usuario, params: { empresaId: empresa }
    })).status()).toBe(403);

    await page.getByRole('button', { name: 'Desativar', exact: true }).click();
    await page.getByRole('dialog', { name: 'Inativar funcionário' }).getByRole('button', { name: 'Inativar', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Ativar', exact: true })).toBeVisible();
    await page.reload();
    await expect(page.getByText(/Usuário vinculado/)).toBeVisible();
    const persistido = await page.request.get('/api/v1/rh/funcionarios/' + id, { headers });
    const dados = (await persistido.json()).data;
    expect(dados.status).toBe('INATIVO');
    expect(Number(dados.usuarioId)).toBeGreaterThan(0);
    expect([401, 403]).toContain((await acesso.request.get('/api/usuarios/me', { headers: usuario })).status());
    const novaTentativa = await acesso.request.post('/api/auth/login', {
      headers: { 'X-Tenant-Id': String(empresa) }, data: { email, senha }
    });
    expect([401, 403]).toContain(novaTentativa.status());
  } finally {
    await acesso.close();
  }
});

test('isola a listagem e o detalhe em duas sessões reais de empresas distintas', { tag: ["@regression","@write","@admin","@smoke","@multiempresa"] }, async ({ page, browser, baseURL }) => {
  test.setTimeout(150_000);
  const empresaA = Number(process.env.PLAYWRIGHT_COLABORADORES_EMPRESA_TESTE);
  const empresaB = Number(process.env.PLAYWRIGHT_COLABORADORES_EMPRESA_B);
  const funcionarioB = Number(process.env.PLAYWRIGHT_COLABORADORES_FUNCIONARIO_B);
  const emailB = process.env.PLAYWRIGHT_COLABORADORES_EMAIL_B;
  const senhaB = process.env.PLAYWRIGHT_COLABORADORES_SENHA_B;
  test.skip(!empresaA || !empresaB || !funcionarioB || !emailB || !senhaB || !baseURL ||
    !['localhost', '127.0.0.1'].includes(new URL(baseURL).hostname),
  'Informe a fixture da segunda empresa e a instância local isolada.');
  expect(empresaA).not.toBe(empresaB);
  const nomeB = 'Funcionário Escopo QA B';
  await page.goto(rota);
  await page.getByRole('textbox', { name: 'Pesquisar funcionários' }).fill(nomeB);
  await expect(page.getByText('Nenhum funcionário encontrado para os filtros aplicados.')).toBeVisible();
  const detalheB = rota + '/cadastro/' + funcionarioB;
  const respostaB = page.waitForResponse(r => new URL(r.url()).pathname === '/api/v1/rh/funcionarios/' + funcionarioB);
  await page.goto(detalheB);
  expect((await respostaB).status()).toBe(404);
  await expect(page.getByRole('heading', { name: nomeB, exact: true })).toHaveCount(0);

  const contextoB = await browser.newContext({ baseURL });
  try {
    const paginaB = await contextoB.newPage();
    await paginaB.goto('/auth/login?returnUrl=' + encodeURIComponent(rota), { waitUntil: 'commit' });
    await paginaB.locator('#email').fill(emailB!);
    await paginaB.locator('#password').fill(senhaB!);
    await paginaB.getByRole('button', { name: /acessar/i }).click();
    await paginaB.getByRole('textbox', { name: 'Pesquisar funcionários' }).fill(nomeB);
    await paginaB.getByRole('button', { name: nomeB, exact: true }).click();
    await expect(paginaB).toHaveURL(new RegExp(detalheB + '$'));
    await expect(paginaB.getByRole('heading', { name: nomeB, exact: true })).toBeVisible();
  } finally {
    await contextoB.close();
  }
});
