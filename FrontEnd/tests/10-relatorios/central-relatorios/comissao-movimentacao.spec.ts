import { expect, test, type Page } from '../../../playwright/fixtures/index';
import AxeBuilder from '@axe-core/playwright';
import fs from 'node:fs';
import path from 'node:path';

type Linha = {
  numeroOS: string;
  cliente: string;
  placa: string;
  funcionario: string;
  descricao: string;
  quantidade: number;
  valorBase: number;
  percentual: number;
  comissao: number;
};
type Resultado = { empresa: string; linhas: Linha[] };

const endpoint = (url: URL) =>
  url.pathname.replace(/\/$/, '').endsWith('/v1/relatorios/comissao-movimentacao');
const reportRoute = (url: URL) => endpoint(url);

async function consultar(page: Page): Promise<Resultado> {
  const pending = page.waitForResponse(
    response => endpoint(new URL(response.url())) && response.request().method() === 'GET'
  );
  await page.getByRole('button', { name: /Visualizar/ }).click();
  const response = await pending;
  expect(response.status()).toBe(200);
  const envelope = await response.json();
  return (envelope?.data ?? envelope) as Resultado;
}

async function baixar(page: Page, nome: RegExp, destino: string): Promise<void> {
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: nome }).click();
  await (await pending).saveAs(destino);
}

async function preencherData(page: Page, rotulo: string, valor: string): Promise<void> {
  const input = page.getByLabel(rotulo);
  await input.click();
  await input.press('Control+A');
  await page.keyboard.type(valor, { delay: 10 });
  await input.press('Tab');
  await expect(input).toHaveValue(valor);
}

async function loginEmpresaB(page: Page, usuario: string, senha: string): Promise<void> {
  await page.goto('/auth/login', { waitUntil: 'domcontentloaded' });
  await page.locator('#email').fill(usuario);
  await page.locator('#password').fill(senha);
  const pending = page.waitForResponse(
    response =>
      response.request().method() === 'POST' &&
      new URL(response.url()).pathname.endsWith('/api/auth/login')
  );
  await page.getByRole('button', { name: /acessar/i }).click();
  expect((await pending).status()).toBe(200);
  await page.waitForURL(url => !url.pathname.includes('/auth/login'), { timeout: 30_000 });
}

test(
  'Relatório Comissão por movimentação - estados, filtros, agrupamento, exportação e isolamento',
  {
    tag: ['@regression', '@relatorios', '@integration', '@security', '@multiempresa'],
  },
  async ({ page, browser, request, apiURL }) => {
    test.setTimeout(180_000);
    page.setDefaultTimeout(12_000);
    const artifacts = path.resolve(process.cwd(), 'playwright/artifacts');
    fs.mkdirSync(artifacts, { recursive: true });
    const api = apiURL.replace(/\/$/, '');
    const reportPath = '/relatorios/comissao-movimentacao';

    const anonymous = await request.get(api + '/v1/relatorios/comissao-movimentacao/opcoes');
    expect([401, 403]).toContain(anonymous.status());

    const optionsRequest = page.waitForResponse(response =>
      new URL(response.url()).pathname.endsWith('/v1/relatorios/comissao-movimentacao/opcoes')
    );
    await page.goto(reportPath, { waitUntil: 'domcontentloaded' });
    expect((await optionsRequest).status()).toBe(200);
    const screen = page.locator('.cm-page');
    await expect(page.getByLabel('Data inicial')).toHaveValue(/^01\/\d{2}\/\d{4}$/);
    await expect(page.getByLabel('Data final')).toHaveValue(/^\d{2}\/\d{2}\/\d{4}$/);
    const tiposOs = screen.getByRole('group', { name: 'Tipos de ordem de serviço' });
    await expect(
      page.getByRole('heading', { name: 'Comissão por movimentação', exact: true })
    ).toBeVisible();
    const pdfButton = page.getByRole('button', { name: /Baixar PDF/ });
    const csvButton = page.getByRole('button', { name: /Exportar CSV/ });
    await expect(pdfButton).toBeDisabled();
    await expect(csvButton).toBeDisabled();
    await expect(page.getByRole('radio', { name: /Funcionário por item/ })).toBeChecked();
    await expect(page.getByRole('checkbox', { name: 'Serviços', exact: true })).toBeChecked();
    await expect(page.getByRole('radio', { name: /Vendedor \/ Orçamentista/ })).toBeDisabled();
    await expect(page.getByRole('checkbox', { name: /Somente particular/ })).toBeDisabled();

    const axeInitial = await new AxeBuilder({ page }).include('.cm-page').analyze();
    expect(axeInitial.violations, JSON.stringify(axeInitial.violations, null, 2)).toEqual([]);

    const defaultResult = await consultar(page);
    expect(defaultResult.linhas).toHaveLength(1);
    expect(defaultResult.linhas[0]).toMatchObject({
      numeroOS: 'QA20_A_FECHADA',
      descricao: 'Serviços (2 itens)',
      quantidade: 3,
      valorBase: 250,
      percentual: 12,
      comissao: 30,
    });
    expect(defaultResult.linhas[0].cliente).not.toBe('');
    expect(defaultResult.linhas[0].placa).not.toBe('');
    expect(defaultResult.linhas[0].funcionario).toBe('Administrador QA 01');
    expect(defaultResult.linhas.map(row => row.numeroOS)).not.toContain('QA20_A_CANCELADA');
    await expect(screen.getByText('Serviços (2 itens)')).toBeVisible();
    await expect(pdfButton).toBeEnabled();
    await expect(csvButton).toBeEnabled();
    const axeResults = await new AxeBuilder({ page }).include('.cm-page').analyze();
    expect(axeResults.violations, JSON.stringify(axeResults.violations, null, 2)).toEqual([]);
    await page.screenshot({
      path: path.join(artifacts, 'relatorio-comissao-movimentacao-20.png'),
      fullPage: true,
    });

    await page.getByRole('checkbox', { name: /Detalhar itens vendidos/ }).check();
    const detalhado = await consultar(page);
    expect(detalhado.linhas.map(row => row.descricao)).toEqual([
      '=1+1 QA20_FORMULA',
      'QA20_SEGUNDO_SERVICO',
    ]);
    expect(detalhado.linhas.reduce((sum, row) => sum + Number(row.comissao), 0)).toBe(30);
    const csvPath = path.join(artifacts, 'relatorio-comissao-movimentacao-20.csv');
    await baixar(page, /Exportar CSV/, csvPath);
    const csv = fs.readFileSync(csvPath, 'utf8');
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    expect(csv).toContain("'=1+1 QA20_FORMULA");
    expect(csv).toContain('QA20_SEGUNDO_SERVICO');

    const pdfPath = path.join(artifacts, 'relatorio-comissao-movimentacao-20.pdf');
    await baixar(page, /Baixar PDF/, pdfPath);
    const pdf = fs.readFileSync(pdfPath);
    expect(pdf.subarray(0, 5).toString('ascii')).toBe('%PDF-');
    expect(pdf.byteLength).toBeGreaterThan(1_000);

    const funcionario = screen.locator('select[multiple]').first();
    await funcionario.selectOption({ label: 'Administrador QA 01' });
    expect((await consultar(page)).linhas.map(row => row.numeroOS)).toEqual([
      'QA20_A_FECHADA',
      'QA20_A_FECHADA',
    ]);

    await page.getByRole('radio', { name: /Entrada/ }).check();
    expect((await consultar(page)).linhas.map(row => row.numeroOS)).toEqual([
      'QA20_A_FECHADA',
      'QA20_A_FECHADA',
    ]);

    await page.getByRole('button', { name: /Fechadas/ }).click();
    await page.getByRole('button', { name: /Autorizadas/ }).click();
    await tiposOs.getByRole('button', { name: /Orçamento/ }).click();
    await tiposOs.getByRole('button', { name: /Garantia/ }).click();
    await page.getByRole('radio', { name: /Autorização/ }).check();
    const autorizada = await consultar(page);
    expect(autorizada.linhas.map(row => row.numeroOS)).toEqual(['QA20_A_AUTORIZADA']);

    await page.getByRole('button', { name: /Autorizadas/ }).click();
    await page.getByRole('button', { name: /Abertas/ }).click();
    await tiposOs.getByRole('button', { name: /Garantia/ }).click();
    await tiposOs.getByRole('button', { name: /Orçamento/ }).click();
    await page.getByRole('radio', { name: /Entrada/ }).check();
    const aberta = await consultar(page);
    expect(aberta.linhas.map(row => row.numeroOS)).toEqual(['QA20_A_ABERTA']);

    await page.getByRole('button', { name: /Resetar filtros/ }).click();
    let requestsWithoutStatus = 0;
    const observeRequestsWithoutStatus = (response: import('@playwright/test').Response) => {
      if (endpoint(new URL(response.url()))) requestsWithoutStatus++;
    };
    page.on('response', observeRequestsWithoutStatus);
    await page.getByRole('button', { name: /Fechadas/ }).click();
    await page.getByRole('button', { name: /Visualizar/ }).click();
    await expect(screen.getByRole('alert')).toContainText('Selecione ao menos uma situação');
    await expect(pdfButton).toBeDisabled();
    await expect(csvButton).toBeDisabled();
    const openStatus = screen
      .getByRole('group', { name: 'Situações da ordem de serviço' })
      .getByRole('button', { name: /Abertas/ });
    await openStatus.focus();
    await expect(openStatus).toBeFocused();
    await page.keyboard.press('Space');
    await expect(openStatus).toHaveAttribute('aria-pressed', 'true');
    await page.keyboard.press('Space');
    await expect(openStatus).toHaveAttribute('aria-pressed', 'false');
    await page.waitForTimeout(250);
    page.off('response', observeRequestsWithoutStatus);
    expect(requestsWithoutStatus).toBe(0);

    await page.getByRole('button', { name: /Resetar filtros/ }).click();
    const invalidModel = async (route: import('@playwright/test').Route) => {
      const url = new URL(route.request().url());
      url.searchParams.set('modelo', 'VENDEDOR_ORCAMENTISTA');
      await route.continue({ url: url.toString() });
    };
    await page.route(reportRoute, invalidModel);
    const modelResponse = page.waitForResponse(response => endpoint(new URL(response.url())));
    await page.getByRole('button', { name: /Visualizar/ }).click();
    expect((await modelResponse).status()).toBe(400);
    await expect(screen.getByRole('alert')).toContainText('não possui regra confirmada');
    await page.unroute(reportRoute, invalidModel);

    await page.getByRole('button', { name: /Resetar filtros/ }).click();
    const invalidItems = async (route: import('@playwright/test').Route) => {
      const url = new URL(route.request().url());
      url.searchParams.set('itens', 'PECAS');
      await route.continue({ url: url.toString() });
    };
    await page.route(reportRoute, invalidItems);
    const itemsResponse = page.waitForResponse(response => endpoint(new URL(response.url())));
    await page.getByRole('button', { name: /Visualizar/ }).click();
    expect((await itemsResponse).status()).toBe(400);
    await expect(screen.getByRole('alert')).toContainText('Somente a comissão persistida');
    await page.unroute(reportRoute, invalidItems);

    await page.getByRole('button', { name: /Resetar filtros/ }).click();
    const particularFilter = async (route: import('@playwright/test').Route) => {
      const url = new URL(route.request().url());
      url.searchParams.set('somenteParticular', 'true');
      await route.continue({ url: url.toString() });
    };
    await page.route(reportRoute, particularFilter);
    const particularResponse = page.waitForResponse(response => endpoint(new URL(response.url())));
    await page.getByRole('button', { name: /Visualizar/ }).click();
    expect((await particularResponse).status()).toBe(400);
    await expect(screen.getByRole('alert')).toContainText('não possui indicador persistido');
    await page.unroute(reportRoute, particularFilter);

    await page.getByRole('button', { name: /Resetar filtros/ }).click();
    const longPeriodFilter = async (route: import('@playwright/test').Route) => {
      const url = new URL(route.request().url());
      url.searchParams.set('dataInicio', '2026-01-01');
      url.searchParams.set('dataFim', '2027-01-02');
      await route.continue({ url: url.toString() });
    };
    await page.route(reportRoute, longPeriodFilter);
    const longPeriodResponse = page.waitForResponse(response => endpoint(new URL(response.url())));
    await page.getByRole('button', { name: /Visualizar/ }).click();
    expect((await longPeriodResponse).status()).toBe(400);
    await expect(screen.getByRole('alert')).toContainText('período válido de até 12 meses');
    await page.unroute(reportRoute, longPeriodFilter);

    await page.getByRole('button', { name: /Resetar filtros/ }).click();
    await preencherData(page, 'Data inicial', '01/01/2099');
    await preencherData(page, 'Data final', '31/01/2099');
    expect((await consultar(page)).linhas).toEqual([]);
    await expect(
      screen.getByText('Nenhuma comissão persistida encontrada para os filtros.')
    ).toBeVisible();
    const axeEmpty = await new AxeBuilder({ page }).include('.cm-page').analyze();
    expect(axeEmpty.violations, JSON.stringify(axeEmpty.violations, null, 2)).toEqual([]);
    const emptyPdfPath = path.join(artifacts, 'relatorio-comissao-movimentacao-20-vazio.pdf');
    await baixar(page, /Baixar PDF/, emptyPdfPath);
    expect(fs.readFileSync(emptyPdfPath).subarray(0, 5).toString('ascii')).toBe('%PDF-');

    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({
      path: path.join(artifacts, 'relatorio-comissao-movimentacao-20-mobile.png'),
      fullPage: true,
    });
    for (const width of [320, 375, 390, 768, 1024, 1280, 1440]) {
      await page.setViewportSize({ width, height: 844 });
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
        `overflow em ${width}px`
      ).toBeLessThanOrEqual(width);
    }

    const usuarioB = process.env.PLAYWRIGHT_DEV_EMPRESA_B_USER;
    const senhaB = process.env.PLAYWRIGHT_DEV_EMPRESA_B_PASSWORD;
    expect(usuarioB).toBeTruthy();
    expect(senhaB).toBeTruthy();
    const contextB = await browser.newContext({ baseURL: new URL(page.url()).origin });
    try {
      const pageB = await contextB.newPage();
      await loginEmpresaB(pageB, usuarioB!, senhaB!);
      const optionsB = pageB.waitForResponse(response =>
        new URL(response.url()).pathname.endsWith('/v1/relatorios/comissao-movimentacao/opcoes')
      );
      await pageB.goto(reportPath, { waitUntil: 'domcontentloaded' });
      expect((await optionsB).status()).toBe(200);
      const tenantBRoute = async (route: import('@playwright/test').Route) => {
        const url = new URL(route.request().url());
        url.searchParams.set('empresaId', '1');
        await route.continue({ url: url.toString() });
      };
      await pageB.route(reportRoute, tenantBRoute);
      const tenantB = await consultar(pageB);
      expect(tenantB.linhas.map(row => row.numeroOS)).toEqual(['QA20_B_FECHADA']);
      await expect(pageB.locator('.cm-page')).not.toContainText('QA20_A_FECHADA');
      await pageB.unroute(reportRoute, tenantBRoute);
    } finally {
      await contextB.close();
    }

    fs.writeFileSync(
      path.join(artifacts, 'relatorio-comissao-movimentacao-20-counts.json'),
      JSON.stringify({
        empresaA: {
          fechada: defaultResult.linhas[0],
          autorizada: autorizada.linhas[0],
          aberta: aberta.linhas[0],
        },
        empresaB: ['QA20_B_FECHADA'],
      })
    );
  }
);

test(
  'Relatório Comissão por movimentação - bloqueia período inválido',
  {
    tag: ['@relatorios', '@ui'],
  },
  async ({ page }) => {
    await page.goto('/relatorios/comissao-movimentacao', { waitUntil: 'domcontentloaded' });
    await preencherData(page, 'Data inicial', '20/12/2026');
    await preencherData(page, 'Data final', '05/12/2026');
    await page.getByRole('button', { name: /Visualizar/ }).click();
    await expect(page.locator('.cm-page [role="alert"]')).toContainText('período válido');
  }
);
