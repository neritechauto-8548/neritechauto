import { expect, test, type Page } from '../../../playwright/fixtures/index';

async function credenciaisDaSessao(page: Page) {
  return page.evaluate(() => {
    const token = JSON.parse(localStorage.getItem('ng-matero-token') ?? 'null');
    const bruto = JSON.parse(localStorage.getItem('tenantId') ?? 'null');
    const tenantId = typeof bruto === 'object' ? bruto?.id ?? bruto?.empresaId ?? bruto?.tenantId : bruto;
    return { token: token?.access_token ?? token?.accessToken, tenantId: Number(tenantId) };
  });
}

function corpo<T>(payload: any): T {
  return (payload?.data ?? payload) as T;
}

function itens(payload: any): any[] {
  const resultado = corpo<any>(payload);
  return Array.isArray(resultado) ? resultado : resultado?.content ?? [];
}

test('Agenda lista, atualiza e cancela mantendo o histórico no PostgreSQL DEV', {
  tag: ['@regression', '@write', '@atendimento', '@agendamento', '@security', '@multiempresa', '@visual', '@a11y'],
}, async ({ page, apiURL, ambiente }, info) => {
  test.skip(ambiente !== 'dev', 'Este fluxo cria e remove dados sintéticos somente no DEV.');
  test.setTimeout(120_000);

  const chamadasAuxiliares: string[] = [];
  page.on('request', request => {
    const caminho = new URL(request.url()).pathname;
    if (caminho.endsWith('/v1/rh/mecanicos') || caminho.includes('/v1/clientes')) {
      chamadasAuxiliares.push(caminho);
    }
  });
  await page.goto('/agendamento/calendario', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { level: 1, name: 'Calendário da Oficina' })).toBeVisible();
  expect(chamadasAuxiliares, 'a Agenda deve carregar a projeção sem consultar listas auxiliares').toEqual([]);
  const sessao = await credenciaisDaSessao(page);
  expect(sessao.token).toBeTruthy();
  expect(sessao.tenantId).toBeGreaterThan(0);
  const headers = {
    Authorization: `Bearer ${sessao.token}`,
    'X-Tenant-Id': String(sessao.tenantId),
  };
  const sufixo = String(Date.now());
  const nomeCliente = `Cliente QA Agenda ${sufixo}`;
  const numeroAgendamento = `AGQA${sufixo}`.slice(0, 20);
  const data = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  let clienteId: number | undefined;
  let agendamentoId: number | undefined;
  const falhasDeAgenda: number[] = [];
  page.on('response', response => {
    const caminho = new URL(response.url()).pathname;
    if (caminho.includes('/v1/agendamentos/empresa/') && response.status() >= 400) {
      falhasDeAgenda.push(response.status());
    }
  });

  try {
    const clientesAnterioresResponse = await page.request.get(
      `${apiURL}/v1/clientes?busca=Cliente%20QA%20Agenda&size=1000&page=0`, { headers, timeout: 10_000 },
    );
    expect(clientesAnterioresResponse.status()).toBe(200);
    const clientesAnteriores = itens(await clientesAnterioresResponse.json()).filter(item =>
      String(item.nomeCompleto || '').startsWith('Cliente QA Agenda '));
    if (clientesAnteriores.length) {
      const agendamentosAnterioresResponse = await page.request.get(
        `${apiURL}/v1/agendamentos/empresa/${sessao.tenantId}`, { headers, timeout: 10_000 },
      );
      expect(agendamentosAnterioresResponse.status()).toBe(200);
      const idsClientesAnteriores = new Set(clientesAnteriores.map(item => Number(item.id)));
      for (const antigo of itens(await agendamentosAnterioresResponse.json()).filter(item =>
        idsClientesAnteriores.has(Number(item.clienteId)) && String(item.numeroAgendamento).startsWith('AGQA'))) {
        const limpezaAgendamento = await page.request.delete(`${apiURL}/v1/agendamentos/${antigo.id}`, { headers, timeout: 10_000 });
        expect([204, 404]).toContain(limpezaAgendamento.status());
      }
      for (const antigo of clientesAnteriores) {
        const limpezaCliente = await page.request.delete(`${apiURL}/v1/clientes/${antigo.id}`, { headers, timeout: 10_000 });
        expect([200, 204, 404]).toContain(limpezaCliente.status());
      }
    }

    const respostaCliente = await page.request.post(`${apiURL}/v1/clientes`, {
      headers, timeout: 10_000,
      data: { tipoCliente: 'PESSOA_FISICA', nomeCompleto: nomeCliente, status: 'ATIVO' },
    });
    expect(respostaCliente.status(), 'cliente sintético deve ser criado no DEV').toBe(201);
    clienteId = Number(corpo<any>(await respostaCliente.json()).id);
    expect(Number.isSafeInteger(clienteId) && clienteId > 0).toBe(true);

    const respostaCriacao = await page.request.post(`${apiURL}/v1/agendamentos`, {
      headers, timeout: 10_000,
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
        problemaRelatado: 'Agendamento sintético para homologação da Agenda',
        status: 'AGENDADO',
        canalAgendamento: 'WHATSAPP',
      },
    });
    expect(respostaCriacao.status(), 'agendamento sintético deve ser criado no DEV').toBe(201);
    agendamentoId = Number(corpo<any>(await respostaCriacao.json()).id);
    expect(Number.isSafeInteger(agendamentoId) && agendamentoId > 0).toBe(true);

    const rotaComTenantDivergente = await page.request.get(
      `${apiURL}/v1/agendamentos/empresa/${sessao.tenantId + 1}/calendario`, { headers },
    );
    expect(rotaComTenantDivergente.status(), 'API não deve aceitar empresa divergente da sessão').toBe(403);
    const respostaCalendario = await page.request.get(`${apiURL}/v1/agendamentos/empresa/${sessao.tenantId}/calendario`, { headers });
    expect(respostaCalendario.status()).toBe(200);
    const resumo = itens(await respostaCalendario.json()).find(item => Number(item.id) === agendamentoId);
    expect(resumo).toMatchObject({ id: agendamentoId, clienteNome: nomeCliente, status: 'AGENDADO' });
    expect(resumo).not.toHaveProperty('observacoesInternas');
    expect(resumo).not.toHaveProperty('observacoesCliente');
    expect(resumo).not.toHaveProperty('valorEstimado');
    const leituraSemSessao = await page.request.get(`${apiURL}/v1/agendamentos/empresa/${sessao.tenantId}/calendario`);
    expect([401, 403], 'API da Agenda deve negar acesso sem sessão autenticada').toContain(leituraSemSessao.status());
    const cancelamentoTenantDivergente = await page.request.patch(`${apiURL}/v1/agendamentos/${agendamentoId}/cancelamento`, {
      headers: { ...headers, 'X-Tenant-Id': String(sessao.tenantId + 1) },
      data: {},
    });
    expect(cancelamentoTenantDivergente.status(), 'API não deve cancelar com empresa divergente da sessão').toBe(403);

    await page.goto('/agendamento/calendario', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { level: 1, name: 'Calendário da Oficina' })).toBeVisible();
    const item = page.getByTestId(`agenda-evento-${agendamentoId}`);
    await expect(item).toBeVisible();
    await item.focus();
    await page.keyboard.press('Enter');
    const detalhe = page.getByRole('dialog', { name: 'Detalhes do Agendamento' });
    await expect(detalhe).toBeVisible();
    await expect(detalhe).toContainText('Agendamento sintético para homologação da Agenda');

    for (const width of [320, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      const caixaDialogo = await detalhe.boundingBox();
      expect(caixaDialogo, `o detalhe deve estar visível em ${width}px`).not.toBeNull();
      expect(caixaDialogo!.x, `o detalhe não deve ultrapassar a esquerda em ${width}px`).toBeGreaterThanOrEqual(0);
      expect(caixaDialogo!.x + caixaDialogo!.width, `o detalhe não deve ultrapassar a direita em ${width}px`).toBeLessThanOrEqual(width);
      const medida = await page.locator('body').evaluate(element => ({
        largura: document.documentElement.clientWidth,
        conteudo: element.scrollWidth,
      }));
      expect(medida.conteudo, `a página não deve criar overflow horizontal em ${width}px`).toBeLessThanOrEqual(medida.largura + 1);
      await page.screenshot({ path: info.outputPath(`agenda-${width}.png`) });
    }

    await detalhe.getByRole('button', { name: 'Fechar', exact: true }).click();
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.getByRole('button', { name: 'Semana', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Semana', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await page.getByRole('button', { name: 'Dia', exact: true }).click();
    await page.getByRole('button', { name: 'Mês', exact: true }).click();

    const requisicaoAtualizacao = page.waitForResponse(response => response.request().method() === 'GET'
      && new URL(response.url()).pathname.endsWith(`/v1/agendamentos/empresa/${sessao.tenantId}/calendario`));
    await page.getByRole('button', { name: 'Atualizar agenda' }).click();
    expect((await requisicaoAtualizacao).status()).toBe(200);
    expect(falhasDeAgenda).toEqual([]);

    await item.click();
    await expect(detalhe).toBeVisible();
    const botaoCancelar = detalhe.getByRole('button', { name: /Cancelar Agendamento/ });
    await botaoCancelar.click();
    const confirmacao = page.getByRole('dialog', { name: 'Cancelar agendamento' });
    await expect(confirmacao).toBeVisible();
    const patchCancelamento = page.waitForResponse(response => response.request().method() === 'PATCH'
      && new URL(response.url()).pathname.endsWith(`/v1/agendamentos/${agendamentoId}/cancelamento`), { timeout: 15_000 });
    await confirmacao.getByRole('button', { name: 'Cancelar agendamento', exact: true }).click();
    expect((await patchCancelamento).status()).toBe(200);
    await expect(page.locator('.nt-toast-config').getByText('O registro foi mantido no histórico com status CANCELADO.')).toBeVisible();

    const persistido = await page.request.get(`${apiURL}/v1/agendamentos/${agendamentoId}`, { headers, timeout: 10_000 });
    expect(persistido.status()).toBe(200);
    expect(corpo<any>(await persistido.json())).toMatchObject({ id: agendamentoId, status: 'CANCELADO' });

    const rotaAgenda = '**/api/v1/agendamentos/empresa/*/calendario';
    await page.route(rotaAgenda, route => route.fulfill({ status: 503, contentType: 'application/json', body: '{"message":"Falha DEV simulada"}' }));
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('alert').filter({ has: page.getByRole('button', { name: 'Tentar novamente', exact: true }) }))
      .toContainText('Não foi possível carregar os agendamentos. Tente novamente.');
    await expect(page.locator('.nt-toast-config').getByText('Não foi possível carregar os agendamentos. Tente novamente.')).toBeVisible();
    await page.unroute(rotaAgenda);
    const respostaRetry = page.waitForResponse(response => response.request().method() === 'GET'
      && new URL(response.url()).pathname.endsWith(`/v1/agendamentos/empresa/${sessao.tenantId}/calendario`));
    await page.getByRole('button', { name: 'Tentar novamente', exact: true }).click();
    expect((await respostaRetry).status()).toBe(200);

    await page.route(rotaAgenda, async route => {
      await new Promise(resolve => setTimeout(resolve, 500));
      await route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
    });
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.getByText('Carregando agenda…', { exact: true })).toBeVisible();
    await expect(page.getByText('Carregando agenda…', { exact: true })).toBeHidden();
    await page.getByRole('button', { name: 'Dia', exact: true }).click();
    await expect(page.getByText('Nenhum agendamento para este dia.', { exact: true })).toBeVisible();
  } finally {
    if (agendamentoId) {
      const limpezaAgendamento = await page.request.delete(`${apiURL}/v1/agendamentos/${agendamentoId}`, { headers, timeout: 10_000 });
      expect([204, 404]).toContain(limpezaAgendamento.status());
    }
    if (clienteId) {
      const limpezaCliente = await page.request.delete(`${apiURL}/v1/clientes/${clienteId}`, { headers, timeout: 10_000 });
      expect([200, 204, 404]).toContain(limpezaCliente.status());
    }
  }
});
