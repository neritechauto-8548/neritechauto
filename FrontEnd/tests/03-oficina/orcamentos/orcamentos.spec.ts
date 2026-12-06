import { test, expect } from './../../../playwright/fixtures/index';
import AxeBuilder from '@axe-core/playwright';
test.use({ viewport: { width: 1440, height: 1000 } });

let numeroTeste: string | undefined;
let propostaTesteId: number | undefined;
let clienteTesteId: number | undefined;
let veiculoTesteId: number | undefined;
let headersTeste: Record<string, string> | undefined;
let clienteTesteNome: string | undefined;
let apiBase = process.env.NERITECH_TEST_API_URL ?? 'http://127.0.0.1:8080/api';
test.afterEach(async ({ page }) => {
  // A limpeza via API deve ocorrer mesmo quando a UI falha ou o servidor de
  // desenvolvimento fica indisponível durante a execução do teste.
  const errosLimpeza: string[] = [];
  const removerFixture = async (descricao: string, url: string, permitidos: number[]) => {
    if (!headersTeste) return;
    try {
      const resposta = await page.request.delete(url, { headers: headersTeste, timeout: 5_000 });
      if (!permitidos.includes(resposta.status())) errosLimpeza.push(`${descricao}: HTTP ${resposta.status()}`);
      if (resposta.status() === 409) console.info(`Limpeza segura preservou dependência de teste (HTTP 409; ${descricao}).`);
    } catch (erro) {
      errosLimpeza.push(`${descricao}: ${erro instanceof Error ? erro.message : String(erro)}`);
    }
  };
  if (propostaTesteId) await removerFixture('proposta', `${apiBase}/v1/propostas-orcamento/${propostaTesteId}`, [200, 204, 404]);
  if (veiculoTesteId) await removerFixture('veículo', `${apiBase}/v1/veiculos/${veiculoTesteId}`, [200, 204, 404, 409]);
  if (clienteTesteId) await removerFixture('cliente', `${apiBase}/v1/clientes/${clienteTesteId}`, [200, 204, 404, 409]);
  numeroTeste = undefined; propostaTesteId = undefined; veiculoTesteId = undefined; clienteTesteId = undefined; headersTeste = undefined; clienteTesteNome = undefined;
  expect(errosLimpeza, 'Falha ao limpar fixtures DEV do fluxo de orçamento').toEqual([]);
});

test('cria, consulta, atualiza e exclui rascunho de proposta pela interface autenticada', { tag: ["@regression","@write","@oficina","@crud","@integration","@security"] }, async ({ page }, testInfo) => {
  const diagnostico = `TESTE_MVP_ORCAMENTO_${Date.now()}`;
  const descricao = `TESTE_MVP_SERVICO_${Date.now()}`;
  test.setTimeout(180_000);
  await page.goto('/orcamento/orcamento', { waitUntil: 'domcontentloaded' });
  apiBase = String(testInfo.project.metadata.apiURL ?? apiBase);
  await page.goto('/orcamento/orcamento', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: 'Orçamentos' })).toBeVisible({ timeout: 30_000 });
  await page.screenshot({ path: 'playwright/results/evidence/orcamento-lista-autenticada.png', fullPage: true });
  const sessao = await page.evaluate(() => {
    const estado = JSON.parse(localStorage.getItem('ng-matero-token') || '{}');
    const parte = estado.access_token?.split('.')[1];
    const payload = parte ? JSON.parse(atob(parte.replace(/-/g, '+').replace(/_/g, '/'))) : {};
    return { token: estado.access_token, empresa: payload.empresaId || payload.tenantId };
  });
  expect(sessao.token && sessao.empresa).toBeTruthy();
  headersTeste = { Authorization: `Bearer ${sessao.token}`, 'X-Tenant-Id': String(sessao.empresa) };
  const fixturesResponse = await page.request.get(`${apiBase}/v1/propostas-orcamento?page=0&size=100&search=TESTE_MVP_CLIENTE_`, { headers: headersTeste });
  expect(fixturesResponse.ok(), `Falha ao consultar dependências de teste: HTTP ${fixturesResponse.status()}`).toBeTruthy();
  const respostaFixtures = await fixturesResponse.json();
  const fixtureExistente = ((respostaFixtures.data?.content || respostaFixtures.content || []) as any[]).find((p: any) => p.status === 'RASCUNHO' && p.clienteNome?.startsWith('TESTE_MVP_CLIENTE_'));
  let placaTeste: string;
  if (fixtureExistente) {
    clienteTesteNome = fixtureExistente.clienteNome;
    placaTeste = fixtureExistente.placa;
  } else {
    clienteTesteNome = `TESTE_MVP_CLIENTE_${Date.now()}`;
    const respostaCliente = await page.request.post(`${apiBase}/v1/clientes`, { headers: headersTeste, data: { tipoCliente: 'PESSOA_FISICA', nomeCompleto: clienteTesteNome, status: 'ATIVO' } });
    expect(respostaCliente.ok(), `Falha ao preparar cliente de teste: HTTP ${respostaCliente.status()}`).toBeTruthy();
    const clienteCriado = await respostaCliente.json();
    clienteTesteId = clienteCriado.id || clienteCriado.data?.id;
    expect(clienteTesteId).toBeTruthy();
    // Placas brasileiras têm sete caracteres; usar sete dígitos aqui evita
    // gerar uma placa inválida que faria a preparação falhar antes do teste.
    placaTeste = `TST${String(Date.now()).slice(-4)}`;
    const respostaVeiculo = await page.request.post(`${apiBase}/v1/veiculos`, { headers: headersTeste, data: { clienteId: clienteTesteId, placa: placaTeste, status: 'ATIVO', quilometragemAtual: 0, tipoVeiculo: 'TESTE_MVP' } });
    expect(respostaVeiculo.ok(), `Falha ao preparar veículo de teste: HTTP ${respostaVeiculo.status()} — ${await respostaVeiculo.text()}`).toBeTruthy();
    const veiculoCriado = await respostaVeiculo.json();
    veiculoTesteId = veiculoCriado.id || veiculoCriado.data?.id;
    expect(veiculoTesteId).toBeTruthy();
  }
  await page.getByRole('button', { name: /Gerar orçamento/ }).click();
  await expect(page.getByRole('heading', { name: 'Qual empresa será vinculada à proposta?' })).toBeVisible();

  await page.getByLabel('Buscar veículo por placa').fill(placaTeste);
  const veiculoEncontrado = page.getByRole('button').filter({ hasText: placaTeste }).first();
  await expect(veiculoEncontrado).toBeVisible();
  await veiculoEncontrado.click();
  await expect(page.getByText(clienteTesteNome!, { exact: true })).toBeVisible();
  await page.screenshot({ path: 'playwright/results/evidence/orcamento-identificacao-autenticada.png', fullPage: true });
  const criarProposta = page.waitForResponse(response => response.url().includes('/v1/propostas-orcamento') && response.request().method() === 'POST');
  await page.getByRole('button', { name: 'Continuar' }).click();
  const propostaCriada = await criarProposta;
  expect(propostaCriada.ok(), `Falha ao criar rascunho: HTTP ${propostaCriada.status()}`).toBeTruthy();
  const respostaProposta = await propostaCriada.json();
  propostaTesteId = respostaProposta.data?.id || respostaProposta.id;
  await expect(page.getByRole('heading', { name: 'Descreva o diagnóstico' })).toBeVisible();
  const numero = (await page.locator('main header p').innerText()).match(/ORC-[A-Z0-9]+/)?.[0];
  numeroTeste = numero;
  expect(numero).toBeTruthy();
  await page.getByPlaceholder(/Descreva o problema/).fill(diagnostico);
  await page.getByRole('button', { name: 'Continuar' }).click();
  await expect(page.getByRole('heading', { name: 'Serviços', exact: true })).toBeVisible();
  await page.screenshot({ path: 'playwright/results/evidence/orcamento-servicos-catalogo-autenticado.png', fullPage: true });

  await page.getByText('Adicionar serviço digitado').click();
  await page.getByPlaceholder('Descrição').fill(descricao);
  await page.getByPlaceholder('Valor unitário').first().fill('125');
  await page.getByRole('button', { name: 'Adicionar', exact: true }).click();
  await expect(page.getByText(descricao)).toBeVisible();
  const quantidade = page.getByRole('spinbutton', { name: `Quantidade de ${descricao}` });
  await quantidade.fill('2');
  await quantidade.press('Tab');
  const desconto = page.getByRole('spinbutton', { name: `Desconto de ${descricao}` });
  await desconto.fill('10');
  await desconto.press('Tab');
  await expect(page.getByText('R$ 225,00')).toBeVisible({ timeout: 10_000 });
  await page.getByRole('button', { name: 'Continuar' }).click();
  await expect(page.getByRole('heading', { name: 'Peças e materiais' })).toBeVisible();
  await page.getByText('Adicionar peça temporária').click();
  await page.getByPlaceholder('Descrição').fill(`${descricao} PECA`);
  await page.getByPlaceholder('Valor unitário').fill('50');
  await page.getByRole('combobox').nth(1).selectOption({ label: descricao });
  await page.getByRole('button', { name: 'Adicionar', exact: true }).click();
  await expect(page.getByText(`${descricao} PECA`)).toBeVisible();
  await expect(page.getByRole('row').filter({ hasText: `${descricao} PECA` })).toContainText('R$ 50,00');
  await page.getByRole('button', { name: 'Continuar' }).click();
  await expect(page.getByRole('heading', { name: 'Revise a proposta' })).toBeVisible();
  await expect(page.getByText('Total: R$ 275,00')).toBeVisible({ timeout: 10_000 });
  const pdfResponsePromise = page.waitForResponse(response => /\/v1\/propostas-orcamento\/\d+\/pdf(?:\?|$)/.test(response.url()));
  await page.getByRole('button', { name: 'Baixar PDF' }).click();
  const pdfResponse = await pdfResponsePromise;
  expect(pdfResponse.status(), `PDF retornou HTTP ${pdfResponse.status()}`).toBe(200);
  expect(pdfResponse.headers()['content-type']).toContain('application/pdf');
  const pdf = await pdfResponse.body();
  expect(pdf.subarray(0, 4).toString()).toBe('%PDF');
  await page.screenshot({ path: 'playwright/results/evidence/orcamento-itens-autenticado.png', fullPage: true });

  await page.goto('/orcamento/orcamento', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: 'Orçamentos' })).toBeVisible();
  await expect(page.getByText(diagnostico)).toHaveCount(0);
  const linha = page.getByRole('row').filter({ hasText: numero! });
  await expect(linha).toBeVisible();
  await expect(linha).toHaveCount(1);
  await page.getByRole('button', { name: 'Filtrar' }).click();
  await page.getByLabel('Filtrar por status').selectOption('RASCUNHO');
  await page.getByRole('textbox', { name: 'Pesquisar orçamentos' }).fill(numero!);
  await expect(page.getByRole('row').filter({ hasText: numero! })).toHaveCount(1);
  await page.getByRole('button', { name: 'Limpar filtros' }).click();
  await page.screenshot({ path: 'playwright/results/evidence/orcamento-rascunho-persistido.png', fullPage: true });
  const exclusaoPromise = page.waitForResponse(response => response.request().method() === 'DELETE' && /\/v1\/propostas-orcamento\/\d+(?:\?|$)/.test(response.url()));
  await linha.getByRole('button', { name: `Excluir orçamento ${numero}` }).click();
  const dialogoExclusao = page.getByRole('dialog');
  await expect(dialogoExclusao).toBeVisible();
  await dialogoExclusao.getByRole('button', { name: 'Excluir', exact: true }).click();
  const exclusao = await exclusaoPromise;
  const idExcluido = new URL(exclusao.url()).pathname.split('/').pop();
  expect(idExcluido, `A lixeira excluiu o registro ${idExcluido}; o teste criou ${propostaTesteId} (${numero}).`).toBe(String(propostaTesteId));
  expect(exclusao.status(), `Exclusão recusada pelo servidor: HTTP ${exclusao.status()}`).toBe(204);
  await expect.poll(async () => (await page.request.get(`${apiBase}/v1/propostas-orcamento/${propostaTesteId}`, { headers: headersTeste })).status()).toBe(404);
  await expect(page.getByText(numero!)).toHaveCount(0);
  numeroTeste = undefined; propostaTesteId = undefined;
});

test('link público não exige sessão e rejeita token inválido', { tag: ["@regression","@oficina","@orcamento","@security","@public"] }, async ({ browser }, testInfo) => {
  const baseURL = String(testInfo.project.use.baseURL ?? 'http://127.0.0.1:4200');
  const context = await browser.newContext({ baseURL, storageState: { cookies: [], origins: [] } });
  const page = await context.newPage();
  const tokenInvalido = `token-invalido-${Date.now()}`;
  const respostaApi = page.waitForResponse(response => response.url().includes('/v1/propostas-orcamento/publico/') && response.request().method() === 'GET');
  try {
    await page.goto(`/proposta/${tokenInvalido}`, { waitUntil: 'domcontentloaded' });
    await expect(page).toHaveURL(new RegExp(`/proposta/${tokenInvalido}$`));
    await expect(page.getByRole('article').getByText(/link da proposta inválido/i)).toBeVisible({ timeout: 20_000 });
    expect((await respostaApi).status()).toBe(404);
  } finally {
    await context.close();
  }
});

test('listagem e primeiro passo do orçamento são acessíveis e refluem em telas estreitas', { tag: ["@regression","@oficina","@orcamento","@a11y","@visual"] }, async ({ page }) => {
  await page.goto('/orcamento/orcamento', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: 'Orçamentos' })).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText('Carregando orçamentos…')).toBeHidden({ timeout: 20_000 });
  for (const largura of [320, 768, 1440]) {
    await page.setViewportSize({ width: largura, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth), `listagem sem overflow global em ${largura}px`)
      .toBeLessThanOrEqual(largura);
    await page.screenshot({ path: `playwright/results/evidence/orcamento-lista-${largura}.png`, fullPage: true });
  }
  const axeLista = await new AxeBuilder({ page }).analyze();
  expect(axeLista.violations.map(v => `${v.id}: ${v.help}`)).toEqual([]);

  await page.getByRole('button', { name: /Gerar orçamento/ }).click();
  await expect(page.getByRole('heading', { name: 'Novo orçamento' })).toBeVisible();
  await expect(page.getByText('Carregando empresa…')).toBeHidden({ timeout: 20_000 });
  await page.setViewportSize({ width: 320, height: 900 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth), 'primeira etapa sem overflow global em 320px')
    .toBeLessThanOrEqual(320);
  const axeWizard = await new AxeBuilder({ page }).analyze();
  expect(axeWizard.violations.map(v => `${v.id}: ${v.help}`)).toEqual([]);
  await page.screenshot({ path: 'playwright/results/evidence/orcamento-primeira-etapa-320.png', fullPage: true });
});
