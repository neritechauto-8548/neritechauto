import { expect, test, type Page } from './../../../playwright/fixtures/index';
import { format } from 'date-fns';
import { writeFile } from 'node:fs/promises';

const clienteQA = 'Cliente QA Ordem Serviço';

test.use({ locale: 'pt-BR' });

async function abrirLista(page: Page): Promise<void> {
  await page.goto('/os', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: 'Ordens de serviço', exact: true })).toBeVisible({ timeout: 45_000 });
}

async function validarLoja(page: Page): Promise<Record<string, string>> {
  const credenciais = await page.evaluate(() => {
    const token = JSON.parse(localStorage.getItem('ng-matero-token') ?? 'null');
    const tenant = JSON.parse(localStorage.getItem('tenantId') ?? 'null');
    return {
      token: token?.access_token,
      tenantId: typeof tenant === 'object' ? tenant?.id ?? tenant?.empresaId ?? tenant?.tenantId : tenant,
    };
  });
  expect(typeof credenciais.token).toBe('string');
  expect(Number(credenciais.tenantId)).toBeGreaterThan(0);
  return {
    Authorization: `Bearer ${credenciais.token}`,
    'X-Tenant-Id': String(credenciais.tenantId),
  };
}

async function criarClienteQA(page: Page, apiURL: string, headers: Record<string, string>, nome: string): Promise<number> {
  const resposta = await page.request.post(`${apiURL}/v1/clientes`, {
    headers,
    data: { tipoCliente: 'PESSOA_FISICA', nomeCompleto: nome, status: 'ATIVO' },
  });
  expect(resposta.status()).toBe(201);
  const cliente = await resposta.json();
  const id = Number(cliente?.data?.id ?? cliente?.id);
  expect(Number.isSafeInteger(id) && id > 0).toBe(true);
  return id;
}

async function removerRegistroQA(page: Page, apiURL: string, headers: Record<string, string>, recurso: string, id: number): Promise<void> {
  const resposta = await page.request.delete(`${apiURL}/v1/${recurso}/${id}`, { headers });
  expect([204, 404]).toContain(resposta.status());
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

test('filtra, ordena, pagina e personaliza colunas da listagem de OS', { tag: ["@regression","@write","@oficina","@navigation","@filters","@pagination","@table"] }, async ({ page, baseURL, apiURL, ambiente }, info) => {
  test.setTimeout(120_000);
  test.skip(ambiente !== 'dev' || !baseURL || !['localhost', '127.0.0.1'].includes(new URL(baseURL).hostname),
    'Este fluxo grava dados e só pode usar a oficina QA local de DEV.');
  await abrirLista(page);
  const headers = await validarLoja(page);
  const opcoesResponse = await page.request.get(`${apiURL}/v1/ordens-servico/consulta/opcoes`, { headers });
  expect(opcoesResponse.status()).toBe(200);
  const payloadOpcoes = await opcoesResponse.json();
  const statusAberta = (payloadOpcoes?.data ?? payloadOpcoes).status.find((item: { nome: string }) => item.nome === 'Aberta');
  expect(statusAberta?.id).toBeTruthy();

  const prefixo = `LST${Date.now()}-`;
  const ids: number[] = [];
  try {
    for (let index = 1; index <= 16; index++) {
      const numeroOS = `${prefixo}${String(index).padStart(2, '0')}`;
      const response = await page.request.post(`${apiURL}/v1/ordens-servico`, {
        headers,
        data: {
          empresaId: Number(headers['X-Tenant-Id']), numeroOS, tipoOS: 'MANUTENCAO',
          statusId: statusAberta.id, valorTotal: 10 + index,
        },
      });
      expect(response.status(), `criação da OS ${numeroOS}`).toBe(201);
      const payload = await response.json();
      const id = Number(payload?.data?.id ?? payload?.id);
      expect(Number.isSafeInteger(id) && id > 0).toBe(true);
      ids.push(id);
    }

    const pesquisa = page.getByRole('searchbox', { name: 'Pesquisar ordens de serviço' });
    await pesquisa.fill(prefixo);
    const consulta = page.waitForResponse(response => response.url().includes('/v1/ordens-servico/consulta') && response.request().method() === 'GET');
    await page.getByRole('button', { name: 'Pesquisar', exact: true }).click();
    expect((await consulta).status()).toBe(200);
    await expect(page.locator('.paginacao-os')).toContainText('1–15 de 16 ordens');

    await page.getByRole('button', { name: 'Nº OS' }).click();
    await expect(page.getByRole('columnheader', { name: 'Nº OS' })).toHaveAttribute('aria-sort', 'ascending');
    await expect(page.locator('.linha-os').first()).toContainText(`${prefixo}01`);
    const proxima = page.getByRole('button', { name: 'Próxima', exact: true });
    await expect(proxima).toBeEnabled();
    await proxima.click();
    await expect(page.locator('.paginacao-os')).toContainText('16–16 de 16 ordens');
    await expect(page.getByRole('link', { name: `Abrir ordem de serviço ${prefixo}16`, exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Anterior', exact: true }).click();

    await page.getByRole('button', { name: 'Colunas', exact: true }).click();
    const colunaCliente = page.getByRole('menuitemcheckbox', { name: 'Cliente', exact: true });
    await expect(colunaCliente).toHaveAttribute('aria-checked', 'true');
    await colunaCliente.click();
    await expect(colunaCliente).toHaveAttribute('aria-checked', 'false');
    await expect(page.getByRole('columnheader', { name: 'Cliente', exact: true })).toHaveCount(0);
    await colunaCliente.click();
    await expect(colunaCliente).toHaveAttribute('aria-checked', 'true');
    await expect(page.getByRole('columnheader', { name: 'Cliente', exact: true })).toHaveCount(1);
    await page.keyboard.press('Escape');

    await page.getByRole('button', { name: 'Filtrar', exact: true }).click();
    await page.locator('select[name="situacao"]').selectOption({ label: 'Aberta' });
    await page.locator('select[name="statusId"]').selectOption({ label: 'Aberta' });
    const consultaFiltrada = page.waitForResponse(response => response.url().includes('/v1/ordens-servico/consulta') && response.request().method() === 'GET');
    await page.getByRole('button', { name: 'Aplicar filtros', exact: true }).click();
    expect((await consultaFiltrada).status()).toBe(200);
    await expect(page.locator('.paginacao-os')).toContainText('1–15 de 16 ordens');
    await page.screenshot({ path: info.outputPath('lista-filtrada-ordenada.png') });
  } finally {
    for (const id of ids) await removerRegistroQA(page, apiURL, headers, 'ordens-servico', id);
  }
});

test('cadastra, consulta, edita e exclui uma ordem aberta pelo navegador', { tag: ["@regression","@write","@oficina","@navigation","@crud","@integration"] }, async ({ page, baseURL, apiURL, ambiente }, info) => {
  test.setTimeout(150_000);
  test.skip(ambiente !== 'dev' || !baseURL || !['localhost', '127.0.0.1'].includes(new URL(baseURL).hostname),
    'Este fluxo grava dados e só pode usar a oficina QA local de DEV.');
  await abrirLista(page);
  const headers = await validarLoja(page);
  const nomeCliente = `${clienteQA} ${Date.now()}`;
  let clienteId: number | undefined;
  let ordemId: number | undefined;
  try {
    clienteId = await criarClienteQA(page, apiURL, headers, nomeCliente);
    await page.getByRole('button', { name: 'Abrir OS', exact: true }).click();
    await page.locator('#abertura-os-cliente').fill(nomeCliente);
    await page.getByRole('option', { name: new RegExp(nomeCliente, 'i') }).click();
    await page.getByRole('button', { name: 'Ordem de serviço sem veículo' }).click();
    await page.locator('#abertura-os-tipo').click();
    await page.getByRole('option', { name: 'Manutenção', exact: true }).click();
    const responsavel = page.locator('#abertura-os-orcamentista');
    await responsavel.click();
    const responsavelDisponivel = page.getByRole('option', { name: 'Administrador QA 01', exact: true });
    await expect(responsavelDisponivel).toBeVisible();
    await responsavelDisponivel.click();
    await expect(page.locator('#abertura-os-status')).toContainText('Aberta');
    const respostaAbertura = page.waitForResponse(r => r.url().endsWith('/v1/ordens-servico/abertura') && r.request().method() === 'POST');
    await page.getByRole('button', { name: 'Salvar ordem de serviço', exact: true }).click();
    const resultado = await respostaAbertura;
    expect(resultado.status()).toBe(201);
    const payloadOrdem = await resultado.json();
    const ordem = payloadOrdem?.data ?? payloadOrdem;
    ordemId = Number(ordem.id);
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
    const payloadAtualizado = await atualizada.json();
    expect((payloadAtualizado?.data ?? payloadAtualizado).dataPromessa).toContain('17:00');
    await page.waitForURL('**/os/visualizar-os/' + ordem.id);
    await page.screenshot({ path: info.outputPath('detalhe.png') });
    const pdf = page.waitForResponse(r => r.url().endsWith('/v1/relatorios/os/' + ordem.id));
    await page.getByRole('button', { name: 'Imprimir', exact: true }).click();
    const pdfGerado = await pdf;
    expect(pdfGerado.status()).toBe(200);
    const documento = await pdfGerado.body();
    expect(documento.subarray(0, 5).toString()).toBe('%PDF-');
    await writeFile(info.outputPath('ordem-servico.pdf'), documento);

    const registroPersistido = await page.request.get(`${apiURL}/v1/ordens-servico/${ordem.id}`, { headers });
    expect(registroPersistido.status()).toBe(200);
    const payloadPersistido = await registroPersistido.json();
    expect((payloadPersistido?.data ?? payloadPersistido).dataPromessa).toContain('17:00');

    await abrirLista(page);
    await pesquisa.fill(ordem.numeroOS);
    await pesquisa.press('Enter');
    await page.getByRole('button', { name: 'Ações da OS ' + ordem.numeroOS }).click();
    await page.getByRole('menuitem', { name: 'Excluir OS' }).click();
    const exclusao = page.waitForResponse(r => r.url().endsWith('/v1/ordens-servico/' + ordem.id) && r.request().method() === 'DELETE');
    await page.getByRole('button', { name: 'Excluir OS', exact: true }).click();
    expect((await exclusao).status()).toBe(204);
    await expect(page.getByText('Nenhuma ordem de serviço encontrada.')).toBeVisible();
  } finally {
    if (ordemId) await removerRegistroQA(page, apiURL, headers, 'ordens-servico', ordemId);
    if (clienteId) await removerRegistroQA(page, apiURL, headers, 'clientes', clienteId);
  }
});

test('associa o veículo do cliente selecionado à ordem de serviço e recupera o vínculo', { tag: ["@regression","@write","@oficina","@integration","@tenant"] }, async ({ page, baseURL, apiURL, ambiente }) => {
  test.setTimeout(120_000);
  test.skip(ambiente !== 'dev' || !baseURL || !['localhost', '127.0.0.1'].includes(new URL(baseURL).hostname),
    'Este fluxo grava dados e só pode usar a oficina QA local de DEV.');
  await abrirLista(page);
  const headers = await validarLoja(page);
  const nomeCliente = `${clienteQA} Veículo ${Date.now()}`;
  const placa = `QAZ1A${Date.now().toString().slice(-2)}`;
  let clienteId: number | undefined;
  let veiculoId: number | undefined;
  let ordemId: number | undefined;
  try {
    clienteId = await criarClienteQA(page, apiURL, headers, nomeCliente);
    const respostaVeiculo = await page.request.post(`${apiURL}/v1/veiculos`, {
      headers,
      data: { clienteId, placa },
    });
    expect(respostaVeiculo.status()).toBe(201);
    const payloadVeiculo = await respostaVeiculo.json();
    const veiculo = payloadVeiculo?.data ?? payloadVeiculo;
    veiculoId = Number(veiculo.id);
    expect(veiculo.clienteId).toBe(clienteId);
    const veiculosDoCliente = await page.request.get(`${apiURL}/v1/veiculos?clienteId=${clienteId}`, { headers });
    expect(veiculosDoCliente.status()).toBe(200);
    const payloadVeiculos = await veiculosDoCliente.json();
    const listaVeiculos = payloadVeiculos?.data ?? payloadVeiculos;
    expect(Array.isArray(listaVeiculos)).toBe(true);
    expect(listaVeiculos.some((item: { id: number }) => item.id === veiculoId)).toBe(true);

    await page.getByRole('button', { name: 'Abrir OS', exact: true }).click();
    await page.locator('#abertura-os-cliente').fill(nomeCliente);
    await page.getByRole('option', { name: new RegExp(nomeCliente, 'i') }).click();
    const selecaoVeiculo = page.locator('#abertura-os-veiculo');
    await expect(selecaoVeiculo.locator('option', { hasText: placa })).toHaveCount(1);
    await selecaoVeiculo.selectOption({ label: `Veículo - ${placa}` });
    await page.getByRole('button', { name: 'Continuar', exact: true }).click();
    await page.locator('#abertura-os-tipo').click();
    await page.getByRole('option', { name: 'Manutenção', exact: true }).click();
    await page.locator('#abertura-os-orcamentista').click();
    await page.getByRole('option', { name: 'Administrador QA 01', exact: true }).click();
    await expect(page.locator('#abertura-os-status')).toContainText('Aberta');

    const respostaAbertura = page.waitForResponse(response => response.url().endsWith('/v1/ordens-servico/abertura') && response.request().method() === 'POST');
    await page.getByRole('button', { name: 'Salvar ordem de serviço', exact: true }).click();
    const resultadoAbertura = await respostaAbertura;
    expect(resultadoAbertura.status()).toBe(201);
    const payloadOrdem = await resultadoAbertura.json();
    const ordem = payloadOrdem?.data ?? payloadOrdem;
    ordemId = Number(ordem.id);
    expect(ordem.clienteId).toBe(clienteId);
    expect(ordem.veiculoId).toBe(veiculoId);
    await page.waitForURL('**/os/visualizar-os/' + ordemId);

    const consultaPersistida = await page.request.get(`${apiURL}/v1/ordens-servico/${ordemId}`, { headers });
    expect(consultaPersistida.status()).toBe(200);
    const payloadPersistido = await consultaPersistida.json();
    const persistida = payloadPersistido?.data ?? payloadPersistido;
    expect(persistida.clienteId).toBe(clienteId);
    expect(persistida.veiculoId).toBe(veiculoId);
  } finally {
    if (ordemId) await removerRegistroQA(page, apiURL, headers, 'ordens-servico', ordemId);
    if (veiculoId) await removerRegistroQA(page, apiURL, headers, 'veiculos', veiculoId);
    if (clienteId) await removerRegistroQA(page, apiURL, headers, 'clientes', clienteId);
  }
});

test('importa um JSON real e exibe a ordem no calendário e nos indicadores', { tag: ["@regression","@write","@oficina","@smoke"] }, async ({ page, baseURL, apiURL, ambiente }, info) => {
  test.setTimeout(120_000);
  test.skip(ambiente !== 'dev' || !baseURL || !['localhost', '127.0.0.1'].includes(new URL(baseURL).hostname),
    'Este fluxo grava dados e só pode usar a oficina QA local de DEV.');
  await abrirLista(page);
  const headers = await validarLoja(page);
  await page.getByRole('link', { name: 'Importação', exact: true }).click();
  const numeroOS = 'QA-' + Date.now();
  const dia = format(new Date(), 'yyyy-MM-dd');
  let ordemId: number | undefined;
  try {
    await page.getByLabel('Arquivo JSON').setInputFiles({
      name: 'ordens-qa.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify([{ numeroOS, tipoOS: 'MANUTENCAO', valorTotal: 123.45, dataAbertura: dia + 'T10:00:00' }])),
    });
    const respostaImportacao = page.waitForResponse(r => r.url().endsWith('/v1/ordens-servico/importacao') && r.request().method() === 'POST');
    await page.getByRole('button', { name: 'Importar', exact: true }).click();
    const resultadoImportacao = await respostaImportacao;
    expect(resultadoImportacao.status()).toBe(201);
    const ordemImportada = page.getByRole('link', { name: numeroOS, exact: true });
    await expect(ordemImportada).toBeVisible();
    const detalhe = await ordemImportada.getAttribute('href');
    const idImportado = Number(detalhe?.match(/\/os\/visualizar-os\/(\d+)$/)?.[1]);
    expect(Number.isSafeInteger(idImportado) && idImportado > 0).toBe(true);
    ordemId = idImportado;
    const registroPersistido = await page.request.get(`${apiURL}/v1/ordens-servico/${ordemId}`, { headers });
    expect(registroPersistido.status()).toBe(200);
    const payloadPersistido = await registroPersistido.json();
    expect((payloadPersistido?.data ?? payloadPersistido).numeroOS).toBe(numeroOS);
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
    await expect(page.getByRole('heading', { name: numeroOS, exact: true })).toBeVisible();
    await page.screenshot({ path: info.outputPath('ordem-importada.png') });
  } finally {
    if (ordemId) await removerRegistroQA(page, apiURL, headers, 'ordens-servico', ordemId);
  }
});
