import { expect, test } from '../../../playwright/fixtures/index';
import fs from 'node:fs';
import path from 'node:path';

type LinhaNota = {
  numeroOS: string;
  dataReferencia: string;
  quantidade: number;
  notas: string;
  situacoesNota: string;
  tiposNota: string;
  valorNotas: number;
  temFinanceiro: boolean;
};

const SITUACOES_OS = ['Abertas', 'Autorizadas', 'Fechadas', 'Canceladas'];
const SITUACOES_NF = ['Em digitação', 'Autorizada', 'Em processamento', 'Negada', 'Rejeitada', 'Erro', 'Cancelada'];
const TIPOS_NF = ['NF-e', 'NFC-e'];
const OS_FIXTURE = {
  autorizada: 'TESTE_MVP_OS11_NFE1',
  emProcessamento: 'TESTE_MVP_OS11_NFE2',
  negada: 'TESTE_MVP_OS11_NFE3',
  rejeitada: 'TESTE_MVP_OS11_NFE4',
  erro: 'TESTE_MVP_OS11_NFE5',
  digitacao: 'TESTE_MVP_OS11_NFE6',
  cancelada: 'TESTE_MVP_OS11_NFE7',
  flagCancelada: 'TESTE_MVP_OS11_NFE8',
  semNota: 'TESTE_MVP_OS11_SEM',
  aberta: 'TESTE_MVP_OS11_ABR',
  autorizadaSemNota: 'TESTE_MVP_OS11_AUT',
  ordemCancelada: 'TESTE_MVP_OS11_CAN',
};

const obterCorpo = async (resposta: import('@playwright/test').Response) => {
  const json = await resposta.json();
  return json?.data ?? json;
};

test('OS x Nota fiscal valida período, estados, tipos, vínculos e PDF com sessão real', {
  tag: ['@regression', '@relatorios', '@integration', '@api', '@security'],
}, async ({ page }) => {
  test.setTimeout(180_000);
  const erros: string[] = [];
  page.on('pageerror', erro => erros.push(erro.message));

  const perfilPendente = page.waitForResponse(resposta => new URL(resposta.url()).pathname.endsWith('/usuarios/me'));
  const opcoesPendente = page.waitForResponse(resposta => new URL(resposta.url()).pathname.endsWith('/v1/relatorios/os-nota/opcoes'));
  await page.goto('/relatorios/os-nota', { waitUntil: 'domcontentloaded' });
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
  await expect(page.getByRole('heading', { name: 'OS x Nota fiscal', exact: true })).toBeVisible();
  const pastaEvidencias = path.resolve(process.cwd(), 'playwright/artifacts');
  fs.mkdirSync(pastaEvidencias, { recursive: true });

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

  await expect(page.getByRole('checkbox', { name: 'NFS-e (indisponível)', exact: true })).toBeDisabled();
  await expect(page.getByRole('checkbox', { name: 'Em cancelamento (indisponível)', exact: true })).toBeDisabled();
  await expect(page.getByRole('checkbox', { name: 'Substituída (indisponível)', exact: true })).toBeDisabled();

  const setGrupo = async (opcoesGrupo: string[], selecionadas: string[]) => {
    for (const opcao of opcoesGrupo) {
      const controle = page.getByRole('checkbox', { name: opcao, exact: true });
      const esperado = selecionadas.includes(opcao);
      if (await controle.isChecked() !== esperado) {
        if (esperado) await controle.check(); else await controle.uncheck();
      }
    }
  };
  const consultar = async (): Promise<LinhaNota[]> => {
    const respostaPendente = page.waitForResponse(resposta => {
      const url = new URL(resposta.url());
      return url.pathname.endsWith('/v1/relatorios/os-nota') && resposta.request().method() === 'GET';
    });
    await page.getByRole('button', { name: /Visualizar/ }).click();
    const resposta = await respostaPendente;
    expect(resposta.status()).toBe(200);
    const resultado = await obterCorpo(resposta);
    expect(Array.isArray(resultado.linhas)).toBe(true);
    expect(resultado.empresa).toBe(opcoes.empresaNome);
    return resultado.linhas as LinhaNota[];
  };

  await setGrupo(SITUACOES_OS, ['Fechadas']);
  await setGrupo(SITUACOES_NF, ['Autorizada']);
  await setGrupo(TIPOS_NF, ['NF-e']);
  await page.getByLabel('Data inicial').fill('2026-12-03');
  await page.getByLabel('Data final').fill('2026-12-03');
  await page.getByRole('radio', { name: 'Entrada', exact: true }).check();
  const autorizada = await consultar();
  expect(autorizada.map(linha => linha.numeroOS)).toEqual([OS_FIXTURE.autorizada]);
  expect(autorizada[0]).toMatchObject({ situacoesNota: 'AUTORIZADA', tiposNota: 'NF-e', valorNotas: 1234.56, temFinanceiro: true });
  const linhaAutorizadaNaTela = page.locator('.osn-table-wrap tbody tr').filter({ hasText: OS_FIXTURE.autorizada });
  await expect(linhaAutorizadaNaTela).toBeVisible();
  await expect(linhaAutorizadaNaTela).toContainText('NF-e');
  await expect(linhaAutorizadaNaTela).toContainText('R$ 1.234,56');
  await expect(linhaAutorizadaNaTela).toContainText('Sim');
  await linhaAutorizadaNaTela.scrollIntoViewIfNeeded();
  await page.screenshot({ path: path.join(pastaEvidencias, 'os-nota-11.png'), fullPage: true });

  for (const referencia of [
    { nome: 'Entrada', data: '2026-12-03' },
    { nome: 'Autorização', data: '2026-12-04' },
    { nome: 'Fechamento', data: '2026-12-05' },
  ]) {
    await page.getByRole('radio', { name: referencia.nome, exact: true }).check();
    await page.getByLabel('Data inicial').fill(referencia.data);
    await page.getByLabel('Data final').fill(referencia.data);
    const linhas = await consultar();
    expect(linhas.map(linha => linha.numeroOS)).toEqual([OS_FIXTURE.autorizada]);
    expect(linhas[0].dataReferencia).toBe(referencia.data.split('-').reverse().join('/'));
  }

  const validarEstadoFiscal = async (estado: string, ordensEsperadas: string[]) => {
    await setGrupo(SITUACOES_NF, [estado]);
    const linhas = await consultar();
    expect(linhas.map(linha => linha.numeroOS)).toEqual(ordensEsperadas);
    return linhas;
  };
  await setGrupo(TIPOS_NF, TIPOS_NF);
  await page.getByRole('radio', { name: 'Entrada', exact: true }).check();
  await page.getByLabel('Data inicial').fill('2026-12-03');
  await page.getByLabel('Data final').fill('2026-12-03');
  await validarEstadoFiscal('Em digitação', [OS_FIXTURE.digitacao]);
  await validarEstadoFiscal('Autorizada', [OS_FIXTURE.autorizada]);
  await validarEstadoFiscal('Em processamento', [OS_FIXTURE.emProcessamento]);
  await validarEstadoFiscal('Negada', [OS_FIXTURE.negada]);
  await validarEstadoFiscal('Rejeitada', [OS_FIXTURE.rejeitada]);
  await validarEstadoFiscal('Erro', [OS_FIXTURE.erro]);
  const canceladas = await validarEstadoFiscal('Cancelada', [OS_FIXTURE.cancelada, OS_FIXTURE.flagCancelada]);
  expect(canceladas.every(linha => linha.situacoesNota === 'CANCELADA')).toBe(true);

  await setGrupo(SITUACOES_NF, []);
  await setGrupo(TIPOS_NF, ['NF-e']);
  const notasModelo55 = await consultar();
  expect(notasModelo55.map(linha => linha.numeroOS)).toEqual([
    OS_FIXTURE.autorizada, OS_FIXTURE.negada, OS_FIXTURE.erro, OS_FIXTURE.digitacao, OS_FIXTURE.flagCancelada,
  ]);
  await setGrupo(TIPOS_NF, ['NFC-e']);
  const notasModelo65 = await consultar();
  expect(notasModelo65.map(linha => linha.numeroOS)).toEqual([
    OS_FIXTURE.emProcessamento, OS_FIXTURE.rejeitada, OS_FIXTURE.cancelada,
  ]);

  await setGrupo(TIPOS_NF, TIPOS_NF);
  await page.getByRole('checkbox', { name: 'Com registro financeiro', exact: false }).check();
  const comFinanceiro = await consultar();
  expect(comFinanceiro.map(linha => linha.numeroOS)).toEqual([OS_FIXTURE.autorizada]);
  expect(comFinanceiro[0].temFinanceiro).toBe(true);
  await page.getByRole('checkbox', { name: 'Com registro financeiro', exact: false }).uncheck();

  const porSituacaoOS = [
    { nome: 'Abertas', esperado: [OS_FIXTURE.aberta] },
    { nome: 'Autorizadas', esperado: [OS_FIXTURE.autorizadaSemNota] },
    { nome: 'Fechadas', esperado: [OS_FIXTURE.autorizada, OS_FIXTURE.emProcessamento, OS_FIXTURE.negada,
      OS_FIXTURE.rejeitada, OS_FIXTURE.erro, OS_FIXTURE.digitacao, OS_FIXTURE.cancelada,
      OS_FIXTURE.flagCancelada, OS_FIXTURE.semNota] },
    { nome: 'Canceladas', esperado: [OS_FIXTURE.ordemCancelada] },
  ];
  await setGrupo(SITUACOES_NF, []);
  await setGrupo(TIPOS_NF, []);
  for (const situacao of porSituacaoOS) {
    await setGrupo(SITUACOES_OS, [situacao.nome]);
    const linhas = await consultar();
    expect(linhas.map(linha => linha.numeroOS)).toEqual(situacao.esperado);
  }

  await setGrupo(SITUACOES_OS, SITUACOES_OS);
  await page.getByRole('checkbox', { name: /O\.S\. sem nota fiscal/ }).check();
  const semNota = await consultar();
  expect(semNota.map(linha => linha.numeroOS)).toEqual([OS_FIXTURE.autorizadaSemNota, OS_FIXTURE.semNota]);
  await page.getByRole('checkbox', { name: /O\.S\. sem nota fiscal/ }).uncheck();

  await page.getByLabel('Data inicial').fill('2026-01-01');
  await page.getByLabel('Data final').fill('2027-01-01');
  let requisicoesPeriodoInvalido = 0;
  const contarRequisicaoPeriodoInvalido = (requisicao: import('@playwright/test').Request) => {
    if (new URL(requisicao.url()).pathname.endsWith('/v1/relatorios/os-nota')
      && requisicao.method() === 'GET') requisicoesPeriodoInvalido++;
  };
  page.on('request', contarRequisicaoPeriodoInvalido);
  await page.getByRole('button', { name: /Visualizar/ }).click();
  await expect(page.locator('.osn-error[role="alert"]')).toContainText('até 12 meses');
  expect(requisicoesPeriodoInvalido).toBe(0);
  page.off('request', contarRequisicaoPeriodoInvalido);

  await setGrupo(SITUACOES_OS, ['Fechadas']);
  await setGrupo(SITUACOES_NF, ['Autorizada']);
  await setGrupo(TIPOS_NF, ['NF-e']);
  await page.getByLabel('Data inicial').fill('2026-12-03');
  await page.getByLabel('Data final').fill('2026-12-03');
  await page.getByRole('radio', { name: 'Entrada', exact: true }).check();
  await consultar();
  const pdfRespostaPendente = page.waitForResponse(resposta =>
    new URL(resposta.url()).pathname.endsWith('/v1/relatorios/os-nota/pdf'));
  const downloadPendente = page.waitForEvent('download');
  await page.getByRole('button', { name: /Baixar PDF/ }).click();
  const pdfResposta = await pdfRespostaPendente;
  const download = await downloadPendente;
  expect(pdfResposta.status()).toBe(200);
  expect(pdfResposta.headers()['content-type']).toContain('application/pdf');
  const pdf = await pdfResposta.body();
  expect(pdf.subarray(0, 4).toString()).toBe('%PDF');
  expect(download.suggestedFilename()).toBe('relatorio-os-nota-fiscal.pdf');
  fs.writeFileSync(path.join(pastaEvidencias, 'os-nota-11.pdf'), pdf);

  await page.getByLabel('Data inicial').fill('2026-12-31');
  await page.getByLabel('Data final').fill('2026-12-31');
  expect(await consultar()).toEqual([]);
  const pdfVazioPendente = page.waitForResponse(resposta =>
    new URL(resposta.url()).pathname.endsWith('/v1/relatorios/os-nota/pdf'));
  const downloadVazioPendente = page.waitForEvent('download');
  await page.getByRole('button', { name: /Baixar PDF/ }).click();
  const pdfVazioResposta = await pdfVazioPendente;
  await downloadVazioPendente;
  expect(pdfVazioResposta.status()).toBe(200);
  const pdfVazio = await pdfVazioResposta.body();
  expect(pdfVazio.subarray(0, 4).toString()).toBe('%PDF');
  fs.writeFileSync(path.join(pastaEvidencias, 'os-nota-11-vazio.pdf'), pdfVazio);
  expect(erros).toEqual([]);
  console.log(JSON.stringify({ empresaId: empresaSessao, estadosFiscais: 7, tiposFiscais: 2,
    situacoesOS: 4, referenciasTemporais: 3, financeiro: comFinanceiro.length,
    pdfBytes: pdf.length, pdfVazioBytes: pdfVazio.length }));
});
