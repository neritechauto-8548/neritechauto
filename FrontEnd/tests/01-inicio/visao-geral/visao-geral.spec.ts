import { expect, test } from '../../../playwright/fixtures/index';

test.describe('Início — Visão geral', () => {
  test('carrega dados autenticados, permite navegação por teclado e se adapta às larguras principais', {
    tag: ['@inicio', '@integration', '@readonly', '@responsive', '@a11y'],
  }, async ({ page }) => {
    const errosJavaScript: string[] = [];
    page.on('pageerror', erro => errosJavaScript.push(erro.message));

    const respostaDashboard = page.waitForResponse(resposta => {
      const url = new URL(resposta.url());
      return resposta.request().method() === 'GET' && url.pathname === '/api/dashboard';
    });
    const respostaLayout = page.waitForResponse(resposta => {
      const url = new URL(resposta.url());
      return resposta.request().method() === 'GET' && url.pathname === '/api/dashboard/configuracao';
    });

    await page.goto('/home', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('.master-home-header h1')).toContainText(/Bom dia|Boa tarde|Boa noite/);
    await expect(page.getByRole('region', { name: 'Componentes da Visão geral' })).toBeVisible();

    const [dashboard, layout] = await Promise.all([respostaDashboard, respostaLayout]);
    expect(dashboard.status(), 'a API autenticada de indicadores deve responder').toBe(200);
    expect(layout.status(), 'a API autenticada de preferências deve responder').toBe(200);
    const respostaIndicadores = await dashboard.json();
    const respostaPreferencias = await layout.json();
    const indicadores = respostaIndicadores?.data ?? respostaIndicadores;
    const preferencias = respostaPreferencias?.data ?? respostaPreferencias;
    expect(typeof indicadores.totalClientes).toBe('number');
    expect(Array.isArray(indicadores.historicoFaturamento)).toBe(true);
    expect(Array.isArray(preferencias.componentes)).toBe(true);

    const componentes = page.locator('.master-widget-grid .dw-card');
    await expect(componentes).toHaveCount(preferencias.componentes.length);
    await expect(componentes.getByRole('heading', { name: 'Financeiro', exact: true })).toBeVisible();
    await expect(componentes.getByRole('heading', { name: 'Ordens de serviço', exact: true })).toBeVisible();

    const adicionar = page.getByRole('button', { name: /Adicionar componente/ });
    await adicionar.focus();
    await expect(adicionar).toBeFocused();
    await page.keyboard.press('Enter');
    const drawer = page.locator('#master-add-options');
    await expect(drawer).toBeVisible();
    await page.keyboard.press('Tab');
    expect(await drawer.evaluate(element => element.contains(document.activeElement))).toBe(true);
    const grupos = await drawer.locator('.cp-group-head strong').allTextContents();
    expect(grupos.map(nome => nome.trim())).toEqual([
      'Indicadores de OS', 'Faturamento', 'Financeiro', 'Operacional', 'Produtivo', 'Clientes',
    ]);
    await drawer.locator('.cp-group-head').filter({ hasText: 'Financeiro' }).click();
    const fluxoIndisponivel = drawer.locator('.cp-item').filter({ hasText: 'Fluxo de caixa' });
    await expect(fluxoIndisponivel.getByText('Indisponível', { exact: true })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(drawer).toHaveCount(0);

    for (const width of [320, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      const dimensoes = await page.evaluate(() => ({
        viewport: window.innerWidth,
        documento: document.documentElement.scrollWidth,
      }));
      expect(dimensoes.documento, `a tela não deve ter rolagem horizontal em ${width}px`).toBeLessThanOrEqual(dimensoes.viewport);
    }

    expect(errosJavaScript, 'a navegação da tela não deve produzir erros JavaScript').toEqual([]);
  });

  test('salva, recupera, edita e remove um componente sem alterar o layout inicial', {
    tag: ['@inicio', '@integration', '@write'],
  }, async ({ page }, testInfo) => {
    await page.goto('/home', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('.master-home-header h1')).toContainText(/Bom dia|Boa tarde|Boa noite/);

    const api = (method: 'GET' | 'PUT', body?: unknown) => page.evaluate(async ({ method, body }) => {
      const stored = JSON.parse(localStorage.getItem('ng-matero-token') ?? 'null');
      const accessToken = stored?.access_token;
      if (!accessToken) throw new Error('Sessão autenticada ausente no navegador.');
      const claims = JSON.parse(atob(accessToken.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
      const response = await fetch('/api/dashboard/configuracao', {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
          ...(claims.empresaId ? { 'X-Tenant-Id': String(claims.empresaId) } : {}),
        },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      });
      const responseBody = await response.json().catch(() => null);
      return { status: response.status, data: responseBody?.data ?? responseBody };
    }, { method, body });

    const originalResult = await api('GET');
    expect(originalResult.status, 'o layout inicial deve ser lido pela sessão real').toBe(200);
    const original = originalResult.data?.componentes;
    expect(Array.isArray(original)).toBe(true);
    expect(original.some((item: { titulo?: string }) => item.titulo?.startsWith('TESTE_MVP_Inicio_'))).toBe(false);

    const titulo = `TESTE_MVP_Inicio_${Date.now()}`;
    const tituloEditado = `${titulo}_EDITADO`;
    const aguardarGravacao = () => page.waitForResponse(resposta =>
      new URL(resposta.url()).pathname === '/api/dashboard/configuracao'
      && resposta.request().method() === 'PUT');

    try {
      await page.getByRole('button', { name: /Adicionar componente/ }).click();
      const drawer = page.locator('#master-add-options');
      await drawer.locator('.cp-group-head').filter({ hasText: 'Faturamento' }).click();
      await drawer.locator('.cp-item').filter({ hasText: 'Visão geral de faturamento' }).click();
      await page.locator('#cp-title').fill(titulo);
      await drawer.locator('.cp-periods').getByRole('button', { name: 'Últimos 7 dias' }).click();

      let gravacao = aguardarGravacao();
      await drawer.locator('.cp-config-actions .cp-primary').click();
      expect((await gravacao).status()).toBe(200);
      let estado = await api('GET');
      expect(estado.status).toBe(200);
      expect(estado.data.componentes.some((item: { titulo?: string; periodo?: string }) =>
        item.titulo === titulo && item.periodo === '7dias')).toBe(true);

      await drawer.getByRole('button', { name: /Fechar adicionar componente/ }).click();
      const esperado = await page.evaluate(() => {
        const fim = new Date();
        const inicio = new Date(fim);
        inicio.setDate(inicio.getDate() - 6);
        const formato = (data: Date) => `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, '0')}-${String(data.getDate()).padStart(2, '0')}`;
        return { inicio: formato(inicio), fim: formato(fim) };
      });
      const intervaloSalvo = page.waitForResponse(resposta => {
        const url = new URL(resposta.url());
        return url.pathname === '/api/dashboard' && resposta.request().method() === 'GET'
          && url.searchParams.get('inicio') === esperado.inicio
          && url.searchParams.get('fim') === esperado.fim;
      });
      await page.reload({ waitUntil: 'domcontentloaded' });
      const respostaIntervalo = await intervaloSalvo;
      const parametros = new URL(respostaIntervalo.url()).searchParams;
      expect(parametros.get('inicio')).toBe(esperado.inicio);
      expect(parametros.get('fim')).toBe(esperado.fim);
      await expect(page.getByRole('heading', { name: titulo, exact: true })).toBeVisible();

      const widget = page.locator('nt-dashboard-dynamic-widget').filter({ hasText: titulo });
      await widget.getByRole('button', { name: /Ações de/ }).click();
      await page.getByRole('button', { name: 'Configurar' }).click();
      await page.locator('#cp-title').fill(tituloEditado);
      gravacao = aguardarGravacao();
      await page.locator('.cp-config-actions .cp-primary').click();
      expect((await gravacao).status()).toBe(200);
      estado = await api('GET');
      expect(estado.data.componentes.some((item: { titulo?: string }) => item.titulo === tituloEditado)).toBe(true);

      await page.locator('#master-add-options').getByRole('button', { name: /Fechar adicionar componente/ }).click();
      const widgetEditado = page.locator('nt-dashboard-dynamic-widget').filter({ hasText: tituloEditado });
      await widgetEditado.getByRole('button', { name: /Ações de/ }).click();
      gravacao = aguardarGravacao();
      await page.getByRole('button', { name: 'Mover antes' }).click();
      expect((await gravacao).status()).toBe(200);
      estado = await api('GET');
      const ordemPersistida = estado.data.componentes.map((item: { titulo?: string }) => item.titulo);
      expect(ordemPersistida.indexOf(tituloEditado)).toBe(original.length - 1);
      await page.reload({ waitUntil: 'domcontentloaded' });
      await expect(page.locator('.master-widget-grid .dw-card')).toHaveCount(original.length + 1);
      const ordemRenderizada = await page.locator('.master-widget-grid .dw-card h2').allTextContents();
      expect(ordemRenderizada.indexOf(tituloEditado)).toBe(original.length - 1);

      await widgetEditado.getByRole('button', { name: /Ações de/ }).click();
      await page.getByRole('button', { name: 'Remover', exact: true }).click();
      gravacao = aguardarGravacao();
      await page.getByRole('dialog').filter({ hasText: 'Remover componente' })
        .getByRole('button', { name: 'Remover componente' }).click();
      expect((await gravacao).status()).toBe(200);
      estado = await api('GET');
      expect(estado.data.componentes.some((item: { titulo?: string }) => item.titulo === tituloEditado)).toBe(false);
    } finally {
      const restauracao = await api('PUT', { componentes: original });
      expect(restauracao.status, 'o layout original da conta QA deve ser restaurado').toBe(200);
      const estadoRestaurado = await api('GET');
      expect(estadoRestaurado.status).toBe(200);
      expect(estadoRestaurado.data.componentes).toEqual(original);
    }

    const preferenciasRecarregadas = page.waitForResponse(resposta =>
      new URL(resposta.url()).pathname === '/api/dashboard/configuracao'
      && resposta.request().method() === 'GET');
    await page.reload({ waitUntil: 'domcontentloaded' });
    const respostaRecarregada = await preferenciasRecarregadas;
    expect(respostaRecarregada.status()).toBe(200);
    await expect(page.locator('.master-widget-grid .dw-card')).toHaveCount(original.length);
    await page.screenshot({ path: testInfo.outputPath('inicio-restaurado.png'), fullPage: true });
  });
});
