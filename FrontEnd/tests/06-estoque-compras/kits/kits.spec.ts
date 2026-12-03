import { expect, test, type Page } from '../../../playwright/fixtures/index';
import AxeBuilder from '@axe-core/playwright';

const kit = (id: number, descricao: string) => ({
  id,
  descricao,
  acrescimoPercentual: 0,
  ativo: true,
  itens: [],
});

function paginaKits(page: number) {
  const content = page === 0
    ? Array.from({ length: 10 }, (_, index) => kit(index + 1, `Kit QA ${String(index).padStart(2, '0')}`))
    : [kit(11, 'Kit QA 10')];
  return {
    content,
    pageable: { pageNumber: page, pageSize: 10 },
    totalElements: 11,
    totalPages: 2,
    number: page,
    size: 10,
    numberOfElements: content.length,
    first: page === 0,
    last: page === 1,
    empty: false,
  };
}

async function interceptarListagemVazia(page: Page): Promise<void> {
  await page.route('**/api/v1/kits**', route => route.fulfill({
    status: 200,
    contentType: 'application/json',
    json: { content: [], totalElements: 0, totalPages: 0, number: 0, size: 10, numberOfElements: 0, empty: true },
  }));
}

async function sessaoTenant(page: Page) {
  const sessao = await page.evaluate(() => {
    const token = JSON.parse(localStorage.getItem('ng-matero-token') ?? 'null');
    const empresa = JSON.parse(localStorage.getItem('tenantId') ?? 'null');
    const tenantId = typeof empresa === 'object' ? empresa?.id ?? empresa?.empresaId ?? empresa?.tenantId : empresa;
    return { accessToken: token?.access_token ?? token?.token, tenantId: Number(tenantId) };
  });
  expect(sessao.accessToken).toBeTruthy();
  expect(sessao.tenantId).toBeGreaterThan(0);
  return {
    tenantId: sessao.tenantId,
    headers: { Authorization: `Bearer ${sessao.accessToken}`, 'X-Tenant-Id': String(sessao.tenantId) },
  };
}

test('a tela Kits consulta a API DEV com paginação e tenant reais', {
  tag: ['@regression', '@estoque', '@kits', '@authentication'],
}, async ({ page }) => {
  const resposta = page.waitForResponse(response => response.request().method() === 'GET'
    && new URL(response.url()).pathname.endsWith('/api/v1/kits'));
  await page.goto('/kits');
  const api = await resposta;
  expect(api.status()).toBe(200);
  const url = new URL(api.url());
  expect(url.searchParams.get('page')).toBe('0');
  expect(url.searchParams.get('size')).toBe('10');
  expect(Number(url.searchParams.get('empresaId'))).toBeGreaterThan(0);
  const envelope = await api.json();
  const resultado = envelope.data ?? envelope;
  expect(Array.isArray(resultado.content)).toBe(true);
  await expect(page.getByRole('heading', { level: 1, name: 'Kits' })).toBeVisible();
  await expect(page.locator('.kits-pagina [role="alert"]')).toHaveCount(0);
});

test('a listagem comunica carregamento e erro e recupera para o estado vazio', {
  tag: ['@regression', '@estoque', '@kits'],
}, async ({ page }) => {
  let liberarFalha!: () => void;
  const falhaLiberada = new Promise<void>(resolve => { liberarFalha = resolve; });
  let tentativas = 0;
  await page.route('**/api/v1/kits**', async route => {
    tentativas += 1;
    if (tentativas === 1) {
      await falhaLiberada;
      await route.fulfill({ status: 503, contentType: 'application/json', json: { message: 'Kits indisponível' } });
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      json: { content: [], totalElements: 0, totalPages: 0, number: 0, size: 10, numberOfElements: 0, empty: true },
    });
  });

  await page.goto('/kits');
  await expect(page.getByText('Carregando kits…')).toBeVisible();
  liberarFalha();
  const listagem = page.locator('.kits-cartao');
  await expect(listagem.getByRole('alert')).toContainText('Kits indisponível');
  await page.getByRole('button', { name: 'Tentar novamente' }).click();
  await expect(page.getByText('Não há dados')).toBeVisible();
  await expect(listagem.getByRole('alert')).toHaveCount(0);
  expect(tentativas).toBe(2);
});

test('a listagem percorre páginas sem repetir kits e reinicia a página ao pesquisar', {
  tag: ['@regression', '@estoque', '@kits', '@pagination'],
}, async ({ page }) => {
  const chamadas: URL[] = [];
  await page.route('**/api/v1/kits**', async route => {
    const url = new URL(route.request().url());
    chamadas.push(url);
    await route.fulfill({ status: 200, contentType: 'application/json', json: paginaKits(Number(url.searchParams.get('page') ?? 0)) });
  });

  await page.goto('/kits');
  const resumo = page.getByLabel('Paginação dos kits');
  await expect(resumo).toContainText('Mostrando 1 a 10 de 11 kits');
  const primeiraPagina = await page.locator('.kits-tabela-rolagem .kit-editar').allTextContents();
  expect(primeiraPagina.map(nome => nome.trim())).toEqual(Array.from({ length: 10 }, (_, index) => `Kit QA ${String(index).padStart(2, '0')}`));

  const segundaResposta = page.waitForResponse(response => response.request().method() === 'GET'
    && new URL(response.url()).pathname.endsWith('/api/v1/kits')
    && new URL(response.url()).searchParams.get('page') === '1');
  await page.getByRole('button', { name: 'Próxima' }).click();
  expect((await segundaResposta).status()).toBe(200);
  await expect(resumo).toContainText('Mostrando 11 a 11 de 11 kits');
  const segundaPagina = await page.locator('.kits-tabela-rolagem .kit-editar').allTextContents();
  expect(segundaPagina.map(nome => nome.trim())).toEqual(['Kit QA 10']);
  expect(segundaPagina.some(nome => primeiraPagina.includes(nome))).toBe(false);

  const busca = page.getByRole('searchbox', { name: 'Pesquisar kits' });
  const respostaBusca = page.waitForResponse(response => response.request().method() === 'GET'
    && new URL(response.url()).pathname.endsWith('/api/v1/kits')
    && new URL(response.url()).searchParams.get('busca') === 'Kit QA'
    && new URL(response.url()).searchParams.get('page') === '0');
  await busca.fill('Kit QA');
  expect((await respostaBusca).status()).toBe(200);
  await expect(resumo).toContainText('Mostrando 1 a 10 de 11 kits');
  expect(chamadas.some(url => url.searchParams.get('page') === '1')).toBe(true);
});

test('cria, edita, persiste e exclui um kit pela interface autenticada DEV', {
  tag: ['@regression', '@estoque', '@kits', '@write'],
}, async ({ page, request, apiURL }) => {
  await page.goto('/kits');
  const { headers, tenantId } = await sessaoTenant(page);
  const prefixo = `QAKIT${Date.now()}`;
  const nomePeca = `${prefixo} peça`;
  const descricao = `${prefixo} kit`;
  const descricaoEditada = `${prefixo} kit editado`;
  let produtoId: number | undefined;
  let kitId: number | undefined;

  try {
    const criacaoProduto = await request.post(`${apiURL}/v1/produtos`, {
      headers,
      data: {
        empresaId: tenantId,
        codigoInterno: prefixo,
        nome: nomePeca,
        marca: 'QA Kits',
        tipoProduto: 'PECA',
        precoCusto: 1,
        precoVenda: 1,
        quantidadeEstoque: 0,
      },
    });
    expect(criacaoProduto.status()).toBe(201);
    const produtoEnvelope = await criacaoProduto.json();
    produtoId = Number((produtoEnvelope.data ?? produtoEnvelope).id);
    expect(produtoId).toBeGreaterThan(0);

    await page.getByRole('button', { name: 'Novo kit' }).click();
    const formulario = page.getByRole('dialog', { name: 'Criação do kit' });
    await formulario.locator('input[placeholder="Informe a descrição do kit"]').fill(descricao);
    const acrescimoKit = formulario.getByRole('spinbutton', { name: 'Acréscimo ou decréscimo percentual' });
    await acrescimoKit.fill('101');
    let chamadasDeCriacao = 0;
    page.on('request', req => {
      if (req.method() === 'POST' && new URL(req.url()).pathname.endsWith('/api/v1/kits')) chamadasDeCriacao += 1;
    });
    await formulario.locator('.botao-salvar').click();
    await expect(formulario.getByRole('alert')).toContainText('entre -100 e 100%');
    expect(chamadasDeCriacao).toBe(0);
    await acrescimoKit.fill('-100');
    await formulario.locator('input[placeholder="Informe a descrição do kit"]').fill('x');
    await formulario.locator('.botao-salvar').click();
    await expect(formulario.getByRole('alert')).toContainText('pelo menos 2 caracteres');
    await formulario.locator('input[placeholder="Informe a descrição do kit"]').fill(descricao);
    await formulario.locator('.botao-salvar').click();
    await expect(formulario.getByRole('alert')).toContainText('Adicione pelo menos uma peça ou serviço');
    expect(chamadasDeCriacao).toBe(0);

    await formulario.getByRole('button', { name: 'Adicionar item' }).click();
    await formulario.getByRole('button', { name: 'Adicionar peças' }).click();
    const selecao = page.getByRole('dialog', { name: /Seleção de peças/ });
    const busca = selecao.locator('input[placeholder="Pesquisar peças"]');
    await busca.fill(prefixo);
    await busca.press('Enter');
    const peca = selecao.getByRole('checkbox', { name: `Selecionar ${nomePeca}` });
    await expect(peca).toBeVisible();
    await peca.check();
    await selecao.getByRole('button', { name: 'Incluir peças' }).click();
    const quantidade = formulario.locator('input[aria-label="Quantidade"]');
    const acrescimoItem = formulario.locator('input[aria-label="Acréscimo do item"]');
    await quantidade.fill('0');
    await acrescimoItem.fill('101');
    await formulario.locator('.botao-salvar').click();
    await expect(formulario.getByRole('alert')).toContainText('maior que zero');
    expect(chamadasDeCriacao).toBe(0);
    await quantidade.fill('0.001');
    await formulario.locator('.botao-salvar').click();
    await expect(formulario.getByRole('alert')).toContainText('entre -100 e 100%');
    expect(chamadasDeCriacao).toBe(0);
    await acrescimoItem.fill('100');

    const respostaCriacao = page.waitForResponse(response => response.request().method() === 'POST'
      && new URL(response.url()).pathname.endsWith('/api/v1/kits'));
    await formulario.locator('.botao-salvar').click();
    const resposta = await respostaCriacao;
    expect(resposta.status()).toBe(201);
    const kitEnvelope = await resposta.json();
    kitId = Number((kitEnvelope.data ?? kitEnvelope).id);
    expect(kitId).toBeGreaterThan(0);
    await expect(page.getByRole('button', { name: `Editar kit ${descricao}` })).toBeVisible();

    const leitura = await request.get(`${apiURL}/v1/kits/${kitId}`, { headers });
    expect(leitura.status()).toBe(200);
    const persistidoEnvelope = await leitura.json();
    const persistido = persistidoEnvelope.data ?? persistidoEnvelope;
    expect(persistido.descricao).toBe(descricao);
    expect(persistido.ativo).toBe(true);
    expect(Number(persistido.acrescimoPercentual)).toBe(-100);
    expect(persistido.itens).toHaveLength(1);
    expect(Number(persistido.itens[0].quantidade)).toBe(0.001);
    expect(Number(persistido.itens[0].acrescimoPercentual)).toBe(100);

    await page.locator('.kits-cartao .acoes > button').click();
    await expect(page.locator('.rk-page')).toBeVisible();
    const respostaRelatorio = page.waitForResponse(response => response.request().method() === 'GET'
      && new URL(response.url()).pathname.endsWith('/api/v1/relatorios/kits'));
    await page.locator('.rk-page button.rk-preview').click();
    expect((await respostaRelatorio).status()).toBe(200);
    await expect(page.locator('.rk-result')).toContainText(descricao);
    const respostaPdf = page.waitForResponse(response => response.request().method() === 'GET'
      && new URL(response.url()).pathname.endsWith('/api/v1/relatorios/kits/pdf'));
    const pdfBaixado = page.waitForEvent('download');
    await page.locator('.rk-page button.rk-pdf').click();
    const [pdfResponse, download] = await Promise.all([respostaPdf, pdfBaixado]);
    expect(pdfResponse.status()).toBe(200);
    expect(pdfResponse.headers()['content-type']).toContain('application/pdf');
    expect(download.suggestedFilename()).toBe('kits.pdf');
    await page.goto('/kits');
    await expect(page.getByRole('button', { name: `Editar kit ${descricao}` })).toBeVisible();

    await page.getByRole('button', { name: `Editar kit ${descricao}` }).click();
    const edicao = page.getByRole('dialog', { name: 'Edição do kit' });
    await expect(edicao).toBeVisible();
    await edicao.locator('input[placeholder="Informe a descrição do kit"]').fill(descricaoEditada);
    const respostaEdicao = page.waitForResponse(response => response.request().method() === 'PUT'
      && new URL(response.url()).pathname.endsWith(`/api/v1/kits/${kitId}`));
    await edicao.locator('.botao-salvar').click();
    expect((await respostaEdicao).status()).toBe(200);
    await expect(page.getByRole('button', { name: `Editar kit ${descricaoEditada}` })).toBeVisible();

    const chamadasDeExclusao: string[] = [];
    page.on('request', req => {
      if (req.method() === 'DELETE' && new URL(req.url()).pathname.endsWith(`/api/v1/kits/${kitId}`)) chamadasDeExclusao.push(req.url());
    });
    await page.getByRole('button', { name: `Excluir kit ${descricaoEditada}` }).click();
    let confirmacao = page.getByRole('dialog', { name: 'Excluir kit' });
    await confirmacao.getByRole('button', { name: 'Cancelar' }).click();
    await expect(confirmacao).toBeHidden();
    expect(chamadasDeExclusao).toHaveLength(0);

    await page.getByRole('button', { name: `Excluir kit ${descricaoEditada}` }).click();
    confirmacao = page.getByRole('dialog', { name: 'Excluir kit' });
    const respostaExclusao = page.waitForResponse(response => response.request().method() === 'DELETE'
      && new URL(response.url()).pathname.endsWith(`/api/v1/kits/${kitId}`));
    await confirmacao.getByRole('button', { name: 'Excluir kit', exact: true }).click();
    expect((await respostaExclusao).status()).toBe(204);
    kitId = undefined;
    await expect(page.getByRole('button', { name: `Editar kit ${descricaoEditada}` })).toHaveCount(0);
    expect(chamadasDeExclusao).toHaveLength(1);
  } finally {
    if (kitId) expect((await request.delete(`${apiURL}/v1/kits/${kitId}`, { headers })).status()).toBe(204);
    if (produtoId) expect((await request.delete(`${apiURL}/v1/produtos/${produtoId}`, { headers })).status()).toBe(204);
  }
});

test('o catálogo separa carregamento, falha, repetição e vazio sem seleção', {
  tag: ['@regression', '@estoque', '@kits'],
}, async ({ page }) => {
  await interceptarListagemVazia(page);
  let tentativas = 0;
  await page.route('**/api/v1/produtos**', async route => {
    tentativas += 1;
    if (tentativas === 1) {
      await route.fulfill({ status: 503, contentType: 'application/json', json: { message: 'indisponível' } });
      return;
    }
    await route.fulfill({ status: 200, contentType: 'application/json', json: { content: [], totalElements: 0, totalPages: 0 } });
  });

  await page.goto('/kits');
  await page.getByRole('button', { name: 'Novo kit' }).click();
  await page.getByRole('button', { name: 'Adicionar item' }).click();
  await page.getByRole('button', { name: 'Adicionar peças' }).click();
  const selecao = page.getByRole('dialog', { name: /Seleção de peças/ });
  await expect(selecao.getByRole('alert')).toContainText('indisponível');
  await expect(selecao.locator('.sem-catalogo')).toHaveCount(0);
  const incluir = selecao.getByRole('button', { name: 'Incluir peças' });
  await expect(incluir).toBeDisabled();

  await selecao.getByRole('button', { name: 'Tentar novamente' }).click();
  await expect(selecao.locator('.sem-catalogo')).toContainText('Nenhum item encontrado');
  await expect(incluir).toBeDisabled();
  expect(tentativas).toBe(2);
});

test('seleciona serviços por código e impede duplicação do mesmo serviço no kit', {
  tag: ['@regression', '@estoque', '@kits'],
}, async ({ page }, testInfo) => {
  await interceptarListagemVazia(page);
  const nomeServico = 'Serviço de alinhamento QA';
  const nomeServico2 = 'Serviço de balanceamento QA';
  const codigoServico = 'SVC-KIT-QA-01';
  await page.route('**/api/v1/servicos**', route => route.fulfill({
    status: 200,
    contentType: 'application/json',
    json: {
      content: [
        { id: 901, nome: nomeServico, codigo: codigoServico, ativo: true },
        { id: 902, nome: nomeServico2, codigo: 'SVC-KIT-QA-02', ativo: true },
      ],
      totalElements: 2,
      totalPages: 1,
      number: 0,
      size: 500,
      numberOfElements: 2,
    },
  }));
  let chamadasDeCriacao = 0;
  page.on('request', req => {
    if (req.method() === 'POST' && new URL(req.url()).pathname.endsWith('/api/v1/kits')) chamadasDeCriacao += 1;
  });

  await page.goto('/kits');
  await page.getByRole('button', { name: 'Novo kit' }).click();
  const formulario = page.getByRole('dialog', { name: 'Criação do kit' });
  await formulario.getByRole('button', { name: 'Adicionar item' }).click();
  await formulario.getByRole('button', { name: 'Adicionar serviços' }).click();
  let selecao = page.getByRole('dialog', { name: /Seleção de serviços/ });
  await selecao.getByRole('button', { name: 'Filtrar' }).click();
  await selecao.locator('input[placeholder="Informe um código"]').fill(codigoServico);
  let servico = selecao.getByRole('checkbox', { name: `Selecionar ${nomeServico}` });
  await expect(servico).toBeVisible();
  const auditoriaSelecao = await new AxeBuilder({ page })
    .include('.drawer-selecao')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  await testInfo.attach('auditoria-axe-selecao-kits.json', {
    contentType: 'application/json',
    body: Buffer.from(JSON.stringify({
      violacoes: auditoriaSelecao.violations.map(({ id, impact, nodes }) => ({
        id,
        impact,
        nodes: nodes.map(({ target, html, failureSummary }) => ({ target, html, failureSummary })),
      })),
    }, null, 2)),
  });
  expect(auditoriaSelecao.violations.map(({ id, impact, nodes }) => ({ id, impact, count: nodes.length }))).toEqual([]);
  for (const width of [320, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    const bounds = await selecao.evaluate(element => {
      const { left, right, width: drawerWidth } = element.getBoundingClientRect();
      return { left, right, drawerWidth };
    });
    expect(bounds.left).toBeGreaterThanOrEqual(0);
    expect(bounds.right).toBeLessThanOrEqual(width);
    expect(bounds.drawerWidth).toBeLessThanOrEqual(width);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
  await servico.check();
  await selecao.getByRole('button', { name: 'Incluir serviços' }).click();
  await expect(formulario.locator('.itens-caixa tbody tr')).toHaveCount(1);
  await expect(formulario.locator('.itens-caixa tbody tr')).toContainText(nomeServico);
  await expect(formulario.getByRole('spinbutton', { name: 'Tempo do serviço' })).toHaveValue('1');

  await formulario.getByRole('button', { name: 'Adicionar item' }).click();
  await formulario.getByRole('button', { name: 'Adicionar serviços' }).click();
  selecao = page.getByRole('dialog', { name: /Seleção de serviços/ });
  const selecionarTodos = selecao.getByRole('checkbox', { name: 'Selecionar todos' });
  await expect(selecao.getByRole('checkbox', { name: `Selecionar ${nomeServico2}` })).toBeVisible();
  await selecionarTodos.check();
  await expect(selecao.getByRole('checkbox', { name: `Selecionar ${nomeServico}` })).toBeChecked();
  await expect(selecao.getByRole('checkbox', { name: `Selecionar ${nomeServico2}` })).toBeChecked();
  await selecao.getByRole('button', { name: 'Incluir serviços' }).click();
  await expect(formulario.locator('.itens-caixa tbody tr')).toHaveCount(2);
  const linhaSegundoServico = formulario.locator('.itens-caixa tbody tr').filter({ hasText: nomeServico2 });
  await expect(linhaSegundoServico).toBeVisible();
  await linhaSegundoServico.getByRole('button', { name: `Remover ${nomeServico2}` }).click();
  await expect(formulario.locator('.itens-caixa tbody tr')).toHaveCount(1);
  const detalhe = formulario.getByRole('button', { name: `Exibir detalhes de ${nomeServico}` });
  await detalhe.click();
  await expect(formulario.locator('.detalhe-linha')).toContainText(nomeServico);
  await formulario.getByRole('button', { name: `Ocultar detalhes de ${nomeServico}` }).click();
  await expect(formulario.locator('.detalhe-linha')).toHaveCount(0);
  expect(chamadasDeCriacao).toBe(0);
  await formulario.getByRole('button', { name: 'Cancelar' }).click();
});

test('a descrição permanece obrigatória e a listagem atende WCAG 2.1 A/AA nas larguras alvo', {
  tag: ['@regression', '@estoque', '@kits', '@accessibility', '@visual'],
}, async ({ page }, testInfo) => {
  await interceptarListagemVazia(page);
  await page.goto('/kits');
  await page.getByRole('button', { name: 'Colunas' }).click();
  await expect(page.getByRole('checkbox', { name: /Descrição/ })).toBeDisabled();
  await expect(page.locator('.kits-tabela-rolagem thead')).toContainText('Descrição');

  const auditoria = await new AxeBuilder({ page })
    .include('.kits-pagina')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  await testInfo.attach('auditoria-axe-kits.json', {
    contentType: 'application/json',
    body: Buffer.from(JSON.stringify({
      violacoes: auditoria.violations.map(({ id, impact, nodes }) => ({
        id,
        impact,
        nodes: nodes.map(({ target, html, failureSummary }) => ({ target, html, failureSummary })),
      })),
    }, null, 2)),
  });
  expect(auditoria.violations.map(({ id, impact, nodes }) => ({ id, impact, count: nodes.length }))).toEqual([]);

  await page.getByRole('button', { name: 'Colunas' }).click();
  await page.getByRole('button', { name: 'Novo kit' }).click();
  const drawer = page.getByRole('dialog', { name: 'Criação do kit' });
  const auditoriaDrawer = await new AxeBuilder({ page })
    .include('.kit-drawer')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  await testInfo.attach('auditoria-axe-drawer-kits.json', {
    contentType: 'application/json',
    body: Buffer.from(JSON.stringify({
      violacoes: auditoriaDrawer.violations.map(({ id, impact, nodes }) => ({
        id,
        impact,
        nodes: nodes.map(({ target, html, failureSummary }) => ({ target, html, failureSummary })),
      })),
    }, null, 2)),
  });
  expect(auditoriaDrawer.violations.map(({ id, impact, nodes }) => ({ id, impact, count: nodes.length }))).toEqual([]);

  for (const width of [320, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(page.getByRole('heading', { level: 1, name: 'Kits' })).toBeVisible();
    await expect(page.locator('.kits-cartao .acoes > button')).toBeVisible();
    await expect(drawer).toBeVisible();
    const retanguloDrawer = await drawer.evaluate(element => {
      const { left, right, width: largura } = element.getBoundingClientRect();
      return { left, right, largura };
    });
    expect(retanguloDrawer.left).toBeGreaterThanOrEqual(0);
    expect(retanguloDrawer.right).toBeLessThanOrEqual(width);
    expect(retanguloDrawer.largura).toBeLessThanOrEqual(width);
    const larguraDocumento = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(larguraDocumento, `sem rolagem horizontal da página em ${width}px`).toBeLessThanOrEqual(width);
  }
});
