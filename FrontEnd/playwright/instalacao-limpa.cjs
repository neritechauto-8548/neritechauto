const assert = require('node:assert/strict');
const { chromium, expect: assertPage } = require('@playwright/test');
const expect = assertPage.configure({ timeout: 30_000 });

const baseURL = process.env.PLAYWRIGHT_BASE_URL || 'http://127.0.0.1:4200';
const email = process.env.NERITECH_BOOTSTRAP_EMAIL;
const senha = process.env.NERITECH_BOOTSTRAP_PASSWORD;
const canal = process.env.PLAYWRIGHT_CHANNEL;
const validarCadastroQa = process.env.NERITECH_VALIDAR_CADASTRO_QA === 'true';
const nomeEmpresaQa = 'Oficina QA Instalação Limpa';

async function dados(response) {
  const corpo = await response.json();
  return corpo.data ?? corpo;
}

async function validarCadastroEmpresa(pagina, sessao, headers) {
  await pagina.goto('/configuracoes/empresa', { waitUntil: 'domcontentloaded', timeout: 90_000 });
  const salvar = pagina.locator('#btn-salvar-empresa').getByRole('button');
  await expect(salvar).toBeEnabled({ timeout: 30_000 });
  const fantasia = pagina.getByRole('textbox', { name: /nome fantasia/i });
  const razao = pagina.getByRole('textbox', { name: /razão social/i });
  const documento = pagina.getByRole('textbox', { name: /cpf ou cnpj/i });
  const observacao = `Cadastro sintético de QA ${Date.now()}`;
  await fantasia.fill(nomeEmpresaQa);
  await razao.fill('Oficina QA Instalação Limpa Ltda.');
  await documento.fill('11.222.333/0001-81');
  const tipo = pagina.locator('label').filter({ hasText: 'Tipo de empresa' }).getByRole('combobox');
  if (!(await tipo.textContent())?.includes('Mecânica')) {
    await tipo.click();
    await pagina.getByRole('option', { name: 'Mecânica', exact: true }).click();
  }
  await pagina.getByRole('textbox', { name: /^cep/i }).fill('60000-001');
  const estado = pagina.locator('label').filter({ hasText: 'Estado' }).getByRole('combobox');
  if (!(await estado.textContent())?.includes('Ceará')) {
    await estado.click();
    await pagina.getByRole('option', { name: /Ceará/i }).click();
  }
  for (const [campo, valor] of [
    ['Cidade', 'Fortaleza'], ['Bairro', 'Centro'], ['Logradouro', 'Rua da Oficina'],
    ['Número', '101'], ['Complemento', 'Sala A'], ['Observação', observacao]
  ]) {
    await pagina.getByRole('textbox', { name: new RegExp('^' + campo, 'i') }).fill(valor);
  }

  const retornoCadastro = r => r.url().endsWith(`/v1/empresas/${sessao.empresaId}/dados-gerais`)
      && r.request().method() === 'PUT';
  const avisos = [];
  await pagina.exposeFunction('registrarAvisoQa', aviso => avisos.push(aviso));
  await pagina.evaluate(() => {
    new MutationObserver(() => {
      for (const aviso of document.querySelectorAll('.nt-toast-config .p-toast-message')) {
        const texto = aviso.textContent?.trim();
        if (texto) void window.registrarAvisoQa(texto);
      }
    }).observe(document.body, { subtree: true, childList: true });
  });
  const [salvo] = await Promise.all([
    pagina.waitForResponse(retornoCadastro, { timeout: 20_000 }),
    salvar.press('Enter', { timeout: 10_000 })
  ]).catch(erro => { throw new Error(`${erro.message}\nAvisos do cadastro: ${[...new Set(avisos)].join(' | ')}`); });
  assert.equal(salvo.status(), 200, 'Gravação do cadastro geral');
  await expect(pagina.getByText('Configurações salvas com sucesso!', { exact: true })).toBeVisible();
  await pagina.reload({ waitUntil: 'domcontentloaded' });
  await expect(fantasia).toHaveValue(nomeEmpresaQa);
  await expect(pagina.getByRole('textbox', { name: /^logradouro/i })).toHaveValue('Rua da Oficina');
  const cadastro = await dados(await pagina.request.get('/api/v1/empresas/' + sessao.empresaId, { headers }));
  assert.equal(cadastro.cnpj.replace(/[^a-z0-9]/gi, ''), '11222333000181');
  assert.equal(cadastro.observacoes, observacao);

  for (const width of [320, 768, 1440]) {
    await pagina.setViewportSize({ width, height: 900 });
    await expect(pagina.getByRole('heading', { name: nomeEmpresaQa })).toBeVisible();
    await expect(salvar).toBeVisible();
    await expect.poll(() => pagina.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
  console.log('Cadastro da empresa gravado e relido pela API e pelo Angular em 320, 768 e 1440 px');
}

async function validarInstalacao() {
  assert.ok(email && senha, 'Credenciais da instalação ausentes no ambiente.');
  if (validarCadastroQa) {
    assert.ok(['localhost', '127.0.0.1'].includes(new URL(baseURL).hostname), 'Cadastro de QA exige origem local');
  }
  const navegador = await chromium.launch(canal ? { channel: canal } : {});
  try {
    const pagina = await navegador.newPage({ baseURL });
    pagina.setDefaultTimeout(30_000);
    await pagina.route('**/*', route => new URL(route.request().url()).origin === new URL(baseURL).origin
      ? route.continue() : route.abort());
    const anonimo = await pagina.request.get('/api/usuarios/me');
    assert.ok([401, 403].includes(anonimo.status()), 'A rota de perfil aceitou a sessão anônima');
    await pagina.goto('/auth/login', { waitUntil: 'domcontentloaded', timeout: 90_000 });

    await pagina.locator('#email').fill(email);
    await pagina.locator('#password').fill(senha);
    const loginPendente = pagina.waitForResponse(r => r.url().endsWith('/api/auth/login'));
    const perfilPendente = pagina.waitForResponse(r => r.url().endsWith('/api/usuarios/me'));
    await pagina.getByRole('button', { name: /acessar/i }).click();
    const login = await loginPendente;
    assert.equal(login.status(), 200, 'Status do login');
    const sessao = await dados(login);
    assert.ok(sessao.accessToken && sessao.empresaId && sessao.usuarioId, 'Sessão sem vínculo com a empresa');
    assert.ok(sessao.roles.includes('ROLE_ADMIN'), 'Papel administrativo ausente');

    const perfil = await perfilPendente;
    assert.equal(perfil.status(), 200, 'Status do perfil');
    const administrador = await dados(perfil);
    assert.equal(administrador.empresaId, sessao.empresaId);
    assert.equal(administrador.id, sessao.usuarioId);
    assert.equal(administrador.grupoNome, 'ADMINISTRADOR_GERAL');
    assert.equal(administrador.administrador, true);
    assert.equal(administrador.assinaturaAtiva, true);

    const headers = { Authorization: 'Bearer ' + sessao.accessToken, 'X-Tenant-Id': String(sessao.empresaId) };
    const catalogo = await pagina.request.get('/api/v1/permissoes', { headers });
    assert.equal(catalogo.status(), 200, 'Status do catálogo de permissões');
    const permissoes = (await dados(catalogo)).map(p => p.valor);
    assert.ok(permissoes.length > 0, 'Catálogo vazio');
    const concedidas = new Set(administrador.permissions);
    assert.ok(permissoes.every(p => concedidas.has(p)), 'Permissões faltantes no grupo inicial');
    const empresa = await pagina.request.get('/api/v1/empresas/' + sessao.empresaId, { headers });
    assert.equal(empresa.status(), 200, 'Status da empresa');
    const nomeEmpresa = (await dados(empresa)).nomeFantasia;
    if (!validarCadastroQa || nomeEmpresa !== nomeEmpresaQa) {
      assert.equal(nomeEmpresa, 'NERITECH AUTO — Administração Inicial');
    }
    console.log('Login JWT, vínculo, assinatura administrativa e ' + permissoes.length + ' permissões OK');

    await pagina.goto('/cliente/listar', { waitUntil: 'domcontentloaded', timeout: 90_000 });
    await expect(pagina).toHaveURL(/\/cliente\/listar$/);
    const lista = await pagina.request.get('/api/v1/clientes', { headers });
    assert.equal(lista.status(), 200, 'Status da lista protegida de clientes');
    const menuUsuario = pagina.getByRole('button', { name: /abrir menu do usuário/i });
    for (const rota of ['/os', '/fiscal/nfe/nfe-lista']) {
      await pagina.goto(rota, { waitUntil: 'domcontentloaded' });
      await expect(menuUsuario).toBeVisible();
      assert.equal(new URL(pagina.url()).pathname, rota);
    }
    if (validarCadastroQa) {
      await validarCadastroEmpresa(pagina, sessao, headers);
    }
    await menuUsuario.click();
    const logoutPendente = pagina.waitForResponse(r => r.url().endsWith('/api/auth/logout'));
    await pagina.getByRole('menuitem', { name: /sair da conta/i }).click();
    assert.ok((await logoutPendente).ok(), 'Falha ao encerrar a sessão');
    await expect(pagina).toHaveURL(/\/auth\/login(?:\?|$)/);
    await pagina.goto('/cliente/listar', { waitUntil: 'domcontentloaded' });
    await expect(pagina).toHaveURL(/\/auth\/login(?:\?|$)/);
    const revogado = await pagina.request.get('/api/usuarios/me', { headers });
    assert.ok([401, 403].includes(revogado.status()), 'A sessão encerrada continuou autorizada');
    console.log('Rotas de Clientes, Ordens de Serviço e Fiscal, logout e revogação do acesso OK');
  } finally {
    await navegador.close();
  }
}

validarInstalacao().catch(erro => {
  const mensagem = senha ? erro.message.replaceAll(senha, '[omitida]') : erro.message;
  console.error(mensagem.replace(/Bearer\s+[^\s'"]+/gi, 'Bearer [omitido]'));
  process.exitCode = 1;
});
