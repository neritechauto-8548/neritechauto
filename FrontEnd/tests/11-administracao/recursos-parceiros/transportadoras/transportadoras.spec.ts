import { expect as expectPlaywright, test, type Locator, type Page } from './../../../../playwright/fixtures/index';

const expect = expectPlaywright.configure({ timeout: 15_000 });
test.setTimeout(165_000);
// A conta de QA armazena o tema no backend. Execute estas alterações em sequência.
test.describe.configure({ mode: 'default' });
const rota = '/configuracoes/transportadoras';
const btnNova = 'Nova transportadora';

async function contraste(texto: Locator, superficie: Locator, pseudo?: string): Promise<number> {
  function luminancia(cor: string): number {
    const canais = (cor.match(/[\d.]+/g) ?? []).slice(0, 3).map(numero => {
      const canal = Number(numero) / 255;
      return canal <= 0.04045 ? canal / 12.92 : ((canal + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * canais[0] + 0.7152 * canais[1] + 0.0722 * canais[2];
  }
  const cor = await texto.evaluate((el, estilo) => getComputedStyle(el, estilo).color, pseudo);
  const fundo = await superficie.evaluate(el => getComputedStyle(el).backgroundColor);
  const a = luminancia(cor);
  const b = luminancia(fundo);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

async function abrirLista(page: Page): Promise<void> {
  await page.goto(rota, { waitUntil: 'commit' });
  const titulo = page.getByRole('heading', { level: 1, name: /^Transportadoras/ });
  try {
    await expect(titulo).toBeVisible({ timeout: 30_000 });
  } catch (error) {
    if (!await page.getByRole('heading', { level: 1, name: 'Carregando...' })
      .or(page.getByRole('progressbar')).first().isVisible()) throw error;
    await page.reload({ waitUntil: 'commit' });
    await expect(titulo).toBeVisible({ timeout: 60_000 });
  }
  await expect(page.getByRole('region', { name: 'Tabela de transportadoras' }))
    .toHaveAttribute('aria-busy', 'false', { timeout: 35_000 });
}

async function escolherTema(page: Page, tema: 'light' | 'dark'): Promise<void> {
  const menu = page.getByRole('button', { name: /Abrir menu do usuário/ });
  await menu.click();
  const opcao = page.getByRole('button', { name: tema === 'dark' ? 'Tema escuro' : 'Tema claro', exact: true });
  await expect(opcao).toBeVisible();
  if (await opcao.getAttribute('aria-pressed') !== 'true') {
    const gravacao = page.waitForResponse(resposta =>
      resposta.request().method() === 'PATCH' && new URL(resposta.url()).pathname.endsWith('/usuarios/me/preferencias/tema'));
    await opcao.click();
    expect((await gravacao).ok()).toBe(true);
  }
  if (await opcao.isVisible()) await page.keyboard.press('Escape');
  await expect(opcao).toBeHidden();
}

async function preencherEndereco(cadastro: Locator): Promise<void> {
  await cadastro.getByRole('textbox', { name: /Código Postal/ }).fill('60060100');
  await cadastro.getByRole('combobox', { name: 'Estado' }).selectOption('CE');
  const cidade = cadastro.getByRole('textbox', { name: /Cidade/ });
  const digitarCidade = cadastro.getByRole('button', { name: 'Digitar cidade' });
  await expect(cidade.or(digitarCidade)).toBeVisible();
  if (await digitarCidade.isVisible()) {
    try { await digitarCidade.click({ timeout: 3000 }); }
    catch (error) { if (!await cidade.isVisible()) throw error; }
  }
  await cidade.fill('Fortaleza', { timeout: 15_000 });
  await cadastro.getByRole('textbox', { name: /Logradouro/ }).fill('Rua de teste');
  await cadastro.getByRole('textbox', { name: /^Número/ }).fill('S/N');
  await cadastro.getByRole('textbox', { name: /Bairro/ }).fill('Centro');
}

async function removerFornecedorFicticio(page: Page, nome: string): Promise<void> {
  await page.goto('/fornecedor/lista', { waitUntil: 'commit' });
  const pesquisar = page.getByRole('searchbox', { name: 'Pesquisar fornecedores' });
  await expect(pesquisar).toBeVisible({ timeout: 60_000 });
  await pesquisar.fill(nome);
  await pesquisar.press('Enter');
  const fornecedor = page.getByRole('row').filter({ has: page.getByRole('button', { name: nome, exact: true }) });
  await expect(fornecedor).toBeVisible();
  await fornecedor.getByRole('button', { name: 'Excluir fornecedor', exact: true }).click();
  await page.getByRole('dialog', { name: 'Excluir fornecedor' })
    .getByRole('button', { name: 'Excluir fornecedor', exact: true }).click();
  await expect(fornecedor).toHaveCount(0);
}

test('alterna o tipo de pessoa, mascara CNPJ alfanumérico e retorna o foco ao cancelar', { tag: ["@regression","@write","@admin","@forms","@business","@a11y"] }, async ({ page }, info) => {
  await abrirLista(page);
  const nova = page.getByRole('button', { name: btnNova });
  await nova.click();
  const painel = page.getByRole('dialog', { name: 'Cadastro de transportadora' });
  const cpf = painel.getByRole('textbox', { name: 'CPF', exact: true });
  await cpf.fill('11111111111');
  await expect(cpf).toHaveValue('111.111.111-11');
  await expect(cpf).toHaveAttribute('aria-invalid', 'true');
  await expect(painel.getByRole('button', { name: 'Cadastrar transportadora' })).toBeDisabled();
  await painel.getByRole('button', { name: 'Pessoa jurídica' }).click();
  const cnpj = painel.getByRole('textbox', { name: 'CNPJ', exact: true });
  await cnpj.fill('ab12cd34ef5602');
  await expect(cnpj).toHaveValue('AB.12C.D34/EF56-02');
  await expect(cnpj).toHaveAttribute('aria-invalid', 'false');
  await expect(painel.getByRole('textbox', { name: /Razão social/ })).toBeVisible();
  await page.screenshot({ path: info.outputPath('pessoa-juridica.png') });
  await painel.getByRole('button', { name: 'Pessoa física' }).click();
  await expect(cpf).toHaveValue('');
  await page.keyboard.press('Escape');
  await expect(painel).toBeHidden();
  await expect(nova).toBeFocused();
});

test('cancela, aplica e limpa filtros e atualiza a ordenação no servidor', { tag: ["@regression","@write","@admin","@crud","@business"] }, async ({ page }, info) => {
  await abrirLista(page);
  const abrir = page.getByRole('button', { name: 'Filtrar', exact: true });
  const painel = page.getByRole('dialog', { name: 'Filtro avançado de transportadoras' });
  const regiao = painel.getByRole('textbox', { name: 'Região' });
  const lista = page.getByRole('region', { name: 'Tabela de transportadoras' });
  const consulta = (filtro: (params: URLSearchParams) => boolean) => page.waitForResponse(response => {
    const url = new URL(response.url());
    return response.request().method() === 'GET' && url.pathname === '/api/v1/transportadoras' && filtro(url.searchParams);
  });
  await abrir.click();
  await regiao.fill('Região inexistente QA');
  await painel.getByRole('button', { name: 'Cancelar' }).click();
  await abrir.click();
  await expect(regiao).toHaveValue('');
  await regiao.fill('Região inexistente QA');
  const filtrada = consulta(p => p.get('regiao') === 'Região inexistente QA');
  await painel.getByRole('button', { name: 'Filtrar' }).click();
  expect((await filtrada).ok()).toBe(true);
  await expect(page.getByRole('status').filter({ hasText: 'Não há dados' })).toBeVisible();
  await page.screenshot({ path: info.outputPath('lista-vazia.png') });
  await abrir.click();
  const limpa = consulta(p => !p.has('regiao'));
  await painel.getByRole('button', { name: 'Resetar' }).click();
  expect((await limpa).ok()).toBe(true);
  const ordenada = consulta(p => p.get('sort') === 'nomeFantasia,asc');
  await page.getByRole('combobox', { name: /Ordenar por/ }).selectOption('nomeFantasia,asc');
  expect((await ordenada).ok()).toBe(true);
  await expect(lista).toHaveAttribute('aria-busy', 'false', { timeout: 35_000 });
});

test('exibe carregamento e recupera a lista após uma falha de conexão simulada', { tag: ["@regression","@write","@admin","@smoke","@resilience"] }, async ({ page }, info) => {
  await abrirLista(page);
  await escolherTema(page, 'dark');
  let liberarFalha!: () => void;
  const falha = new Promise<void>(resolve => { liberarFalha = resolve; });
  await page.route(/\/api\/v1\/transportadoras\?/, async route => {
    await falha;
    await route.abort('connectionfailed');
  }, { times: 1 });
  const lista = page.getByRole('region', { name: 'Tabela de transportadoras' });
  const secao = page.getByRole('region', { name: 'Lista de transportadoras' });
  await page.getByRole('combobox', { name: /Ordenar por/ }).selectOption('nomeFantasia,asc');
  try {
    await expect(lista).toHaveAttribute('aria-busy', 'true');
    await expect(secao.getByRole('status')).toHaveText('Carregando transportadoras...');
    await page.screenshot({ path: info.outputPath('carregamento.png') });
  } finally {
    liberarFalha();
  }
  const erro = secao.getByRole('alert');
  await expect(erro).toContainText('Sem conexão com o servidor');
  await page.screenshot({ path: info.outputPath('erro-conexao.png') });
  const resposta = page.waitForResponse(res =>
    res.request().method() === 'GET' && new URL(res.url()).pathname.endsWith('/v1/transportadoras'));
  await erro.getByRole('button', { name: 'Tentar novamente' }).click();
  expect((await resposta).ok()).toBe(true);
  await expect(erro).toBeHidden();
  await expect(lista).toHaveAttribute('aria-busy', 'false');
});

test('cadastra, recarrega, edita e remove o papel de uma transportadora fictícia', { tag: ["@regression","@write","@admin","@crud"] }, async ({ page }, info) => {
  await abrirLista(page);
  await escolherTema(page, 'dark');
  const base = Date.now().toString().slice(-9);
  function dv(texto: string): string {
    const soma = Array.from(texto).reduce((total, digito, i) => total + Number(digito) * (texto.length + 1 - i), 0);
    return String((soma * 10 % 11) % 10);
  }
  const primeiro = base + dv(base);
  const cpf = primeiro + dv(primeiro);
  const nome = `Transportador fictício QA ${base}`;
  const nova = page.getByRole('button', { name: btnNova });
  await nova.click();
  const cadastro = page.getByRole('dialog', { name: 'Cadastro de transportadora' });
  await cadastro.getByRole('textbox', { name: 'CPF', exact: true }).fill(cpf);
  await cadastro.getByRole('textbox', { name: /Nome completo/ }).fill(nome);
  await cadastro.getByRole('textbox', { name: 'Telefone' }).fill('85999999999');
  await expect(cadastro.getByRole('textbox', { name: 'Telefone' })).toHaveValue('(85) 99999-9999');
  await cadastro.getByRole('textbox', { name: 'E-mail' }).fill('qa@exemplo.invalid');
  await preencherEndereco(cadastro);
  await page.screenshot({ path: info.outputPath('pessoa-fisica.png') });
  await cadastro.getByRole('button', { name: 'Cadastrar transportadora' }).click();
  await expect(page.locator('.nt-toast-config').getByText('Transportadora salva')).toBeVisible();
  await expect(cadastro).toBeHidden();

  await abrirLista(page);
  const editar = page.getByRole('button', { name: 'Editar transportadora ' + nome, exact: true });
  await expect(editar).toBeVisible();
  const pesquisa = page.getByRole('searchbox', { name: 'Pesquisar transportadoras' });
  const cpfFormatado = cpf.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, '$1.$2.$3-$4');
  const buscaCpf = page.waitForResponse(resposta =>
    new URL(resposta.url()).pathname.endsWith('/v1/transportadoras') &&
    new URL(resposta.url()).searchParams.get('busca') === cpfFormatado);
  await pesquisa.fill(cpfFormatado);
  expect((await buscaCpf).ok()).toBe(true);
  await editar.click();
  const edicao = page.getByRole('dialog', { name: 'Edição da transportadora' });
  await expect(edicao.getByRole('textbox', { name: /^Número/ })).toHaveValue('S/N');
  await edicao.getByRole('textbox', { name: 'Observações' }).fill('Edição descartada');
  await edicao.getByRole('button', { name: 'Cancelar', exact: true }).click();
  await editar.click();
  await expect(edicao.getByRole('textbox', { name: 'Observações' })).toHaveValue('');
  await edicao.getByRole('textbox', { name: 'Observações' }).fill('Edição persistida');
  await edicao.getByRole('combobox', { name: 'Situação' }).selectOption({ label: 'Inativa' });
  await edicao.getByRole('button', { name: 'Salvar transportadora' }).click();
  const confirmarInativacao = page.getByRole('dialog', { name: 'Desativar transportadora' });
  await confirmarInativacao.getByRole('button', { name: 'Desativar transportadora' }).click();
  await expect(edicao).toBeHidden();
  const linha = page.getByRole('row').filter({ has: editar });
  await expect(linha.getByText('Inativa', { exact: true })).toBeVisible();
  await editar.click();
  await expect(edicao.getByRole('textbox', { name: 'Observações' })).toHaveValue('Edição persistida');
  await page.screenshot({ path: info.outputPath('edicao.png') });
  await edicao.getByRole('combobox', { name: 'Situação' }).selectOption({ label: 'Ativa' });
  await edicao.getByRole('button', { name: 'Salvar transportadora' }).click();
  await expect(edicao).toBeHidden();
  await expect(linha.getByText('Inativa', { exact: true })).toHaveCount(0);
  const excluir = page.getByRole('button', { name: 'Excluir transportadora ' + nome, exact: true });
  await excluir.click();
  const confirmacao = page.getByRole('dialog', { name: 'Excluir transportadora' });
  await expect(confirmacao).toBeVisible();
  await expect(confirmacao.locator('.p-dialog-content > .bg-white')).toHaveCSS('background-color', 'rgb(38, 38, 38)');
  const nivelToast = await page.locator('.p-toast.nt-toast-config').evaluate(el => Number(getComputedStyle(el).zIndex));
  const nivelModal = await page.locator('.p-dialog-mask:has(.nt-confirmacao-global)')
    .evaluate(el => Number(getComputedStyle(el).zIndex));
  expect(nivelToast).toBeGreaterThan(nivelModal);
  await page.screenshot({ path: info.outputPath('confirma-exclusao.png') });
  await confirmacao.getByRole('button', { name: 'Cancelar' }).click();
  await expect(editar).toBeVisible();
  await excluir.click();
  await confirmacao.getByRole('button', { name: 'Excluir transportadora' }).click();
  await expect(editar).toHaveCount(0);

  await removerFornecedorFicticio(page, nome);
});

test('cadastra, recarrega e bloqueia CNPJ duplicado com o toast à frente do cadastro', { tag: ["@regression","@write","@admin","@crud","@business"] }, async ({ page }, info) => {
  await abrirLista(page);
  await escolherTema(page, 'dark');
  const sufixo = Date.now().toString().slice(-6);
  const base = `QA${sufixo}0001`;
  const digito = (valor: string) => {
    const soma = [...valor].reverse().reduce((total, char, i) => total + (char.charCodeAt(0) - 48) * (2 + i % 8), 0);
    return soma % 11 < 2 ? '0' : String(11 - soma % 11);
  };
  const primeiro = base + digito(base);
  const cnpj = primeiro + digito(primeiro);
  const fantasia = `Transportadora PJ QA ${sufixo}`;
  const razao = fantasia + ' Ltda.';
  const nova = page.getByRole('button', { name: btnNova });
  const cadastro = page.getByRole('dialog', { name: 'Cadastro de transportadora' });
  const salvar = cadastro.getByRole('button', { name: 'Cadastrar transportadora' });
  const preencher = async () => {
    await nova.click();
    await cadastro.getByRole('button', { name: 'Pessoa jurídica' }).click();
    await cadastro.getByRole('textbox', { name: 'CNPJ', exact: true }).fill(cnpj);
    await cadastro.getByRole('textbox', { name: /Razão social/ }).fill(razao);
    await cadastro.getByRole('textbox', { name: 'Nome fantasia' }).fill(fantasia);
    await cadastro.getByRole('combobox', { name: 'Modalidade' }).selectOption('OUTROS');
    await cadastro.getByRole('textbox', { name: 'Contato', exact: true }).fill('Contato de QA');
    await preencherEndereco(cadastro);
  };
  await preencher();
  const email = cadastro.getByRole('textbox', { name: 'E-mail' });
  await email.fill('endereco-invalido');
  await expect(salvar).toBeDisabled();
  await email.clear();
  await expect(salvar).toBeEnabled();
  await salvar.click();
  await expect(cadastro).toBeHidden();

  await abrirLista(page);
  await page.getByRole('button', { name: 'Editar transportadora ' + fantasia, exact: true }).click();
  const edicao = page.getByRole('dialog', { name: 'Edição da transportadora' });
  await expect(edicao.getByRole('textbox', { name: /Razão social/ })).toHaveValue(razao);
  await expect(edicao.getByRole('textbox', { name: 'Nome fantasia' })).toHaveValue(fantasia);
  await expect(edicao.getByRole('textbox', { name: 'Contato', exact: true })).toHaveValue('Contato de QA');
  await expect(edicao.getByRole('combobox', { name: 'Modalidade' })).toHaveValue('OUTROS');
  await edicao.getByRole('button', { name: 'Cancelar', exact: true }).click();

  await preencher();
  const resposta = page.waitForResponse(res =>
    res.request().method() === 'POST' && new URL(res.url()).pathname.endsWith('/v1/transportadoras'));
  await salvar.click();
  expect((await resposta).status()).toBe(409);
  await expect(cadastro.getByRole('alert')).toContainText('Documento duplicado');
  const toast = page.locator('.nt-toast-config .p-toast-message-error').filter({ hasText: 'HTTP 409' });
  await expect(toast).toBeVisible();
  await expect.poll(() => toast.evaluate(el => {
    const r = el.getBoundingClientRect();
    return el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
  })).toBe(true);
  await page.screenshot({ path: info.outputPath('duplicidade-toast.png') });
  await cadastro.getByRole('button', { name: 'Cancelar', exact: true }).click();

  await page.getByRole('button', { name: 'Excluir transportadora ' + fantasia, exact: true }).click();
  await page.getByRole('dialog', { name: 'Excluir transportadora' })
    .getByRole('button', { name: 'Excluir transportadora', exact: true }).click();
  await removerFornecedorFicticio(page, razao);
});

for (const theme of ['light', 'dark'] as const) {
  for (const width of [320, 768, 1440]) {
    for (const textoNegrito of [false, true]) {
      test(`lista e cadastro em ${width}px, tema ${theme}, negrito ${textoNegrito}`, { tag: ["@regression","@write","@admin","@smoke"] }, async ({ page }, info) => {
        await page.setViewportSize({ width, height: 900 });
        await page.addInitScript(textoNegrito => {
          const chave = 'ng-matero-settings';
          const config = JSON.parse(localStorage.getItem(chave) ?? '{}');
          localStorage.setItem(chave, JSON.stringify({ ...config, textoNegrito }));
        }, textoNegrito);
        await abrirLista(page);
        await escolherTema(page, theme);
        const lista = page.locator('.transportadoras-page');
        await expect(lista).toHaveCSS('background-color', theme === 'dark' ? 'rgb(31, 31, 31)' : 'rgb(248, 249, 251)');
        await expect(lista.getByRole('heading', { level: 1 })).toHaveCSS('font-weight', textoNegrito ? '750' : '600');
        const nova = lista.getByRole('button', { name: btnNova });
        await expect(nova).toHaveCSS('font-size', '14px');
        await expect(nova).toHaveCSS('height', '42px');
        expect(await contraste(nova, nova)).toBeGreaterThanOrEqual(4.5);
        expect(await contraste(
          lista.getByRole('columnheader', { name: 'Transportadora', exact: true }), lista.locator('.table-card')
        )).toBeGreaterThanOrEqual(4.5);
        await page.screenshot({ path: info.outputPath('listagem.png') });
        await nova.click();
        const painel = page.getByRole('dialog', { name: 'Cadastro de transportadora' });
        await expect(painel).toHaveCSS('background-color', theme === 'dark' ? 'rgb(38, 38, 38)' : 'rgb(255, 255, 255)');
        const cpf = painel.getByRole('textbox', { name: 'CPF', exact: true });
        expect(await contraste(cpf, cpf, '::placeholder')).toBeGreaterThanOrEqual(4.5);
        for (const nome of ['Cancelar', 'Cadastrar transportadora']) {
          const botao = await painel.getByRole('button', { name: nome, exact: true }).boundingBox();
          expect(botao).not.toBeNull();
          expect(botao!.x).toBeGreaterThanOrEqual(0);
          expect(botao!.x + botao!.width).toBeLessThanOrEqual(width);
        }
        await page.screenshot({ path: info.outputPath('cadastro.png') });
        await cpf.fill('11111111111');
        await expect(cpf).toHaveAttribute('aria-invalid', 'true');
        await expect(painel.getByRole('button', { name: 'Cadastrar transportadora' })).toBeDisabled();
        await page.screenshot({ path: info.outputPath('cpf-invalido.png') });
        await page.keyboard.press('Escape');
        await expect(painel).toBeHidden();
        await lista.getByRole('button', { name: 'Filtrar', exact: true }).click();
        const filtro = page.getByRole('dialog', { name: 'Filtro avançado de transportadoras' });
        await expect(filtro).toHaveCSS('background-color', theme === 'dark' ? 'rgb(38, 38, 38)' : 'rgb(255, 255, 255)');
        await filtro.getByRole('textbox', { name: 'Região' }).fill('Região inexistente QA');
        await page.screenshot({ path: info.outputPath('filtros.png') });
        await filtro.getByRole('button', { name: 'Filtrar', exact: true }).click();
        await expect(page.getByRole('status').filter({ hasText: 'Não há dados' })).toBeVisible();
        await page.screenshot({ path: info.outputPath('lista-vazia.png') });
      });
    }
  }
}

test('alterna tema e negrito pelo menu e conserva as preferências ao recarregar', { tag: ["@regression","@write","@admin","@visual"] }, async ({ page }) => {
  await abrirLista(page);
  const menu = page.getByRole('button', { name: /Abrir menu do usuário/ });
  const raiz = page.locator('html');
  const ativarEscuro = !await raiz.evaluate(el => el.classList.contains('theme-dark'));
  const conferirTema = () => ativarEscuro
    ? expect(raiz).toHaveClass(/\btheme-dark\b/)
    : expect(raiz).not.toHaveClass(/\btheme-dark\b/);
  await escolherTema(page, ativarEscuro ? 'dark' : 'light');
  await conferirTema();
  await menu.click();
  const negrito = page.getByRole('menuitem', { name: 'Texto em negrito', exact: true });
  await expect(negrito).toBeVisible();
  const ativarNegrito = await negrito.getAttribute('aria-pressed') !== 'true';
  const conferirNegrito = () => ativarNegrito
    ? expect(raiz).toHaveClass(/\btema-texto-negrito\b/)
    : expect(raiz).not.toHaveClass(/\btema-texto-negrito\b/);
  await negrito.click();
  await conferirNegrito();
  await abrirLista(page);
  await conferirTema();
  await conferirNegrito();
});
