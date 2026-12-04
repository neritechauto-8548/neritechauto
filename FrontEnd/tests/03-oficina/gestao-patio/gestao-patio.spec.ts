import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '../../../playwright/fixtures/index';

test('redireciona sessão ausente e bloqueia a API do Pátio sem autenticação', {
  tag: ['@oficina', '@readonly', '@security', '@navigation'],
}, async ({ browser, baseURL, apiURL }) => {
  const contexto = await browser.newContext({ baseURL, storageState: { cookies: [], origins: [] } });
  try {
    const page = await contexto.newPage();
    await page.goto('/patio', { waitUntil: 'domcontentloaded' });
    await expect(page).toHaveURL(/\/auth\/login(?:\?|$)/);

    const resposta = await contexto.request.get(`${apiURL}/v1/patio/atividades`);
    expect([401, 403]).toContain(resposta.status());
    console.log(`API sem sessão: ${resposta.status()} ${new URL(resposta.url()).pathname}`);
  } finally {
    await contexto.close();
  }
});

test('nega consulta do Pátio de outra empresa para usuário autenticado', {
  tag: ['@oficina', '@readonly', '@security', '@multiempresa'],
}, async ({ page, browser, baseURL, apiURL, request }) => {
  const usuarioB = process.env.PLAYWRIGHT_DEV_EMPRESA_B_USER;
  const senhaB = process.env.PLAYWRIGHT_DEV_EMPRESA_B_PASSWORD;
  test.skip(!usuarioB || !senhaB, 'A conta QA isolada da segunda empresa não está configurada.');

  await page.goto('/patio', { waitUntil: 'domcontentloaded' });
  const empresaA = await page.evaluate(() => {
    const token = JSON.parse(localStorage.getItem('ng-matero-token') ?? 'null');
    const tenant = JSON.parse(localStorage.getItem('tenantId') ?? 'null');
    const id = typeof tenant === 'object' ? tenant?.id ?? tenant?.empresaId ?? tenant?.tenantId : tenant;
    return { token: token?.access_token, tenantId: Number(id) };
  });
  expect(empresaA.token).toBeTruthy();
  expect(empresaA.tenantId).toBeGreaterThan(0);

  const contextoB = await browser.newContext({ baseURL });
  try {
    const pageB = await contextoB.newPage();
    await pageB.goto('/auth/login', { waitUntil: 'domcontentloaded' });
    await pageB.locator('#email').fill(usuarioB!);
    await pageB.locator('#password').fill(senhaB!);
    const login = pageB.waitForResponse(response =>
      response.request().method() === 'POST' && new URL(response.url()).pathname.endsWith('/api/auth/login'));
    await pageB.getByRole('button', { name: /acessar/i }).click();
    expect((await login).status()).toBe(200);
    await pageB.waitForURL(url => !url.pathname.includes('/auth/login'), { timeout: 30_000 });
    const empresaB = await pageB.evaluate(() => {
      const token = JSON.parse(localStorage.getItem('ng-matero-token') ?? 'null');
      const tenant = JSON.parse(localStorage.getItem('tenantId') ?? 'null');
      const id = typeof tenant === 'object' ? tenant?.id ?? tenant?.empresaId ?? tenant?.tenantId : tenant;
      return { token: token?.access_token, tenantId: Number(id) };
    });
    expect(empresaB.token).toBeTruthy();
    expect(empresaB.tenantId).toBeGreaterThan(0);
    expect(empresaB.tenantId).not.toBe(empresaA.tenantId);

    const resposta = await request.get(`${apiURL}/v1/patio/atividades/opcoes`, {
      headers: {
        Authorization: `Bearer ${empresaB.token}`,
        'X-Tenant-Id': String(empresaA.tenantId),
      },
    });
    expect([401, 403]).toContain(resposta.status());
    console.log(`Tenant cruzado bloqueado: HTTP ${resposta.status()}`);
  } finally {
    await contextoB.close();
  }
});

test('abre Gestão de pátio autenticada e valida as visões e a navegação de datas', {
  tag: ['@oficina', '@readonly', '@navigation', '@responsive', '@smoke'],
}, async ({ page }, testInfo) => {
  const respostas: Array<{ metodo: string; caminho: string; status: number }> = [];
  page.on('response', response => {
    const url = new URL(response.url());
    if (/\/v1\/patio(?:\/|$)/.test(url.pathname)) {
      respostas.push({ metodo: response.request().method(), caminho: url.pathname, status: response.status() });
    }
  });

  await page.goto('/patio', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('.patio-workspace')).toBeVisible();
  await expect(page.getByRole('heading', { level: 1, name: 'Gestão de Pátio' })).toBeVisible();
  await expect(page.getByText('Carregando dados do pátio…')).toBeHidden({ timeout: 30_000 });
  await expect(page.getByRole('navigation', { name: 'Visões do Pátio' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Atividades por status' })).toBeVisible();
  expect(respostas.filter(r => r.metodo === 'GET' && r.status === 200).length).toBeGreaterThanOrEqual(5);
  const acessibilidade = await new AxeBuilder({ page }).include('.patio-workspace').analyze();
  if (acessibilidade.violations.length) {
    console.log(JSON.stringify(acessibilidade.violations.map(violacao => ({
      id: violacao.id,
      elementos: violacao.nodes.map(no => no.target),
    }))));
  }
  expect(acessibilidade.violations.map(v => `${v.id}: ${v.help}`)).toEqual([]);

  const chamadasQuadroInicial = respostas.filter(r => r.metodo === 'GET' && r.caminho === '/api/v1/patio').length;
  const botaoLista = page.getByRole('button', { name: 'Lista', exact: true });
  await botaoLista.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.patio-workspace table')).toBeVisible();
  expect(respostas.filter(r => r.metodo === 'GET' && r.caminho === '/api/v1/patio').length)
    .toBe(chamadasQuadroInicial);

  const pesquisa = page.getByRole('searchbox', { name: 'Buscar atividade' });
  await pesquisa.fill('QA-PATIO-SEM-RESULTADO');
  const respostaFiltrada = page.waitForResponse(response => {
    const url = new URL(response.url());
    return url.pathname.endsWith('/v1/patio/atividades') && url.searchParams.get('busca') === 'QA-PATIO-SEM-RESULTADO';
  });
  await pesquisa.press('Enter');
  expect((await respostaFiltrada).status()).toBe(200);
  await expect(page.getByText('Nenhuma atividade encontrada.')).toBeVisible();

  const filtroOrcamentista = page.getByLabel('Orçamentista');
  const respostaOrcamentista = page.waitForResponse(response => {
    const url = new URL(response.url());
    return url.pathname.endsWith('/v1/patio/atividades') && url.searchParams.has('orcamentistaId');
  });
  await filtroOrcamentista.selectOption({ index: 1 });
  expect((await respostaOrcamentista).status()).toBe(200);

  const filtroPrazo = page.getByLabel('Prazo');
  for (const [valor, label] of [['false', 'No prazo'], ['true', 'Atrasados']]) {
    const respostaPrazo = page.waitForResponse(response => {
      const url = new URL(response.url());
      return url.pathname.endsWith('/v1/patio/atividades') && url.searchParams.get('atrasado') === valor;
    });
    await filtroPrazo.selectOption({ label });
    expect((await respostaPrazo).status()).toBe(200);
  }

  await page.getByRole('button', { name: 'Calendário', exact: true }).click();
  await expect(page.locator('section.calendar')).toBeVisible();
  await page.getByRole('button', { name: '‹', exact: true }).click();
  const dataHoje = await page.evaluate(() => {
    const data = new Date();
    return `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, '0')}-${String(data.getDate()).padStart(2, '0')}`;
  });
  const respostaHoje = page.waitForResponse(response => {
    const url = new URL(response.url());
    const inicio = url.searchParams.get('inicio');
    const fim = url.searchParams.get('fim');
    return url.pathname.endsWith('/v1/patio/atividades')
      && !!inicio && !!fim && inicio <= dataHoje && fim >= dataHoje;
  });
  await page.getByRole('button', { name: 'Hoje', exact: true }).click();
  const hoje = await respostaHoje;
  expect(hoje.status()).toBe(200);
  const parametros = new URL(hoje.url()).searchParams;
  expect(parametros.get('inicio')! <= dataHoje).toBe(true);
  expect(parametros.get('fim')! >= dataHoje).toBe(true);

  const hojeDate = new Date(`${dataHoje}T12:00:00`);
  const pad = (value: number) => String(value).padStart(2, '0');
  const chave = (date: Date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  const ranges: Record<string, [string, string]> = {
    dia: [dataHoje, dataHoje],
    semana: (() => {
      const start = new Date(hojeDate);
      start.setDate(start.getDate() - start.getDay());
      const end = new Date(start);
      end.setDate(end.getDate() + 6);
      return [chave(start), chave(end)];
    })(),
    mes: [chave(new Date(hojeDate.getFullYear(), hojeDate.getMonth(), 1)),
      chave(new Date(hojeDate.getFullYear(), hojeDate.getMonth() + 1, 0))],
    ano: [chave(new Date(hojeDate.getFullYear(), 0, 1)), chave(new Date(hojeDate.getFullYear(), 11, 31))],
  };
  const exibir = page.getByLabel('Exibir');
  for (const escala of ['dia', 'semana', 'mes', 'ano']) {
    const respostaEscala = page.waitForResponse(response => {
      const url = new URL(response.url());
      return url.pathname.endsWith('/v1/patio/atividades')
        && url.searchParams.get('inicio') === ranges[escala][0]
        && url.searchParams.get('fim') === ranges[escala][1];
    });
    await exibir.selectOption(escala);
    const resposta = await respostaEscala;
    expect(resposta.status(), `consulta da escala ${escala}`).toBe(200);
  }
  const filtroEventos = page.getByLabel('Eventos');
  for (const [valor, tipo] of [['entrega', 'ENTREGA'], ['entrada', 'ENTRADA']]) {
    const respostaTipo = page.waitForResponse(response => {
      const url = new URL(response.url());
      return url.pathname.endsWith('/v1/patio/atividades') && url.searchParams.get('tipoData') === tipo;
    });
    await filtroEventos.selectOption(valor);
    expect((await respostaTipo).status(), `eventos de ${tipo}`).toBe(200);
  }
  await pesquisa.fill('');
  await page.getByLabel('Status da OS').selectOption({ label: 'Todos os status' });
  await filtroOrcamentista.selectOption({ label: 'Todos' });
  await filtroPrazo.selectOption({ label: 'Todos' });
  await filtroEventos.selectOption('entrada');
  await exibir.selectOption('mes');
  const consultaHojeSemFiltros = page.waitForResponse(response => {
    const url = new URL(response.url());
    return url.pathname.endsWith('/v1/patio/atividades')
      && url.searchParams.get('inicio') === ranges.mes[0]
      && url.searchParams.get('fim') === ranges.mes[1]
      && !url.searchParams.has('busca')
      && !url.searchParams.has('statusId')
      && !url.searchParams.has('orcamentistaId')
      && !url.searchParams.has('atrasado');
  });
  await page.getByRole('button', { name: 'Hoje', exact: true }).click();
  expect((await consultaHojeSemFiltros).status()).toBe(200);
  await expect(page.getByText('Carregando dados do pátio…')).toBeHidden();

  for (const width of [320, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(page.locator('.patio-workspace')).toBeVisible();
    const dimensoes = await page.evaluate(() => ({
      viewport: document.documentElement.clientWidth,
      pagina: document.documentElement.scrollWidth,
    }));
    expect(dimensoes.pagina, `overflow horizontal em ${width}px: ${JSON.stringify(dimensoes)}`)
      .toBeLessThanOrEqual(dimensoes.viewport);
    await page.screenshot({ path: testInfo.outputPath(`gestao-patio-${width}.png`), fullPage: true });
  }

  expect(respostas.filter(r => r.status >= 400), JSON.stringify(respostas)).toEqual([]);
  console.log(`APIs Pátio DEV: ${respostas.map(r => `${r.status} ${r.metodo} ${r.caminho}`).join(' | ')}`);
});

test('informa falha de carga e permite tentar novamente', {
  tag: ['@oficina', '@readonly', '@resilience'],
}, async ({ page }) => {
  let falhouUmaVez = false;
  await page.route('**/api/v1/patio/atividades/opcoes', async route => {
    if (falhouUmaVez) {
      await route.continue();
      return;
    }
    falhouUmaVez = true;
    await route.fulfill({ status: 503, contentType: 'application/json', body: '{"message":"indisponível"}' });
  });

  await page.goto('/patio', { waitUntil: 'domcontentloaded' });
  await expect(page.getByText('Pátio indisponível')).toBeVisible();
  await expect(page.getByText('Carregando dados do pátio…')).toBeHidden();
  const recuperacao = page.waitForResponse(response =>
    new URL(response.url()).pathname.endsWith('/v1/patio/atividades/opcoes') && response.status() === 200);
  await page.getByRole('button', { name: 'Atualizar', exact: true }).click();
  await recuperacao;
  await expect(page.getByText('Carregando dados do pátio…')).toBeHidden();
  await expect(page.getByRole('heading', { level: 1, name: 'Gestão de Pátio' })).toBeVisible();
});

test('abre os drawers do cadastro e das situações com foco acessível', {
  tag: ['@oficina', '@readonly', '@responsive', '@a11y'],
}, async ({ page }) => {
  await page.goto('/patio', { waitUntil: 'domcontentloaded' });
  await expect(page.getByText('Carregando dados do pátio…')).toBeHidden();
  await page.getByRole('button', { name: /Nova atividade/ }).click();
  const cadastro = page.getByRole('dialog', { name: 'Cadastrar atividade' });
  await expect(cadastro).toBeVisible();
  await expect(cadastro.getByRole('heading', { name: 'Dados da atividade' })).toBeVisible();
  expect((await new AxeBuilder({ page }).include('.patio-workspace-drawer').analyze()).violations).toEqual([]);

  for (const width of [320, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    const dimensoes = await page.evaluate(() => ({
      viewport: document.documentElement.clientWidth,
      pagina: document.documentElement.scrollWidth,
    }));
    expect(dimensoes.pagina, `overflow do drawer de cadastro em ${width}px`).toBeLessThanOrEqual(dimensoes.viewport);
  }
  await cadastro.getByRole('button', { name: 'Fechar' }).click();
  await page.getByRole('button', { name: 'Diário', exact: true }).click();
  await page.getByRole('button', { name: 'Gerenciar situações' }).click();
  const situacoes = page.getByRole('dialog', { name: 'Situações do pátio' });
  await expect(situacoes).toBeVisible();
  await expect(situacoes.getByPlaceholder('Nome da situação')).toBeVisible();
  await expect(situacoes.getByRole('button', { name: 'Adicionar situação' })).toBeDisabled();
  await expect(situacoes.getByRole('button', { name: 'Fechar' })).toBeVisible();
  expect((await new AxeBuilder({ page }).include('.patio-workspace-modal').analyze()).violations).toEqual([]);
  await situacoes.getByRole('button', { name: 'Fechar' }).click();
});
