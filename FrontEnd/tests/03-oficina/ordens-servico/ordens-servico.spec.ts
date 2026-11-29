import { expect, test, type Page } from './../../../playwright/fixtures/index';
import { format } from 'date-fns';
import { writeFile } from 'node:fs/promises';

const clienteQA = 'Cliente QA Ordem Serviço';
const lojaTeste = Number(process.env.PLAYWRIGHT_OS_EMPRESA_TESTE);

test.use({ locale: 'pt-BR' });

async function abrirLista(page: Page): Promise<void> {
  await page.goto('/os', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: 'Ordens de serviço', exact: true })).toBeVisible({ timeout: 45_000 });
}

async function validarLoja(page: Page): Promise<void> {
  await expect.poll(() => page.evaluate(() => Number(JSON.parse(localStorage.getItem('tenantId') ?? 'null')))).toBe(lojaTeste);
}

test('abre o formulário real e mantém navegação e foco em três larguras', { tag: ["@regression","@write","@oficina","@smoke","@navigation","@forms","@visual","@responsive","@a11y"] }, async ({ page }, info) => {
  test.setTimeout(150_000);
  for (const largura of [1440, 768, 320]) {
    await page.setViewportSize({ width: largura, height: 900 });
    await abrirLista(page);
    const abrir = page.getByRole('button', { name: 'Abrir OS', exact: true });
    await expect(abrir).toBeVisible();
    await expect(abrir.locator('nt-icon svg')).toBeVisible();
    await expect(page.locator('.painel-os')).toHaveAttribute('aria-busy', 'false', { timeout: 30_000 });
    await page.screenshot({ path: info.outputPath('lista-' + largura + '.png') });
    await abrir.focus();
    await page.keyboard.press('Enter');
    const painel = page.getByRole('dialog').filter({ hasText: /abrir ordem de serviço/i });
    await expect(painel).toBeVisible();
    expect(await painel.evaluate(el => el.getBoundingClientRect().top)).toBeCloseTo(0, 0);
    expect(await painel.evaluate(el => el.getBoundingClientRect().right)).toBeCloseTo(largura, 0);
    const campoDentroDaSecao = await painel.locator('#abertura-os-empresa').evaluate(campo => {
      const secao = campo.closest('.secao-complemento');
      return !!secao && campo.getBoundingClientRect().right <= secao.getBoundingClientRect().right;
    });
    expect(campoDentroDaSecao).toBe(true);
    await page.screenshot({ path: info.outputPath('abertura-' + largura + '.png') });
    await page.keyboard.press('Escape');
    await expect(painel).toBeHidden();
    await expect(abrir).toBeFocused();
    if (largura === 1440) {
      await page.locator('ordem-servico').evaluate(el => { el.style.zoom = '2'; });
      await expect(abrir).toBeInViewport();
      await page.screenshot({ path: info.outputPath('lista-zoom-200.png') });
    }
  }
});

test('cadastra, consulta, edita e exclui uma ordem aberta pelo navegador', { tag: ["@regression","@write","@oficina","@navigation","@crud","@integration"] }, async ({ page, baseURL }, info) => {
  test.setTimeout(150_000);
  test.skip(!lojaTeste || !baseURL || !['localhost', '127.0.0.1'].includes(new URL(baseURL).hostname),
    'Use uma oficina de teste local com o cliente fictício de QA cadastrado.');
  await abrirLista(page);
  await validarLoja(page);
  await page.getByRole('button', { name: 'Abrir OS', exact: true }).click();
  await page.locator('#abertura-os-cliente').fill(clienteQA);
  await page.getByRole('option', { name: new RegExp(clienteQA, 'i') }).click();
  await page.getByRole('button', { name: 'Ordem de serviço sem veículo' }).click();
  await page.locator('#abertura-os-tipo').click();
  await page.getByRole('option', { name: 'Manutenção', exact: true }).click();
  const responsavel = page.locator('#abertura-os-orcamentista');
  await responsavel.click();
  await page.getByRole('option', { name: 'Administrador Inicial', exact: true }).click();
  const respostaAbertura = page.waitForResponse(r => r.url().endsWith('/v1/ordens-servico/abertura') && r.request().method() === 'POST');
  await page.getByRole('button', { name: 'Salvar ordem de serviço', exact: true }).click();
  const resultado = await respostaAbertura;
  expect(resultado.status()).toBe(201);
  const ordem = (await resultado.json()).data;
  await page.waitForURL('**/os/visualizar-os/' + ordem.id);
  await expect(page.getByRole('heading', { name: ordem.numeroOS, exact: true })).toBeVisible();

  await abrirLista(page);
  const pesquisa = page.getByRole('searchbox', { name: 'Pesquisar ordens de serviço' });
  await pesquisa.fill(ordem.numeroOS);
  await pesquisa.press('Enter');
  await page.getByRole('button', { name: 'Ações da OS ' + ordem.numeroOS }).click();
  await page.getByRole('menuitem', { name: 'Editar OS', exact: true }).click();
  await page.waitForURL('**/os/cadastro/' + ordem.id);
  await page.locator('#abertura-os-data-saida').fill(format(new Date(Date.now() + 86_400_000), 'yyyy-MM-dd'));
  await page.locator('#abertura-os-hora-saida').fill('17:00');
  const atualizacao = page.waitForResponse(r => r.url().includes('/v1/ordens-servico/' + ordem.id) && r.request().method() === 'PUT');
  await page.getByRole('button', { name: /salvar/i }).first().click();
  const atualizada = await atualizacao;
  expect(atualizada.status()).toBe(200);
  expect((await atualizada.json()).data.dataPromessa).toContain('17:00');
  await page.waitForURL('**/os/visualizar-os/' + ordem.id);
  await page.screenshot({ path: info.outputPath('detalhe.png') });
  const pdf = page.waitForResponse(r => r.url().endsWith('/v1/relatorios/os/' + ordem.id));
  await page.getByRole('button', { name: 'Imprimir', exact: true }).click();
  const pdfGerado = await pdf;
  expect(pdfGerado.status()).toBe(200);
  const documento = await pdfGerado.body();
  expect(documento.subarray(0, 5).toString()).toBe('%PDF-');
  await writeFile(info.outputPath('ordem-servico.pdf'), documento);

  await abrirLista(page);
  await pesquisa.fill(ordem.numeroOS);
  await pesquisa.press('Enter');
  await page.getByRole('button', { name: 'Ações da OS ' + ordem.numeroOS }).click();
  await page.getByRole('menuitem', { name: 'Excluir OS' }).click();
  const exclusao = page.waitForResponse(r => r.url().endsWith('/v1/ordens-servico/' + ordem.id) && r.request().method() === 'DELETE');
  await page.getByRole('button', { name: 'Excluir OS', exact: true }).click();
  expect((await exclusao).status()).toBe(204);
  await expect(page.getByText('Nenhuma ordem de serviço encontrada.')).toBeVisible();
});

test('importa um JSON real e exibe a ordem no calendário e nos indicadores', { tag: ["@regression","@write","@oficina","@smoke"] }, async ({ page, baseURL }, info) => {
  test.setTimeout(120_000);
  test.skip(!lojaTeste || !baseURL || !['localhost', '127.0.0.1'].includes(new URL(baseURL).hostname),
    'Use uma oficina de teste local para gravar dados de importação.');
  await abrirLista(page);
  await validarLoja(page);
  await page.getByRole('link', { name: 'Importação', exact: true }).click();
  const numeroOS = 'QA-' + Date.now();
  const dia = format(new Date(), 'yyyy-MM-dd');
  await page.getByLabel('Arquivo JSON').setInputFiles({
    name: 'ordens-qa.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify([{ numeroOS, tipoOS: 'MANUTENCAO', valorTotal: 123.45, dataAbertura: dia + 'T10:00:00' }])),
  });
  await page.getByRole('button', { name: 'Importar', exact: true }).click();
  const ordemImportada = page.getByRole('link', { name: numeroOS, exact: true });
  await expect(ordemImportada).toBeVisible();
  const detalhe = await ordemImportada.getAttribute('href');
  await page.getByRole('link', { name: 'Acompanhamento', exact: true }).click();
  await page.getByLabel('Data de referência').selectOption({ label: 'Entrada' });
  await page.getByRole('button', { name: 'Aplicar filtros' }).click();
  await page.getByRole('button', { name: new RegExp(numeroOS) }).click();
  await expect(page.getByRole('dialog')).toContainText(numeroOS);
  await expect(page.getByRole('dialog')).toContainText('10:00');
  await page.screenshot({ path: info.outputPath('acompanhamento.png') });
  await page.getByRole('button', { name: 'Fechar', exact: true }).click();
  await page.getByRole('link', { name: 'Indicadores', exact: true }).click();
  await page.getByLabel('Data de referência').selectOption({ label: 'Entrada' });
  await page.getByLabel('Data inicial').fill(dia);
  await page.getByLabel('Data final').fill(dia);
  await page.getByRole('button', { name: 'Consultar', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Valores por dia e situação' })).toBeVisible();
  await page.screenshot({ path: info.outputPath('indicadores.png') });

  expect(detalhe).toBeTruthy();
  await page.goto(detalhe!, { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: 'Cancelar OS', exact: true }).click();
  const confirmar = page.getByRole('dialog', { name: 'Cancelar ordem de serviço' });
  const cancelamento = page.waitForResponse(r => /\/v1\/ordens-servico\/\d+\/status$/.test(r.url()) && r.request().method() === 'PUT');
  await confirmar.getByRole('button', { name: 'Cancelar OS', exact: true }).click();
  const cancelada = await cancelamento;
  expect(cancelada.status()).toBe(200);
  expect((await cancelada.json()).data.statusNome).toBe('Cancelada');
});
