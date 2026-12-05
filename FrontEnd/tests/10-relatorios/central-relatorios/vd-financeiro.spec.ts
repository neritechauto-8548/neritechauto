import { expect, test } from '../../../playwright/fixtures/index';
import AxeBuilder from '@axe-core/playwright';
import fs from 'node:fs';
import path from 'node:path';

type Opcao = { id: number; nome: string };
type Linha = {
  numeroOS: string;
  funcionario: string;
  situacao: string;
  quantidadeFinanceiros: number;
  valorVenda: number;
  valorFinanceiro: number;
  documentos: string;
  conciliacao: string;
};
type Resultado = { empresa: string; linhas: Linha[] };

const SITUACOES = ['Abertas', 'Autorizadas', 'Canceladas'];
const QA = {
  sem: 'QA_VD13_SEM',
  abertaFinanceiro: 'QA_VD13_ABERTA',
  conciliada: 'QA_VD13_OK',
  divergente: 'QA_VD13_DIV',
  divergenteA: 'QA_VD13_DIV_A',
  cancelada: 'QA_VD13_CAN',
};

function iso(data: Date): string {
  return `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, '0')}-${String(data.getDate()).padStart(2, '0')}`;
}

function deslocar(data: Date, dias: number): Date {
  const resultado = new Date(data);
  resultado.setDate(resultado.getDate() + dias);
  return resultado;
}

test('VD x Financeiro valida regras, filtros, exports e acessibilidade com sessão real', {
  tag: ['@regression', '@relatorios', '@integration', '@security'],
}, async ({ page, request, apiURL }) => {
  test.setTimeout(180_000);
  page.setDefaultTimeout(12_000);
  const opcoesPendente = page.waitForResponse(resposta =>
    new URL(resposta.url()).pathname.endsWith('/v1/relatorios/vd-financeiro/opcoes'));
  await page.goto('/relatorios/vd-financeiro', { waitUntil: 'domcontentloaded' });
  const opcoesResposta = await opcoesPendente;
  expect(opcoesResposta.status()).toBe(200);
  const opcoesBrutas = await opcoesResposta.json();
  const opcoes = (opcoesBrutas?.data ?? opcoesBrutas) as {
    empresaNome: string;
    funcionarios: Opcao[];
    tiposDocumento: Opcao[];
  };
  expect(opcoes.empresaNome).toBeTruthy();
  const vendedorA = opcoes.funcionarios.find(opcao => opcao.nome === '=1+1 REL13 Vendedor QA A');
  const vendedorB = opcoes.funcionarios.find(opcao => opcao.nome === 'REL13 Vendedor QA B');
  const documentoA = opcoes.tiposDocumento.find(opcao => opcao.nome === 'REL13 Documento QA A');
  const documentoB = opcoes.tiposDocumento.find(opcao => opcao.nome === 'REL13 Documento QA B');
  expect(vendedorA).toBeDefined();
  expect(vendedorB).toBeDefined();
  expect(documentoA).toBeDefined();
  expect(documentoB).toBeDefined();
  await expect(page.getByRole('heading', { level: 1, name: 'VD x Financeiro', exact: true })).toBeVisible();
  await expect(page.locator('.vdf-company')).toContainText(opcoes.empresaNome);

  const anonima = await request.get(`${apiURL.replace(/\/$/, '')}/v1/relatorios/vd-financeiro/opcoes`);
  expect([401, 403]).toContain(anonima.status());
  const acessibilidade = await new AxeBuilder({ page }).include('.abc-page').analyze();
  expect(acessibilidade.violations, JSON.stringify(acessibilidade.violations, null, 2)).toEqual([]);

  const artefatos = path.resolve(process.cwd(), 'playwright/artifacts');
  fs.mkdirSync(artefatos, { recursive: true });
  const hoje = new Date();
  hoje.setHours(0, 0, 0, 0);
  const inicio = deslocar(hoje, -5);
  const inicioMes = new Date(hoje.getFullYear(), hoje.getMonth(), 1);
  const fimMes = new Date(hoje.getFullYear(), hoje.getMonth() + 1, 0);
  const preencherPeriodo = async (de: Date, ate: Date) => {
    await page.getByLabel('Data inicial').fill(iso(de));
    await page.getByLabel('Data final').fill(iso(ate));
  };
  for (const atalho of [
    { nome: 'Hoje', de: hoje, ate: hoje },
    { nome: 'Ontem', de: deslocar(hoje, -1), ate: deslocar(hoje, -1) },
    { nome: 'Últimos 7 dias', de: deslocar(hoje, -6), ate: hoje },
    { nome: 'Últimos 30 dias', de: deslocar(hoje, -29), ate: hoje },
    { nome: 'Este mês', de: inicioMes, ate: fimMes },
  ]) {
    await page.getByRole('button', { name: atalho.nome, exact: true }).click();
    await expect(page.getByLabel('Data inicial')).toHaveValue(iso(atalho.de));
    await expect(page.getByLabel('Data final')).toHaveValue(iso(atalho.ate));
  }
  await page.getByRole('button', { name: 'Personalizado', exact: true }).click();
  await expect(page.getByLabel('Data inicial')).toHaveValue(iso(inicioMes));
  await expect(page.getByLabel('Data final')).toHaveValue(iso(fimMes));
  const definirSituacoes = async (selecionadas: string[]) => {
    for (const nome of SITUACOES) {
      const controle = page.getByRole('checkbox', { name: nome, exact: true });
      const deveSelecionar = selecionadas.includes(nome);
      if (deveSelecionar && !(await controle.isChecked())) await controle.check();
      if (!deveSelecionar && await controle.isChecked()) await controle.uncheck();
    }
  };
  const consultar = async (): Promise<Resultado> => {
    const pendente = page.waitForResponse(resposta => {
      const url = new URL(resposta.url());
      return url.pathname.endsWith('/v1/relatorios/vd-financeiro') && resposta.request().method() === 'GET';
    });
    await page.getByRole('button', { name: 'Visualizar', exact: true }).click();
    const resposta = await pendente;
    expect(resposta.status()).toBe(200);
    const bruto = await resposta.json();
    const resultado = (bruto?.data ?? bruto) as Resultado;
    expect(resultado.empresa).toBe(opcoes.empresaNome);
    return resultado;
  };
  const selecionarFiltro = async (indice: number, nome: string, selecionar: boolean) => {
    const filtro = page.locator('.vdf-filters p-multiselect').nth(indice);
    const painel = page.locator('.p-multiselect-overlay');
    if (!selecionar) {
      const chip = filtro.locator('.p-multiselect-chip-item').filter({ hasText: nome });
      await chip.getByRole('button', { name: 'Remove' }).click();
      await expect(filtro).not.toContainText(nome);
      return;
    }
    if (!(await painel.isVisible().catch(() => false))) {
      await filtro.locator('.p-multiselect-dropdown').click();
      await expect(painel).toBeVisible();
    }
    const busca = painel.getByRole('searchbox');
    await busca.fill(nome);
    const opcao = page.getByRole('option', { name: nome, exact: true });
    await expect(opcao).toBeVisible();
    await busca.press('ArrowDown');
    await expect(opcao).toHaveAttribute('data-p-focused', 'true');
    await busca.press('Enter');
    await expect(filtro).toContainText(nome);
    if (await painel.isVisible().catch(() => false)) {
      await page.getByRole('heading', { level: 1, name: 'VD x Financeiro', exact: true }).click();
    }
    await expect(painel).toBeHidden();
    await expect(filtro).toContainText(nome);
  };
  await selecionarFiltro(0, vendedorB!.nome, true);
  await preencherPeriodo(inicio, hoje);
  await definirSituacoes(SITUACOES);
  let resultado = await consultar();
  expect(resultado.linhas.map(linha => linha.numeroOS)).toEqual([QA.divergente, QA.sem]);
  expect(resultado.linhas.find(linha => linha.numeroOS === QA.divergente)).toMatchObject({
    quantidadeFinanceiros: 1, valorVenda: 300, valorFinanceiro: 250, conciliacao: 'VALOR DIVERGENTE',
  });
  expect(resultado.linhas.find(linha => linha.numeroOS === QA.sem)).toMatchObject({
    quantidadeFinanceiros: 0, valorVenda: 100, valorFinanceiro: 0, conciliacao: 'SEM FINANCEIRO',
  });

  await selecionarFiltro(0, vendedorA!.nome, true);
  resultado = await consultar();
  expect(resultado.linhas.map(linha => linha.numeroOS)).toEqual([
    QA.cancelada, QA.divergente, QA.divergenteA, QA.sem,
  ]);

  const somenteSemFinanceiro = page.getByRole('checkbox', { name: /Somente vendas sem financeiro/ });
  await somenteSemFinanceiro.check();
  resultado = await consultar();
  expect(resultado.linhas.map(linha => linha.numeroOS)).toEqual([QA.sem]);
  await somenteSemFinanceiro.uncheck();

  await page.getByRole('radio', { name: 'Vendedor', exact: true }).check();
  resultado = await consultar();
  expect(resultado.linhas.map(linha => linha.numeroOS)).toEqual([
    QA.cancelada, QA.divergenteA, QA.divergente, QA.sem,
  ]);
  await page.getByRole('radio', { name: 'Número da venda', exact: true }).check();

  await selecionarFiltro(1, documentoA!.nome, true);
  resultado = await consultar();
  expect(resultado.linhas.map(linha => linha.numeroOS)).toEqual([QA.divergente, QA.divergenteA]);
  await page.getByRole('radio', { name: 'Vendedor', exact: true }).check();
  resultado = await consultar();
  expect(resultado.linhas.map(linha => linha.numeroOS)).toEqual([QA.divergenteA, QA.divergente]);
  await page.getByRole('radio', { name: 'Número da venda', exact: true }).check();

  await page.getByRole('radio', { name: /Visão geral/ }).check();
  await page.getByRole('radio', { name: 'Venda direta', exact: true }).check();
  await expect(page.getByRole('radio', { name: /^Venda O sistema ainda não registra uma data própria de venda\.$/ })).toBeDisabled();
  await expect(page.getByText('O sistema ainda não registra uma data própria de venda.', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Exportar CSV', exact: true })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Baixar PDF', exact: true })).toBeDisabled();
  const ontem = deslocar(hoje, -1);
  await preencherPeriodo(ontem, ontem);
  await page.getByRole('radio', { name: 'Autorização', exact: true }).check();
  resultado = await consultar();
  expect(resultado.linhas.map(linha => linha.numeroOS)).toEqual([QA.divergente, QA.divergenteA, QA.conciliada]);

  await page.getByRole('radio', { name: 'Financeiro', exact: true }).check();
  resultado = await consultar();
  expect(resultado.linhas).toEqual([]);
  await preencherPeriodo(inicio, hoje);
  resultado = await consultar();
  expect(resultado.linhas.map(linha => linha.numeroOS)).toEqual([QA.divergente, QA.divergenteA, QA.conciliada]);
  await selecionarFiltro(1, documentoA!.nome, false);
  for (const caso of [
    { situacao: 'Abertas', esperadas: [QA.abertaFinanceiro] },
    { situacao: 'Autorizadas', esperadas: [QA.divergente, QA.divergenteA] },
    { situacao: 'Canceladas', esperadas: [QA.cancelada] },
  ]) {
    await page.getByRole('radio', { name: /Sem financeiro ou valor divergente/ }).check();
    await definirSituacoes([caso.situacao]);
    resultado = await consultar();
    expect(resultado.linhas.map(linha => linha.numeroOS)).toEqual(caso.esperadas);
  }
  await page.getByRole('radio', { name: /Sem financeiro ou valor divergente/ }).check();
  await definirSituacoes(SITUACOES);
  await page.getByRole('radio', { name: /Visão geral/ }).check();
  await page.getByRole('radio', { name: 'Financeiro', exact: true }).check();

  await page.getByRole('radio', { name: /Sem financeiro ou valor divergente/ }).check();
  resultado = await consultar();
  expect(resultado.linhas.map(linha => linha.numeroOS)).toEqual([
    QA.abertaFinanceiro, QA.cancelada, QA.divergente, QA.divergenteA,
  ]);

  await selecionarFiltro(1, documentoA!.nome, true);
  resultado = await consultar();
  expect(resultado.linhas.map(linha => linha.numeroOS)).toEqual([QA.divergente, QA.divergenteA]);
  await selecionarFiltro(1, documentoA!.nome, false);
  await selecionarFiltro(1, documentoB!.nome, true);
  resultado = await consultar();
  expect(resultado.linhas.map(linha => linha.numeroOS)).toEqual([QA.abertaFinanceiro, QA.cancelada]);

  const csvPendente = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exportar CSV', exact: true }).click();
  const csv = await csvPendente;
  const caminhoCsv = path.join(artefatos, 'vd-financeiro-13.csv');
  await csv.saveAs(caminhoCsv);
  const conteudoCsv = fs.readFileSync(caminhoCsv, 'utf8');
  expect(conteudoCsv.charCodeAt(0)).toBe(0xfeff);
  expect(conteudoCsv).toContain(QA.abertaFinanceiro);
  expect(conteudoCsv).toContain('REL13 Documento QA B');
  expect(conteudoCsv).toContain("'=1+1 REL13 Vendedor QA A");
  expect(conteudoCsv).not.toContain(QA.divergente);
  expect(conteudoCsv).not.toContain(QA.sem);
  expect(conteudoCsv).not.toContain(QA.divergenteA);

  const pdfPendente = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Baixar PDF', exact: true }).click();
  const pdf = await pdfPendente;
  const caminhoPdf = path.join(artefatos, 'vd-financeiro-13.pdf');
  await pdf.saveAs(caminhoPdf);
  expect(fs.readFileSync(caminhoPdf).subarray(0, 4).toString('ascii')).toBe('%PDF');
  await page.screenshot({ path: path.join(artefatos, 'vd-financeiro-13.png') });

  await page.getByLabel('Data inicial').fill(iso(deslocar(hoje, 1)));
  await page.getByLabel('Data final').fill(iso(deslocar(hoje, 1)));
  resultado = await consultar();
  expect(resultado.linhas).toEqual([]);
  await expect(page.getByText('Nenhum registro encontrado para os filtros selecionados.', { exact: true })).toBeVisible();
  for (const largura of [320, 768, 1280]) {
    await page.setViewportSize({ width: largura, height: 900 });
    const medidas = await page.evaluate(() => ({
      viewport: window.innerWidth,
      documento: document.documentElement.scrollWidth,
      conteudo: document.querySelector('.abc-page')?.scrollWidth ?? 0,
      container: document.querySelector('.abc-page')?.clientWidth ?? 0,
    }));
    expect(medidas.documento).toBeLessThanOrEqual(medidas.viewport);
    expect(medidas.conteudo).toBeLessThanOrEqual(medidas.container + 1);
  }

  await page.getByRole('radio', { name: /Sem financeiro ou valor divergente/ }).check();
  await preencherPeriodo(deslocar(hoje, 1), hoje);
  await page.getByRole('button', { name: 'Visualizar', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Informe um período válido.');
  await page.getByLabel('Data inicial').fill(iso(new Date(hoje.getFullYear(), hoje.getMonth() - 13, 1)));
  await page.getByLabel('Data final').fill(iso(hoje));
  const limitePendente = page.waitForResponse(resposta => {
    const url = new URL(resposta.url());
    return url.pathname.endsWith('/v1/relatorios/vd-financeiro') && resposta.request().method() === 'GET';
  });
  await page.getByRole('button', { name: 'Visualizar', exact: true }).click();
  const limiteResposta = await limitePendente;
  expect(limiteResposta.status()).toBe(400);
  await expect(page.locator('.vdf-error')).toContainText('Informe um período válido de até 12 meses.');

  await definirSituacoes([]);
  await page.getByRole('button', { name: 'Visualizar', exact: true }).click();
  await expect(page.locator('.vdf-error')).toContainText('Selecione ao menos uma situação.');
  await page.getByRole('button', { name: /Resetar filtros/ }).click();
  await expect(page.getByLabel('Data inicial')).toHaveValue(iso(inicioMes));
  await expect(page.getByLabel('Data final')).toHaveValue(iso(hoje));
  await expect(page.getByRole('radio', { name: /Sem financeiro ou valor divergente/ })).toBeChecked();
  await expect(page.getByRole('checkbox', { name: 'Autorizadas', exact: true })).toBeChecked();
  await expect(page.getByRole('checkbox', { name: 'Abertas', exact: true })).not.toBeChecked();
  await expect(page.getByRole('checkbox', { name: 'Canceladas', exact: true })).not.toBeChecked();
  await expect(page.locator('.vdf-filters p-multiselect').nth(0)).toContainText('Selecione os funcionários');
  await expect(page.locator('.vdf-filters p-multiselect').nth(1)).toContainText('Selecione os tipos de documento');
  await expect(page.getByRole('button', { name: 'Exportar CSV', exact: true }).first()).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Baixar PDF', exact: true }).first()).toBeDisabled();
});

test('VD x Financeiro restringe opções e resultados à empresa autenticada', {
  tag: ['@relatorios', '@integration', '@security', '@tenant-isolation'],
}, async ({ browser }) => {
  test.setTimeout(90_000);
  const usuarioB = process.env.PLAYWRIGHT_DEV_EMPRESA_B_USER;
  const senhaB = process.env.PLAYWRIGHT_DEV_EMPRESA_B_PASSWORD;
  if (!usuarioB || !senhaB) throw new Error('Credenciais QA da empresa B não foram carregadas pelo runner DEV.');

  const contexto = await browser.newContext({
    baseURL: process.env.E2E_BASE_URL ?? process.env.PLAYWRIGHT_DEV_URL ?? 'http://127.0.0.1:4200',
  });
  try {
    const page = await contexto.newPage();
    page.setDefaultTimeout(12_000);
    await page.goto('/auth/login', { waitUntil: 'domcontentloaded' });
    await page.locator('#email').fill(usuarioB);
    await page.locator('#password').fill(senhaB);
    const loginPendente = page.waitForResponse(resposta =>
      resposta.request().method() === 'POST' && new URL(resposta.url()).pathname.endsWith('/api/auth/login'));
    await page.getByRole('button', { name: /acessar/i }).click();
    expect((await loginPendente).status()).toBe(200);
    await page.waitForURL(url => !url.pathname.includes('/auth/login'), { timeout: 30_000 });

    const opcoesPendente = page.waitForResponse(resposta =>
      new URL(resposta.url()).pathname.endsWith('/v1/relatorios/vd-financeiro/opcoes'));
    await page.goto('/relatorios/vd-financeiro', { waitUntil: 'domcontentloaded' });
    const opcoesResposta = await opcoesPendente;
    expect(opcoesResposta.status()).toBe(200);
    const bruto = await opcoesResposta.json();
    const opcoes = (bruto?.data ?? bruto) as { empresaNome: string; funcionarios: Opcao[]; tiposDocumento: Opcao[] };
    expect(opcoes.empresaNome).toContain('NERITECH QA 02');
    expect(opcoes.funcionarios.map(opcao => opcao.nome)).not.toContain('=1+1 REL13 Vendedor QA A');
    expect(opcoes.funcionarios.map(opcao => opcao.nome)).not.toContain('REL13 Vendedor QA B');
    expect(opcoes.tiposDocumento.map(opcao => opcao.nome)).not.toContain('REL13 Documento QA A');
    expect(opcoes.tiposDocumento.map(opcao => opcao.nome)).not.toContain('REL13 Documento QA B');

    const hoje = new Date();
    hoje.setHours(0, 0, 0, 0);
    await page.getByLabel('Data inicial').fill(iso(deslocar(hoje, -5)));
    await page.getByLabel('Data final').fill(iso(hoje));
    for (const situacao of SITUACOES) {
      const controle = page.getByRole('checkbox', { name: situacao, exact: true });
      if (!(await controle.isChecked())) await controle.check();
    }
    const consultaPendente = page.waitForResponse(resposta => {
      const url = new URL(resposta.url());
      return url.pathname.endsWith('/v1/relatorios/vd-financeiro') && resposta.request().method() === 'GET';
    });
    await page.getByRole('button', { name: 'Visualizar', exact: true }).click();
    const consulta = await consultaPendente;
    expect(consulta.status()).toBe(200);
    const resultadoBruto = await consulta.json();
    const resultado = (resultadoBruto?.data ?? resultadoBruto) as Resultado;
    expect(resultado.empresa).toBe(opcoes.empresaNome);
    expect(resultado.linhas.map(linha => linha.numeroOS)).not.toContain(QA.sem);
    expect(resultado.linhas.map(linha => linha.numeroOS)).not.toContain(QA.abertaFinanceiro);
    expect(resultado.linhas.map(linha => linha.numeroOS)).not.toContain(QA.conciliada);
    expect(resultado.linhas.map(linha => linha.numeroOS)).not.toContain(QA.divergente);
    expect(resultado.linhas.map(linha => linha.numeroOS)).not.toContain(QA.divergenteA);
    expect(resultado.linhas.map(linha => linha.numeroOS)).not.toContain(QA.cancelada);
  } finally {
    await contexto.close();
  }
});
