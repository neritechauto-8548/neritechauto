import { expect, test } from '../../../playwright/fixtures/index';
import AxeBuilder from '@axe-core/playwright';
import fs from 'node:fs';
import path from 'node:path';

type Linha = {
  nome: string;
  situacao: string;
};
type Resultado = {
  empresa: string;
  linhas: Linha[];
};

const MARCADORES = [
  'QA15_SEM_OS',
  '=1+1 QA15_CLIENTE_FORMULA',
  'QA15_OS_ABERTA',
  'QA15_OS_AUTORIZADA',
  'QA15_OS_FECHADA_REPARO',
  'QA15_OS_FECHADA_ORCAMENTO',
  'QA15_OS_LIMITE_INICIO',
  'QA15_OS_LIMITE_FIM',
  'QA15_TIPO_REVISAO',
  'QA15_TIPO_DIAGNOSTICO',
  'QA15_TIPO_MANUTENCAO',
  'QA15_TIPO_CORTESIA',
  'QA15_TIPO_PERDA_TOTAL',
  'QA15_OS_FORA_PERIODO',
  'QA15_OS_OUTRO_TIPO_RECALL',
  'QA15_OS_VENDA_DIRETA',
  'QA15_OS_CANCELADA',
  'QA15_CLIENTE_INATIVO',
  'QA15_CLIENTE_TENANT_02',
];

const SITUACOES = ['Abertos', 'Autorizados', 'Fechados'];
const TIPOS = [
  'Manutenção', 'Reparo', 'Revisão', 'Diagnóstico', 'Orçamento',
  'Garantia', 'Recall', 'Venda de produto', 'Cortesia', 'Perda total',
];

function deslocarDias(data: Date, dias: number): Date {
  const resultado = new Date(data);
  resultado.setDate(resultado.getDate() + dias);
  return resultado;
}

function dataIso(data: Date): string {
  return data.getFullYear() + '-'
    + String(data.getMonth() + 1).padStart(2, '0') + '-'
    + String(data.getDate()).padStart(2, '0');
}

test('Relatório Clientes sem movimentação - valida critérios, segurança e exports', {
  tag: ['@regression', '@relatorios', '@integration', '@security', '@multiempresa'],
}, async ({ page, browser, request, apiURL }) => {
  test.setTimeout(180_000);
  page.setDefaultTimeout(12_000);
  const artifacts = path.resolve(process.cwd(), 'playwright/artifacts');
  fs.mkdirSync(artifacts, { recursive: true });

  const optionsResponse = page.waitForResponse(response =>
    new URL(response.url()).pathname.endsWith('/v1/relatorios/clientes-sem-movimentacao/opcoes'));
  await page.goto('/relatorios/clientes-sem-movimentacao', { waitUntil: 'domcontentloaded' });
  const options = await optionsResponse;
  const optionsBody = await options.text();
  expect(options.status(), optionsBody).toBe(200);
  const optionsResult = JSON.parse(optionsBody);
  const optionsData = optionsResult?.data ?? optionsResult;
  expect(optionsData.empresaId).toBe(1);
  expect(optionsData.empresaNome).toBeTruthy();
  await expect(page.getByRole('heading', {
    level: 1,
    name: 'Clientes sem movimentação',
    exact: true,
  })).toBeVisible();

  const anonymous = await request.get(
    apiURL.replace(/\/$/, '') + '/v1/relatorios/clientes-sem-movimentacao'
      + '?dataInicio=2026-12-01&dataFim=2026-12-05&situacoes=ABERTOS&tipos=ORCAMENTO',
  );
  expect([401, 403]).toContain(anonymous.status());

  const accessibility = await new AxeBuilder({ page }).include('.clientes-page').analyze();
  expect(accessibility.violations, JSON.stringify(accessibility.violations, null, 2)).toEqual([]);

  const setChip = async (label: string, selected: boolean) => {
    const button = page.locator('.clientes-page').getByRole('button', { name: new RegExp(label, 'i') });
    const current = await button.evaluate(element => element.classList.contains('selected'));
    if (current !== selected) await button.click();
  };
  const selectCriteria = async (situacoes: string[], tipos: string[]) => {
    for (const situacao of SITUACOES) await setChip(situacao, situacoes.includes(situacao));
    for (const tipo of TIPOS) await setChip(tipo, tipos.includes(tipo));
  };
  const consultar = async (): Promise<Resultado> => {
    const pending = page.waitForResponse(response => {
      const url = new URL(response.url());
      return url.pathname.endsWith('/v1/relatorios/clientes-sem-movimentacao')
        && response.request().method() === 'GET';
    });
    await page.getByRole('button', { name: /Visualizar/ }).click();
    const response = await pending;
    expect(response.status()).toBe(200);
    const body = await response.json();
    return (body?.data ?? body) as Resultado;
  };
  const qaNames = (resultado: Resultado) => resultado.linhas
    .map(linha => linha.nome)
    .filter(nome => nome.startsWith('QA15_') || nome === '=1+1 QA15_CLIENTE_FORMULA')
    .sort();

  const hoje = new Date();
  await page.getByLabel('Data inicial').fill(dataIso(deslocarDias(hoje, -30)));
  await page.getByLabel('Data final').fill(dataIso(hoje));
  let resultado = await consultar();
  expect(qaNames(resultado)).toEqual([
    '=1+1 QA15_CLIENTE_FORMULA',
    'QA15_OS_ABERTA',
    'QA15_OS_AUTORIZADA',
    'QA15_OS_CANCELADA',
    'QA15_OS_FECHADA_REPARO',
    'QA15_OS_LIMITE_FIM',
    'QA15_OS_LIMITE_INICIO',
    'QA15_TIPO_CORTESIA',
    'QA15_TIPO_DIAGNOSTICO',
    'QA15_TIPO_MANUTENCAO',
    'QA15_TIPO_PERDA_TOTAL',
    'QA15_TIPO_REVISAO',
    'QA15_OS_FORA_PERIODO',
    'QA15_OS_OUTRO_TIPO_RECALL',
    'QA15_OS_VENDA_DIRETA',
    'QA15_SEM_OS',
  ].sort());
  await page.screenshot({ path: path.join(artifacts, 'clientes-sem-movimentacao-15.png'), fullPage: true });

  await selectCriteria(['Abertos'], ['Orçamento']);
  resultado = await consultar();
  expect(qaNames(resultado)).not.toContain('QA15_OS_ABERTA');
  expect(qaNames(resultado)).not.toContain('QA15_OS_LIMITE_INICIO');
  expect(qaNames(resultado)).not.toContain('QA15_OS_LIMITE_FIM');
  expect(qaNames(resultado)).toContain('QA15_OS_FECHADA_ORCAMENTO');
  expect(qaNames(resultado)).toContain('QA15_OS_FORA_PERIODO');

  await selectCriteria(['Autorizados'], ['Garantia']);
  resultado = await consultar();
  expect(qaNames(resultado)).not.toContain('QA15_OS_AUTORIZADA');
  expect(qaNames(resultado)).toContain('QA15_OS_ABERTA');

  await selectCriteria(['Fechados'], ['Reparo']);
  resultado = await consultar();
  expect(qaNames(resultado)).not.toContain('QA15_OS_FECHADA_REPARO');

  const marcadoresPorTipo = new Map([
    ['Manutenção', 'QA15_TIPO_MANUTENCAO'],
    ['Reparo', 'QA15_OS_FECHADA_REPARO'],
    ['Revisão', 'QA15_TIPO_REVISAO'],
    ['Diagnóstico', 'QA15_TIPO_DIAGNOSTICO'],
    ['Orçamento', 'QA15_OS_ABERTA'],
    ['Garantia', 'QA15_OS_AUTORIZADA'],
    ['Recall', 'QA15_OS_OUTRO_TIPO_RECALL'],
    ['Venda de produto', 'QA15_OS_VENDA_DIRETA'],
    ['Cortesia', 'QA15_TIPO_CORTESIA'],
    ['Perda total', 'QA15_TIPO_PERDA_TOTAL'],
  ]);
  await selectCriteria(SITUACOES, [TIPOS[0]]);
  for (let indice = 0; indice < TIPOS.length; indice++) {
    if (indice > 0) {
      await setChip(TIPOS[indice - 1], false);
      await setChip(TIPOS[indice], true);
    }
    resultado = await consultar();
    expect(qaNames(resultado)).not.toContain(marcadoresPorTipo.get(TIPOS[indice]));
  }

  await page.getByRole('checkbox', { name: /Incluir clientes inativos/ }).check();
  await expect(page.getByRole('heading', { name: 'Resultado', exact: true })).toHaveCount(0);
  const noStaleDownload = page.waitForEvent('download', { timeout: 1000 }).catch(() => null);
  await page.getByRole('button', { name: /Exportar CSV/ }).click();
  expect(await noStaleDownload).toBeNull();
  await expect(page.getByRole('alert')).toContainText('Visualize o relatório');
  resultado = await consultar();
  expect(qaNames(resultado)).toContain('QA15_CLIENTE_INATIVO');

  await page.getByLabel('Data inicial').fill(dataIso(deslocarDias(hoje, -400)));
  await page.getByLabel('Data final').fill(dataIso(hoje));
  await page.getByRole('button', { name: /Visualizar/ }).click();
  await expect(page.getByRole('alert')).toContainText('no máximo 12 meses');

  await page.getByRole('button', { name: /Resetar filtros/ }).click();
  resultado = await consultar();
  expect(qaNames(resultado)).toContain('QA15_SEM_OS');
  const csvPending = page.waitForEvent('download');
  await page.getByRole('button', { name: /Exportar CSV/ }).click();
  const csvDownload = await csvPending;
  const csvPath = path.join(artifacts, 'clientes-sem-movimentacao-15.csv');
  await csvDownload.saveAs(csvPath);
  const csv = fs.readFileSync(csvPath, 'utf8');
  expect(csv.charCodeAt(0)).toBe(0xfeff);
  expect(csv).toContain("'=1+1 QA15_CLIENTE_FORMULA");

  const pdfPending = page.waitForEvent('download');
  await page.getByRole('button', { name: /Baixar PDF/ }).click();
  const pdfDownload = await pdfPending;
  const pdfPath = path.join(artifacts, 'clientes-sem-movimentacao-15.pdf');
  await pdfDownload.saveAs(pdfPath);
  expect(fs.readFileSync(pdfPath).subarray(0, 5).toString('ascii')).toBe('%PDF-');
  expect(fs.statSync(pdfPath).size).toBeGreaterThan(1000);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({
    path: path.join(artifacts, 'clientes-sem-movimentacao-15-mobile.png'),
    fullPage: true,
  });

  const userB = process.env.PLAYWRIGHT_DEV_EMPRESA_B_USER;
  const passwordB = process.env.PLAYWRIGHT_DEV_EMPRESA_B_PASSWORD;
  expect(userB).toBeTruthy();
  expect(passwordB).toBeTruthy();
  const contextB = await browser.newContext({ baseURL: new URL(page.url()).origin });
  try {
    const pageB = await contextB.newPage();
    await pageB.goto('/auth/login', { waitUntil: 'domcontentloaded' });
    await pageB.locator('#email').fill(userB!);
    await pageB.locator('#password').fill(passwordB!);
    const loginPending = pageB.waitForResponse(response =>
      response.request().method() === 'POST'
      && new URL(response.url()).pathname.endsWith('/api/auth/login'));
    await pageB.getByRole('button', { name: /acessar/i }).click();
    expect((await loginPending).status()).toBe(200);
    await pageB.waitForURL(url => !url.pathname.includes('/auth/login'), { timeout: 30_000 });

    const optionsB = pageB.waitForResponse(response =>
      new URL(response.url()).pathname.endsWith('/v1/relatorios/clientes-sem-movimentacao/opcoes'));
    await pageB.goto('/relatorios/clientes-sem-movimentacao', { waitUntil: 'domcontentloaded' });
    const respostaOpcoesB = await optionsB;
    expect(respostaOpcoesB.status()).toBe(200);
    const envelopeOpcoesB = await respostaOpcoesB.json();
    expect((envelopeOpcoesB?.data ?? envelopeOpcoesB).empresaId).toBe(2);
    const resultadoB = await consultarB(pageB);
    expect(resultadoB.linhas.map(linha => linha.nome)).toContain('QA15_CLIENTE_TENANT_02');
    expect(resultadoB.linhas.some(linha => MARCADORES.filter(nome => nome !== 'QA15_CLIENTE_TENANT_02')
      .includes(linha.nome))).toBe(false);

    const csvBPending = pageB.waitForEvent('download');
    await pageB.getByRole('button', { name: /Exportar CSV/ }).click();
    const csvB = await csvBPending;
    await csvB.saveAs(path.join(artifacts, 'clientes-sem-movimentacao-15-empresa-b.csv'));

    const pdfBPending = pageB.waitForEvent('download');
    await pageB.getByRole('button', { name: /Baixar PDF/ }).click();
    const pdfB = await pdfBPending;
    await pdfB.saveAs(path.join(artifacts, 'clientes-sem-movimentacao-15-empresa-b.pdf'));
  } finally {
    await contextB.close();
  }

  async function consultarB(pageAutenticada: typeof page): Promise<Resultado> {
    const pending = pageAutenticada.waitForResponse(response =>
      new URL(response.url()).pathname.endsWith('/v1/relatorios/clientes-sem-movimentacao')
      && response.request().method() === 'GET');
    await pageAutenticada.getByRole('button', { name: /Visualizar/ }).click();
    const response = await pending;
    expect(response.status()).toBe(200);
    const body = await response.json();
    return (body?.data ?? body) as Resultado;
  }
});

test('Relatório Clientes sem movimentação - exibe estado sem resultados', {
  tag: ['@relatorios', '@ui'],
}, async ({ page }) => {
  await page.route(url =>
    new URL(url).pathname === '/api/v1/relatorios/clientes-sem-movimentacao',
  route => route.fulfill({
    status: 200,
    json: { data: { empresa: 'NERITECH QA 01', periodo: '01/12/2026 a 05/12/2026', linhas: [] } },
  }));

  await page.goto('/relatorios/clientes-sem-movimentacao', { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: /Visualizar/ }).click();

  await expect(page.getByRole('heading', { name: 'Resultado', exact: true })).toBeVisible();
  await expect(page.getByText('Nenhum cliente sem movimentação encontrado no período.')).toBeVisible();
});
