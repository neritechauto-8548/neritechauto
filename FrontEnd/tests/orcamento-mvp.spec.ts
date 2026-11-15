import { test, expect } from '@playwright/test';
import path from 'path';

test.use({
  baseURL: 'http://localhost:4200',
  storageState: path.resolve(__dirname, '../playwright/.auth/compras.json'),
  viewport: { width: 1440, height: 1000 },
});

let numeroTeste: string | undefined;
let propostaTesteId: number | undefined;
let clienteTesteId: number | undefined;
let veiculoTesteId: number | undefined;
let headersTeste: Record<string, string> | undefined;
let clienteTesteNome: string | undefined;
test.afterEach(async ({ page }) => {
  if (numeroTeste) {
    await page.goto('/orcamento/orcamento', { waitUntil: 'domcontentloaded' });
    const row = page.getByRole('row').filter({ hasText: numeroTeste });
    if (await row.count()) {
      await row.getByRole('button', { name: `Excluir orçamento ${numeroTeste}` }).click();
      await page.getByRole('button', { name: 'Excluir', exact: true }).last().click();
    }
  }
  if (headersTeste && propostaTesteId) { const r = await page.request.delete(`http://localhost:8080/api/v1/propostas-orcamento/${propostaTesteId}`, { headers: headersTeste }); expect([200,204,404]).toContain(r.status()); }
  if (headersTeste && veiculoTesteId) { const r = await page.request.delete(`http://localhost:8080/api/v1/veiculos/${veiculoTesteId}`, { headers: headersTeste }); expect([200,204,404,409]).toContain(r.status()); if(r.status()===409) console.info(`Limpeza segura preservou veículo de teste vinculado (HTTP 409, id ${veiculoTesteId}).`); }
  if (headersTeste && clienteTesteId) { const r = await page.request.delete(`http://localhost:8080/api/v1/clientes/${clienteTesteId}`, { headers: headersTeste }); expect([200,204,404,409]).toContain(r.status()); if(r.status()===409) console.info(`Limpeza segura preservou cliente de teste vinculado (HTTP 409, id ${clienteTesteId}).`); }
  numeroTeste = undefined; propostaTesteId = undefined; veiculoTesteId = undefined; clienteTesteId = undefined; headersTeste = undefined; clienteTesteNome = undefined;
});

test('cria, consulta, atualiza e exclui rascunho de proposta pela interface autenticada', async ({ page }) => {
  const diagnostico = `TESTE_MVP_ORCAMENTO_${Date.now()}`;
  const descricao = `TESTE_MVP_SERVICO_${Date.now()}`;
  test.setTimeout(180_000);
  await page.goto('/orcamento/orcamento', { waitUntil: 'domcontentloaded' });
  if (!(await page.getByRole('heading', { name: 'Orçamentos' }).isVisible().catch(() => false))) {
    const email = process.env.NERITECH_MVP_USER;
    const senha = process.env.NERITECH_MVP_PASSWORD;
    expect(email && senha, 'A sessão local não autoriza Orçamentos; credenciais de teste não foram configuradas no executor.').toBeTruthy();
    await page.goto('/auth/login', { waitUntil: 'domcontentloaded' });
    await page.locator('#email').fill(email!);
    await page.locator('#password').fill(senha!);
    await page.getByRole('button', { name: /Acessar/ }).click();
    await expect(page.getByRole('link', { name: 'NERITECH AUTO' })).toBeVisible({ timeout: 20_000 });
    await page.context().storageState({ path: path.resolve(__dirname, '../playwright/.auth/compras.json') });
    await page.goto('/orcamento/orcamento', { waitUntil: 'domcontentloaded' });
  }
  await expect(page.getByRole('heading', { name: 'Orçamentos' })).toBeVisible({ timeout: 30_000 });
  await page.screenshot({ path: 'playwright/artifacts/orcamento-lista-autenticada.png', fullPage: true });
  const sessao = await page.evaluate(() => {
    const estado = JSON.parse(localStorage.getItem('ng-matero-token') || '{}');
    const parte = estado.access_token?.split('.')[1];
    const payload = parte ? JSON.parse(atob(parte.replace(/-/g, '+').replace(/_/g, '/'))) : {};
    return { token: estado.access_token, empresa: payload.empresaId || payload.tenantId };
  });
  expect(sessao.token && sessao.empresa).toBeTruthy();
  headersTeste = { Authorization: `Bearer ${sessao.token}`, 'X-Tenant-Id': String(sessao.empresa) };
  const fixturesResponse = await page.request.get('http://localhost:8080/api/v1/propostas-orcamento?page=0&size=100&search=TESTE_MVP_CLIENTE_', { headers: headersTeste });
  expect(fixturesResponse.ok(), `Falha ao consultar dependências de teste: HTTP ${fixturesResponse.status()}`).toBeTruthy();
  const respostaFixtures = await fixturesResponse.json();
  const fixtureExistente = ((respostaFixtures.data?.content || respostaFixtures.content || []) as any[]).find((p: any) => p.status === 'RASCUNHO' && p.clienteNome?.startsWith('TESTE_MVP_CLIENTE_'));
  let placaTeste: string;
  if (fixtureExistente) {
    clienteTesteNome = fixtureExistente.clienteNome;
    placaTeste = fixtureExistente.placa;
  } else {
    clienteTesteNome = `TESTE_MVP_CLIENTE_${Date.now()}`;
    const respostaCliente = await page.request.post('http://localhost:8080/api/v1/clientes', { headers: headersTeste, data: { tipoCliente: 'PESSOA_FISICA', nomeCompleto: clienteTesteNome, status: 'ATIVO' } });
    expect(respostaCliente.ok(), `Falha ao preparar cliente de teste: HTTP ${respostaCliente.status()}`).toBeTruthy();
    const clienteCriado = await respostaCliente.json();
    clienteTesteId = clienteCriado.id || clienteCriado.data?.id;
    expect(clienteTesteId).toBeTruthy();
    placaTeste = `TST${String(Date.now()).slice(-7)}`;
    const respostaVeiculo = await page.request.post('http://localhost:8080/api/v1/veiculos', { headers: headersTeste, data: { clienteId: clienteTesteId, placa: placaTeste, status: 'ATIVO', quilometragemAtual: 0, tipoVeiculo: 'TESTE_MVP' } });
    expect(respostaVeiculo.ok(), `Falha ao preparar veículo de teste: HTTP ${respostaVeiculo.status()}`).toBeTruthy();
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
  await page.screenshot({ path: 'playwright/artifacts/orcamento-identificacao-autenticada.png', fullPage: true });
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
  await page.screenshot({ path: 'playwright/artifacts/orcamento-servicos-catalogo-autenticado.png', fullPage: true });

  await page.getByText('Adicionar serviço digitado').click();
  await page.getByPlaceholder('Descrição').fill(descricao);
  await page.getByPlaceholder('Valor unitário').first().fill('125');
  await page.getByRole('button', { name: 'Adicionar', exact: true }).click();
  await expect(page.getByText(descricao)).toBeVisible();
  const quantidade = page.getByRole('spinbutton', { name: `Quantidade de ${descricao}` });
  await quantidade.fill('2');
  await quantidade.press('Tab');
  await expect(page.getByText('R$ 250,00')).toBeVisible({ timeout: 10_000 });
  await page.getByRole('button', { name: 'Continuar' }).click();
  await page.getByRole('button', { name: 'Continuar' }).click();
  await expect(page.getByRole('heading', { name: 'Revise a proposta' })).toBeVisible();
  const pdfResponsePromise = page.waitForResponse(response => /\/v1\/propostas-orcamento\/\d+\/pdf(?:\?|$)/.test(response.url()));
  await page.getByRole('button', { name: 'Baixar PDF' }).click();
  const pdfResponse = await pdfResponsePromise;
  expect(pdfResponse.status(), `PDF retornou HTTP ${pdfResponse.status()}`).toBe(200);
  expect(pdfResponse.headers()['content-type']).toContain('application/pdf');
  const pdf = await pdfResponse.body();
  expect(pdf.subarray(0, 4).toString()).toBe('%PDF');
  await page.screenshot({ path: 'playwright/artifacts/orcamento-itens-autenticado.png', fullPage: true });

  await page.goto('/orcamento/orcamento', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: 'Orçamentos' })).toBeVisible();
  await expect(page.getByText(diagnostico)).toHaveCount(0);
  const linha = page.getByRole('row').filter({ hasText: numero! });
  await expect(linha).toBeVisible();
  await expect(linha).toHaveCount(1);
  await page.screenshot({ path: 'playwright/artifacts/orcamento-rascunho-persistido.png', fullPage: true });
  const exclusaoPromise = page.waitForResponse(response => response.request().method() === 'DELETE' && /\/v1\/propostas-orcamento\/\d+(?:\?|$)/.test(response.url()));
  await linha.getByRole('button', { name: `Excluir orçamento ${numero}` }).click();
  const dialogoExclusao = page.getByRole('dialog');
  await expect(dialogoExclusao).toBeVisible();
  await dialogoExclusao.getByRole('button', { name: 'Excluir', exact: true }).click();
  const exclusao = await exclusaoPromise;
  const idExcluido = new URL(exclusao.url()).pathname.split('/').pop();
  expect(idExcluido, `A lixeira excluiu o registro ${idExcluido}; o teste criou ${propostaTesteId} (${numero}).`).toBe(String(propostaTesteId));
  expect(exclusao.status(), `Exclusão recusada pelo servidor: HTTP ${exclusao.status()}`).toBe(204);
  await expect.poll(async () => (await page.request.get(`http://localhost:8080/api/v1/propostas-orcamento/${propostaTesteId}`, { headers: headersTeste })).status()).toBe(404);
  await expect(page.getByText(numero!)).toHaveCount(0);
  numeroTeste = undefined; propostaTesteId = undefined;
});
