import { expect, test, type Page } from './../../../../playwright/fixtures/index';
import { randomUUID } from 'node:crypto';

const rota = '/produtos-servicos/recursos';
const area = () => `Área QA ${randomUUID().slice(0, 8)}`;

test.beforeEach(async ({ page, baseURL }) => {
  test.setTimeout(150_000);
  test.skip(!baseURL || !['127.0.0.1', 'localhost'].includes(new URL(baseURL).hostname)
    || !process.env.PLAYWRIGHT_CADASTROS_EMPRESA, 'Informe a empresa da homologação local.');
  await page.goto(rota, { waitUntil: 'commit' });
  await expect(page.getByRole('heading', { name: /^Áreas/ })).toBeVisible({ timeout: 45_000 });
  const empresa = await page.evaluate(() => {
    const escopo = JSON.parse(localStorage.getItem('tenantId') ?? 'null');
    return Number(escopo && typeof escopo === 'object' ? escopo.id ?? escopo.empresaId ?? escopo.tenantId : escopo);
  });
  expect(empresa).toBe(Number(process.env.PLAYWRIGHT_CADASTROS_EMPRESA));
});

async function criarArea(page: Page, nome: string) {
  await page.getByRole('button', { name: /Nova área/ }).click();
  const drawer = page.getByRole('dialog', { name: 'Criação da área' });
  await drawer.getByRole('textbox', { name: /^Descrição/ }).fill(nome);
  await drawer.getByRole('button', { name: /Adicionar subárea/ }).click();
  await drawer.getByRole('textbox', { name: 'Descrição da subárea' }).fill('Freios QA');
  await drawer.getByRole('button', { name: /Cadastrar/ }).click();
  await expect(drawer).toBeHidden({ timeout: 18_000 });
  const busca = page.getByRole('searchbox', { name: 'Pesquisar por descrição' });
  await busca.fill(nome);
  await busca.press('Enter');
  await expect(page.getByRole('button', { name: nome, exact: true })).toBeVisible();
}

test('cria e edita área e subárea, cancela a exclusão e exporta o filtro', { tag: ["@regression","@write","@admin","@crud","@business"] }, async ({ page }, info) => {
  const nome = area();
  await criarArea(page, nome);
  await page.screenshot({ path: info.outputPath('areas-listagem.png'), animations: 'disabled' });
  await page.getByRole('button', { name: nome, exact: true }).click();
  const drawer = page.getByRole('dialog', { name: 'Edição da área' });
  await expect(drawer.getByRole('textbox', { name: 'Descrição da subárea' })).toHaveValue('Freios QA');
  await drawer.getByRole('textbox', { name: 'Descrição da subárea' }).fill('Freios revisados QA');
  await page.screenshot({ path: info.outputPath('areas-subareas-edição.png'), animations: 'disabled' });
  await drawer.getByRole('button', { name: /Salvar/ }).click();
  await expect(drawer).toBeHidden();
  await page.getByRole('button', { name: `Excluir área ${nome}` }).click();
  const confirmacao = page.getByRole('dialog', { name: 'Excluir área' });
  await expect(confirmacao).toContainText(nome);
  await page.screenshot({ path: info.outputPath('areas-confirmação.png'), animations: 'disabled' });
  await confirmacao.getByRole('button', { name: 'Cancelar' }).click();
  const download = page.waitForEvent('download');
  await page.getByRole('main', { name: 'Gestão de recursos' }).getByRole('button', { name: /Relatórios/ }).click();
  expect((await download).suggestedFilename()).toBe('neritech-areas.csv');
  await page.reload();
  await page.getByRole('searchbox').fill(nome);
  await page.getByRole('searchbox').press('Enter');
  await page.getByRole('button', { name: nome, exact: true }).click();
  await expect(drawer.getByRole('textbox', { name: 'Descrição da subárea' })).toHaveValue('Freios revisados QA');
});

test('cadastra serviço com subárea e consulta o preço persistido', { tag: ["@regression","@write","@admin","@crud","@integration"] }, async ({ page }, info) => {
  const nomeArea = area();
  const nomeServico = `Revisão QA ${randomUUID().slice(0, 8)}`;
  await criarArea(page, nomeArea);
  await page.getByRole('button', { name: 'Serviços', exact: true }).click();
  await expect(page.getByRole('heading', { name: /^Serviços/ })).toBeVisible();
  await page.screenshot({ path: info.outputPath('servicos-listagem.png'), animations: 'disabled' });
  await page.getByRole('button', { name: /Novo serviço/ }).click();
  await page.getByRole('textbox', { name: /^Descrição/ }).fill(nomeServico);
  await page.getByRole('combobox', { name: /^Área/ }).selectOption({ label: nomeArea });
  await page.getByRole('combobox', { name: 'Subárea' }).selectOption({ label: 'Freios QA' });
  await page.getByRole('combobox', { name: /Unidade/ }).selectOption({ label: 'Horas' });
  await page.getByRole('spinbutton', { name: /^Tempo/ }).fill('1.50');
  await page.getByRole('spinbutton', { name: 'Preço', exact: true }).fill('150');
  await page.screenshot({ path: info.outputPath('servicos-cadastro.png'), animations: 'disabled' });
  await page.getByRole('button', { name: /Salvar/ }).click();
  await expect(page.getByRole('heading', { name: `Serviço - ${nomeServico}` })).toBeVisible();
  await page.getByRole('button', { name: 'Cancelar' }).click();
  await page.getByRole('searchbox').fill(nomeServico);
  await page.getByRole('searchbox').press('Enter');
  const linha = page.getByRole('row').filter({ hasText: nomeServico });
  await expect(linha).toContainText('Freios QA');
  await linha.getByRole('button', { name: /Visualizar/ }).click();
  await expect(page.getByRole('dialog', { name: 'Preços por empresa' })).toContainText(/150,00/);
});

test('inclui, edita e remove uma aplicação do serviço por modelo', { tag: ["@regression","@write","@admin","@crud"] }, async ({ page }, info) => {
  const montadora = process.env.PLAYWRIGHT_CADASTROS_MONTADORA;
  const modelo = process.env.PLAYWRIGHT_CADASTROS_MODELO;
  test.skip(!montadora || !modelo, 'Informe a montadora e o modelo da homologação.');
  const nomeArea = area();
  const nomeServico = `Aplicação QA ${randomUUID().slice(0, 8)}`;
  await criarArea(page, nomeArea);
  await page.getByRole('button', { name: 'Serviços', exact: true }).click();
  await page.getByRole('button', { name: /Novo serviço/ }).click();
  await page.getByRole('textbox', { name: /^Descrição/ }).fill(nomeServico);
  await page.getByRole('combobox', { name: /^Área/ }).selectOption({ label: nomeArea });
  await page.getByRole('combobox', { name: /Unidade/ }).selectOption({ label: 'Horas' });
  await page.getByRole('spinbutton', { name: /^Tempo/ }).fill('1');
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByRole('heading', { name: `Serviço - ${nomeServico}` })).toBeVisible();
  await page.getByRole('button', { name: 'Aplicações' }).click();
  const tabela = page.getByRole('table');
  const seletores = tabela.getByRole('combobox');
  await seletores.nth(0).selectOption({ label: montadora! });
  await seletores.nth(1).selectOption({ label: modelo! });
  await tabela.getByRole('spinbutton', { name: 'Tempo da nova aplicação' }).fill('1.50');
  await page.screenshot({ path: info.outputPath('aplicacoes-cadastro.png'), animations: 'disabled' });
  await tabela.getByTitle('Adicionar aplicação').click();
  const linha = tabela.getByRole('row').filter({ hasText: montadora! }).filter({ has: page.getByTitle('Salvar tempo') });
  const tempo = linha.getByRole('spinbutton', { name: 'Tempo do modelo' });
  await expect(tempo).toHaveValue(/1\.5/);
  await tempo.fill('2.25');
  await page.screenshot({ path: info.outputPath('aplicacoes-edicao.png'), animations: 'disabled' });
  const alteracao = page.waitForResponse(resp => resp.request().method() === 'PUT' && resp.url().includes('/aplicacoes/'));
  await linha.getByTitle('Salvar tempo').click();
  expect((await alteracao).ok()).toBe(true);
  await expect(tempo).toHaveValue('2.25');
  await linha.getByTitle('Remover aplicação').click();
  const confirmacao = page.getByRole('dialog', { name: 'Remover aplicação' });
  await expect(confirmacao).toContainText(modelo!);
  await page.screenshot({ path: info.outputPath('aplicacoes-confirmacao.png'), animations: 'disabled' });
  await confirmacao.getByRole('button', { name: 'Sim, remover' }).click();
  await expect(linha).toBeHidden();
});

test('cria, edita e exclui acessório com confirmação e valida negrito e largura móvel', { tag: ["@regression","@write","@admin","@crud","@forms","@business","@visual","@responsive"] }, async ({ page }, info) => {
  const nome = `Triângulo QA ${randomUUID().slice(0, 8)}`;
  await page.getByRole('button', { name: 'Acessórios', exact: true }).click();
  const titulo = page.getByRole('heading', { name: /^Acessórios/ });
  await expect(titulo).toBeVisible();
  const peso = await titulo.evaluate(el => Number(getComputedStyle(el).fontWeight));
  await page.screenshot({ path: info.outputPath('acessorios-peso-padrao.png'), animations: 'disabled' });
  await page.getByRole('button', { name: /Abrir menu do usuário/ }).click();
  await page.getByRole('menuitem', { name: 'Texto em negrito' }).click();
  await expect.poll(() => titulo.evaluate(el => Number(getComputedStyle(el).fontWeight))).toBeGreaterThan(peso);
  await page.screenshot({ path: info.outputPath('acessorios-negrito.png'), animations: 'disabled' });
  await page.setViewportSize({ width: 320, height: 850 });
  await page.getByRole('button', { name: /Novo acessório/ }).click();
  const cadastro = page.getByRole('dialog', { name: 'Novo acessório' });
  await expect(cadastro.getByRole('button', { name: 'Fechar' })).toBeInViewport();
  await cadastro.getByRole('textbox', { name: /^Descrição/ }).fill(nome);
  await cadastro.getByRole('checkbox', { name: /Incluir no checklist/ }).check();
  await page.screenshot({ path: info.outputPath('acessorios-320px.png'), animations: 'disabled' });
  await cadastro.getByRole('button', { name: /Cadastrar acessório/ }).click();
  await expect(cadastro).toBeHidden();
  await page.setViewportSize({ width: 1440, height: 850 });
  await page.getByRole('searchbox').fill(nome);
  await page.getByRole('searchbox').press('Enter');
  await page.getByRole('button', { name: nome, exact: true }).click();
  const edicao = page.getByRole('dialog', { name: 'Editar acessório' });
  await expect(edicao.getByRole('checkbox', { name: /Incluir no checklist/ })).toBeChecked();
  await edicao.getByRole('textbox', { name: /^Descrição/ }).fill(nome + ' atualizado');
  await page.keyboard.press('Escape');
  await expect(edicao).toBeHidden();
  await page.getByRole('button', { name: nome, exact: true }).click();
  await expect(edicao.getByRole('textbox', { name: /^Descrição/ })).toHaveValue(nome);
  await edicao.getByRole('textbox', { name: /^Descrição/ }).fill(nome + ' atualizado');
  await page.screenshot({ path: info.outputPath('acessorios-edicao.png'), animations: 'disabled' });
  await edicao.getByRole('button', { name: /Salvar/ }).click();
  await expect(edicao).toBeHidden();
  await page.getByRole('button', { name: `Excluir acessório ${nome} atualizado` }).click();
  await page.getByRole('dialog', { name: 'Excluir acessório' }).getByRole('button', { name: /Sim, excluir/ }).click();
  await expect(page.getByText('Nenhum acessório encontrado.')).toBeVisible();
});

test('confere as três abas com negrito, teclas, larguras e recuperação da listagem', { tag: ["@regression","@write","@admin","@smoke","@visual","@responsive","@resilience"] }, async ({ page }, info) => {
  const abas = page.getByRole('navigation', { name: 'Categorias de recursos' });
  const perfil = page.getByRole('button', { name: /Abrir menu do usuário/ });
  const negrito = () => page.getByRole('menuitem', { name: 'Texto em negrito' }).click();
  await perfil.click();
  await negrito();
  await page.reload();
  await expect(page.locator('html')).toHaveClass(/tema-texto-negrito/);
  for (const width of [320, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    for (const nome of ['Áreas', 'Serviços', 'Acessórios']) {
      await abas.getByRole('button', { name: nome, exact: true }).click();
      await expect(page.getByRole('heading', { name: new RegExp(`^${nome}`) })).toBeVisible();
      await expect(abas.getByRole('button', { name: nome, exact: true })).toHaveAttribute('aria-pressed', 'true');
      await expect(page.getByRole('region', { name: 'Tabela de cadastros' })).toBeVisible({ timeout: 15_000 });
      const cabecalho = page.getByRole('heading', { name: new RegExp(`^${nome}`) });
      await expect.poll(() => cabecalho.evaluate(el =>
        (el.parentElement?.getBoundingClientRect().right ?? 0) <= document.documentElement.clientWidth)).toBe(true);
      await page.screenshot({ path: info.outputPath(`${nome.toLowerCase()}-negrito-${width}.png`), animations: 'disabled' });
    }
  }
  await perfil.click();
  await negrito();
  await expect(page.locator('html')).not.toHaveClass(/tema-texto-negrito/);
  await page.getByRole('button', { name: /Novo acessório/ }).click();
  await expect(page.getByRole('dialog', { name: 'Novo acessório' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: /Novo acessório/ })).toBeFocused();
  await page.route('**/v1/recursos/acessorios/pagina?**', rota => rota.abort('internetdisconnected'), { times: 1 });
  const busca = page.getByRole('searchbox');
  await busca.fill(`Não existe ${randomUUID()}`);
  await busca.press('Enter');
  const aviso = page.getByRole('alert').filter({ hasText: /Sem conexão com o sistema/ });
  await expect(aviso.getByRole('button', { name: 'Tentar novamente' })).toBeVisible();
  await page.screenshot({ path: info.outputPath('acessorios-erro.png'), animations: 'disabled' });
  await aviso.getByRole('button', { name: 'Tentar novamente' }).click();
  await expect(page.getByText('Nenhum acessório encontrado.')).toBeVisible();
  await page.screenshot({ path: info.outputPath('acessorios-vazio.png'), animations: 'disabled' });
  const principal = page.getByRole('main', { name: 'Gestão de recursos' });
  await principal.getByRole('button', { name: /Filtrar/ }).click();
  const filtro = page.getByRole('dialog', { name: 'Filtro avançado', exact: true });
  await filtro.getByRole('checkbox', { name: 'Checklist' }).check();
  await filtro.getByRole('combobox', { name: 'Situação' }).selectOption('false');
  await page.screenshot({ path: info.outputPath('acessorios-filtro.png'), animations: 'disabled' });
  await filtro.getByRole('button', { name: /Resetar/ }).click();
  await expect(busca).toHaveValue('');
  const colunas = page.getByRole('dialog', { name: 'Colunas da tabela', exact: true });
  const abrirColunas = principal.getByRole('button', { name: /Colunas/ });
  await abrirColunas.click();
  await colunas.getByRole('button', { name: 'Mover Padrão para cima' }).press('Enter');
  await colunas.getByRole('button', { name: /Salvar/ }).click();
  await expect(principal.getByRole('columnheader').nth(1)).toHaveText('Padrão');
  await page.reload({ waitUntil: 'commit' });
  await abas.getByRole('button', { name: 'Acessórios', exact: true }).click();
  await expect(principal.getByRole('columnheader').nth(1)).toHaveText('Padrão');
  await abrirColunas.click();
  await colunas.getByRole('button', { name: 'Restaurar padrão' }).click();
  await colunas.getByRole('button', { name: /Salvar/ }).click();
  await expect(principal.getByRole('columnheader').nth(1)).toHaveText('Checklist');
});

test('consulta acessórios ativos e aplica a conferência no formulário de veículo', { tag: ["@regression","@write","@admin","@integration"] }, async ({ page }, info) => {
  const nome = `Macaco QA ${randomUUID().slice(0, 8)}`;
  await page.getByRole('button', { name: 'Acessórios', exact: true }).click();
  await page.getByRole('button', { name: /Novo acessório/ }).click();
  const cadastro = page.getByRole('dialog', { name: 'Novo acessório' });
  await cadastro.getByRole('textbox', { name: /^Descrição/ }).fill(nome);
  await cadastro.getByRole('checkbox', { name: /Incluir no checklist/ }).check();
  await cadastro.getByRole('group', { name: 'Padrão' }).getByRole('button', { name: 'Sim' }).click();
  await cadastro.getByRole('group', { name: 'Ativo' }).getByRole('button', { name: 'Sim' }).click();
  await cadastro.getByRole('button', { name: /Cadastrar acessório/ }).click();
  await expect(cadastro).toBeHidden();
  await page.goto('/veiculo/cadastro', { waitUntil: 'domcontentloaded' });
  const acessorios = page.getByRole('textbox', { name: 'Acessórios', exact: true });
  await page.getByRole('button', { name: 'Conferir acessórios' }).click();
  const conferencia = page.getByRole('group', { name: 'Conferência de acessórios' });
  await expect(conferencia.getByRole('checkbox', { name: nome })).toBeChecked();
  await acessorios.fill('Engate existente');
  await conferencia.getByRole('textbox', { name: 'Comentário de ' + nome }).fill('No porta-malas');
  await page.screenshot({ path: info.outputPath('veiculo-conferencia-acessorios.png'), animations: 'disabled' });
  await conferencia.getByRole('button', { name: 'Aplicar conferência' }).click();
  await expect(acessorios).toHaveValue(new RegExp(`^Engate existente.*${nome}.*No porta-malas`));
});

test('valida CSV, importa catálogo e altera o preço da área com confirmação', { tag: ["@regression","@write","@admin","@forms","@business","@integration"] }, async ({ page }, info) => {
  const nomeArea = area();
  const codigo = 'QA-' + randomUUID().slice(0, 8);
  const nome = `Importação QA ${codigo}`;
  await criarArea(page, nomeArea);
  await page.getByRole('button', { name: 'Serviços', exact: true }).click();
  await page.getByRole('button', { name: /Importar CSV/ }).click();
  const importacao = page.getByRole('dialog', { name: 'Importações' });
  const arquivo = (texto: string) => ({ name: 'servicos.csv', mimeType: 'text/csv', buffer: Buffer.from(texto) });
  await importacao.locator('input[type=file]').setInputFiles(arquivo('Descrição\nArquivo inválido'));
  await expect(importacao.getByRole('alert')).toContainText('Cabeçalhos necessários');
  await page.screenshot({ path: info.outputPath('servicos-csv-validacao.png'), animations: 'disabled' });
  await importacao.locator('input[type=file]').setInputFiles(arquivo(
    `Código do Serviço;Descrição;Área;Subárea;Unidade;Tempo\n${codigo};${nome};${nomeArea};Freios QA;Hr;1,5`));
  await importacao.getByRole('button', { name: /Validar arquivo/ }).click();
  await importacao.getByRole('button', { name: 'Conferir alterações' }).click();
  await expect(importacao).toContainText(nome);
  await importacao.locator('input[type=file]').setInputFiles(arquivo(
    `Código do Serviço;Preço;Custo fixo;Comissão\n${codigo};120,00;20,00;5,00`));
  await expect(importacao).toContainText('1 preço(s)');
  await page.screenshot({ path: info.outputPath('servicos-csv-revisao.png'), animations: 'disabled' });
  await importacao.getByRole('button', { name: 'Confirmar importação' }).click();
  await expect(importacao).toContainText('Importação concluída');
  await importacao.getByRole('button', { name: 'Concluir' }).click();
  const main = page.getByRole('main', { name: 'Gestão de recursos' });
  await main.getByRole('button', { name: /^\$.*Preços/ }).click();
  const lote = page.getByRole('dialog', { name: 'Alteração de preços', exact: true });
  await lote.getByRole('combobox', { name: 'Área' }).selectOption({ label: nomeArea });
  await lote.getByRole('button', { name: 'Substituir valor' }).click();
  await lote.locator('#valor-precos-lote').pressSequentially('150');
  await lote.getByRole('button', { name: 'Alterar preços', exact: true }).click();
  const confirmacao = page.getByRole('dialog', { name: 'Confirmar alteração de preços' });
  await expect(confirmacao).toBeVisible();
  await page.screenshot({ path: info.outputPath('servicos-precos-confirmacao.png'), animations: 'disabled' });
  await confirmacao.getByRole('button', { name: 'Sim, alterar preços' }).click();
  await expect(lote).toBeHidden();
  await main.getByRole('searchbox').fill(codigo);
  const filtro = main.getByRole('button', { name: /Filtrar/ });
  await filtro.click();
  const criterios = page.getByRole('dialog', { name: 'Filtro avançado', exact: true });
  await expect(criterios).toBeVisible();
  await page.screenshot({ path: info.outputPath('servicos-filtro.png'), animations: 'disabled' });
  await criterios.getByRole('button', { name: /Resetar/ }).click();
  await expect(main.getByRole('searchbox')).toHaveValue('');
  await main.getByRole('searchbox').fill(nome);
  await main.getByRole('searchbox').press('Enter');
  await main.getByRole('row').filter({ hasText: nome }).getByRole('button', { name: /Visualizar/ }).click();
  await expect(page.getByRole('dialog', { name: 'Preços por empresa' })).toContainText(/150,00/);
});

test('abre formulários e aplicações com teclado e negrito nas três larguras', { tag: ["@regression","@write","@admin","@smoke","@navigation","@visual","@responsive","@a11y"] }, async ({ page }, info) => {
  const nomeArea = area();
  const nomeServico = `Acessibilidade QA ${randomUUID().slice(0, 8)}`;
  await criarArea(page, nomeArea);
  const abas = page.getByRole('navigation', { name: 'Categorias de recursos' });
  await abas.getByRole('button', { name: 'Serviços' }).click();
  await page.getByRole('button', { name: /Novo serviço/ }).click();
  await page.getByRole('textbox', { name: /^Descrição/ }).fill(nomeServico);
  await page.getByRole('combobox', { name: /^Área/ }).selectOption({ label: nomeArea });
  await page.getByRole('combobox', { name: 'Subárea' }).selectOption({ label: 'Freios QA' });
  await page.getByRole('combobox', { name: 'Unidade' }).selectOption({ label: 'Horas' });
  await page.getByRole('spinbutton', { name: /^Tempo/ }).fill('1');
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByRole('heading', { name: `Serviço - ${nomeServico}` })).toBeVisible();
  await page.getByRole('button', { name: 'Cancelar' }).click();

  for (const largura of [320, 768, 1440]) {
    await page.setViewportSize({ width: largura, height: 900 });
    const negrito = largura !== 1440;
    const raiz = page.locator('html');
    const estavaEmNegrito = await raiz.evaluate(el => el.classList.contains('tema-texto-negrito'));
    if (estavaEmNegrito !== negrito) {
      await page.getByRole('button', { name: /Abrir menu do usuário/ }).click();
      await page.getByRole('menuitem', { name: 'Texto em negrito' }).click();
    }
    await expect.poll(() => raiz.evaluate(el => el.classList.contains('tema-texto-negrito'))).toBe(negrito);
    await abas.getByRole('button', { name: 'Áreas' }).click();
    const busca = page.getByRole('searchbox');
    await busca.fill(nomeArea);
    await busca.press('Enter');
    const abrirArea = page.getByRole('button', { name: nomeArea, exact: true });
    await abrirArea.focus();
    await page.keyboard.press('Enter');
    const drawer = page.getByRole('dialog', { name: 'Edição da área' });
    const subarea = drawer.getByRole('textbox', { name: 'Descrição da subárea' });
    await expect(subarea).toHaveValue('Freios QA');
    await subarea.focus();
    await page.keyboard.press('Tab');
    await expect(drawer.getByRole('button', { name: 'Ativa', exact: true })).toBeFocused();
    await page.screenshot({ path: info.outputPath(`subareas-drawer-${largura}.png`), animations: 'disabled' });
    await page.keyboard.press('Escape');
    await expect(abrirArea).toBeFocused();

    await abas.getByRole('button', { name: 'Serviços' }).click();
    await busca.fill(nomeServico);
    await busca.press('Enter');
    const abrirServico = page.getByRole('button', { name: nomeServico, exact: true });
    await abrirServico.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('combobox', { name: 'Subárea' })).toBeVisible();
    await page.screenshot({ path: info.outputPath(`servicos-detalhe-${largura}.png`), animations: 'disabled' });
    const aplicacoes = page.getByRole('button', { name: 'Aplicações' });
    await aplicacoes.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('spinbutton', { name: 'Tempo da nova aplicação' })).toBeVisible();
    await page.screenshot({ path: info.outputPath(`aplicacoes-detalhe-${largura}.png`), animations: 'disabled' });
    await page.getByRole('button', { name: 'Voltar aos serviços' }).click();
  }
});
