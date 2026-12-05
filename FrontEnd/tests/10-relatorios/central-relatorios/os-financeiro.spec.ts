import { expect, test } from '../../../playwright/fixtures/index';
import fs from 'node:fs';
import path from 'node:path';

type Linha = {
  id: number;
  numeroOS: string;
  funcionario: string;
  documentos: string;
  dataReferencia: string;
  quantidadeFinanceiros: number;
  valorOrdem: number;
  valorBruto: number;
  valorLiquido: number;
  situacaoFinanceira: string;
};

const OS_SEM_FINANCEIRO = 'TESTE_MVP_OS10_SEM';
const OS_COM_FINANCEIRO = 'TESTE_MVP_OS10_FIN';
const TIPO_DOCUMENTO_FIXTURE = 'TESTE_MVP_OS10_DOCUMENTO';
const validarFixturesQa = process.env.OS_FINANCEIRO_QA_FIXTURES === '1';

const obterCorpo = async (resposta: import('@playwright/test').Response) => {
  const json = await resposta.json();
  return json?.data ?? json;
};

test('OS x Financeiro autentica, valida tenant, compara filtros e exporta dados reais', {
  tag: ['@regression', '@relatorios', '@integration', '@api', '@security', '@readonly'],
}, async ({ page }) => {
  test.setTimeout(90_000);
  const erros: string[] = [];
  page.on('pageerror', erro => erros.push(erro.message));

  const perfilPendente = page.waitForResponse(resposta =>
    new URL(resposta.url()).pathname.endsWith('/usuarios/me'));
  const opcoesPendente = page.waitForResponse(resposta =>
    new URL(resposta.url()).pathname.endsWith('/v1/relatorios/os-financeiro/opcoes'));
  await page.goto('/relatorios/os-financeiro', { waitUntil: 'domcontentloaded' });

  const perfilResposta = await perfilPendente;
  expect(perfilResposta.status()).toBe(200);
  const perfilRaw = await perfilResposta.json();
  const perfil = perfilRaw?.data ?? perfilRaw?.usuario ?? perfilRaw;
  const empresaSessao = Number(perfil?.empresaId ?? perfil?.empresa?.id);
  expect(empresaSessao).toBeGreaterThan(0);

  const opcoesResposta = await opcoesPendente;
  expect(opcoesResposta.status()).toBe(200);
  const opcoes = await obterCorpo(opcoesResposta);
  expect(opcoes.empresaId).toBe(empresaSessao);
  expect(opcoes.empresaNome).toBeTruthy();
  expect(Array.isArray(opcoes.funcionarios)).toBe(true);
  expect(Array.isArray(opcoes.tiposDocumento)).toBe(true);
  await expect(page.getByRole('heading', { name: 'OS x Financeiro', exact: true })).toBeVisible();

  const isoLocal = (data: Date) => `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, '0')}-${String(data.getDate()).padStart(2, '0')}`;
  const hoje = new Date();
  hoje.setHours(0, 0, 0, 0);
  const ontem = new Date(hoje);
  ontem.setDate(ontem.getDate() - 1);
  const seteDiasAtras = new Date(hoje);
  seteDiasAtras.setDate(seteDiasAtras.getDate() - 6);
  const trintaDiasAtras = new Date(hoje);
  trintaDiasAtras.setDate(trintaDiasAtras.getDate() - 29);
  const primeiroDiaMes = new Date(hoje.getFullYear(), hoje.getMonth(), 1);
  const ultimoDiaMes = new Date(hoje.getFullYear(), hoje.getMonth() + 1, 0);
  for (const faixa of [
    { nome: 'Hoje', inicio: hoje, fim: hoje },
    { nome: 'Ontem', inicio: ontem, fim: ontem },
    { nome: 'Últimos 7 dias', inicio: seteDiasAtras, fim: hoje },
    { nome: 'Últimos 30 dias', inicio: trintaDiasAtras, fim: hoje },
    { nome: 'Este mês', inicio: primeiroDiaMes, fim: ultimoDiaMes },
  ]) {
    await page.getByRole('button', { name: faixa.nome, exact: true }).click();
    await expect(page.getByLabel('Data inicial')).toHaveValue(isoLocal(faixa.inicio));
    await expect(page.getByLabel('Data final')).toHaveValue(isoLocal(faixa.fim));
  }
  await page.getByRole('button', { name: 'Personalizado', exact: true }).click();

  const agora = new Date();
  const inicio = `${agora.getFullYear()}-01-01`;
  const fim = `${agora.getFullYear()}-12-31`;
  await page.getByLabel('Data inicial').fill(inicio);
  await page.getByLabel('Data final').fill(fim);

  const consultar = async (): Promise<Linha[]> => {
    const respostaPendente = page.waitForResponse(resposta => {
      const url = new URL(resposta.url());
      return url.pathname.endsWith('/v1/relatorios/os-financeiro')
        && resposta.request().method() === 'GET';
    });
    await page.getByRole('button', { name: /Visualizar/ }).click();
    const resposta = await respostaPendente;
    expect(resposta.status()).toBe(200);
    const resultado = await obterCorpo(resposta);
    expect(Array.isArray(resultado.linhas)).toBe(true);
    expect(resultado.empresa).toBe(opcoes.empresaNome);
    return resultado.linhas as Linha[];
  };

  await page.getByRole('radio', { name: /^Visão geral/ }).check();
  const geral = await consultar();
  const fixtureSemFinanceiro = geral.find(linha => linha.numeroOS === OS_SEM_FINANCEIRO);
  const fixtureComFinanceiro = geral.find(linha => linha.numeroOS === OS_COM_FINANCEIRO);
  const temFixturesFinanceiras = Boolean(fixtureSemFinanceiro && fixtureComFinanceiro);
  expect(temFixturesFinanceiras).toBe(validarFixturesQa);
  if (validarFixturesQa) {
    expect(opcoes.tiposDocumento.map((item: { nome: string }) => item.nome)).toContain(TIPO_DOCUMENTO_FIXTURE);
  }
  if (temFixturesFinanceiras) {
    expect(fixtureSemFinanceiro).toMatchObject({ valorOrdem: 200, quantidadeFinanceiros: 0, situacaoFinanceira: 'SEM FINANCEIRO' });
    expect(fixtureComFinanceiro).toMatchObject({ valorOrdem: 100, valorBruto: 100, valorLiquido: 95, quantidadeFinanceiros: 1, situacaoFinanceira: 'CONCILIADO' });
  }
  const referencias = [
    { nome: 'Entrega', data: '2026-12-03', ordem: OS_SEM_FINANCEIRO },
    { nome: 'Autorização', data: '2026-12-05', ordem: OS_COM_FINANCEIRO },
    { nome: 'Fechamento', data: '2026-12-06', ordem: OS_COM_FINANCEIRO },
  ];
  for (const referencia of referencias) {
    await page.getByRole('radio', { name: referencia.nome }).check();
    await page.getByLabel('Data inicial').fill(referencia.data);
    await page.getByLabel('Data final').fill(referencia.data);
    const linhasData = await consultar();
    if (temFixturesFinanceiras) {
      const linha = linhasData.find(item => item.numeroOS === referencia.ordem);
      expect(linha?.dataReferencia).toBe(referencia.data.split('-').reverse().join('/'));
    }
  }
  await page.getByLabel('Data inicial').fill(inicio);
  await page.getByLabel('Data final').fill(fim);
  await page.getByRole('radio', { name: /^Visão geral/ }).check();

  await page.getByRole('radio', { name: 'Valor líquido' }).check();
  const modeloLiquido = await consultar();
  expect(modeloLiquido.every(linha =>
    ['SEM FINANCEIRO', 'VALOR DIVERGENTE', 'CONCILIADO'].includes(linha.situacaoFinanceira))).toBe(true);
  if (temFixturesFinanceiras) {
    expect(modeloLiquido.find(linha => linha.numeroOS === OS_COM_FINANCEIRO)?.situacaoFinanceira).toBe('VALOR DIVERGENTE');
  }

  await page.getByRole('radio', { name: /^Sem financeiro ou valor divergente/ }).check();
  await page.getByRole('radio', { name: 'Valor bruto' }).check();
  const divergentesBrutos = await consultar();
  expect(divergentesBrutos.every(linha => linha.situacaoFinanceira !== 'CONCILIADO')).toBe(true);
  if (temFixturesFinanceiras) expect(divergentesBrutos.map(linha => linha.numeroOS)).toContain(OS_SEM_FINANCEIRO);

  await page.getByRole('radio', { name: 'Valor líquido' }).check();
  const divergentes = await consultar();
  expect(divergentes.every(linha => linha.situacaoFinanceira !== 'CONCILIADO')).toBe(true);
  if (temFixturesFinanceiras) expect(divergentes.map(linha => linha.numeroOS)).toEqual(expect.arrayContaining([OS_SEM_FINANCEIRO, OS_COM_FINANCEIRO]));

  await page.getByRole('checkbox', { name: /Somente O\.S\. sem financeiro/ }).check();
  const semFinanceiro = await consultar();
  expect(semFinanceiro.every(linha => linha.quantidadeFinanceiros === 0
    && linha.situacaoFinanceira === 'SEM FINANCEIRO')).toBe(true);

  await page.getByRole('checkbox', { name: /Somente O\.S\. sem financeiro/ }).uncheck();
  await page.getByRole('radio', { name: /^Visão geral/ }).check();
  await page.getByRole('radio', { name: 'Valor bruto' }).check();
  await page.getByRole('radio', { name: 'Entrega' }).check();
  await page.getByLabel('Data inicial').fill('2026-12-05');
  await page.getByLabel('Data final').fill('2026-12-05');
  const linhasBrutas = await consultar();
  expect(linhasBrutas.every(linha => /^\d{2}\/\d{2}\/\d{4}$/.test(linha.dataReferencia))).toBe(true);
  expect(linhasBrutas.every(linha => linha.numeroOS && Number.isFinite(linha.valorOrdem)
    && Number.isFinite(linha.valorBruto) && Number.isFinite(linha.valorLiquido))).toBe(true);
  if (temFixturesFinanceiras) expect(linhasBrutas.map(linha => linha.numeroOS)).toEqual([OS_COM_FINANCEIRO]);

  await page.getByLabel('Data inicial').fill(inicio);
  await page.getByLabel('Data final').fill(fim);
  await page.getByRole('radio', { name: /^Visão geral/ }).check();
  await page.getByRole('radio', { name: 'Valor bruto' }).check();
  const linhasParaExportacao = await consultar();

  const pastaEvidencias = path.resolve(process.cwd(), 'playwright/artifacts');
  fs.mkdirSync(pastaEvidencias, { recursive: true });
  const csvDownloadPendente = page.waitForEvent('download');
  await page.getByRole('button', { name: /Exportar CSV/ }).click();
  const csvDownload = await csvDownloadPendente;
  expect(csvDownload.suggestedFilename()).toBe('relatorio-os-financeiro.csv');
  const csv = await fs.promises.readFile((await csvDownload.path())!, 'utf8');
  expect(csv).toContain('O.S.');
  if (linhasParaExportacao.length) expect(csv).toContain(linhasParaExportacao[0].numeroOS);
  if (temFixturesFinanceiras) {
    expect(csv).toContain(OS_SEM_FINANCEIRO);
    expect(csv).toContain(OS_COM_FINANCEIRO);
  }
  fs.writeFileSync(path.join(pastaEvidencias, 'os-financeiro-10.csv'), csv);

  const pdfRespostaPendente = page.waitForResponse(resposta =>
    new URL(resposta.url()).pathname.endsWith('/v1/relatorios/os-financeiro/pdf'));
  await page.getByRole('button', { name: /Baixar PDF/ }).click();
  const pdfResposta = await pdfRespostaPendente;
  expect(pdfResposta.status()).toBe(200);
  expect(pdfResposta.headers()['content-type']).toContain('application/pdf');
  const pdf = await pdfResposta.body();
  expect(pdf.subarray(0, 4).toString()).toBe('%PDF');
  fs.writeFileSync(path.join(pastaEvidencias, 'os-financeiro-10.pdf'), pdf);
  await page.getByRole('radio', { name: 'Entrega' }).check();
  await page.getByLabel('Data inicial').fill('2026-12-05');
  await page.getByLabel('Data final').fill('2026-12-05');

  const multiselectores = page.locator('.osf-filters p-multiselect');
  const testarFiltroOpcao = async (indice: number, opcao: { id: number; nome: string }, validar: (linha: Linha) => boolean, limparSelecao = true): Promise<Linha[]> => {
    const seletor = multiselectores.nth(indice);
    await seletor.click();
    const item = page.getByRole('option', { name: opcao.nome, exact: true });
    await expect(item).toBeVisible();
    await item.click();
    const filtradas = await consultar();
    expect(filtradas.every(validar)).toBe(true);
    if (limparSelecao) {
      if (!(await item.isVisible().catch(() => false))) await seletor.click();
      await page.getByRole('option', { name: opcao.nome, exact: true }).click();
    }
    return filtradas;
  };
  if (opcoes.funcionarios.length) {
    const funcionario = opcoes.funcionarios[0];
    const filtradas = await testarFiltroOpcao(0, funcionario, linha => linha.funcionario === funcionario.nome);
    if (temFixturesFinanceiras) expect(filtradas.map(linha => linha.numeroOS)).toEqual([OS_COM_FINANCEIRO]);
  }
  if (opcoes.tiposDocumento.length) {
    const tipo = opcoes.tiposDocumento[0];
    const filtradas = await testarFiltroOpcao(1, tipo, linha => linha.quantidadeFinanceiros > 0 && linha.documentos.includes(tipo.nome), false);
    if (temFixturesFinanceiras) expect(filtradas.map(linha => linha.numeroOS)).toEqual([OS_COM_FINANCEIRO]);
  }
  await page.screenshot({ path: path.join(pastaEvidencias, 'os-financeiro-10.png'), fullPage: true });
  expect(erros).toEqual([]);
  console.log(JSON.stringify({ empresaId: empresaSessao, ordensVisaoGeral: geral.length,
    ordensBrutas: linhasBrutas.length, divergentesBrutos: divergentesBrutos.length,
    divergentesLiquidos: divergentes.length, fixturesFinanceiras: temFixturesFinanceiras,
    semFinanceiro: semFinanceiro.length, funcionariosDisponiveis: opcoes.funcionarios.length,
    documentosDisponiveis: opcoes.tiposDocumento.length, pdfBytes: pdf.length }));
});
