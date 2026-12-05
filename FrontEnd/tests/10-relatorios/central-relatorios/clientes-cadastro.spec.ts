import { expect, test } from '../../../playwright/fixtures/index';
import AxeBuilder from '@axe-core/playwright';
import fs from 'node:fs';
import path from 'node:path';

type Opcao = { id: number; nome: string };
type Linha = {
  nome: string;
  tipoPessoa: string;
  situacao: string;
  genero: string;
  aniversario: string;
  estado: string;
  cidade: string;
  marca: string;
  modelo: string;
};
type Resultado = { empresa: string; linhas: Linha[] };

const QA = {
  formula: '=1+1 QA14_CLIENTE_FORMULA',
  maio: 'QA14_CLIENTE_MAIO',
  janeiro: 'QA14_CLIENTE_JANEIRO',
  dezembro: 'QA14_CLIENTE_DEZEMBRO',
  anoAtual: 'QA14_CLIENTE_ANO_ATUAL',
  juridica: 'QA14_EMPRESA_BLOQUEADA',
  tenantB: 'QA14_CLIENTE_TENANT_02',
};

function dataIso(data: Date): string {
  return `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, '0')}-${String(data.getDate()).padStart(2, '0')}`;
}

function deslocar(data: Date, dias: number): Date {
  const resultado = new Date(data);
  resultado.setDate(resultado.getDate() + dias);
  return resultado;
}

test('Relatório Clientes - Cadastro valida filtros, isolamento e exports', {
  tag: ['@regression', '@relatorios', '@integration', '@security', '@multiempresa'],
}, async ({ page, browser, request, apiURL }) => {
  test.setTimeout(180_000);
  page.setDefaultTimeout(12_000);
  const artefatos = path.resolve(process.cwd(), 'playwright/artifacts');
  fs.mkdirSync(artefatos, { recursive: true });

  const opcoesPendente = page.waitForResponse(resposta =>
    new URL(resposta.url()).pathname.endsWith('/v1/relatorios/clientes/opcoes'));
  await page.goto('/relatorios/clientes', { waitUntil: 'domcontentloaded' });
  const opcoesResposta = await opcoesPendente;
  expect(opcoesResposta.status()).toBe(200);
  const brutoOpcoes = await opcoesResposta.json();
  const opcoes = (brutoOpcoes?.data ?? brutoOpcoes) as {
    empresaNome: string;
    estados: string[];
    marcas: Opcao[];
    recomendacoes: Opcao[];
  };
  expect(opcoes.empresaNome).toBeTruthy();
  expect(opcoes.estados).toContain('SP');
  expect(opcoes.estados).toContain('RJ');
  expect(opcoes.marcas.map(marca => marca.nome)).toContain('QA14_MARCA_ALFA');
  expect(opcoes.marcas.map(marca => marca.nome)).toContain('QA14_MARCA_BETA');
  expect(opcoes.recomendacoes.map(item => item.nome)).toContain('QA14_RECOMENDACAO');
  await expect(page.getByRole('heading', { level: 1, name: 'Clientes', exact: true })).toBeVisible();

  const anonima = await request.get(`${apiURL.replace(/\/$/, '')}/v1/relatorios/clientes/opcoes`);
  expect([401, 403]).toContain(anonima.status());
  const acessibilidade = await new AxeBuilder({ page }).include('.clientes-page').analyze();
  expect(acessibilidade.violations, JSON.stringify(acessibilidade.violations, null, 2)).toEqual([]);

  const consultar = async (): Promise<Resultado> => {
    const pendente = page.waitForResponse(resposta => {
      const url = new URL(resposta.url());
      return url.pathname.endsWith('/v1/relatorios/clientes') && resposta.request().method() === 'GET';
    });
    await page.getByRole('button', { name: /Visualizar/ }).click();
    const resposta = await pendente;
    expect(resposta.status()).toBe(200);
    const bruto = await resposta.json();
    return (bruto?.data ?? bruto) as Resultado;
  };
  const nomesQa = (resultado: Resultado) => resultado.linhas.map(linha => linha.nome)
    .filter(nome => nome.startsWith('QA14_') || nome === QA.formula).sort();
  const combo = (label: string) => page.getByRole('combobox', { name: label, exact: true });
  const selecionarOpcao = async (label: string, nome: string) => {
    const controle = combo(label);
    await controle.selectOption({ label: nome });
  };
  const resetar = async () => page.getByRole('button', { name: /Resetar filtros/ }).click();

  let resultado = await consultar();
  expect(resultado.empresa).toBe(opcoes.empresaNome);
  expect(nomesQa(resultado)).toEqual([
    QA.dezembro, QA.janeiro, QA.anoAtual, QA.maio, QA.formula, QA.juridica,
  ].sort());
  await resetar();
  await page.screenshot({ path: path.join(artefatos, 'clientes-cadastro-14.png'), fullPage: true });

  await selecionarOpcao('Tipo de pessoa', 'Pessoa jurídica');
  await selecionarOpcao('Situação', 'BLOQUEADO');
  await selecionarOpcao('Gênero', 'Outro');
  resultado = await consultar();
  expect(nomesQa(resultado)).toEqual([QA.juridica]);
  expect(resultado.linhas.find(linha => linha.nome === QA.juridica)).toMatchObject({
    tipoPessoa: 'PESSOA_JURIDICA', situacao: 'BLOQUEADO', genero: 'O',
  });

  await resetar();
  await selecionarOpcao('Situação', 'INATIVO');
  resultado = await consultar();
  expect(nomesQa(resultado)).toContain(QA.janeiro);
  expect(nomesQa(resultado)).not.toContain(QA.maio);

  await resetar();
  await selecionarOpcao('Estado', 'RJ');
  await expect(combo('Cidade').locator('option', { hasText: 'Rio de Janeiro' })).toHaveCount(1);
  await selecionarOpcao('Cidade', 'Rio de Janeiro');
  resultado = await consultar();
  const linhaRio = resultado.linhas.find(linha => linha.nome === QA.formula);
  expect(linhaRio).toMatchObject({ estado: 'RJ', cidade: 'Rio de Janeiro' });

  await resetar();
  await selecionarOpcao('Marca', 'QA14_MARCA_BETA');
  await expect(combo('Modelo').locator('option', { hasText: 'QA14_MODELO_BETA' })).toHaveCount(1);
  await selecionarOpcao('Modelo', 'QA14_MODELO_BETA');
  resultado = await consultar();
  const linhaBeta = resultado.linhas.find(linha => linha.nome === QA.formula);
  expect(linhaBeta).toMatchObject({ marca: 'QA14_MARCA_BETA', modelo: 'QA14_MODELO_BETA' });
  expect(nomesQa(resultado)).toEqual([QA.formula]);

  await resetar();
  const hoje = new Date();
  const cadastroInicio = dataIso(deslocar(hoje, -2));
  const cadastroFim = dataIso(deslocar(hoje, -1));
  await page.getByLabel('Cadastro inicial').fill(cadastroInicio);
  await page.getByLabel('Cadastro final').fill(cadastroFim);
  resultado = await consultar();
  expect(nomesQa(resultado)).toEqual([QA.anoAtual, QA.janeiro, QA.maio, QA.juridica].sort());

  await resetar();
  await page.getByLabel('Aniversário inicial').fill('28/04');
  await page.getByLabel('Aniversário final').fill('05/05');
  resultado = await consultar();
  expect(nomesQa(resultado)).toEqual([QA.formula, QA.maio]);

  await resetar();
  await page.getByLabel('Aniversário inicial').fill('15/12');
  await page.getByLabel('Aniversário final').fill('05/02');
  resultado = await consultar();
  expect(nomesQa(resultado)).toEqual([QA.dezembro, QA.janeiro, QA.anoAtual].sort());

  await resetar();
  await page.getByLabel('Aniversário inicial').fill('01/01');
  await page.getByLabel('Aniversário final').fill('31/12');
  await page.getByRole('checkbox', { name: 'Considerar o ano no filtro de aniversário', exact: true }).check();
  resultado = await consultar();
  expect(nomesQa(resultado)).toEqual([QA.anoAtual]);

  await resetar();
  await page.getByLabel('Aniversário inicial').fill('31/02');
  await page.getByLabel('Aniversário final').fill('05/03');
  await page.getByRole('button', { name: /Visualizar/ }).click();
  await expect(page.getByRole('alert')).toContainText('datas válidas');

  await resetar();
  await page.getByRole('listbox', { name: /Recomendações/ }).selectOption({ label: 'QA14_RECOMENDACAO' });
  const rejeicaoRecomendacao = page.waitForResponse(resposta =>
    new URL(resposta.url()).pathname.endsWith('/v1/relatorios/clientes')
      && resposta.request().method() === 'GET');
  await page.getByRole('button', { name: /Visualizar/ }).click();
  const respostaRecomendacao = await rejeicaoRecomendacao;
  expect(respostaRecomendacao.status()).toBe(422);
  await expect(page.locator('.clientes-page .error')).toContainText('vínculo entre recomendações');

  await resetar();
  await combo('Tipo de pessoa').selectOption('PESSOA_FISICA');
  await combo('Situação').selectOption('ATIVO');
  await combo('Gênero').selectOption('F');
  await selecionarOpcao('Estado', 'RJ');
  await selecionarOpcao('Cidade', 'Rio de Janeiro');
  await selecionarOpcao('Marca', 'QA14_MARCA_ALFA');
  await selecionarOpcao('Modelo', 'QA14_MODELO_ALFA');
  resultado = await consultar();
  expect(nomesQa(resultado)).toEqual([QA.formula]);
  const csvPendente = page.waitForEvent('download');
  await page.getByRole('button', { name: /Exportar CSV/ }).click();
  const csv = await csvPendente;
  const arquivoCsv = path.join(artefatos, 'clientes-cadastro-14.csv');
  await csv.saveAs(arquivoCsv);
  const conteudoCsv = fs.readFileSync(arquivoCsv, 'utf8');
  expect(conteudoCsv.charCodeAt(0)).toBe(0xfeff);
  expect(conteudoCsv).toContain("\"'=1+1 QA14_CLIENTE_FORMULA");
  expect(conteudoCsv).toContain('"Cliente";');

  const pdfPendente = page.waitForEvent('download');
  await page.getByRole('button', { name: /Baixar PDF/ }).click();
  const pdf = await pdfPendente;
  const arquivoPdf = path.join(artefatos, 'clientes-cadastro-14.pdf');
  await pdf.saveAs(arquivoPdf);
  expect(fs.readFileSync(arquivoPdf).subarray(0, 5).toString('ascii')).toBe('%PDF-');
  expect(fs.statSync(arquivoPdf).size).toBeGreaterThan(1000);

  await combo('Situação').selectOption('INATIVO');
  await expect(page.getByRole('heading', { name: 'Resultado', exact: true })).toHaveCount(0);
  const semConsulta = page.waitForEvent('download', { timeout: 1000 }).catch(() => null);
  await page.getByRole('button', { name: /Exportar CSV/ }).click();
  expect(await semConsulta).toBeNull();
  await expect(page.locator('.clientes-page .error')).toContainText('Visualize o relatório');

  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: path.join(artefatos, 'clientes-cadastro-14-mobile.png'), fullPage: true });
  await expect(page.locator('.clientes-page')).toBeVisible();

  const userB = process.env.PLAYWRIGHT_DEV_EMPRESA_B_USER;
  const passwordB = process.env.PLAYWRIGHT_DEV_EMPRESA_B_PASSWORD;
  expect(userB).toBeTruthy();
  expect(passwordB).toBeTruthy();
  const contextoB = await browser.newContext({ baseURL: new URL(page.url()).origin });
  try {
    const pageB = await contextoB.newPage();
    await pageB.goto('/auth/login', { waitUntil: 'domcontentloaded' });
    await pageB.locator('#email').fill(userB!);
    await pageB.locator('#password').fill(passwordB!);
    const loginPendente = pageB.waitForResponse(resposta =>
      resposta.request().method() === 'POST' && new URL(resposta.url()).pathname.endsWith('/api/auth/login'));
    await pageB.getByRole('button', { name: /acessar/i }).click();
    expect((await loginPendente).status()).toBe(200);
    await pageB.waitForURL(url => !url.pathname.includes('/auth/login'), { timeout: 30_000 });
    const opcoesBPendente = pageB.waitForResponse(resposta =>
      new URL(resposta.url()).pathname.endsWith('/v1/relatorios/clientes/opcoes'));
    await pageB.goto('/relatorios/clientes', { waitUntil: 'domcontentloaded' });
    const respostaOpcoesB = await opcoesBPendente;
    expect(respostaOpcoesB.status()).toBe(200);
    const brutoB = await respostaOpcoesB.json();
    const opcoesB = (brutoB?.data ?? brutoB) as { empresaNome: string };
    const consultaBPendente = pageB.waitForResponse(resposta =>
      new URL(resposta.url()).pathname.endsWith('/v1/relatorios/clientes') && resposta.request().method() === 'GET');
    await pageB.getByRole('button', { name: /Visualizar/ }).click();
    const respostaB = await consultaBPendente;
    expect(respostaB.status()).toBe(200);
    const brutoResultadoB = await respostaB.json();
    const resultadoB = (brutoResultadoB?.data ?? brutoResultadoB) as Resultado;
    expect(resultadoB.empresa).toBe(opcoesB.empresaNome);
    const nomesB = resultadoB.linhas.map(linha => linha.nome);
    expect(nomesB).toContain(QA.tenantB);
    const marcadoresEmpresaA = [QA.formula, QA.maio, QA.janeiro, QA.dezembro, QA.anoAtual, QA.juridica];
    expect(nomesB.some(nome => marcadoresEmpresaA.includes(nome))).toBe(false);
  } finally {
    await contextoB.close();
  }
});
