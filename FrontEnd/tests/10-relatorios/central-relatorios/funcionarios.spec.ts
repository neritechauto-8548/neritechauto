import { expect, test, type Page } from '../../../playwright/fixtures/index';
import AxeBuilder from '@axe-core/playwright';
import fs from 'node:fs';
import path from 'node:path';

type Linha = {
  nome: string;
  matricula: string;
  genero: string;
  area: string;
  cargo: string;
  cidade: string;
  salario: number | null;
  aniversario: string;
};
type Resultado = { empresa: string; linhas: Linha[] };

function matriculasQa(linhas: Linha[]): string[] {
  return linhas.map(row => row.matricula)
    .filter(matricula => matricula.startsWith('Q19_A'))
    .sort();
}

async function consultar(page: Page): Promise<Resultado> {
  const pendente = page.waitForResponse(response =>
    new URL(response.url()).pathname.endsWith('/v1/relatorios/funcionarios')
      && response.request().method() === 'GET');
  await page.getByRole('button', { name: /Visualizar/ }).click();
  const response = await pendente;
  expect(response.status()).toBe(200);
  const envelope = await response.json();
  return (envelope?.data ?? envelope) as Resultado;
}

async function baixar(page: Page, nome: RegExp, destino: string): Promise<void> {
  const pendente = page.waitForEvent('download');
  await page.getByRole('button', { name: nome }).click();
  await (await pendente).saveAs(destino);
}

async function loginQa02(page: Page, usuario: string, senha: string): Promise<void> {
  await page.goto('/auth/login', { waitUntil: 'domcontentloaded' });
  await page.locator('#email').fill(usuario);
  await page.locator('#password').fill(senha);
  const login = page.waitForResponse(response => response.request().method() === 'POST'
    && new URL(response.url()).pathname.endsWith('/api/auth/login'));
  await page.getByRole('button', { name: /acessar/i }).click();
  expect((await login).status()).toBe(200);
  await page.waitForURL(url => !url.pathname.includes('/auth/login'), { timeout: 30_000 });
}

test('Relatório Funcionários - filtros de negócio, exportação e escopo por empresa', {
  tag: ['@regression', '@relatorios', '@integration', '@security', '@multiempresa'],
}, async ({ page, browser, request, apiURL }) => {
  test.setTimeout(180_000);
  page.setDefaultTimeout(12_000);
  const artifacts = path.resolve(process.cwd(), 'playwright/artifacts');
  fs.mkdirSync(artifacts, { recursive: true });
  const api = apiURL.replace(/\/$/, '');

  const anonymous = await request.get(api + '/v1/relatorios/funcionarios');
  expect([401, 403]).toContain(anonymous.status());

  const optionsRequest = page.waitForResponse(response =>
    new URL(response.url()).pathname.endsWith('/v1/relatorios/funcionarios/opcoes'));
  await page.goto('/relatorios/funcionarios', { waitUntil: 'domcontentloaded' });
  expect((await optionsRequest).status()).toBe(200);
  await expect(page.getByRole('heading', { name: 'Funcionários', exact: true })).toBeVisible();
  const screen = page.locator('.func-page');
  const axeInitial = await new AxeBuilder({ page }).include('.func-page').analyze();
  expect(axeInitial.violations, JSON.stringify(axeInitial.violations, null, 2)).toEqual([]);

  const area = screen.locator('section[aria-labelledby="func-data-title"] select').nth(2);
  const cargo = screen.locator('section[aria-labelledby="func-data-title"] select').nth(3);

  const pdfButton = page.getByRole('button', { name: /Baixar PDF/ });
  const csvButton = page.getByRole('button', { name: /Exportar CSV/ });
  await expect(pdfButton).toBeDisabled();
  await expect(csvButton).toBeDisabled();

  const all = await consultar(page);
  const names = all.linhas.map(row => row.nome);
  expect(names).toEqual(expect.arrayContaining([
    'QA19_FUNCIONARIO_DEZEMBRO',
    'QA19_FUNCIONARIO_JANEIRO',
    'QA19_FUNCIONARIO_SEM_SALARIO',
    '=1+1 QA19_FORMULA',
  ]));
  expect(names).not.toContain('QA19_FUNCIONARIO_EMPRESA_B');
  expect(all.linhas.find(row => row.matricula === 'Q19_A_DEZ')?.genero).toBe('Feminino');
  expect(all.linhas.find(row => row.matricula === 'Q19_A_DEZ')?.area).toBe('QA19 Área do funcionário A');
  await expect(screen.getByRole('row', { name: /QA19_FUNCIONARIO_DEZEMBRO/ })).toContainText('4.200,00');

  const table = page.getByRole('region', { name: /Resultados dos funcionários/ });
  await table.focus();
  await expect(table).toBeFocused();
  const axeResults = await new AxeBuilder({ page }).include('.func-page').analyze();
  expect(axeResults.violations, JSON.stringify(axeResults.violations, null, 2)).toEqual([]);
  await page.screenshot({ path: path.join(artifacts, 'relatorio-funcionarios-19.png'), fullPage: true });

  const csvPath = path.join(artifacts, 'relatorio-funcionarios-19.csv');
  await baixar(page, /Exportar CSV/, csvPath);
  const csv = fs.readFileSync(csvPath, 'utf8');
  expect(csv.charCodeAt(0)).toBe(0xfeff);
  expect(csv).toContain("\"'=1+1 QA19_FORMULA\"");

  const pdfPath = path.join(artifacts, 'relatorio-funcionarios-19.pdf');
  await baixar(page, /Baixar PDF/, pdfPath);
  const pdf = fs.readFileSync(pdfPath);
  expect(pdf.subarray(0, 5).toString('ascii')).toBe('%PDF-');
  expect(pdf.byteLength).toBeGreaterThan(1000);

  await area.selectOption({ label: 'QA19 Área do funcionário A' });
  await expect(page.getByRole('heading', { name: 'Resultado', exact: true })).toHaveCount(0);
  await expect(pdfButton).toBeDisabled();
  await expect(csvButton).toBeDisabled();
  const byArea = await consultar(page);
  expect(matriculasQa(byArea.linhas)).toEqual(['Q19_A_DEZ', 'Q19_A_JAN']);

  await page.getByRole('button', { name: /Resetar filtros/ }).click();
  await cargo.selectOption({ label: 'QA19_Cargo_A' });
  expect(matriculasQa((await consultar(page)).linhas)).toEqual([
    'Q19_A_AFASTADO', 'Q19_A_DEZ', 'Q19_A_FORMULA',
  ]);
  await page.getByRole('button', { name: /Resetar filtros/ }).click();
  await area.selectOption({ label: 'QA19 Área do funcionário B' });
  expect(matriculasQa((await consultar(page)).linhas)).toEqual([
    'Q19_A_AFASTADO', 'Q19_A_APOSENTADO', 'Q19_A_FORMULA', 'Q19_A_SEM_SALARIO',
  ]);
  await page.getByRole('button', { name: /Resetar filtros/ }).click();
  await cargo.selectOption({ label: 'QA19_Cargo_B' });
  expect(matriculasQa((await consultar(page)).linhas)).toEqual([
    'Q19_A_APOSENTADO', 'Q19_A_JAN', 'Q19_A_SEM_SALARIO',
  ]);

  await page.getByRole('button', { name: /Resetar filtros/ }).click();
  await page.getByLabel('Aniversário inicial').fill('1990-12-01');
  await page.getByLabel('Aniversário final').fill('1991-01-31');
  const birthdaysByMonthAndDay = await consultar(page);
  expect(birthdaysByMonthAndDay.linhas.map(row => row.matricula).sort()).toEqual([
    'Q19_A_DEZ', 'Q19_A_JAN', 'Q19_A_SEM_SALARIO',
  ]);

  await page.getByLabel('Data específica de aniversário').check();
  const birthdayByFullDate = await consultar(page);
  expect(birthdayByFullDate.linhas.map(row => row.matricula)).toEqual(['Q19_A_DEZ']);

  await page.getByRole('button', { name: /Resetar filtros/ }).click();
  await page.getByLabel('Salário de').fill('0');
  await page.getByLabel('Salário até').fill('0');
  const zeroSalary = await consultar(page);
  expect(zeroSalary.linhas.map(row => row.matricula)).toEqual(['Q19_A_FORMULA']);
  expect(zeroSalary.linhas.map(row => row.matricula)).not.toContain('Q19_A_SEM_SALARIO');

  const statusCases: Array<[string, string[]]> = [
    ['ATIVO', ['Q19_A_DEZ', 'Q19_A_JAN']],
    ['INATIVO', ['Q19_A_FORMULA']],
    ['AFASTADO', ['Q19_A_AFASTADO']],
    ['DEMITIDO', ['Q19_A_SEM_SALARIO']],
    ['APOSENTADO', ['Q19_A_APOSENTADO']],
  ];
  for (const [status, expected] of statusCases) {
    await page.getByRole('button', { name: /Resetar filtros/ }).click();
    await page.getByLabel('Situação').selectOption(status);
    const result = await consultar(page);
    expect(matriculasQa(result.linhas)).toEqual(expected.sort());
  }

  const genderCases: Array<[string, string[]]> = [
    ['F', ['Q19_A_DEZ', 'Q19_A_FORMULA']],
    ['M', ['Q19_A_AFASTADO', 'Q19_A_JAN']],
    ['O', ['Q19_A_APOSENTADO', 'Q19_A_SEM_SALARIO']],
  ];
  for (const [gender, expected] of genderCases) {
    await page.getByRole('button', { name: /Resetar filtros/ }).click();
    await page.getByLabel('Gênero').selectOption(gender);
    const result = await consultar(page);
    expect(matriculasQa(result.linhas)).toEqual(expected.sort());
  }

  const locationCases: Array<[string, string, string[]]> = [
    ['SP', 'Campinas', ['Q19_A_FORMULA', 'Q19_A_SEM_SALARIO']],
    ['RJ', 'Rio de Janeiro', ['Q19_A_AFASTADO']],
    ['PR', 'Curitiba', ['Q19_A_APOSENTADO']],
  ];
  for (const [state, city, expected] of locationCases) {
    await page.getByRole('button', { name: /Resetar filtros/ }).click();
    await page.getByLabel('Estado').selectOption(state);
    const cityOption = page.getByLabel('Cidade').locator('option', { hasText: city });
    await expect(cityOption).toHaveCount(1);
    const cityValue = await cityOption.getAttribute('value');
    expect(cityValue).toBeTruthy();
    await page.getByLabel('Cidade').selectOption(cityValue!);
    expect(matriculasQa((await consultar(page)).linhas)).toEqual(expected.sort());
  }

  await page.getByRole('button', { name: /Resetar filtros/ }).click();
  await page.getByLabel('Salário de').fill('5000');
  await page.getByLabel('Salário até').fill('4000');
  await page.getByRole('button', { name: /Visualizar/ }).click();
  await expect(screen.getByRole('alert')).toContainText('faixa salarial válida');

  await page.getByRole('button', { name: /Resetar filtros/ }).click();
  await page.getByLabel('Salário de').fill('-1');
  await page.getByRole('button', { name: /Visualizar/ }).click();
  await expect(screen.getByRole('alert')).toContainText('faixa salarial válida');

  await page.getByRole('button', { name: /Resetar filtros/ }).click();
  const relatorioUrl = (url: URL) => url.pathname.endsWith('/v1/relatorios/funcionarios');
  await page.route(relatorioUrl, async route => {
    const requestUrl = new URL(route.request().url());
    requestUrl.searchParams.set('situacao', 'INVALIDA');
    await route.continue({ url: requestUrl.toString() });
  });
  const respostaInvalida = page.waitForResponse(response => relatorioUrl(new URL(response.url())));
  await page.getByRole('button', { name: /Visualizar/ }).click();
  const apiInvalida = await respostaInvalida;
  expect(apiInvalida.status()).toBe(400);
  await expect(screen.getByRole('alert')).toContainText('Situação inválida');
  await page.unroute(relatorioUrl);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: path.join(artifacts, 'relatorio-funcionarios-19-mobile.png'), fullPage: true });
  for (const width of [320, 375, 390, 768, 1024, 1280, 1440, 1920]) {
    await page.setViewportSize({ width, height: 844 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth), `overflow em ${width}px`)
      .toBeLessThanOrEqual(width);
  }

  const usuarioB = process.env.PLAYWRIGHT_DEV_EMPRESA_B_USER;
  const senhaB = process.env.PLAYWRIGHT_DEV_EMPRESA_B_PASSWORD;
  expect(usuarioB).toBeTruthy();
  expect(senhaB).toBeTruthy();
  const contextB = await browser.newContext({ baseURL: new URL(page.url()).origin });
  try {
    const pageB = await contextB.newPage();
    await loginQa02(pageB, usuarioB!, senhaB!);
    await pageB.goto('/relatorios/funcionarios', { waitUntil: 'domcontentloaded' });
    const tenantB = await consultar(pageB);
    const matriculasB = tenantB.linhas.map(row => row.matricula);
    expect(matriculasB).toContain('Q19_B_UNICO');
    expect(matriculasB).not.toContain('Q19_A_DEZ');
    expect(tenantB.linhas.map(row => row.nome)).not.toContain('QA19_FUNCIONARIO_DEZEMBRO');
    const pdfBPath = path.join(artifacts, 'relatorio-funcionarios-19-empresa-b.pdf');
    await baixar(pageB, /Baixar PDF/, pdfBPath);
    const pdfB = fs.readFileSync(pdfBPath);
    expect(pdfB.subarray(0, 5).toString('ascii')).toBe('%PDF-');
  } finally {
    await contextB.close();
  }

  fs.writeFileSync(path.join(artifacts, 'relatorio-funcionarios-19-counts.json'), JSON.stringify({
    empresaA: all.linhas.map(row => row.matricula).filter(matricula => matricula.startsWith('Q19_A')).sort(),
    empresaB: ['Q19_B_UNICO'],
  }));
});

test('Relatório Funcionários - estados vazio e erro', {
  tag: ['@relatorios', '@ui'],
}, async ({ page }) => {
  const endpoint = '/api/v1/relatorios/funcionarios';
  await page.route(url => new URL(url).pathname === endpoint, route => route.fulfill({
    status: 200,
    json: { data: { empresa: 'NERITECH QA 01', linhas: [] } },
  }));
  await page.goto('/relatorios/funcionarios', { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: /Visualizar/ }).click();
  await expect(page.getByText('Nenhum funcionário encontrado.')).toBeVisible();

  await page.route(url => new URL(url).pathname === endpoint, route => route.fulfill({
    status: 503,
    json: { message: 'Falha controlada de consulta.' },
  }));
  await page.getByRole('button', { name: /Visualizar/ }).click();
  await expect(page.locator('.func-page [role="alert"]')).toContainText('Falha controlada de consulta.');
});
