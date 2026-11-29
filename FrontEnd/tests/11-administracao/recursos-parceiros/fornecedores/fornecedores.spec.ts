import { expect as expectPlaywright, test, type Page } from './../../../../playwright/fixtures/index';

const expect = expectPlaywright.configure({ timeout: 15_000 });
test.setTimeout(120_000);

async function abrirLista(page: Page): Promise<void> {
  await page.goto('/fornecedor/lista', { waitUntil: 'commit' });
  const titulo = page.locator('.supplier-page').getByRole('heading', { level: 1, name: /^Fornecedores/ });
  await expect(titulo).toBeVisible({ timeout: 60_000 });
}

test('mantém o realce da linha no tema ativo ao passar o mouse', { tag: ["@regression","@write","@admin","@visual"] }, async ({ page }) => {
  const nome = 'Fornecedor fictício do teste de tema';
  await page.route(/\/api\/v1\/fornecedores(?:\?|$)/, route => route.fulfill({
    json: { content: [{ id: 1, tipoPessoa: 'FISICA', nomeFantasia: nome, ativo: true }], totalElements: 1 },
  }));
  await abrirLista(page);
  const linha = page.getByRole('row').filter({ has: page.getByRole('button', { name: nome, exact: true }) });
  await expect(linha).toBeVisible();

  for (const [escuro, cor] of [[true, 'rgb(52, 58, 70)'], [false, 'rgb(248, 250, 252)']] as const) {
    await page.locator('html').evaluate((raiz, ativo) => raiz.classList.toggle('theme-dark', ativo), escuro);
    const corEmRepouso = await linha.evaluate(el => getComputedStyle(el).backgroundColor);
    await linha.hover();
    await expect(linha).toHaveCSS('background-color', cor);
    await page.mouse.move(0, 0);
    await expect(linha).toHaveCSS('background-color', corEmRepouso);
  }
});

test('abre o cadastro, formata CNPJ com letras e cancela sem gravar', { tag: ["@regression","@write","@admin","@smoke","@navigation","@business"] }, async ({ page }) => {
  await abrirLista(page);
  await page.getByRole('button', { name: /Novo fornecedor/ }).click();
  const painel = page.getByRole('dialog', { name: 'Painel de fornecedores' });
  await expect(painel).toBeVisible();
  await painel.getByRole('button', { name: /Pessoa jurídica/ }).click();
  const cnpj = painel.getByRole('textbox', { name: 'CNPJ' });
  await cnpj.fill('ab12cd34ef5601');
  await expect(cnpj).toHaveValue('AB.12C.D34/EF56-01');
  await painel.getByRole('button', { name: 'Fechar', exact: true }).click();
  await expect(painel).toBeHidden();
  await expect(page.getByRole('button', { name: /Novo fornecedor/ })).toBeFocused();
});

test('cancelar filtros descarta os valores digitados', { tag: ["@regression","@write","@admin","@business"] }, async ({ page }) => {
  await abrirLista(page);
  const abrir = page.getByRole('button', { name: /Filtrar/ }).first();
  await abrir.click();
  const painel = page.getByRole('dialog', { name: 'Painel de fornecedores' });
  const nome = painel.getByRole('textbox', { name: 'Nome', exact: true });
  await nome.fill('Filtro que será descartado');
  await painel.getByRole('button', { name: 'Cancelar', exact: true }).click();
  await abrir.click();
  await expect(nome).toHaveValue('');
});

test('aplica e limpa filtros, ordena a lista e mostra o estado vazio', { tag: ["@regression","@write","@admin","@smoke"] }, async ({ page }, info) => {
  await abrirLista(page);
  const lista = page.locator('.supplier-page');
  const abrir = lista.getByRole('button', { name: /Filtrar/ });
  const painel = page.getByRole('dialog', { name: 'Painel de fornecedores' });
  const nome = `Fornecedor inexistente QA ${Date.now()}`;
  const respostaLista = (validar: (p: URLSearchParams) => boolean) => page.waitForResponse(response => {
    const url = new URL(response.url());
    return url.pathname === '/api/v1/fornecedores' && validar(url.searchParams);
  });
  await abrir.click();
  await painel.getByRole('textbox', { name: 'Nome', exact: true }).fill(nome);
  const filtrada = respostaLista(params => params.get('nome') === nome);
  await painel.getByRole('button', { name: /Filtrar/ }).click();
  expect((await filtrada).ok()).toBe(true);
  await expect(lista.getByRole('status')).toHaveText('Não há dados');
  await page.screenshot({ path: info.outputPath('lista-vazia.png') });

  await abrir.click();
  const limpa = respostaLista(params => !params.has('nome'));
  await painel.getByRole('button', { name: /Resetar/ }).click();
  expect((await limpa).ok()).toBe(true);
  const ordenada = respostaLista(params => params.get('sort') === 'razaoSocial,asc');
  await lista.getByRole('combobox', { name: /Ordenar por/ }).selectOption('razaoSocial,asc');
  expect((await ordenada).ok()).toBe(true);
});

test('cadastra, edita, inativa, reativa e exclui um fornecedor fictício', { tag: ["@regression","@write","@admin","@crud"] }, async ({ page }, info) => {
  await abrirLista(page);
  const lista = page.locator('.supplier-page');
  const nome = `Fornecedor fictício QA ${Date.now()}`;
  const editado = `${nome} revisado`;
  await lista.getByRole('button', { name: 'Novo fornecedor' }).click();
  const painel = page.getByRole('dialog', { name: 'Painel de fornecedores' });
  const cadastrar = painel.getByRole('button', { name: 'Cadastrar fornecedor', exact: false });
  await expect(cadastrar).toBeDisabled();
  await painel.getByRole('textbox', { name: /Nome completo/ }).fill(nome);
  await painel.getByRole('combobox', { name: 'Estado', exact: true }).selectOption('CE');
  await painel.getByRole('textbox', { name: 'Cidade', exact: true }).fill('Fortaleza');
  await painel.getByRole('textbox', { name: 'Número', exact: true }).fill('S/N');
  await cadastrar.click();
  await expect(lista.getByRole('heading', { name: `Fornecedor - ${nome}`, exact: true })).toBeVisible();
  await expect(page.locator('.nt-toast-config').getByText('Fornecedor salvo', { exact: true })).toBeVisible();
  await lista.getByRole('textbox', { name: /Nome completo/ }).fill(editado);
  await lista.getByRole('button', { name: /Salvar/ }).click();
  await expect(lista.getByRole('heading', { name: `Fornecedor - ${editado}`, exact: true })).toBeVisible();

  await page.goto('/fornecedor/lista', { waitUntil: 'commit' });
  await expect(lista.getByRole('button', { name: editado, exact: true })).toBeVisible({ timeout: 60_000 });
  await lista.getByRole('button', { name: editado, exact: true }).click();
  await expect(lista.getByRole('textbox', { name: 'Número', exact: true })).toHaveValue('S/N');
  await page.screenshot({ path: info.outputPath('edicao.png') });
  const desativado = lista.getByRole('button', { name: 'Desativado', exact: true });
  await desativado.click();
  await page.getByRole('dialog', { name: 'Inativar fornecedor' }).getByRole('button', { name: 'Inativar fornecedor' }).click();
  await expect(desativado).toHaveAttribute('aria-pressed', 'true');
  const ativado = lista.getByRole('button', { name: 'Ativado', exact: true });
  await ativado.click();
  await expect(ativado).toHaveAttribute('aria-pressed', 'true');
  const excluir = lista.getByRole('button', { name: 'Excluir fornecedor', exact: true });
  await excluir.click();
  const confirmacao = page.getByRole('dialog', { name: 'Excluir fornecedor' });
  await expect(confirmacao).toBeVisible();
  await page.screenshot({ path: info.outputPath('confirmacao.png') });
  await confirmacao.getByRole('button', { name: 'Cancelar', exact: true }).click();
  await expect(lista.getByRole('heading', { name: `Fornecedor - ${editado}`, exact: true })).toBeVisible();
  await excluir.click();
  await confirmacao.getByRole('button', { name: 'Excluir fornecedor', exact: true }).click();
  await expect(page.locator('.nt-toast-config').getByText('Fornecedor excluído', { exact: true })).toBeVisible();
  await expect(lista.getByRole('heading', { name: /Fornecedores/ })).toBeVisible();
  await expect(lista.getByRole('button', { name: editado, exact: true })).toHaveCount(0);
});

test('avisa sobre CNPJ alfanumérico duplicado na frente do cadastro', { tag: ["@regression","@write","@admin","@business"] }, async ({ page }, info) => {
  await abrirLista(page);
  const base = 'QA' + Date.now().toString(36).toUpperCase().padStart(10, '0');
  function digito(valor: string): number {
    const soma = Array.from(valor).reduce((total, caractere, i) =>
      total + (caractere.charCodeAt(0) - 48) * ((valor.length - 1 - i) % 8 + 2), 0);
    return soma % 11 < 2 ? 0 : 11 - soma % 11;
  }
  const primeiro = base + digito(base);
  const cnpj = primeiro + digito(primeiro);
  const nome = `Pessoa jurídica fictícia ${base}`;
  const lista = page.locator('.supplier-page');
  const painel = page.getByRole('dialog', { name: 'Painel de fornecedores' });
  async function preencherCadastro(): Promise<void> {
    await lista.getByRole('button', { name: 'Novo fornecedor' }).click();
    await painel.getByRole('button', { name: 'Pessoa jurídica' }).click();
    await painel.getByRole('textbox', { name: 'CNPJ' }).fill(cnpj);
    await painel.getByRole('textbox', { name: /Razão social/ }).fill(nome);
  }
  await preencherCadastro();
  await page.screenshot({ path: info.outputPath('cadastro-pj.png') });
  await painel.getByRole('button', { name: /Cadastrar fornecedor/ }).click();
  await expect(lista.getByRole('heading', { name: `Fornecedor - ${nome}`, exact: true })).toBeVisible();
  await lista.getByRole('button', { name: '‹ Fornecedores', exact: true }).click();
  await preencherCadastro();
  await painel.getByRole('button', { name: /Cadastrar fornecedor/ }).click();

  const toast = page.locator('.nt-toast-config .p-toast-message-error').filter({ hasText: /CPF\/CNPJ|duplicado/i });
  await expect(toast).toBeVisible();
  await expect(painel).toBeVisible();
  await expect.poll(() => toast.evaluate(elemento => {
    const box = elemento.getBoundingClientRect();
    return elemento.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2));
  })).toBe(true);
  await page.screenshot({ path: info.outputPath('toast-acima-do-cadastro.png') });
  await painel.getByRole('button', { name: 'Cancelar', exact: true }).click();
  const linha = lista.getByRole('row').filter({ has: page.getByRole('button', { name: nome, exact: true }) });
  await linha.getByRole('button', { name: 'Excluir fornecedor', exact: true }).click();
  await page.getByRole('dialog', { name: 'Excluir fornecedor' })
    .getByRole('button', { name: 'Excluir fornecedor', exact: true }).click();
  await expect(lista.getByRole('heading', { name: /^Fornecedores/, level: 1 })).toBeVisible();
  await expect(lista.getByRole('button', { name: nome, exact: true })).toHaveCount(0);
});

for (const width of [320, 768, 1440]) {
  for (const theme of ['light', 'dark']) {
    for (const textoNegrito of [false, true]) {
      test(`lista e cadastro em ${width}px, tema ${theme}, negrito ${textoNegrito}`, { tag: ["@regression","@write","@admin","@smoke"] }, async ({ page }, info) => {
        await page.setViewportSize({ width, height: 900 });
        await page.addInitScript(({ theme, textoNegrito }) => {
          const key = 'ng-matero-settings';
          const preferencias = JSON.parse(localStorage.getItem(key) ?? '{}');
          localStorage.setItem(key, JSON.stringify({ ...preferencias, theme, textoNegrito }));
        }, { theme, textoNegrito });
        await abrirLista(page);
        const lista = page.locator('.supplier-page');
        await expect(lista).toBeVisible({ timeout: 60_000 });
        await expect(lista).toHaveCSS('background-color', theme === 'dark' ? 'rgb(31, 31, 31)' : 'rgb(248, 249, 251)');
        await expect(lista.getByRole('heading', { name: /Fornecedores/ })).toHaveCSS('font-weight', textoNegrito ? '750' : '600');
        await expect(lista.getByRole('navigation', { name: 'Navegação do fornecedor' })).toHaveCount(0);
        const novo = lista.getByRole('button', { name: /Novo fornecedor/ });
        await expect(novo).toHaveCSS('font-size', '14px');
        await expect(novo).toHaveCSS('height', '42px');
        await expect(lista.getByRole('region', { name: 'Tabela de fornecedores' })).toHaveAttribute('aria-busy', 'false');
        await page.screenshot({ path: info.outputPath('listagem.png') });
        await novo.click();
        const painel = page.getByRole('dialog', { name: 'Painel de fornecedores' });
        await expect(painel).toBeVisible();
        await expect(painel).toHaveCSS('background-color', theme === 'dark' ? 'rgb(38, 38, 38)' : 'rgb(255, 255, 255)');
        await expect(painel.getByRole('heading', { name: 'Cadastro de fornecedor' })).toHaveCSS('font-weight', textoNegrito ? '750' : '600');
        await expect(page.locator('.nt-fornecedor-painel').getByRole('dialog')).toBeVisible();
        const cancelar = await painel.getByRole('button', { name: 'Cancelar', exact: true }).boundingBox();
        expect(cancelar).not.toBeNull();
        expect(cancelar!.x).toBeGreaterThanOrEqual(0);
        expect(cancelar!.x + cancelar!.width).toBeLessThanOrEqual(width);
        await page.screenshot({ path: info.outputPath('cadastro.png') });
        await page.keyboard.press('Escape');
        await expect(painel).toBeHidden();
      });
    }
  }
}
