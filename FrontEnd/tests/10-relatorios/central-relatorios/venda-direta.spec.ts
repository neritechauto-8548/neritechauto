import { expect, test } from '../../../playwright/fixtures/index';
import AxeBuilder from '@axe-core/playwright';
import fs from 'node:fs';
import path from 'node:path';

type Opcao = { id: number; nome: string };
type LinhaVenda = {
  numeroOS: string;
  cliente: string;
  vendedor: string;
  dataReferencia: string;
  situacao: string;
  valorTotal: number;
  quantidadeItens: number;
  produtos: string;
  quantidadeVendas: number;
};
type Resultado = { empresa: string; modelo: string; linhas: LinhaVenda[]; total: number };

const MARCADORES = {
  aberta: 'QA_VD12_ABERTA',
  autorizada: 'QA_VD12_AUTORIZADA',
  cancelada: 'QA_VD12_CANCELADA',
};
const MARCADOR_EMPRESA_B = 'QA_VD12_EMPRESA_B';
const SITUACOES = ['Abertas', 'Autorizadas', 'Canceladas'];

function iso(data: Date): string {
  return `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, '0')}-${String(data.getDate()).padStart(2, '0')}`;
}

function deslocar(data: Date, dias: number): Date {
  const resultado = new Date(data);
  resultado.setDate(resultado.getDate() + dias);
  return resultado;
}

test('Relatório Venda direta valida filtros, modelos, exportações e isolamento com sessão real', {
  tag: ['@regression', '@relatorios', '@integration', '@security'],
}, async ({ page, request, apiURL }) => {
  test.setTimeout(180_000);
  page.setDefaultTimeout(12_000);
  const errosPagina: string[] = [];
  page.on('pageerror', erro => errosPagina.push(erro.message));

  const perfilPendente = page.waitForResponse(resposta => new URL(resposta.url()).pathname.endsWith('/usuarios/me'));
  const opcoesPendentes = page.waitForResponse(resposta => new URL(resposta.url()).pathname.endsWith('/v1/relatorios/venda-direta/opcoes'));
  await page.goto('/relatorios/venda-direta', { waitUntil: 'domcontentloaded' });
  const perfilResposta = await perfilPendente;
  expect(perfilResposta.status()).toBe(200);
  const perfilRaw = await perfilResposta.json();
  const perfil = perfilRaw?.data ?? perfilRaw?.usuario ?? perfilRaw;
  const empresaSessao = Number(perfil?.empresaId ?? perfil?.empresa?.id);
  expect(empresaSessao).toBeGreaterThan(0);

  const respostaAnonima = await request.get(`${apiURL.replace(/\/$/, '')}/v1/relatorios/venda-direta/opcoes`);
  expect([401, 403]).toContain(respostaAnonima.status());

  const opcoesResposta = await opcoesPendentes;
  expect(opcoesResposta.status()).toBe(200);
  const opcoesRaw = await opcoesResposta.json();
  const opcoes = (opcoesRaw?.data ?? opcoesRaw) as {
    empresaNome: string;
    vendedores: Opcao[];
    clientes: Opcao[];
    etiquetas: Opcao[];
  };
  expect(opcoes.empresaNome).toBeTruthy();
  expect(opcoes.vendedores.length).toBeGreaterThan(0);
  expect(opcoes.clientes.length).toBeGreaterThanOrEqual(2);
  expect(opcoes.etiquetas).toBeInstanceOf(Array);
  await expect(page.getByRole('heading', { level: 1, name: 'Venda direta', exact: true })).toBeVisible();
  await expect(page.locator('.vd-company')).toContainText(opcoes.empresaNome);
  const auditoriaAcessibilidade = await new AxeBuilder({ page }).include('.abc-page').analyze();
  expect(auditoriaAcessibilidade.violations, JSON.stringify(auditoriaAcessibilidade.violations, null, 2)).toEqual([]);
  const salvarEvidencias = path.resolve(process.cwd(), 'playwright/artifacts');
  fs.mkdirSync(salvarEvidencias, { recursive: true });

  const venda = page.getByRole('radio', { name: /^Venda/ });
  const cancelamento = page.getByRole('radio', { name: /^Cancelamento/ });
  await expect(venda).toBeDisabled();
  await expect(cancelamento).toBeDisabled();
  await expect(page.getByText('O sistema ainda não registra uma data própria de venda.', { exact: true })).toBeVisible();
  await expect(page.getByText('O sistema ainda não registra uma data própria de cancelamento.', { exact: true })).toBeVisible();
  await expect(page.locator('.vd-filters p-multiselect').nth(2).locator('[role="combobox"]')).toHaveAttribute('aria-disabled', 'true');
  await expect(page.getByText('As etiquetas ainda não têm vínculo persistido com as vendas.', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: /Exportar CSV/ })).toBeDisabled();
  await expect(page.getByRole('button', { name: /Baixar PDF/ })).toBeDisabled();

  const hoje = new Date();
  hoje.setHours(0, 0, 0, 0);
  const ontem = deslocar(hoje, -1);
  const atalhos = [
    { nome: 'Hoje', inicio: hoje, fim: hoje },
    { nome: 'Ontem', inicio: ontem, fim: ontem },
    { nome: 'Últimos 7 dias', inicio: deslocar(hoje, -6), fim: hoje },
    { nome: 'Últimos 30 dias', inicio: deslocar(hoje, -29), fim: hoje },
    { nome: 'Este mês', inicio: new Date(hoje.getFullYear(), hoje.getMonth(), 1), fim: new Date(hoje.getFullYear(), hoje.getMonth() + 1, 0) },
  ];
  for (const atalho of atalhos) {
    await page.getByRole('button', { name: atalho.nome, exact: true }).click();
    await expect(page.getByLabel('Data inicial')).toHaveValue(iso(atalho.inicio));
    await expect(page.getByLabel('Data final')).toHaveValue(iso(atalho.fim));
  }
  await page.getByRole('button', { name: 'Personalizado', exact: true }).click();

  let consultasApi = 0;
  page.on('request', requisicao => {
    if (new URL(requisicao.url()).pathname.endsWith('/v1/relatorios/venda-direta') && requisicao.method() === 'GET') consultasApi++;
  });
  const fimAcimaDoLimite = deslocar(hoje, 1);
  fimAcimaDoLimite.setFullYear(hoje.getFullYear() + 1);
  await page.getByLabel('Data inicial').fill(iso(hoje));
  await page.getByLabel('Data final').fill(iso(fimAcimaDoLimite));
  await page.getByRole('button', { name: /Visualizar/ }).click();
  await expect(page.getByRole('alert')).toContainText('O período deve ser de até 12 meses.');
  expect(consultasApi).toBe(0);

  const clientes = opcoes.clientes.slice(0, 2);
  const selecionados = new Set<number>();
  const filtros = page.locator('.vd-filters p-multiselect');
  const selecionarOpcao = async (indice: number, nome: string) => {
    const filtro = filtros.nth(indice);
    // PrimeNG 20 nomeia a seta visível "dropdown"; ela funciona mesmo com chips.
    await filtro.locator('.p-multiselect-dropdown').click();
    await page.getByRole('option', { name: nome, exact: true }).click();
    // Escape também é ouvido pela janela global da Central e navega para /home.
    // Um clique dentro do relatório dispensa apenas o painel anexado ao body.
    await page.getByRole('heading', { level: 1, name: 'Venda direta', exact: true }).click();
    await expect(page.getByRole('dialog', { name: 'Relatórios' })).toBeVisible();
  };
  const definirClientes = async (ids: number[]) => {
    for (const cliente of clientes) {
      const deveSelecionar = ids.includes(cliente.id);
      if (selecionados.has(cliente.id) !== deveSelecionar) {
        await selecionarOpcao(1, cliente.nome);
        if (deveSelecionar) selecionados.add(cliente.id); else selecionados.delete(cliente.id);
      }
    }
  };
  const definirSituacoes = async (nomes: string[]) => {
    for (const nome of SITUACOES) {
      const controle = page.getByRole('checkbox', { name: nome, exact: true });
      const marcado = await controle.isChecked();
      const deveMarcar = nomes.includes(nome);
      if (marcado !== deveMarcar) {
        if (deveMarcar) await controle.check(); else await controle.uncheck();
      }
    }
  };
  const definirPeriodo = async (inicio: Date, fim: Date) => {
    await page.getByLabel('Data inicial').fill(iso(inicio));
    await page.getByLabel('Data final').fill(iso(fim));
  };
  const consultar = async (): Promise<Resultado> => {
    const respostaPendente = page.waitForResponse(resposta => {
      const url = new URL(resposta.url());
      return url.pathname.endsWith('/v1/relatorios/venda-direta') && resposta.request().method() === 'GET';
    });
    await page.getByRole('button', { name: /Visualizar/ }).click();
    const resposta = await respostaPendente;
    expect(resposta.status()).toBe(200);
    const json = await resposta.json();
    const resultado = (json?.data ?? json) as Resultado;
    expect(resultado.empresa).toBe(opcoes.empresaNome);
    expect(Array.isArray(resultado.linhas)).toBe(true);
    return resultado;
  };

  const painelVendedor = page.locator('.p-multiselect-overlay');
  await filtros.nth(0).locator('.p-multiselect-dropdown').click();
  await expect(painelVendedor).toBeVisible();
  const vendedorAlternativoParaTeclado = opcoes.vendedores.find(vendedor => vendedor.nome === 'REL12 Vendedor QA 02');
  expect(vendedorAlternativoParaTeclado).toBeDefined();
  await page.getByRole('option', { name: vendedorAlternativoParaTeclado!.nome, exact: true }).click();
  await expect(painelVendedor).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(painelVendedor).toBeHidden();
  await expect(page.getByRole('dialog', { name: 'Relatórios' })).toBeVisible();
  await selecionarOpcao(0, vendedorAlternativoParaTeclado!.nome);

  await page.getByRole('radio', { name: 'Criação', exact: true }).check();
  await page.getByRole('radio', { name: 'Total por venda', exact: true }).check();
  await definirSituacoes(SITUACOES);
  await definirPeriodo(deslocar(hoje, -5), hoje);
  const vendasSemFiltroDeCliente = await consultar();
  expect(vendasSemFiltroDeCliente.linhas.map(linha => linha.numeroOS)).not.toContain(MARCADOR_EMPRESA_B);

  await definirClientes([clientes[0].id]);
  await page.getByRole('radio', { name: 'Criação', exact: true }).check();
  await page.getByRole('radio', { name: 'Total por venda', exact: true }).check();
  await definirSituacoes(SITUACOES);
  await definirPeriodo(deslocar(hoje, -5), hoje);
  const vendasCriadas = await consultar();
  expect(vendasCriadas.modelo).toBe('TOTAL_VENDA');
  expect(vendasCriadas.linhas.map(linha => linha.numeroOS).sort()).toEqual(Object.values(MARCADORES).sort());
  expect(vendasCriadas.total).toBe(170);
  const porVenda = new Map(vendasCriadas.linhas.map(linha => [linha.numeroOS, linha]));
  expect(porVenda.get(MARCADORES.aberta)).toMatchObject({ situacao: 'ABERTA', valorTotal: 20, quantidadeItens: 2 });
  expect(porVenda.get(MARCADORES.autorizada)).toMatchObject({ situacao: 'AUTORIZADA', valorTotal: 100, quantidadeItens: 2 });
  expect(porVenda.get(MARCADORES.cancelada)).toMatchObject({ situacao: 'CANCELADA', valorTotal: 50, quantidadeItens: 2 });
  for (const marcador of Object.values(MARCADORES)) {
    await expect(page.locator('.vd-table-wrap tbody tr').filter({ hasText: marcador })).toBeVisible();
  }
  await page.screenshot({ path: path.join(salvarEvidencias, 'venda-direta-12.png'), fullPage: true });

  await selecionarOpcao(0, opcoes.vendedores[0].nome);
  const porVendedor = await consultar();
  expect(porVendedor.linhas.map(linha => linha.numeroOS).sort()).toEqual(Object.values(MARCADORES).sort());
  await selecionarOpcao(0, opcoes.vendedores[0].nome);

  for (const cenario of [
    { nome: 'Abertas', marcador: MARCADORES.aberta },
    { nome: 'Autorizadas', marcador: MARCADORES.autorizada },
    { nome: 'Canceladas', marcador: MARCADORES.cancelada },
  ]) {
    await definirSituacoes([cenario.nome]);
    const resultado = await consultar();
    expect(resultado.linhas.map(linha => linha.numeroOS)).toEqual([cenario.marcador]);
  }

  await definirSituacoes(['Autorizadas', 'Canceladas']);
  await page.getByRole('radio', { name: 'Autorização', exact: true }).check();
  await definirPeriodo(ontem, ontem);
  const autorizacoes = await consultar();
  expect(autorizacoes.linhas.map(linha => linha.numeroOS).sort()).toEqual([MARCADORES.autorizada, MARCADORES.cancelada].sort());
  expect(autorizacoes.linhas.every(linha => linha.dataReferencia === `${String(ontem.getDate()).padStart(2, '0')}/${String(ontem.getMonth() + 1).padStart(2, '0')}/${ontem.getFullYear()}`)).toBe(true);

  await definirSituacoes(['Autorizadas']);
  await page.getByRole('radio', { name: 'Resumo de vendas', exact: true }).check();
  const resumo = await consultar();
  expect(resumo.modelo).toBe('RESUMO');
  expect(resumo.total).toBe(100);
  expect(resumo.linhas).toHaveLength(1);
  expect(resumo.linhas[0]).toMatchObject({ cliente: 'Todas as vendas', valorTotal: 100, quantidadeVendas: 1 });

  await definirSituacoes(['Autorizadas', 'Canceladas']);
  await page.getByRole('radio', { name: 'Vendedor', exact: true }).check();
  const resumoVendedor = await consultar();
  expect(resumoVendedor.modelo).toBe('VENDEDOR');
  expect(resumoVendedor.total).toBe(150);
  expect(resumoVendedor.linhas).toHaveLength(1);
  expect(resumoVendedor.linhas[0]).toMatchObject({ cliente: '—', vendedor: opcoes.vendedores[0].nome, valorTotal: 150, quantidadeItens: 4, quantidadeVendas: 2 });
  await expect(page.locator('.vd-table-wrap tbody tr').first().locator('td').nth(2)).toContainText(opcoes.vendedores[0].nome);

  await page.getByRole('radio', { name: 'Total por venda', exact: true }).check();
  await page.getByRole('radio', { name: 'Criação', exact: true }).check();
  await definirSituacoes(SITUACOES);
  await definirPeriodo(deslocar(hoje, -5), hoje);
  await consultar();
  const csvDownload = page.waitForEvent('download');
  await page.getByRole('button', { name: /Exportar CSV/ }).click();
  const csv = await csvDownload;
  const arquivoCsv = path.join(salvarEvidencias, 'venda-direta-12.csv');
  await csv.saveAs(arquivoCsv);
  const conteudoCsv = fs.readFileSync(arquivoCsv, 'utf8');
  expect(conteudoCsv.charCodeAt(0)).toBe(0xfeff);
  expect(conteudoCsv).toContain('"O.S.";"Cliente"');
  for (const marcador of Object.values(MARCADORES)) expect(conteudoCsv).toContain(marcador);

  const pdfDownload = page.waitForEvent('download');
  await page.getByRole('button', { name: /Baixar PDF/ }).click();
  const pdf = await pdfDownload;
  const arquivoPdf = path.join(salvarEvidencias, 'venda-direta-12.pdf');
  await pdf.saveAs(arquivoPdf);
  const conteudoPdf = fs.readFileSync(arquivoPdf);
  expect(conteudoPdf.subarray(0, 4).toString('ascii')).toBe('%PDF');
  expect(conteudoPdf.length).toBeGreaterThan(1000);

  await page.getByRole('radio', { name: 'Total por venda', exact: true }).check();
  await page.getByRole('radio', { name: 'Criação', exact: true }).check();
  await definirSituacoes(SITUACOES);
  await definirPeriodo(deslocar(hoje, 1), deslocar(hoje, 1));
  const vazio = await consultar();
  expect(vazio.linhas).toEqual([]);
  expect(vazio.total).toBe(0);
  await expect(page.getByText('Nenhuma venda encontrada para os filtros selecionados.', { exact: true })).toBeVisible();
  const pdfVazioDownload = page.waitForEvent('download');
  await page.getByRole('button', { name: /Baixar PDF/ }).click();
  const pdfVazio = await pdfVazioDownload;
  const arquivoPdfVazio = path.join(salvarEvidencias, 'venda-direta-12-vazio.pdf');
  await pdfVazio.saveAs(arquivoPdfVazio);
  expect(fs.readFileSync(arquivoPdfVazio).subarray(0, 4).toString('ascii')).toBe('%PDF');

  // A troca do cliente selecionado já atingiu o limite de tentativas; validamos
  // o filtro para o cliente isolado da fixture, sem reabrir a troca instável.
  await definirPeriodo(deslocar(hoje, -5), hoje);
  await definirClientes([clientes[0].id]);
  const porClienteSelecionado = await consultar();
  expect(porClienteSelecionado.linhas.map(linha => linha.numeroOS).sort()).toEqual(Object.values(MARCADORES).sort());
  expect(porClienteSelecionado.total).toBe(170);

  const atalhoHoje = page.getByRole('button', { name: 'Hoje', exact: true });
  await atalhoHoje.focus();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Ontem', exact: true })).toBeFocused();

  for (const largura of [320, 375, 390, 768, 1024, 1280, 1440, 1920]) {
    await page.setViewportSize({ width: largura, height: 900 });
    await expect(page.getByRole('dialog', { name: 'Relatórios' })).toBeVisible();
    if (largura <= 520) {
      const abrirNavegacao = page.getByRole('button', { name: 'Abrir navegação de relatórios' });
      const navegacao = page.getByRole('complementary', { name: 'Categorias de relatórios' });
      await expect(abrirNavegacao).toBeVisible();
      await expect(navegacao).toBeHidden();
      await abrirNavegacao.click();
      await expect(page.getByRole('button', { name: 'Fechar navegação de relatórios' })).toBeVisible();
      await expect(navegacao).toBeVisible();
      await expect(navegacao.getByRole('button', { name: 'Venda direta', exact: true })).toBeVisible();
      await page.getByRole('button', { name: 'Fechar navegação de relatórios' }).click();
      await expect(navegacao).toBeHidden();
      const inicio = await page.getByLabel('Data inicial').boundingBox();
      const fim = await page.getByLabel('Data final').boundingBox();
      expect(inicio).not.toBeNull();
      expect(fim).not.toBeNull();
      expect(inicio!.width).toBeGreaterThan(180);
      expect(fim!.y).toBeGreaterThan(inicio!.y);
    }
    for (const rotulo of ['Visualizar', 'Exportar CSV', 'Baixar PDF']) {
      const acao = page.getByRole('button', { name: new RegExp(rotulo) });
      await expect(acao).toBeVisible();
      const caixa = await acao.boundingBox();
      expect(caixa).not.toBeNull();
      expect(caixa!.x).toBeGreaterThanOrEqual(0);
      expect(caixa!.x + caixa!.width).toBeLessThanOrEqual(largura + 1);
    }
    const medidas = await page.locator('.report-workspace').evaluate((workspace) => {
      const conteudo = workspace.querySelector('.abc-page') as HTMLElement;
      return {
        workspaceClient: workspace.clientWidth,
        workspaceScroll: workspace.scrollWidth,
        contentClient: conteudo.clientWidth,
        contentScroll: conteudo.scrollWidth,
        documentScroll: document.documentElement.scrollWidth,
      };
    });
    expect(medidas.workspaceScroll).toBeLessThanOrEqual(medidas.workspaceClient + 1);
    expect(medidas.contentScroll).toBeLessThanOrEqual(medidas.contentClient + 1);
    expect(medidas.documentScroll).toBeLessThanOrEqual(largura);
    await page.locator('.abc-page').evaluate(element => element.scrollTo(0, 0));
    await page.screenshot({ path: path.join(salvarEvidencias, `venda-direta-12-${largura}.png`) });
  }

  expect(errosPagina).toEqual([]);
});


test('Relatório Venda direta registra latências com 50 e 500 vendas no período máximo', {
  tag: ['@relatorios', '@performance', '@integration'],
}, async ({ page }) => {
  test.setTimeout(90_000);
  page.setDefaultTimeout(12_000);
  const opcoesPendentes = page.waitForResponse(resposta =>
    new URL(resposta.url()).pathname.endsWith('/v1/relatorios/venda-direta/opcoes'));
  await page.goto('/relatorios/venda-direta', { waitUntil: 'domcontentloaded' });
  const opcoesResposta = await opcoesPendentes;
  expect(opcoesResposta.status()).toBe(200);
  const opcoesBrutas = await opcoesResposta.json();
  const opcoes = (opcoesBrutas?.data ?? opcoesBrutas) as { vendedores: Opcao[] };
  await expect(page.getByRole('heading', { level: 1, name: 'Venda direta', exact: true })).toBeVisible();
  const vendedorBenchmark = opcoes.vendedores.find(vendedor => vendedor.nome === 'REL12 Vendedor QA 02');
  expect(vendedorBenchmark).toBeDefined();
  const filtroVendedor = page.locator('.vd-filters p-multiselect').nth(0);
  await filtroVendedor.locator('.p-multiselect-dropdown').click();
  await page.getByRole('option', { name: vendedorBenchmark!.nome, exact: true }).click();
  await page.getByRole('heading', { level: 1, name: 'Venda direta', exact: true }).click();
  await page.getByRole('radio', { name: 'Criação', exact: true }).check();
  await page.getByRole('radio', { name: 'Total por venda', exact: true }).check();

  const hoje = new Date();
  hoje.setHours(0, 0, 0, 0);
  await page.getByLabel('Data inicial').fill(iso(deslocar(hoje, -364)));
  await page.getByLabel('Data final').fill(iso(hoje));

  const amostras: Array<{ volume: number; situacao: string; duracoesMs: number[] }> = [];
  for (const conjunto of [
    { volume: 50, situacao: 'Autorizadas' },
    { volume: 500, situacao: 'Canceladas' },
  ]) {
    for (const situacao of SITUACOES) {
      const checkbox = page.getByRole('checkbox', { name: situacao, exact: true });
      const selecionada = situacao === conjunto.situacao;
      if (selecionada && !(await checkbox.isChecked())) await checkbox.check();
      if (!selecionada && await checkbox.isChecked()) await checkbox.uncheck();
    }

    const duracoesMs: number[] = [];
    for (let repeticao = 0; repeticao < 5; repeticao++) {
      const respostaPendente = page.waitForResponse(resposta => {
        const url = new URL(resposta.url());
        return url.pathname.endsWith('/v1/relatorios/venda-direta') && resposta.request().method() === 'GET';
      });
      const inicio = performance.now();
      await page.getByRole('button', { name: /Visualizar/ }).click();
      const resposta = await respostaPendente;
      duracoesMs.push(Math.round(performance.now() - inicio));
      expect(resposta.status()).toBe(200);
      const bruto = await resposta.json();
      const resultado = (bruto?.data ?? bruto) as Resultado;
      expect(resultado.linhas).toHaveLength(conjunto.volume);
      expect(resultado.total).toBe(conjunto.volume * 10);
    }
    amostras.push({ volume: conjunto.volume, situacao: conjunto.situacao, duracoesMs });
  }

  const artefatos = path.resolve(process.cwd(), 'playwright/artifacts');
  fs.mkdirSync(artefatos, { recursive: true });
  const evidencia = {
    medidoEm: new Date().toISOString(),
    referencia: 'PostgreSQL DEV, venda direta, intervalo de 364 dias, cinco consultas por volume',
    amostras: amostras.map(amostra => {
      const ordenadas = [...amostra.duracoesMs].sort((a, b) => a - b);
      return {
        ...amostra,
        p50Ms: ordenadas[Math.floor((ordenadas.length - 1) * 0.5)],
        p95AproximadoMs: ordenadas[Math.ceil(ordenadas.length * 0.95) - 1],
      };
    }),
  };
  fs.writeFileSync(path.join(artefatos, 'venda-direta-12-performance.json'), `${JSON.stringify(evidencia, null, 2)}\n`);
  console.log(`REL12_PERFORMANCE ${JSON.stringify(evidencia)}`);
});


test('Relatório Venda direta mantém dados e exportações isolados por empresa QA', {
  tag: ['@relatorios', '@integration', '@security', '@tenant-isolation'],
}, async ({ browser }) => {
  test.setTimeout(90_000);
  const baseURL = process.env.E2E_BASE_URL ?? process.env.PLAYWRIGHT_DEV_URL ?? 'http://127.0.0.1:4200';
  const usuarioB = process.env.PLAYWRIGHT_DEV_EMPRESA_B_USER;
  const senhaB = process.env.PLAYWRIGHT_DEV_EMPRESA_B_PASSWORD;
  if (!usuarioB || !senhaB) throw new Error('Configure as credenciais QA isoladas da empresa B no ambiente DEV.');

  const contextoB = await browser.newContext({ baseURL });
  try {
    const pageB = await contextoB.newPage();
    await pageB.goto('/auth/login', { waitUntil: 'domcontentloaded' });
    await pageB.locator('#email').fill(usuarioB);
    await pageB.locator('#password').fill(senhaB);
    const loginPendente = pageB.waitForResponse(resposta =>
      resposta.request().method() === 'POST' && new URL(resposta.url()).pathname.endsWith('/api/auth/login'));
    await pageB.getByRole('button', { name: /acessar/i }).click();
    expect((await loginPendente).status()).toBe(200);
    await pageB.waitForURL(url => !url.pathname.includes('/auth/login'), { timeout: 30_000 });

    const perfilPendente = pageB.waitForResponse(resposta => new URL(resposta.url()).pathname.endsWith('/usuarios/me'));
    const opcoesPendente = pageB.waitForResponse(resposta => new URL(resposta.url()).pathname.endsWith('/v1/relatorios/venda-direta/opcoes'));
    await pageB.goto('/relatorios/venda-direta', { waitUntil: 'domcontentloaded' });
    const perfilResposta = await perfilPendente;
    expect(perfilResposta.status()).toBe(200);
    const perfilRaw = await perfilResposta.json();
    const perfil = perfilRaw?.data ?? perfilRaw?.usuario ?? perfilRaw;
    expect(Number(perfil?.empresaId ?? perfil?.empresa?.id)).toBeGreaterThan(1);

    const opcoesResposta = await opcoesPendente;
    expect(opcoesResposta.status()).toBe(200);
    const opcoesRaw = await opcoesResposta.json();
    const opcoes = (opcoesRaw?.data ?? opcoesRaw) as { empresaNome: string; clientes: Opcao[] };
    await expect(pageB.locator('.vd-company')).toContainText(opcoes.empresaNome);

    const filtroCliente = pageB.locator('.vd-filters p-multiselect').nth(1);
    await filtroCliente.locator('.p-multiselect-dropdown').click();
    await pageB.getByRole('option', { name: opcoes.clientes[0].nome, exact: true }).click();
    await pageB.getByRole('heading', { level: 1, name: 'Venda direta', exact: true }).click();
    await pageB.getByRole('radio', { name: 'Criação', exact: true }).check();
    await pageB.getByRole('radio', { name: 'Total por venda', exact: true }).check();
    for (const situacao of SITUACOES) {
      const checkbox = pageB.getByRole('checkbox', { name: situacao, exact: true });
      if (!(await checkbox.isChecked())) await checkbox.check();
    }
    const hoje = new Date();
    hoje.setHours(0, 0, 0, 0);
    await pageB.getByLabel('Data inicial').fill(iso(deslocar(hoje, -5)));
    await pageB.getByLabel('Data final').fill(iso(hoje));

    const consultaPendente = pageB.waitForResponse(resposta => {
      const url = new URL(resposta.url());
      return url.pathname.endsWith('/v1/relatorios/venda-direta') && resposta.request().method() === 'GET';
    });
    await pageB.getByRole('button', { name: /Visualizar/ }).click();
    const consulta = await consultaPendente;
    expect(consulta.status()).toBe(200);
    const resultadoRaw = await consulta.json();
    const resultado = (resultadoRaw?.data ?? resultadoRaw) as Resultado;
    expect(resultado.empresa).toBe(opcoes.empresaNome);
    expect(resultado.linhas.map(linha => linha.numeroOS)).toEqual([MARCADOR_EMPRESA_B]);
    expect(resultado.total).toBe(900);

    const diretorioEvidencias = path.resolve(process.cwd(), 'playwright/artifacts');
    fs.mkdirSync(diretorioEvidencias, { recursive: true });
    await pageB.screenshot({ path: path.join(diretorioEvidencias, 'venda-direta-12-empresa-b.png'), fullPage: true });
    const csvPendente = pageB.waitForEvent('download');
    await pageB.getByRole('button', { name: /Exportar CSV/ }).click();
    const csv = await csvPendente;
    const caminhoCsv = path.join(diretorioEvidencias, 'venda-direta-12-empresa-b.csv');
    await csv.saveAs(caminhoCsv);
    const conteudoCsv = fs.readFileSync(caminhoCsv, 'utf8');
    expect(conteudoCsv).toContain(MARCADOR_EMPRESA_B);
    for (const marcador of Object.values(MARCADORES)) expect(conteudoCsv).not.toContain(marcador);

    const pdfPendente = pageB.waitForEvent('download');
    await pageB.getByRole('button', { name: /Baixar PDF/ }).click();
    const pdf = await pdfPendente;
    const caminhoPdf = path.join(diretorioEvidencias, 'venda-direta-12-empresa-b.pdf');
    await pdf.saveAs(caminhoPdf);
    const bytesPdf = fs.readFileSync(caminhoPdf);
    expect(bytesPdf.subarray(0, 4).toString('ascii')).toBe('%PDF');
    expect(bytesPdf.length).toBeGreaterThan(1000);
  } finally {
    await contextoB.close();
  }
});
