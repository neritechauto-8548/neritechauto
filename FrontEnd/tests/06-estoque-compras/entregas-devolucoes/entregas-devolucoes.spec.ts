import { test, expect } from '../../../playwright/fixtures/index';
import AxeBuilder from '@axe-core/playwright';

const rota = '/produtos-servicos/entregas-devolucoes';

test('abre a listagem autenticada e preserva uso em telas móveis e desktop', {
  tag: ['@regression', '@readonly', '@estoque', '@smoke', '@navigation', '@responsive', '@a11y'],
}, async ({ page }, info) => {
  const listagem = page.waitForResponse(response =>
    response.request().method() === 'GET' && new URL(response.url()).pathname.endsWith('/api/v1/entregas-materiais'),
  );
  await page.goto(rota);
  expect((await listagem).status()).toBe(200);
  await expect(page.getByRole('heading', { level: 1, name: 'Entrega & Devolução de materiais' })).toBeVisible();
  await expect(page.getByRole('button', { name: /entrega/i })).toBeVisible();
  await expect(page.getByRole('button', { name: /devolução/i })).toBeVisible();

  for (const width of [320, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(page.getByRole('heading', { level: 1, name: 'Entrega & Devolução de materiais' })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), `overflow em ${width}px`).toBeLessThanOrEqual(2);
    if (width === 320 || width === 1440) await page.screenshot({ path: info.outputPath(`lista-${width}.png`) });
  }

  const auditoria = await new AxeBuilder({ page }).include('.delivery-page')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(auditoria.violations.map(violacao => ({
    regra: violacao.id,
    alvos: violacao.nodes.map(node => ({
      target: node.target,
      resumo: node.failureSummary,
      html: node.html,
    })),
  })), JSON.stringify(auditoria.violations, null, 2)).toEqual([]);

  const colunas = page.getByRole('button', { name: /colunas/i });
  await colunas.focus();
  await page.keyboard.press('Enter');
  const itens = page.getByLabel('Itens', { exact: true });
  await expect(itens).toBeVisible();
  const exibiaItens = await itens.isChecked();
  await itens.focus();
  await page.keyboard.press('Space');
  expect(await itens.isChecked()).toBe(!exibiaItens);
  await expect(page.getByRole('columnheader', { name: 'ITENS' })).toHaveCount(exibiaItens ? 0 : 1);
  await itens.focus();
  await page.keyboard.press('Space');
  await expect(page.getByRole('columnheader', { name: 'ITENS' })).toHaveCount(exibiaItens ? 1 : 0);

  const devolucao = page.getByRole('button', { name: /devolução/i });
  await devolucao.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { level: 1, name: 'Devolução de materiais' })).toBeVisible();
  for (const width of [320, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), `overflow na devolução em ${width}px`).toBeLessThanOrEqual(2);
    await expect(page.getByRole('button', { name: 'Devolver materiais' })).toBeVisible();
  }
  const acessibilidadeDevolucao = await new AxeBuilder({ page }).include('.delivery-page')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(acessibilidadeDevolucao.violations.map(violacao => ({ regra: violacao.id, alvos: violacao.nodes.map(node => node.target) })),
    JSON.stringify(acessibilidadeDevolucao.violations, null, 2)).toEqual([]);
});

test('pesquisa, configuração de colunas e início da devolução usam a API real', {
  tag: ['@regression', '@write', '@estoque', '@business', '@integration'],
}, async ({ page }) => {
  await page.goto(rota);
  await expect(page.getByRole('heading', { level: 1, name: 'Entrega & Devolução de materiais' })).toBeVisible();

  await page.getByRole('button', { name: /colunas/i }).click();
  await page.getByLabel('Itens', { exact: true }).check();
  await expect(page.getByRole('columnheader', { name: 'ITENS' })).toBeVisible();
  await page.getByLabel('Itens', { exact: true }).uncheck();

  const busca = page.getByLabel('Buscar entregas e devoluções');
  const respostaBusca = page.waitForResponse(response =>
    response.request().method() === 'GET' && new URL(response.url()).pathname.endsWith('/api/v1/entregas-materiais')
      && new URL(response.url()).searchParams.get('busca') === 'PW-ENTREGA-INEXISTENTE',
  );
  await busca.fill('PW-ENTREGA-INEXISTENTE');
  expect((await respostaBusca).status()).toBe(200);
  await expect(page.getByText('Não há dados')).toBeVisible();

  await page.getByRole('button', { name: /devolução/i }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Devolução de materiais' })).toBeVisible();
  await expect(page.getByText('Não há materiais com saldo pendente nesta categoria.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Devolver materiais' })).toBeDisabled();
});

test('filtra devoluções pendentes por tipo e pesquisa parcial', {
  tag: ['@regression', '@estoque', '@business', '@responsive'],
}, async ({ page }) => {
  const itens = [
    { itemOrigemId: 88221, entregaId: 88220, produtoId: 88222, tipoProduto: 'PECA', numeroOs: 'PW-OS-RETORNO', descricao: 'Pastilha visual QA', codigoInterno: 'PW-RET-01', cliente: 'Cliente QA visual', quantidadeEntregue: 4, quantidadePendente: 2, valorUnitario: 35 },
    { itemOrigemId: 88231, entregaId: 88230, produtoId: 88232, tipoProduto: 'INSUMO', numeroOs: 'PW-OS-RETORNO', descricao: 'Fluido visual QA', codigoInterno: 'PW-RET-02', cliente: 'Cliente QA visual', quantidadeEntregue: 3, quantidadePendente: 1, valorUnitario: 15 },
  ];
  await page.route('**/api/v1/entregas-materiais/devolucoes-pendentes**', async route => {
    const busca = new URL(route.request().url()).searchParams.get('busca')?.toLocaleLowerCase('pt-BR') ?? '';
    const filtrados = itens.filter(item => `${item.descricao} ${item.codigoInterno} ${item.numeroOs}`.toLocaleLowerCase('pt-BR').includes(busca));
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ data: filtrados, message: 'fixture visual sintética', code: null, timestamp: new Date().toISOString() }) });
  });

  await page.goto(rota);
  await page.getByRole('button', { name: /devolução/i }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Devolução de materiais' })).toBeVisible();
  await expect(page.getByRole('row').filter({ hasText: 'Pastilha visual QA' })).toBeVisible();
  await expect(page.getByRole('row').filter({ hasText: 'Fluido visual QA' })).toHaveCount(0);

  await page.getByRole('button', { name: /insumos/i }).click();
  await expect(page.getByRole('row').filter({ hasText: 'Fluido visual QA' })).toBeVisible();
  await expect(page.getByRole('row').filter({ hasText: 'Pastilha visual QA' })).toHaveCount(0);

  const busca = page.getByLabel('Pesquisar itens para devolução');
  const resposta = page.waitForResponse(response => response.request().method() === 'GET'
    && new URL(response.url()).pathname.endsWith('/api/v1/entregas-materiais/devolucoes-pendentes')
    && new URL(response.url()).searchParams.get('busca') === 'Fluido visual');
  await busca.fill('Fluido visual');
  expect((await resposta).status()).toBe(200);
  await expect(page.getByRole('row').filter({ hasText: 'Fluido visual QA' })).toBeVisible();
  await expect(page.getByRole('row').filter({ hasText: 'Pastilha visual QA' })).toHaveCount(0);
});

test('abre o relatório do detalhe e oferece o download do PDF', {
  tag: ['@regression', '@estoque', '@business', '@visual'],
}, async ({ page }) => {
  const id = 88301;
  const registro = { id, tipo: 'ENTREGA', data: '2026-12-03', entreguePor: 'Colaborador QA visual', recebidoPor: 'Recebedor QA visual', itens: [
    { id: 88302, produtoId: 88303, tipoProduto: 'PECA', numeroOs: 'PW-OS-PDF', descricao: 'Pastilha PDF QA', codigoInterno: 'PW-PDF-01', quantidade: 1 },
  ] };
  await page.route('**/api/v1/entregas-materiais/**', async route => {
    const url = new URL(route.request().url());
    const path = url.pathname;
    if (path === `/api/v1/entregas-materiais/${id}`) {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ data: registro, message: 'fixture visual sintética', code: null, timestamp: new Date().toISOString() }) });
      return;
    }
    if (path === `/api/v1/entregas-materiais/${id}/relatorio`) {
      await route.fulfill({ status: 200, contentType: 'application/pdf', headers: { 'Content-Disposition': `inline; filename=entrega-material-${id}.pdf` }, body: Buffer.from('%PDF-1.4\n%%EOF\n') });
      return;
    }
    await route.continue();
  });

  await page.goto(`${rota}/${id}`);
  await expect(page.getByRole('heading', { level: 1, name: 'Entrega de materiais' })).toBeVisible();
  await expect(page.getByText('Pastilha PDF QA')).toBeVisible();
  await page.locator('.page-heading').getByRole('button', { name: /Relatório/ }).click();
  const dialog = page.getByRole('dialog', { name: 'Relatório de entrega' });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByTitle('Relatório PDF de materiais')).toBeVisible();
  const downloadPromise = page.waitForEvent('download');
  await dialog.getByRole('button', { name: 'Baixar PDF' }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe(`entrega-material-${id}.pdf`);
});

test('seleção de material em O.S. respeita saldo pendente e cabe no drawer responsivo', {
  tag: ['@regression', '@estoque', '@business', '@responsive', '@a11y', '@visual'],
}, async ({ page }, info) => {
  const envelope = (data: unknown) => ({ data, message: 'fixture visual sintética', code: null, timestamp: new Date().toISOString() });
  await page.route('**/api/v1/entregas-materiais/ordens**', route => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify(envelope([{ id: 88210, numeroOs: 'PW-OS-ENTREGA', cliente: 'Cliente QA visual', placa: 'QAA0001', situacao: 'MANUTENCAO', status: 'Em andamento', estimador: 'QA' }])),
  }));
  await page.route('**/api/v1/entregas-materiais/catalogo**', route => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify(envelope([{ itemOsId: 88211, produtoId: 88212, ordemServicoId: 88210, numeroOs: 'PW-OS-ENTREGA', descricao: 'Filtro de ar QA visual', fabricante: 'QA', codigoInterno: 'PW-ENT-01', codigoBarras: '', codigoFabricante: '', grupo: 'Filtros', status: 'Ativo', placa: 'QAA0001', quantidadeSolicitada: 5, quantidadeEntregue: 3, quantidadePendente: 2, quantidadeDisponivel: 8, valorUnitario: 12, tipoProduto: 'PECA' }])),
  }));

  await page.goto(rota);
  await expect(page.getByRole('heading', { level: 1, name: 'Entrega & Devolução de materiais' })).toBeVisible();
  await page.getByRole('button', { name: /entrega/i }).click();
  await page.getByRole('button', { name: /adicionar item/i }).click();
  await page.getByRole('button', { name: 'Peças vinculadas à O.S.' }).click();

  const dialog = page.getByRole('dialog', { name: 'Selecionar materiais' });
  await expect(dialog).toBeVisible();
  const selecionarOs = page.getByRole('button', { name: 'Selecionar O.S. PW-OS-ENTREGA' });
  await selecionarOs.focus();
  await page.keyboard.press('Enter');
  const selecionarPeca = page.getByRole('checkbox', { name: 'Selecionar Filtro de ar QA visual' });
  await expect(selecionarPeca).toBeVisible();

  const acessibilidadeDrawer = await new AxeBuilder({ page }).include('[role="dialog"]')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(acessibilidadeDrawer.violations.map(violacao => ({ regra: violacao.id, alvos: violacao.nodes.map(node => node.target) })),
    JSON.stringify(acessibilidadeDrawer.violations, null, 2)).toEqual([]);

  for (const width of [320, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), `overflow no drawer em ${width}px`).toBeLessThanOrEqual(2);
    await expect(dialog).toBeVisible();
    const adicionar = page.getByRole('button', { name: 'Adicionar materiais' });
    await expect(adicionar).toBeVisible();
    const limitesBotao = await adicionar.boundingBox();
    if (!limitesBotao) throw new Error(`Botão de adicionar não possui área visível em ${width}px.`);
    expect(limitesBotao.x).toBeGreaterThanOrEqual(0);
    expect(limitesBotao.x + limitesBotao.width).toBeLessThanOrEqual(width);
    if (width === 320) {
      const tabela = await page.locator('.drawer-table').evaluate(element => ({ largura: element.clientWidth, conteudo: element.scrollWidth }));
      expect(tabela.conteudo).toBeGreaterThan(tabela.largura);
    }
    if (width === 320 || width === 1440) await page.screenshot({ path: info.outputPath(`catalogo-${width}.png`) });
  }

  await selecionarPeca.focus();
  await page.keyboard.press('Space');
  await expect(selecionarPeca).toBeChecked();
  await page.getByRole('button', { name: 'Adicionar materiais' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByText('Filtro de ar QA visual')).toBeVisible();
  await expect(page.locator('.material-group').filter({ hasText: 'Peças' }).getByRole('columnheader', { name: 'SALDO A ENTREGAR' })).toBeVisible();
  const quantidade = page.getByRole('spinbutton', { name: 'Quantidade para Filtro de ar QA visual' });
  await expect(quantidade).toHaveAttribute('max', '2');
  const itemRow = page.getByRole('row').filter({ hasText: 'Filtro de ar QA visual' });
  await expect(itemRow.getByRole('cell').nth(6)).toHaveText('2');

  await page.getByLabel('Entregue por').selectOption({ index: 1 });
  await page.getByLabel('Recebido por').selectOption({ index: 1 });
  await quantidade.fill('3');
  await expect(page.getByRole('button', { name: 'Registrar entrega' })).toBeDisabled();
  await quantidade.fill('2');
  await expect(page.getByRole('button', { name: 'Registrar entrega' })).toBeEnabled();
});

test('API exige sessão, tenant autenticado e payload válido sem persistir tentativa inválida', {
  tag: ['@regression', '@write', '@estoque', '@security', '@multiempresa', '@api'],
}, async ({ page }) => {
  await page.goto(rota);
  await expect(page.getByRole('heading', { level: 1, name: 'Entrega & Devolução de materiais' })).toBeVisible();
  const respostas = await page.evaluate(async () => {
    const session = JSON.parse(localStorage.getItem('ng-matero-token') ?? 'null');
    const rawTenant = JSON.parse(localStorage.getItem('tenantId') ?? 'null');
    const tenantId = Number(typeof rawTenant === 'object' ? rawTenant?.id ?? rawTenant?.empresaId ?? rawTenant?.tenantId : rawTenant);
    if (!session?.access_token || !Number.isSafeInteger(tenantId) || tenantId < 1) throw new Error('Sessão QA DEV não está completa.');
    const anonima = await fetch('/api/v1/entregas-materiais');
    const headers = { Authorization: `Bearer ${session.access_token}`, 'X-Tenant-Id': String(tenantId + 1) };
    const empresaDivergente = await fetch('/api/v1/entregas-materiais', { headers });
    const tentativaInvalida = await fetch('/api/v1/entregas-materiais', {
      method: 'POST',
      headers: { ...headers, 'X-Tenant-Id': String(tenantId), 'Content-Type': 'application/json' },
      body: JSON.stringify({ tipo: 'INVALIDO', entreguePor: 'QA', recebidoPor: 'QA', itens: [{ produtoId: 1, quantidade: 1 }] }),
    });
    return [anonima.status, empresaDivergente.status, tentativaInvalida.status];
  });
  expect([401, 403]).toContain(respostas[0]);
  expect(respostas.slice(1)).toEqual([403, 422]);
});
