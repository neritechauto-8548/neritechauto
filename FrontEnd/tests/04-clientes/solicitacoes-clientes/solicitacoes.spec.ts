import { expect, test, type Page } from '../../../playwright/fixtures/index';
import { violacoesAxeWcagAaNosTemas } from '../gerenciar-clientes/axe-helper';

async function garantirLoginReal(page: Page): Promise<void> {
  await page.goto('/cliente/solicitacoes', { waitUntil: 'domcontentloaded' });
  if (new URL(page.url()).pathname.includes('/auth/login')) {
    const usuario = process.env.PLAYWRIGHT_DEV_ADMIN_USER;
    const senha = process.env.PLAYWRIGHT_DEV_ADMIN_PASSWORD;
    if (!usuario || !senha) throw new Error('Credenciais privadas do administrador DEV não estão disponíveis.');
    await page.locator('#email').fill(usuario);
    await page.locator('#password').fill(senha);
    const respostaLogin = page.waitForResponse(response => response.request().method() === 'POST'
      && new URL(response.url()).pathname.endsWith('/api/auth/login'));
    await page.getByRole('button', { name: /acessar/i }).click();
    expect((await respostaLogin).status()).toBe(200);
    await page.waitForURL(url => !url.pathname.includes('/auth/login'), { timeout: 30_000 });
    await page.goto('/cliente/solicitacoes', { waitUntil: 'domcontentloaded' });
  }
  await expect(page.getByRole('heading', { level: 1, name: /Solicitações de agendamento/ })).toBeVisible();
}

async function credenciaisDaSessao(page: Page) {
  return page.evaluate(() => {
    const token = JSON.parse(localStorage.getItem('ng-matero-token') ?? 'null');
    const tenant = JSON.parse(localStorage.getItem('tenantId') ?? 'null');
    const tenantId = typeof tenant === 'object' ? tenant?.id ?? tenant?.empresaId ?? tenant?.tenantId : tenant;
    return { token: token?.access_token, tenantId: Number(tenantId) };
  });
}

function registros<T>(payload: any): T[] {
  const resultado = payload?.data ?? payload;
  return Array.isArray(resultado) ? resultado : [];
}

test('consulta e trata solicitação digital com sessão real e persistência DEV', {
  tag: ['@regression', '@write', '@clientes', '@agendamento', '@security', '@multiempresa', '@visual', '@a11y'],
}, async ({ page, apiURL }, info) => {
  test.setTimeout(150_000);
  await garantirLoginReal(page);
  const sessao = await credenciaisDaSessao(page);
  expect(sessao.token).toBeTruthy();
  expect(sessao.tenantId).toBeGreaterThan(0);
  const headers = {
    Authorization: `Bearer ${sessao.token}`,
    'X-Tenant-Id': String(sessao.tenantId),
  };
  const sufixo = String(Date.now());
  const nomeCliente = `Cliente Solicitações QA ${sufixo}`;
  const numeroAgendamento = `SOLQA${sufixo}`;
  const data = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const dataLegivel = new Date(`${data}T12:00:00`).toLocaleDateString('pt-BR');
  let clienteId: number | undefined;
  let agendamentoId: number | undefined;
  let agendamentoRecusadoId: number | undefined;

  try {
    const respostaMassaAnterior = await page.request.get(`${apiURL}/v1/agendamentos/solicitacoes`, { headers, timeout: 10_000 });
    expect(respostaMassaAnterior.status()).toBe(200);
    const massaAnterior = registros<any>(await respostaMassaAnterior.json()).filter(item =>
      String(item.numeroAgendamento || '').startsWith('SOLQA')
      && String(item.nomeCliente || '').startsWith('Cliente Solicitações QA '));
    const clientesAnteriores = new Set<number>(massaAnterior.map(item => Number(item.clienteId)).filter(Number.isSafeInteger));
    for (const antiga of massaAnterior) {
      const remocaoAntiga = await page.request.delete(`${apiURL}/v1/agendamentos/${antiga.id}`, { headers, timeout: 10_000 });
      expect([204, 404]).toContain(remocaoAntiga.status());
    }
    for (const idAntigo of clientesAnteriores) {
      const remocaoClienteAntigo = await page.request.delete(`${apiURL}/v1/clientes/${idAntigo}`, { headers, timeout: 10_000 });
      expect([200, 204, 404]).toContain(remocaoClienteAntigo.status());
    }

    const respostaCliente = await page.request.post(`${apiURL}/v1/clientes`, {
      headers,
      data: { tipoCliente: 'PESSOA_FISICA', nomeCompleto: nomeCliente, status: 'ATIVO' },
    });
    expect(respostaCliente.status(), 'cliente QA deve ser criado pela API DEV autenticada').toBe(201);
    const cliente = await respostaCliente.json();
    clienteId = Number(cliente?.data?.id ?? cliente?.id);
    expect(Number.isSafeInteger(clienteId) && clienteId > 0).toBe(true);

    const respostaCriacao = await page.request.post(`${apiURL}/v1/agendamentos`, {
      headers,
      data: {
        empresaId: sessao.tenantId,
        numeroAgendamento,
        clienteId,
        veiculoId: null,
        dataAgendamento: data,
        horaInicio: '10:15:00',
        horaFim: '11:15:00',
        duracaoEstimadaMinutos: 60,
        servicosSolicitados: 'Revisão preventiva QA',
        problemaRelatado: 'Ruído QA de diagnóstico',
        observacoesCliente: 'Entrada de teste automatizado',
        status: 'AGENDADO',
        canalAgendamento: 'SITE',
      },
    });
    expect(respostaCriacao.status(), 'solicitação QA deve ser criada pela API DEV autenticada').toBe(201);
    const agendamento = await respostaCriacao.json();
    agendamentoId = Number(agendamento?.data?.id ?? agendamento?.id);
    expect(Number.isSafeInteger(agendamentoId) && agendamentoId > 0).toBe(true);

    const respostaCriacaoRecusa = await page.request.post(`${apiURL}/v1/agendamentos`, {
      headers,
      data: {
        empresaId: sessao.tenantId,
        numeroAgendamento: `${numeroAgendamento}R`,
        clienteId,
        veiculoId: null,
        dataAgendamento: data,
        horaInicio: '11:30:00',
        horaFim: '12:30:00',
        duracaoEstimadaMinutos: 60,
        servicosSolicitados: 'Avaliação QA de recusa',
        problemaRelatado: 'Teste de recusa QA',
        observacoesCliente: 'Solicitação sintética para validar recusa',
        status: 'AGENDADO',
        canalAgendamento: 'APP',
      },
    });
    expect(respostaCriacaoRecusa.status()).toBe(201);
    const agendamentoRecusado = await respostaCriacaoRecusa.json();
    agendamentoRecusadoId = Number(agendamentoRecusado?.data?.id ?? agendamentoRecusado?.id);
    expect(Number.isSafeInteger(agendamentoRecusadoId) && agendamentoRecusadoId > 0).toBe(true);

    const respostaLista = await page.request.get(`${apiURL}/v1/agendamentos/solicitacoes`, { headers });
    expect(respostaLista.status()).toBe(200);
    expect(headers.Authorization).toMatch(/^Bearer\s+\S+$/);
    const listaApi = registros<any>(await respostaLista.json());
    const pedidoApi = listaApi.find(item => Number(item.id) === agendamentoId);
    expect(pedidoApi).toMatchObject({
      empresaId: sessao.tenantId,
      numeroAgendamento,
      clienteId,
      nomeCliente,
      dataAgendamento: data,
      status: 'AGENDADO',
    });
    expect(pedidoApi?.empresaNome).toBeTruthy();
    expect(pedidoApi).not.toHaveProperty('observacoesInternas');
    expect(pedidoApi).not.toHaveProperty('mecanicoAlocadoId');
    expect(pedidoApi).not.toHaveProperty('valorEstimado');

    const headersTenantDivergente = { ...headers, 'X-Tenant-Id': String(sessao.tenantId + 1) };
    const leituraCruzada = await page.request.get(`${apiURL}/v1/agendamentos/solicitacoes`, { headers: headersTenantDivergente });
    expect(leituraCruzada.status(), 'a sessão não deve ler com cabeçalho de outra empresa').toBe(403);
    const alteracaoCruzada = await page.request.patch(`${apiURL}/v1/agendamentos/solicitacoes/${agendamentoId}/status`, {
      headers: headersTenantDivergente,
      data: { status: 'RECUSADO' },
    });
    expect(alteracaoCruzada.status(), 'a sessão não deve alterar com cabeçalho de outra empresa').toBe(403);

    await page.goto('/cliente/solicitacoes', { waitUntil: 'commit' });
    await expect(page.getByRole('heading', { level: 1, name: /Solicitações de agendamento/ })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Calendário', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await page.getByRole('button', { name: 'Lista', exact: true }).click();
    const pesquisa = page.getByRole('searchbox', { name: 'Buscar solicitação', exact: true });
    await pesquisa.fill(nomeCliente);
    const linha = page.getByTestId(`solicitacao-${agendamentoId}`);
    await expect(linha).toBeVisible();
    await expect(linha).toContainText(dataLegivel);
    await expect(linha).toContainText('Pendente');
    await expect(linha).toContainText('Veículo não informado');

    for (const width of [320, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      const areaTela = await page.locator('.solicitacoes-page').evaluate(element => ({
        largura: element.clientWidth,
        conteudo: element.scrollWidth,
      }));
      expect(areaTela.conteudo, `a tela não deve criar overflow próprio em ${width}px`).toBeLessThanOrEqual(areaTela.largura + 1);
      await page.screenshot({ path: info.outputPath(`lista-${width}.png`) });
    }

    await linha.locator('.row-open').focus();
    await page.keyboard.press('Enter');
    const detalhe = page.getByRole('dialog', { name: 'Detalhes da solicitação' });
    await expect(detalhe).toBeVisible();
    await expect(detalhe).toContainText('Ruído QA de diagnóstico');
    await expect(detalhe).toContainText('Entrada de teste automatizado');
    await expect(detalhe).toContainText(dataLegivel);

    const violacoes = await violacoesAxeWcagAaNosTemas(page, ['.solicitacoes-page', '.solicitacao-dialog']);

    await page.setViewportSize({ width: 320, height: 900 });
    const caixaDetalhe = await detalhe.boundingBox();
    expect(caixaDetalhe).not.toBeNull();
    expect(caixaDetalhe!.x).toBeGreaterThanOrEqual(0);
    expect(caixaDetalhe!.x + caixaDetalhe!.width).toBeLessThanOrEqual(320);
    await page.screenshot({ path: info.outputPath('detalhe-320.png') });
    await page.setViewportSize({ width: 768, height: 900 });
    const caixaDetalheTablet = await detalhe.boundingBox();
    expect(caixaDetalheTablet).not.toBeNull();
    expect(caixaDetalheTablet!.x).toBeGreaterThanOrEqual(0);
    expect(caixaDetalheTablet!.x + caixaDetalheTablet!.width).toBeLessThanOrEqual(768);
    await page.screenshot({ path: info.outputPath('detalhe-768.png') });
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.screenshot({ path: info.outputPath('detalhe-1440.png') });

    await detalhe.getByRole('button', { name: 'Confirmar solicitação', exact: true }).click();
    const confirmacao = page.getByRole('dialog', { name: 'Confirmar solicitação' });
    await expect(confirmacao).toBeVisible();
    const patchConfirmacao = page.waitForResponse(response => response.request().method() === 'PATCH'
      && new URL(response.url()).pathname.endsWith(`/v1/agendamentos/solicitacoes/${agendamentoId}/status`));
    await confirmacao.getByRole('button', { name: 'Confirmar', exact: true }).click();
    expect((await patchConfirmacao).status()).toBe(200);
    await expect(detalhe.getByText('Confirmado', { exact: true })).toBeVisible();

    const respostaPersistida = await page.request.get(`${apiURL}/v1/agendamentos/solicitacoes`, { headers });
    expect(respostaPersistida.status()).toBe(200);
    const registroPersistido = registros<any>(await respostaPersistida.json()).find(item => Number(item.id) === agendamentoId);
    expect(registroPersistido?.status).toBe('CONFIRMADO');

    await detalhe.getByRole('button', { name: 'Cancelar agendamento', exact: true }).click();
    const confirmacaoCancelamento = page.getByRole('dialog', { name: 'Cancelar solicitação' });
    await expect(confirmacaoCancelamento).toBeVisible();
    const patchCancelamento = page.waitForResponse(response => response.request().method() === 'PATCH'
      && new URL(response.url()).pathname.endsWith(`/v1/agendamentos/solicitacoes/${agendamentoId}/status`));
    await confirmacaoCancelamento.getByRole('button', { name: 'Cancelar solicitação', exact: true }).click();
    expect((await patchCancelamento).status()).toBe(200);
    const respostaFinal = await page.request.get(`${apiURL}/v1/agendamentos/solicitacoes`, { headers });
    expect(registros<any>(await respostaFinal.json()).find(item => Number(item.id) === agendamentoId)?.status).toBe('CANCELADO');

    await detalhe.getByRole('button', { name: 'Fechar detalhes da solicitação' }).click();
    await pesquisa.fill(`${numeroAgendamento}R`);
    const linhaRecusa = page.getByTestId(`solicitacao-${agendamentoRecusadoId}`);
    await expect(linhaRecusa).toBeVisible();
    await linhaRecusa.locator('.row-open').click();
    const detalheRecusa = page.getByRole('dialog', { name: 'Detalhes da solicitação' });
    await detalheRecusa.getByRole('button', { name: 'Recusar', exact: true }).click();
    const confirmacaoRecusa = page.getByRole('dialog', { name: 'Recusar solicitação' });
    await expect(confirmacaoRecusa).toBeVisible();
    const patchRecusa = page.waitForResponse(response => response.request().method() === 'PATCH'
      && new URL(response.url()).pathname.endsWith(`/v1/agendamentos/solicitacoes/${agendamentoRecusadoId}/status`));
    await confirmacaoRecusa.getByRole('button', { name: 'Recusar', exact: true }).click();
    expect((await patchRecusa).status()).toBe(200);
    const respostaRecusaPersistida = await page.request.get(`${apiURL}/v1/agendamentos/solicitacoes`, { headers });
    expect(registros<any>(await respostaRecusaPersistida.json()).find(item => Number(item.id) === agendamentoRecusadoId)?.status).toBe('RECUSADO');
    expect(violacoes.claro, 'WCAG A/AA no tema claro').toEqual([]);
    expect(violacoes.escuro, 'WCAG A/AA no tema escuro').toEqual([]);
  } finally {
    if (agendamentoRecusadoId) {
      const remocaoAgendamentoRecusado = await page.request.delete(`${apiURL}/v1/agendamentos/${agendamentoRecusadoId}`, { headers, timeout: 10_000 });
      expect([204, 404]).toContain(remocaoAgendamentoRecusado.status());
    }
    if (agendamentoId) {
      const remocaoAgendamento = await page.request.delete(`${apiURL}/v1/agendamentos/${agendamentoId}`, { headers, timeout: 10_000 });
      expect([204, 404]).toContain(remocaoAgendamento.status());
    }
    if (clienteId) {
      const remocaoCliente = await page.request.delete(`${apiURL}/v1/clientes/${clienteId}`, { headers, timeout: 10_000 });
      expect([200, 204, 404]).toContain(remocaoCliente.status());
    }
  }
});
