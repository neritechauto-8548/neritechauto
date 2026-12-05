import { expect, test, type Page } from '../../../playwright/fixtures/index';
import AxeBuilder from '@axe-core/playwright';
import fs from 'node:fs';
import path from 'node:path';

type LinhaFinanceira = {
  id: number;
  funcionario: string;
  numeroOS: string;
  documentos: string;
  dataReferencia: string;
  tipoComissao: string;
  baseCalculo: number;
  percentual: number;
  comissao: number;
  desconto: number;
  situacao: string;
};
type Resultado = { empresa: string; periodo: string; linhas: LinhaFinanceira[] };

const endpoint = (url: URL) => url.pathname.endsWith('/v1/relatorios/comissao-financeiro');

async function consultar(page: Page): Promise<Resultado> {
  const pending = page.waitForResponse(
    response => endpoint(new URL(response.url())) && response.request().method() === 'GET'
  );
  await page.getByRole('button', { name: /Visualizar/ }).click();
  const response = await pending;
  expect(response.url()).not.toContain('deducaoPercentual=null');
  expect(response.status()).toBe(200);
  const envelope = await response.json();
  return (envelope?.data ?? envelope) as Resultado;
}

async function preencherData(page: Page, rotulo: string, valor: string): Promise<void> {
  const input = page.getByLabel(rotulo);
  await input.click();
  await input.press('Control+A');
  await page.keyboard.type(valor, { delay: 10 });
  await input.press('Tab');
  await expect(input).toHaveValue(valor);
}

function dataBr(data: { ano: number; mes: number; dia: number }): string {
  return `${String(data.dia).padStart(2, '0')}/${String(data.mes).padStart(2, '0')}/${data.ano}`;
}

async function baixar(page: Page, rotulo: RegExp, destino: string): Promise<void> {
  const button = page.getByRole('button', { name: rotulo });
  await expect(button).toBeEnabled();
  const pending = page.waitForEvent('download');
  await button.click();
  await (await pending).saveAs(destino);
}

async function loginEmpresaB(page: Page, usuario: string, senha: string): Promise<void> {
  await page.goto('/auth/login', { waitUntil: 'domcontentloaded' });
  await page.locator('#email').fill(usuario);
  await page.locator('#password').fill(senha);
  const pending = page.waitForResponse(response =>
    response.request().method() === 'POST' &&
    new URL(response.url()).pathname.endsWith('/api/auth/login')
  );
  await page.getByRole('button', { name: /acessar/i }).click();
  expect((await pending).status()).toBe(200);
  await page.waitForURL(url => !url.pathname.includes('/auth/login'), { timeout: 30_000 });
}

test(
  'Relatório Comissão por financeiro - filtros, valores, exportações e tenant',
  { tag: ['@regression', '@relatorios', '@integration', '@security', '@multiempresa'] },
  async ({ page, browser, request, apiURL }) => {
    test.setTimeout(180_000);
    page.setDefaultTimeout(12_000);
    const artifacts = path.resolve(process.cwd(), 'playwright/artifacts');
    fs.mkdirSync(artifacts, { recursive: true });
    const api = apiURL.replace(/\/$/, '');
    let volumeLimitMs = 0;
    const reportPath = '/relatorios/comissao-financeiro';
    const anonymous = await request.get(api + '/v1' + reportPath + '/opcoes');
    expect([401, 403]).toContain(anonymous.status());

    const pendingOptions = page.waitForResponse(response =>
      new URL(response.url()).pathname.endsWith('/v1/relatorios/comissao-financeiro/opcoes')
    );
    await page.goto('/relatorios/comissao-financeiro', { waitUntil: 'domcontentloaded' });
    const optionsResponse = await pendingOptions;
    expect(optionsResponse.status()).toBe(200);
    const screen = page.locator('.cf-page');
    await expect(page.getByRole('heading', { name: 'Comissão por financeiro' })).toBeVisible();
    await expect(page.getByLabel('Data inicial')).toHaveValue(/^01\/\d{2}\/\d{4}$/);
    const receiveDate = page.getByRole('radio', { name: 'Recebimento' });
    await expect(receiveDate).toBeDisabled();
    await expect(page.getByLabel('Percentual de dedução')).toBeDisabled();
    const csvButton = page.getByRole('button', { name: 'Exportar CSV' });
    const pdfButton = page.getByRole('button', { name: 'Gerar PDF' });
    await expect(csvButton).toBeDisabled();
    await expect(pdfButton).toBeDisabled();
    const axeInitial = await new AxeBuilder({ page }).include('.cf-page').analyze();
    expect(axeInitial.violations, JSON.stringify(axeInitial.violations, null, 2)).toEqual([]);

    const datasAtalho = await page.evaluate(() => {
      const hoje = new Date();
      const formatar = (data: Date) => ({ ano: data.getFullYear(), mes: data.getMonth() + 1, dia: data.getDate() });
      const ontem = new Date(hoje); ontem.setDate(ontem.getDate() - 1);
      const seteDias = new Date(hoje); seteDias.setDate(seteDias.getDate() - 6);
      const trintaDias = new Date(hoje); trintaDias.setDate(trintaDias.getDate() - 29);
      const inicioMes = new Date(hoje.getFullYear(), hoje.getMonth(), 1);
      const fimMes = new Date(hoje.getFullYear(), hoje.getMonth() + 1, 0);
      return {
        hoje: formatar(hoje), ontem: formatar(ontem), seteDias: formatar(seteDias),
        trintaDias: formatar(trintaDias), inicioMes: formatar(inicioMes), fimMes: formatar(fimMes),
      };
    });
    const conferirAtalho = async (rotulo: string, inicio: string, fim: string) => {
      await page.getByRole('button', { name: rotulo, exact: true }).click();
      await expect(page.getByLabel('Data inicial')).toHaveValue(inicio);
      await expect(page.getByLabel('Data final')).toHaveValue(fim);
    };
    await conferirAtalho('Hoje', dataBr(datasAtalho.hoje), dataBr(datasAtalho.hoje));
    await conferirAtalho('Ontem', dataBr(datasAtalho.ontem), dataBr(datasAtalho.ontem));
    await conferirAtalho('Últimos 7 dias', dataBr(datasAtalho.seteDias), dataBr(datasAtalho.hoje));
    await conferirAtalho('Últimos 30 dias', dataBr(datasAtalho.trintaDias), dataBr(datasAtalho.hoje));
    await conferirAtalho('Este mês', dataBr(datasAtalho.inicioMes), dataBr(datasAtalho.fimMes));
    await page.getByRole('button', { name: 'Personalizado', exact: true }).click();

    await preencherData(page, 'Data inicial', '10/01/2026');
    await preencherData(page, 'Data final', '20/01/2026');
    await page.getByRole('radio', { name: 'Emissão' }).check();
    const emission = await consultar(page);
    expect(emission.linhas).toHaveLength(1);
    expect(emission.linhas[0]).toMatchObject({
      documentos: 'QA21 Documento A',
      dataReferencia: '10/01/2026',
      tipoComissao: '=1+1 QA21_FORMULA',
      baseCalculo: 1000,
      percentual: 10,
      comissao: 100,
      desconto: 5,
      situacao: 'EM ABERTO',
    });
    expect(emission.linhas[0].funcionario).toBe('Administrador QA 01');
    expect(emission.linhas[0].numeroOS).not.toBe('');
    await expect(csvButton).toBeEnabled();
    await expect(pdfButton).toBeEnabled();
    const tableRegion = screen.locator('.table-wrap');
    await expect(tableRegion).toHaveAttribute('tabindex', '0');
    await tableRegion.focus();
    expect(await tableRegion.evaluate(element => element === document.activeElement)).toBeTruthy();
    const axeResult = await new AxeBuilder({ page }).include('.cf-page').analyze();
    expect(axeResult.violations, JSON.stringify(axeResult.violations, null, 2)).toEqual([]);
    await page.screenshot({ path: path.join(artifacts, 'relatorio-comissao-financeiro-21.png'), fullPage: true });

    const employee = screen.locator('select[multiple]').nth(0);
    const documentType = screen.locator('select[multiple]').nth(1);
    await employee.selectOption({ label: 'Administrador QA 01' });
    await documentType.selectOption({ label: 'QA21 Documento A' });
    expect((await consultar(page)).linhas.map(row => row.documentos)).toEqual(['QA21 Documento A']);

    const csvPath = path.join(artifacts, 'relatorio-comissao-financeiro-21.csv');
    await baixar(page, /Exportar CSV/, csvPath);
    const csv = fs.readFileSync(csvPath, 'utf8');
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    expect(csv.split('\r\n')[0]).toContain('"Tipo de comissão"');
    expect(csv).toContain("'=1+1 QA21_FORMULA");
    expect(csv).toContain('QA21 Documento A');
    expect(csv).not.toMatch(/CPF|CNPJ|telefone|endereço/i);

    await preencherData(page, 'Data inicial', '20/02/2026');
    await preencherData(page, 'Data final', '20/02/2026');
    await page.getByRole('radio', { name: 'Vencimento' }).check();
    await documentType.selectOption({ label: 'QA21 Documento B' });
    await page.getByRole('button', { name: 'Em aberto' }).click();
    const paid = await consultar(page);
    expect(paid.linhas).toHaveLength(1);
    expect(paid.linhas[0]).toMatchObject({
      documentos: 'QA21 Documento B',
      dataReferencia: '20/02/2026',
      situacao: 'LIQUIDADO',
      comissao: 80,
    });
    const pdfPath = path.join(artifacts, 'relatorio-comissao-financeiro-21.pdf');
    await baixar(page, /Gerar PDF/, pdfPath);
    const pdf = fs.readFileSync(pdfPath);
    expect(pdf.subarray(0, 5).toString('ascii')).toBe('%PDF-');
    expect(pdf.byteLength).toBeGreaterThan(1_000);
    await page.getByRole('button', { name: 'Em aberto' }).click();

    await preencherData(page, 'Data inicial', '10/01/2026');
    await preencherData(page, 'Data final', '10/01/2026');
    await page.getByRole('radio', { name: 'Vencimento' }).check();
    expect((await consultar(page)).linhas).toEqual([]);
    await expect(screen.getByText('Nenhuma comissão financeira encontrada para os filtros.')).toBeVisible();

    await page.getByRole('radio', { name: 'Emissão' }).check();
    await page.getByRole('button', { name: 'Em aberto' }).click();
    await page.getByRole('button', { name: 'Liquidado' }).click();
    await page.getByRole('button', { name: /Visualizar/ }).click();
    await expect(screen.getByRole('alert')).toContainText('Selecione ao menos uma situação');
    const accessToken = await page.evaluate(() => {
      const token = JSON.parse(localStorage.getItem('ng-matero-token') ?? 'null');
      return token?.access_token ?? token?.token ?? '';
    });
    expect(accessToken).toBeTruthy();
    const emptySituations = await request.get(
      `${api}/v1/relatorios/comissao-financeiro?dataInicio=2026-01-10&dataFim=2026-01-10&dataReferencia=EMISSAO`,
      { headers: { Authorization: `Bearer ${accessToken}` } }
    );
    expect(emptySituations.status()).toBe(400);
    for (const periodoInvalido of [
      'dataInicio=2026-01-10&dataFim=2026-01-09',
      'dataInicio=2026-01-01&dataFim=2027-01-01',
    ]) {
      const invalidPeriod = await request.get(
        `${api}/v1/relatorios/comissao-financeiro?${periodoInvalido}&dataReferencia=EMISSAO`,
        { headers: { Authorization: `Bearer ${accessToken}` } }
      );
      expect(invalidPeriod.status()).toBe(400);
    }
    for (const parametroInvalido of [
      'dataInicio=10%2F01%2F2026&dataFim=2026-01-20',
      'funcionarioIds=nao-numerico',
      'tipoDocumentoIds=-1',
    ]) {
      const invalidParameter = await request.get(
        `${api}/v1/relatorios/comissao-financeiro?${parametroInvalido}&dataReferencia=EMISSAO&situacoes=ABERTO`,
        { headers: { Authorization: `Bearer ${accessToken}` } }
      );
      expect(invalidParameter.status()).toBe(400);
    }
    await page.getByRole('button', { name: 'Em aberto' }).click();
    const volumeStartedAt = performance.now();
    const volumeLimit = await request.get(
      `${api}/v1/relatorios/comissao-financeiro?dataInicio=2026-04-10&dataFim=2026-04-20&dataReferencia=EMISSAO&situacoes=ABERTO`,
      { headers: { Authorization: `Bearer ${accessToken}` } }
    );
    volumeLimitMs = Math.round(performance.now() - volumeStartedAt);
    expect(volumeLimit.status()).toBe(400);
    const volumeError = await volumeLimit.json();
    expect(volumeError.message).toContain('excede 20.000 itens');

    await preencherData(page, 'Data inicial', '01/03/2026');
    await preencherData(page, 'Data final', '31/03/2026');
    const ambiguous = page.waitForResponse(response => endpoint(new URL(response.url())));
    await page.getByRole('button', { name: /Visualizar/ }).click();
    expect((await ambiguous).status()).toBe(400);
    await expect(screen.getByRole('alert')).toContainText('títulos com datas diferentes');

    await page.unrouteAll({ behavior: 'wait' });
    const unsupportedReference = async (route: import('@playwright/test').Route) => {
      const url = new URL(route.request().url());
      url.searchParams.set('dataReferencia', 'RECEBIMENTO');
      await route.continue({ url: url.toString() });
    };
    await page.route(url => endpoint(url), unsupportedReference);
    const receiveResponse = page.waitForResponse(response => endpoint(new URL(response.url())));
    await page.getByRole('button', { name: /Visualizar/ }).click();
    expect((await receiveResponse).status()).toBe(400);
    await expect(screen.getByRole('alert')).toContainText('data de recebimento exige associar');
    await page.unrouteAll({ behavior: 'wait' });

    const unsupportedDeduction = async (route: import('@playwright/test').Route) => {
      const url = new URL(route.request().url());
      url.searchParams.set('deducaoPercentual', '5');
      await route.continue({ url: url.toString() });
    };
    await page.route(url => endpoint(url), unsupportedDeduction);
    const deductionResponse = page.waitForResponse(response => endpoint(new URL(response.url())));
    await page.getByRole('button', { name: /Visualizar/ }).click();
    expect((await deductionResponse).status()).toBe(400);
    await expect(screen.getByRole('alert')).toContainText('não possui campo persistido');
    await page.unrouteAll({ behavior: 'wait' });

    const malformedDeduction = async (route: import('@playwright/test').Route) => {
      const url = new URL(route.request().url());
      url.searchParams.set('deducaoPercentual', 'nao-numerico');
      await route.continue({ url: url.toString() });
    };
    await page.route(url => endpoint(url), malformedDeduction);
    const malformedDeductionResponse = page.waitForResponse(response => endpoint(new URL(response.url())));
    await page.getByRole('button', { name: /Visualizar/ }).click();
    expect((await malformedDeductionResponse).status()).toBe(400);
    await expect(screen.getByRole('alert')).toContainText('não possui campo persistido');
    await page.unrouteAll({ behavior: 'wait' });

    await page.getByRole('button', { name: 'Resetar filtros' }).click();
    const periodoPadrao = await page.evaluate(() => {
      const hoje = new Date();
      const primeiro = new Date(hoje.getFullYear(), hoje.getMonth(), 1);
      const formatar = (data: Date) => `${String(data.getDate()).padStart(2, '0')}/${String(data.getMonth() + 1).padStart(2, '0')}/${data.getFullYear()}`;
      return { inicio: formatar(primeiro), fim: formatar(hoje) };
    });
    await expect(page.getByLabel('Data inicial')).toHaveValue(periodoPadrao.inicio);
    await expect(page.getByLabel('Data final')).toHaveValue(periodoPadrao.fim);
    await expect(page.getByRole('radio', { name: 'Vencimento' })).toBeChecked();
    await expect(page.getByRole('button', { name: 'Em aberto' })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('button', { name: 'Liquidado' })).toHaveAttribute('aria-pressed', 'true');
    await expect(employee.locator('option:checked')).toHaveCount(0);
    await expect(documentType.locator('option:checked')).toHaveCount(0);
    await preencherData(page, 'Data inicial', '01/01/2099');
    await preencherData(page, 'Data final', '31/01/2099');
    expect((await consultar(page)).linhas).toEqual([]);
    await expect(screen.getByText('Nenhuma comissão financeira encontrada para os filtros.')).toBeVisible();
    const axeEmpty = await new AxeBuilder({ page }).include('.cf-page').analyze();
    expect(axeEmpty.violations, JSON.stringify(axeEmpty.violations, null, 2)).toEqual([]);
    const emptyPdfPath = path.join(artifacts, 'relatorio-comissao-financeiro-21-vazio.pdf');
    await baixar(page, /Gerar PDF/, emptyPdfPath);
    expect(fs.readFileSync(emptyPdfPath).subarray(0, 5).toString('ascii')).toBe('%PDF-');

    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({ path: path.join(artifacts, 'relatorio-comissao-financeiro-21-mobile.png'), fullPage: true });
    for (const width of [320, 375, 390, 768, 1024, 1280, 1440, 1920]) {
      await page.setViewportSize({ width, height: 844 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth), `overflow em ${width}px`).toBeLessThanOrEqual(width);
    }

    const usuarioB = process.env.PLAYWRIGHT_DEV_EMPRESA_B_USER;
    const senhaB = process.env.PLAYWRIGHT_DEV_EMPRESA_B_PASSWORD;
    expect(usuarioB).toBeTruthy();
    expect(senhaB).toBeTruthy();
    const contextB = await browser.newContext({ baseURL: new URL(page.url()).origin });
    try {
      const pageB = await contextB.newPage();
      await loginEmpresaB(pageB, usuarioB!, senhaB!);
      const optionsBPromise = pageB.waitForResponse(response =>
        new URL(response.url()).pathname.endsWith('/v1/relatorios/comissao-financeiro/opcoes')
      );
      await pageB.goto(reportPath, { waitUntil: 'domcontentloaded' });
      const optionsBResponse = await optionsBPromise;
      expect(optionsBResponse.status()).toBe(200);
      const optionsEnvelope = await optionsBResponse.json();
      const optionsB = optionsEnvelope?.data ?? optionsEnvelope;
      expect(Number(optionsB.empresaId)).toBe(2);
      expect(optionsB.tiposDocumento.map((item: { nome: string }) => item.nome)).not.toContain('QA21 Documento A');

      const injectTenant = async (route: import('@playwright/test').Route) => {
        const url = new URL(route.request().url());
        url.searchParams.set('empresaId', '1');
        await route.continue({ url: url.toString() });
      };
      await pageB.route(url => endpoint(url), injectTenant);
      await preencherData(pageB, 'Data inicial', '10/01/2026');
      await preencherData(pageB, 'Data final', '20/01/2026');
      expect((await consultar(pageB)).linhas).toEqual([]);
      await expect(pageB.locator('.cf-page')).not.toContainText('QA21 Documento A');
    } finally {
      await contextB.close();
    }

    fs.writeFileSync(path.join(artifacts, 'relatorio-comissao-financeiro-21-counts.json'), JSON.stringify({
      empresaA: { aberta: emission.linhas[0], liquidada: paid.linhas[0], documentoFiltrado: 'QA21 Documento A' },
      empresaB: { linhas: 0, empresaId: 2 },
      performance: { volumeLimitStatus: volumeLimit.status(), volumeRows: 20001, elapsedMs: volumeLimitMs },
    }));
  }
);

test(
  'Relatório Comissão por financeiro - bloqueia período inválido',
  { tag: ['@relatorios', '@ui'] },
  async ({ page }) => {
    await page.goto('/relatorios/comissao-financeiro', { waitUntil: 'domcontentloaded' });
    await preencherData(page, 'Data inicial', '20/12/2026');
    await preencherData(page, 'Data final', '05/12/2026');
    await page.getByRole('button', { name: /Visualizar/ }).click();
    await expect(page.locator('.cf-page [role="alert"]')).toContainText('período válido');
  }
);
