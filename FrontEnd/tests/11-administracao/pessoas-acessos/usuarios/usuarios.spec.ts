import { randomUUID } from 'node:crypto';
import { expect as verificar, test, type Page } from './../../../../playwright/fixtures/index';

const expect = verificar.configure({ timeout: 20_000 });
const rota = '/configuracoes/usuarios';
const caminhoApi = '/api/usuarios';
const empresa = Number(process.env.PLAYWRIGHT_USUARIOS_EMPRESA_TESTE);

test.use({ actionTimeout: 20_000 });

function local(baseURL?: string): boolean {
  return !!baseURL && ['localhost', '127.0.0.1'].includes(new URL(baseURL).hostname);
}

function cpfSintetico(): string {
  const digitos = String(Date.now()).slice(-9).split('').map(Number);
  for (const peso of [10, 11]) {
    const resto = digitos.reduce((soma, digito, indice) => soma + digito * (peso - indice), 0) % 11;
    digitos.push(resto < 2 ? 0 : 11 - resto);
  }
  return digitos.join('');
}

async function escopoAdministrador(page: Page) {
  await page.goto(rota);
  await expect(page.getByRole('heading', { name: 'Usuários', exact: true })).toBeVisible();
  const sessao = await page.evaluate(() => {
    const tenant = JSON.parse(localStorage.getItem('tenantId') ?? 'null');
    return {
      empresa: Number(typeof tenant === 'object' ? tenant?.id ?? tenant?.empresaId ?? tenant?.tenantId : tenant),
      token: JSON.parse(localStorage.getItem('ng-matero-token') ?? 'null')?.access_token as string,
    };
  });
  expect(sessao.empresa).toBe(empresa);
  expect(Boolean(sessao.token)).toBe(true);
  return { Authorization: 'Bearer ' + sessao.token, 'X-Tenant-Id': String(empresa) };
}

test('cadastra, edita, audita e revoga a sessão com confirmação ao inativar', { tag: ["@regression","@write","@admin","@crud","@business"] }, async ({ page, browser, baseURL }, info) => {
  test.setTimeout(240_000);
  test.skip(!local(baseURL) || !empresa, 'Execute em uma instância local com empresa sintética.');
  const headers = await escopoAdministrador(page);
  const sufixo = Date.now();
  const funcionario = 'Funcionário QA Usuários ' + sufixo;
  const grupo = 'QA Usuários ' + sufixo;
  const login = 'qa-usuario-' + sufixo;
  const email = login + '@neritech.test';
  const emailEditado = 'editado-' + email;
  const senha = 'Qa!Usuario-' + randomUUID();
  const nomeCargo = 'Consultor técnico QA ' + sufixo;

  const cargo = await page.request.post('/api/v1/rh/cargos', {
    headers, data: { empresaId: empresa, nome: nomeCargo }
  });
  expect(cargo.status()).toBe(201);
  const cargoId = (await cargo.json()).data.id;
  const empregado = await page.request.post('/api/v1/rh/funcionarios', {
    headers, data: { empresaId: empresa, nomeCompleto: funcionario, cpf: cpfSintetico(), cargoId },
  });
  expect(empregado.status()).toBe(201);
  const funcionarioId = (await empregado.json()).data.id;
  const grupoCriado = await page.request.post('/api/v1/grupos-usuarios', {
    headers, data: { nome: grupo, ativo: true, permissaoIds: [10002] },
  });
  expect(grupoCriado.status()).toBe(201);

  await page.getByRole('button', { name: 'Novo usuário', exact: true }).click();
  const cadastro = page.getByRole('dialog', { name: 'Cadastrar um usuário' });
  const salvar = cadastro.getByRole('button', { name: 'Salvar', exact: true });
  await expect(salvar).toBeDisabled();
  await page.screenshot({ path: info.outputPath('cadastro.png') });
  await cadastro.getByPlaceholder('Login de acesso').fill(login.toUpperCase());
  await cadastro.getByPlaceholder('E-mail de recuperação').fill('email-invalido');
  await cadastro.getByPlaceholder('E-mail de recuperação').press('Tab');
  await expect(cadastro.getByText('Informe um endereço de e-mail válido.')).toBeVisible();
  await page.screenshot({ path: info.outputPath('validacao-email.png'), animations: 'disabled' });
  await cadastro.getByPlaceholder('E-mail de recuperação').fill(email);
  await cadastro.getByPlaceholder('Sua senha forte').fill(senha);
  await cadastro.getByRole('combobox', { name: /Grupo de usuário/ }).selectOption({ label: grupo });
  await cadastro.getByRole('combobox', { name: /Funcionário/ }).selectOption({ label: funcionario });
  await expect(salvar).toBeDisabled();
  await cadastro.getByPlaceholder('Confirme sua senha').fill(senha);
  const criacoes: string[] = [];
  page.on('request', requisicao => {
    if (new URL(requisicao.url()).pathname === caminhoApi && requisicao.method() === 'POST') criacoes.push(requisicao.method());
  });
  const criacao = page.waitForResponse(r => new URL(r.url()).pathname === caminhoApi && r.request().method() === 'POST');
  await salvar.dblclick();
  const respostaCriacao = await criacao;
  expect(respostaCriacao.status()).toBe(200);
  const id: number = (await respostaCriacao.json()).data.id;
  await expect(cadastro).toBeHidden();
  expect(criacoes).toHaveLength(1);
  await expect(page.getByRole('alert').filter({ hasText: 'Usuário cadastrado com sucesso.' })).toBeVisible();

  const editar = page.getByRole('button', { name: 'Editar usuário ' + login, exact: true });
  await editar.click();
  const edicao = page.getByRole('dialog', { name: 'Editar usuário' });
  await expect(edicao.getByPlaceholder('Login de acesso')).toHaveValue(login);
  await page.screenshot({ path: info.outputPath('edicao.png') });
  await edicao.getByPlaceholder('E-mail de recuperação').fill(emailEditado);
  const alteracao = page.waitForResponse(r => new URL(r.url()).pathname === caminhoApi + '/' + id && r.request().method() === 'PUT');
  await edicao.getByRole('button', { name: 'Salvar', exact: true }).click();
  expect((await alteracao).status()).toBe(200);
  await expect(edicao).toBeHidden();
  await page.reload({ waitUntil: 'commit' });
  await expect(page.getByRole('heading', { name: 'Usuários', exact: true })).toBeVisible({ timeout: 90_000 });
  const linha = page.getByRole('row').filter({ has: editar });
  await expect(linha).toContainText(emailEditado);
  await expect(linha).toContainText(funcionario);
  await expect(linha).toContainText(grupo);
  await linha.getByLabel('Mais ações para ' + login).click();
  await linha.getByRole('button', { name: 'Visualizar', exact: true }).click();
  const detalhes = page.getByRole('dialog', { name: 'Visualizar usuário' });
  await expect(detalhes.getByText(nomeCargo, { exact: true })).toBeVisible();
  await detalhes.getByRole('button', { name: 'Fechar', exact: true }).last().click();

  const acesso = await browser.newContext({ baseURL });
  try {
    const entrar = () => acesso.request.post('/api/auth/login', {
      headers: { 'X-Tenant-Id': String(empresa) }, data: { email: emailEditado, senha },
    });
    const autenticado = await entrar();
    expect(autenticado.status()).toBe(200);
    const token = (await autenticado.json()).accessToken;
    expect(Boolean(token)).toBe(true);
    const sessao = { Authorization: 'Bearer ' + token, 'X-Tenant-Id': String(empresa) };
    expect((await acesso.request.get(caminhoApi + '/me', { headers: sessao })).status()).toBe(200);
    expect((await acesso.request.get(caminhoApi + '/pagina', { headers: sessao })).status()).toBe(403);

    const inativo = linha.getByRole('button', { name: 'Inativo', exact: true });
    const ativo = linha.getByRole('button', { name: 'Ativo', exact: true });
    const confirmacao = page.getByRole('dialog', { name: 'Inativar usuário' });
    await inativo.click();
    await expect(confirmacao).toContainText(login);
    await page.screenshot({ path: info.outputPath('confirmacao-inativacao.png'), animations: 'disabled' });
    await confirmacao.getByRole('button', { name: 'Cancelar', exact: true }).click();
    await expect(ativo).toHaveAttribute('aria-pressed', 'true');
    expect((await acesso.request.get(caminhoApi + '/me', { headers: sessao })).status()).toBe(200);

    await inativo.click();
    await confirmacao.getByRole('button', { name: 'Inativar', exact: true }).click();
    await expect(inativo).toHaveAttribute('aria-pressed', 'true');
    expect([401, 403]).toContain((await acesso.request.get(caminhoApi + '/me', { headers: sessao })).status());
    expect([401, 403]).toContain((await entrar()).status());

    await ativo.click();
    await expect(ativo).toHaveAttribute('aria-pressed', 'true');
    const reativada = await entrar();
    expect(reativada.status()).toBe(200);
    const tokenReativado = (await reativada.json()).accessToken;
    const sessaoReativada = { ...sessao, Authorization: 'Bearer ' + tokenReativado };
    await linha.getByLabel('Mais ações para ' + login).click();
    await linha.getByRole('button', { name: 'Revogar sessões' }).click();
    await page.getByRole('dialog', { name: 'Revogar sessões' }).getByRole('button', { name: 'Revogar sessões' }).click();
    await expect(page.getByRole('alert').filter({ hasText: 'Sessões revogadas.' })).toBeVisible();
    expect([401, 403]).toContain((await acesso.request.get(caminhoApi + '/me', { headers: sessaoReativada })).status());
  } finally {
    await acesso.close();
  }

  await linha.getByRole('button', { name: 'Ver histórico de ' + login }).click();
  const historico = page.getByRole('dialog', { name: 'Histórico do usuário' });
  await expect(historico.getByText('INSERT', { exact: true })).toBeVisible();
  await expect(historico.getByText('UPDATE', { exact: true }).first()).toBeVisible();
  await expect(historico.getByText(/autor #/).first()).toBeVisible();
  await historico.getByRole('button', { name: 'Fechar histórico' }).click();
  await expect(historico).toBeHidden();

  await linha.getByLabel('Mais ações para ' + login).click();
  await linha.getByRole('button', { name: 'Excluir usuário', exact: true }).click();
  const exclusao = page.getByRole('dialog', { name: 'Excluir usuário' });
  await expect(exclusao).toContainText('auditoria');
  await page.screenshot({ path: info.outputPath('confirmacao-exclusao.png'), animations: 'disabled' });
  await exclusao.getByRole('button', { name: 'Excluir usuário', exact: true }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'Usuário excluído.' })).toBeVisible();
  await expect(linha).toHaveCount(0);
  const historicoFuncionario = await page.request.get(`/api/v1/rh/funcionarios/${funcionarioId}`, { headers });
  expect(historicoFuncionario.status()).toBe(200);
  const funcionarioPreservado = (await historicoFuncionario.json()).data;
  expect(funcionarioPreservado).toMatchObject({ id: funcionarioId, cargoId });
  expect(funcionarioPreservado.usuarioId ?? null).toBeNull();
});

test('mantém o foco e a ação de fechar no modal em três larguras', { tag: ["@regression","@write","@admin","@forms","@visual","@responsive","@a11y"] }, async ({ page, baseURL }, info) => {
  test.setTimeout(100_000);
  test.skip(!local(baseURL) || !empresa, 'Execute em uma instância local com empresa sintética.');
  await escopoAdministrador(page);
  const novo = page.getByRole('button', { name: 'Novo usuário', exact: true });
  for (const { width, height, evidencia } of [
    { width: 320, height: 850, evidencia: '320px' },
    { width: 768, height: 850, evidencia: '768px' },
    { width: 1440, height: 850, evidencia: '1440px' },
    { width: 720, height: 425, evidencia: 'viewport-equivalente-200pct' }
  ]) {
    await page.setViewportSize({ width, height });
    await novo.click();
    const modal = page.getByRole('dialog', { name: 'Cadastrar um usuário' });
    await expect(modal.getByPlaceholder('Login de acesso')).toBeVisible();
    const fechar = modal.getByRole('button', { name: 'Fechar', exact: true });
    const cancelar = modal.getByRole('button', { name: 'Cancelar', exact: true });
    await expect(fechar).toBeInViewport();
    await expect(cancelar).toBeInViewport();
    await page.screenshot({ path: info.outputPath(`cadastro-${evidencia}.png`), animations: 'disabled' });
    await fechar.focus();
    await page.keyboard.press('Shift+Tab');
    await expect(cancelar).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(fechar).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(modal).toBeHidden();
    await expect(novo).toBeFocused();
  }
});

test('pesquisa e filtra no backend e mantém a preferência global de negrito', { tag: ["@regression","@write","@admin","@integration","@visual"] }, async ({ page, baseURL }, info) => {
  test.setTimeout(120_000);
  test.skip(!local(baseURL) || !empresa, 'Execute em uma instância local com empresa sintética.');
  await escopoAdministrador(page);
  const titulo = page.getByRole('heading', { name: 'Usuários', exact: true });
  const tabela = page.getByRole('region', { name: 'Lista de usuários' });
  const pesquisa = page.getByRole('searchbox', { name: 'Pesquisar' });
  const procurar = page.getByRole('button', { name: 'Buscar', exact: true });
  const botaoPerfil = page.getByRole('button', { name: /Abrir menu do usuário/ });
  await expect(tabela.getByText('admin-inicial', { exact: true })).toBeVisible();
  const peso = await titulo.evaluate(el => Number(getComputedStyle(el).fontWeight));
  await page.screenshot({ path: info.outputPath('listagem-peso-padrao.png') });
  await botaoPerfil.click();
  await page.getByRole('menuitem', { name: 'Texto em negrito' }).click();
  await expect(page.locator('html')).toHaveClass(/tema-texto-negrito/);
  await expect.poll(() => titulo.evaluate(el => Number(getComputedStyle(el).fontWeight))).toBeGreaterThan(peso);
  await page.reload();
  await expect(titulo).toBeVisible();
  await expect(page.locator('html')).toHaveClass(/tema-texto-negrito/);
  await page.screenshot({ path: info.outputPath('listagem-negrito.png') });
  await botaoPerfil.click();
  await page.getByRole('menuitem', { name: 'Texto em negrito' }).click();
  await expect(page.locator('html')).not.toHaveClass(/tema-texto-negrito/);
  await pesquisa.fill('admin-qa-usuarios-a@neritech.test');
  await procurar.click();
  await expect(tabela.getByText('admin-inicial', { exact: true })).toBeVisible();
  await page.getByRole('combobox', { name: 'Ordenar por' }).selectOption('email,asc');
  await page.getByRole('combobox', { name: 'Situação' }).selectOption('inativos');
  await expect(tabela.getByText('Nenhum usuário encontrado.')).toBeVisible();
  await page.screenshot({ path: info.outputPath('filtros-estado-vazio.png') });

  let liberar!: () => void;
  const liberarConsulta = new Promise<void>(resolve => { liberar = resolve; });
  await page.route('**/api/usuarios/pagina?**', async rota => {
    await liberarConsulta;
    await rota.continue();
  }, { times: 1 });
  await procurar.click();
  try {
    await expect(tabela.getByRole('status')).toContainText('Carregando usuários');
    await page.screenshot({ path: info.outputPath('carregando.png'), animations: 'disabled' });
  } finally { liberar(); }
  await expect(tabela.getByText('Nenhum usuário encontrado.')).toBeVisible();

  await page.route('**/api/usuarios/pagina?**', rota => rota.abort('internetdisconnected'), { times: 1 });
  await procurar.click();
  await expect(tabela.getByRole('alert')).toContainText('Sem conexão com o sistema');
  await page.screenshot({ path: info.outputPath('estado-erro.png') });
  await tabela.getByRole('button', { name: 'Tentar novamente' }).click();
  await expect(tabela.getByText('Nenhum usuário encontrado.')).toBeVisible();
});

test('entrega convite e redefinição via SMTP e consome cada link uma vez', { tag: ["@regression","@write","@admin"] }, async ({ page, browser, baseURL }, info) => {
  test.setTimeout(180_000);
  const caixa = process.env.PLAYWRIGHT_USUARIOS_CAIXA_SMTP;
  test.skip(!local(baseURL) || !empresa || !local(caixa), 'Execute com uma caixa SMTP local para endereços sintéticos.');
  const headers = await escopoAdministrador(page);
  const login = 'qa-convite-' + Date.now();
  const email = login + '@neritech.test';
  const grupo = 'Convite ' + login;
  const senha = 'Qa!Primeira-' + randomUUID();
  const novaSenha = 'Qa!Redefinida-' + randomUUID();
  const empregado = await page.request.post('/api/v1/grupos-usuarios', {
    headers, data: { nome: grupo, ativo: true, permissaoIds: [10002] },
  });
  expect(empregado.status()).toBe(201);

  const buscarLink = async (indice: number): Promise<string> => {
    const url = new URL(caixa!);
    url.searchParams.set('to', email);
    const mensagens = async (): Promise<string[]> => (await page.request.get(url.href)).json();
    await expect.poll(async () => (await mensagens()).length).toBeGreaterThan(indice);
    const mensagem = (await mensagens())[indice].replace(/=\r?\n/g, '').replace(/=3D/gi, '=');
    const token = mensagem.match(/#token=([a-zA-Z0-9_-]{43})\b/)?.[1];
    if (!token) throw new Error('A mensagem recebida não continha um link de acesso válido.');
    return token;
  };

  await page.getByRole('button', { name: 'Novo usuário' }).click();
  const cadastro = page.getByRole('dialog', { name: 'Cadastrar um usuário' });
  await cadastro.getByPlaceholder('Login de acesso').fill(login);
  await cadastro.getByPlaceholder('E-mail de recuperação').fill(email);
  await cadastro.getByRole('combobox', { name: /Grupo de usuário/ }).selectOption({ label: grupo });
  await cadastro.getByRole('textbox', { name: /Nome completo/ }).fill('Usuário QA Convite');
  await cadastro.getByRole('checkbox', { name: 'Enviar convite por e-mail' }).check();
  await page.screenshot({ path: info.outputPath('convite.png') });
  await cadastro.getByRole('button', { name: 'Enviar convite' }).click();
  await expect(cadastro).toBeHidden();
  const conviteInicial = await buscarLink(0);

  await page.getByRole('searchbox', { name: 'Pesquisar' }).fill(email);
  await page.getByRole('button', { name: 'Buscar' }).click();
  const acoes = page.getByLabel('Mais ações para ' + login);
  await acoes.click();
  await page.getByRole('button', { name: 'Reenviar convite' }).click();
  const conviteReenviado = await buscarLink(1);

  const contexto = await browser.newContext({ baseURL });
  try {
    const form = await contexto.newPage();
    const definirSenha = async (token: string, password: string) => {
      await form.goto('/auth/login');
      await form.goto('/auth/reset-password#token=' + token);
      await form.locator('#new-password').fill(password);
      await form.locator('#confirm-password').fill(password);
      const resposta = form.waitForResponse(r => new URL(r.url()).pathname === '/api/auth/reset-password');
      await form.getByRole('button', { name: 'Atualizar senha' }).click();
      return (await resposta).status();
    };
    expect(await definirSenha(conviteInicial, senha)).toBe(400);
    expect(await definirSenha(conviteReenviado, senha)).toBe(200);
    expect(await definirSenha(conviteReenviado, senha)).toBe(400);

    await form.goto('/auth/login');
    await form.locator('#email').fill(email);
    await form.locator('#password').fill(senha);
    const autenticacao = form.waitForResponse(r => new URL(r.url()).pathname === '/api/auth/login');
    await form.getByRole('button', { name: /acessar/i }).click();
    const sessao = await autenticacao;
    expect(sessao.status()).toBe(200);
    const token = (await sessao.json()).accessToken;

    await page.getByRole('button', { name: 'Buscar' }).click();
    await acoes.click();
    await page.getByRole('button', { name: 'Enviar redefinição de senha' }).click();
    expect(await definirSenha(await buscarLink(2), novaSenha)).toBe(200);
    const revogada = await form.request.get('/api/usuarios/me', { headers: { Authorization: 'Bearer ' + token } });
    expect([401, 403]).toContain(revogada.status());
  } finally {
    await contexto.close();
  }
});

test('isola a listagem e o cadastro em duas empresas autenticadas', { tag: ["@regression","@write","@admin","@smoke","@multiempresa","@security"] }, async ({ page, browser, baseURL }) => {
  test.setTimeout(120_000);
  const idB = Number(process.env.PLAYWRIGHT_USUARIOS_ID_B);
  const emailB = process.env.PLAYWRIGHT_USUARIOS_EMAIL_B;
  const senhaB = process.env.PLAYWRIGHT_USUARIOS_SENHA_B;
  test.skip(!local(baseURL) || !empresa || !idB || !emailB || !senhaB,
    'Informe a instância local e as duas empresas sintéticas.');
  await escopoAdministrador(page);
  const loginB = 'Editar usuário admin-qa-usuarios-b';
  await expect(page.getByRole('button', { name: 'Editar usuário admin-inicial', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: loginB, exact: true })).toHaveCount(0);
  const recursoB = caminhoApi + '/' + idB;
  const acessoCruzado = page.waitForResponse(r => r.status() === 404 &&
    [recursoB, recursoB + '/opcoes-edicao'].includes(new URL(r.url()).pathname), { timeout: 25_000 });
  await page.goto(rota + '/editar/' + idB);
  expect((await acessoCruzado).status()).toBe(404);

  const contextoB = await browser.newContext({ baseURL });
  try {
    const paginaB = await contextoB.newPage();
    await paginaB.goto('/auth/login?returnUrl=' + encodeURIComponent(rota), { waitUntil: 'commit' });
    await paginaB.locator('#email').fill(emailB!);
    await paginaB.locator('#password').fill(senhaB!);
    await paginaB.getByRole('button', { name: /acessar/i }).click();
    const editarB = paginaB.getByRole('button', { name: loginB, exact: true });
    await expect(editarB).toBeVisible();
    await expect(paginaB.getByRole('button', { name: 'Editar usuário admin-inicial', exact: true })).toHaveCount(0);
    await editarB.click();
    await expect(paginaB.getByRole('dialog', { name: 'Editar usuário' })
      .getByPlaceholder('E-mail de recuperação')).toHaveValue(emailB!);
  } finally {
    await contextoB.close();
  }
});
