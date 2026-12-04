import { readFile } from 'node:fs/promises';
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '../../../playwright/fixtures/index';

test.use({ video: 'off' });

test('exige sessão autenticada antes de abrir Importações', { tag: ['@regression', '@integracoes', '@security', '@readonly'] }, async ({ page }) => {
  await page.goto('/auth/login', { waitUntil: 'domcontentloaded' });
  await page.context().clearCookies();
  await page.evaluate(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  await page.goto('/importacoes/visual', { waitUntil: 'domcontentloaded' });
  await expect(page).toHaveURL(/\/auth\/login/);
});

test('abre Importações, pesquisa os modelos e mantém a tela utilizável nas larguras principais', { tag: ['@regression', '@integracoes', '@smoke', '@readonly', '@a11y', '@visual'] }, async ({ page }) => {
  await page.goto('/importacoes/visual', { waitUntil: 'domcontentloaded' });

  await expect(page.getByRole('heading', { level: 1, name: 'Importações' })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Tipos de importação' })).toBeVisible();

  const busca = page.getByRole('textbox', { name: 'Buscar tipo de importação' });
  await busca.fill('Serviços');
  const tipos = page.getByRole('navigation', { name: 'Tipos de importação' });
  await expect(tipos.getByRole('button', { name: 'Serviços' })).toBeVisible();
  await expect(tipos.getByRole('button', { name: 'Clientes' })).toHaveCount(0);
  await tipos.getByRole('button', { name: 'Serviços' }).click();
  await expect(page.getByRole('heading', { level: 2, name: 'Serviços' })).toBeVisible();
  await expect(page.getByText('Código do Serviço', { exact: true })).toBeVisible();

  const modelos = ['Clientes', 'Fornecedores', 'Veículos', 'Serviços', 'Peças', 'NCM', 'Plano de contas', 'Financeiro', 'Ordens de serviço'];
  await busca.fill('');
  for (const modelo of modelos) {
    await tipos.getByRole('button', { name: modelo }).click();
    const campos = await page.locator('.importacao-dialog .grade-campos .campo > b').allTextContents();
    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: /Baixar modelo CSV/ }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/^modelo-[a-z0-9-]+\.csv$/);
    const caminho = await download.path();
    expect(caminho).not.toBeNull();
    const conteudoModelo = await readFile(caminho!, 'utf8');
    expect(conteudoModelo.startsWith('\uFEFF')).toBe(true);
    const cabecalho = conteudoModelo.replace(/^\uFEFF/, '').split(/\r?\n/, 1)[0]
      .split(';').map(celula => celula.slice(1, -1).replaceAll('""', '"'));
    expect(cabecalho).toEqual(campos);
  }

  await tipos.getByRole('button', { name: 'Fornecedores' }).click();
  await expect(page.getByRole('heading', { level: 2, name: 'Fornecedores' })).toBeVisible();

  for (const width of [320, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    const semOverflow = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
    expect(semOverflow, `a tela não deve ter overflow horizontal em ${width}px`).toBe(true);
  }

  const auditoria = await new AxeBuilder({ page })
    .include('.importacao-backdrop')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  if (auditoria.violations.length) {
    console.error(JSON.stringify(auditoria.violations.map(violacao => ({
      id: violacao.id,
      help: violacao.help,
      nodes: violacao.nodes.map(no => ({ target: no.target, html: no.html, summary: no.failureSummary })),
    })), null, 2));
  }
  expect(auditoria.violations.map(violacao => ({ id: violacao.id, impact: violacao.impact, description: violacao.description }))).toEqual([]);
});

test('seleciona e valida localmente os nove modelos, habilitando somente as gravações integradas', { tag: ['@regression', '@integracoes', '@csv'] }, async ({ page }) => {
  test.setTimeout(30_000);
  await page.goto('/importacoes/visual', { waitUntil: 'domcontentloaded' });
  const nav = page.getByRole('navigation', { name: 'Tipos de importação' });
  const exemplos: Record<string, Record<string, string>> = {
    'Clientes': { 'Código do Cliente': 'CLI-1', 'Nome': 'Cliente de teste', 'CPF/CNPJ': '52998224725' },
    'Fornecedores': { 'Tipo de Pessoa': 'JURIDICA', 'Nome': 'Fornecedor de teste', 'CNPJ': '11222333000181' },
    'Veículos': { 'Código do Cliente': 'CLI-1', 'Placa': 'ABC1D23', 'Marca': 'Marca', 'Modelo': 'Modelo', 'Ano de Fabricação': '2020', 'Ano do Modelo': '2021', 'Cor': 'Branco', 'Combustível': 'Flex' },
    'Serviços': { 'Código do Serviço': 'SRV-1', 'Descrição': 'Serviço de teste', 'Unidade': 'HR' },
    'Peças': { 'Código do Produto': 'PEC-1', 'Nome': 'Peça de teste', 'Código de Barras': 'SEM GTIN', 'Unidade (Sigla)': 'UN' },
    'NCM': { 'NCM': '12345678' },
    'Plano de contas': { 'Código': '1000.', 'Descrição': 'Conta de teste', 'Receita/Despesa': 'R' },
    'Financeiro': { 'Código do Lançamento': '1', 'Código da Empresa': '1', 'CNPJ da Empresa Responsável': '11222333000181', 'Tipo de Lançamento': 'PAGAR', 'Número da Parcela': '1', 'Status': 'L', 'Valor': '10,00', 'Data de Emissão': '01/12/2026' },
    'Ordens de serviço': { 'Código da OS': '1', 'Código da Empresa': '1', 'CNPJ da Empresa Responsável': '11222333000181', 'Data de Entrada': '01/12/2026', 'Status da OS': 'aberto', 'Tipo de Item': 'PEÇA' },
  };

  for (const [modelo, valoresPorCampo] of Object.entries(exemplos)) {
    await nav.getByRole('button', { name: modelo }).click();
    const cabecalhos = await page.locator('.grade-campos .campo > b').allTextContents();
    const linha = cabecalhos.map(cabecalho => valoresPorCampo[cabecalho] ?? '');
    const conteudo = [cabecalhos, linha].map(colunas => colunas.map(valor => `"${valor.replaceAll('"', '""')}"`).join(';')).join('\r\n');

    await page.locator('input[type="file"]').setInputFiles({
      name: `modelo-${modelo.toLocaleLowerCase('pt-BR').replaceAll(' ', '-')}.csv`,
      mimeType: 'text/csv',
      buffer: Buffer.from(`\uFEFF${conteudo}\r\n`, 'utf8'),
    });
    await expect(page.getByText(`modelo-${modelo.toLocaleLowerCase('pt-BR').replaceAll(' ', '-')}.csv`, { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Validar arquivo' }).click();
    await expect(page.getByText('Validação local concluída')).toBeVisible();
    await expect(page.locator('.metricas article').nth(0)).toContainText('1');
    await expect(page.locator('.metricas article').nth(1)).toContainText('1');
    if (modelo === 'Serviços' || modelo === 'Fornecedores' || modelo === 'Plano de contas') {
      const nomeBotao = modelo === 'Serviços' ? 'Importar serviços' : modelo === 'Fornecedores' ? 'Importar fornecedores' : 'Importar contas';
      const importar = page.locator('footer').getByRole('button', { name: nomeBotao });
      await expect(importar).toBeEnabled();
    } else {
      await expect(page.locator('footer').getByRole('button', { name: 'Gravação indisponível' })).toBeDisabled();
    }
    await page.getByRole('button', { name: 'Descartar arquivo' }).click();
  }
});

test('persiste fornecedor com os campos do modelo pelo endpoint tenant-scoped DEV', { tag: ['@regression', '@integracoes', '@persistence', '@security'] }, async ({ page }) => {
  test.setTimeout(45_000);
  const identificador = crypto.randomUUID().slice(0, 8);
  const nome = `Fornecedor QA ${identificador}`;
  await page.goto('/importacoes/visual', { waitUntil: 'domcontentloaded' });
  await page.getByRole('navigation', { name: 'Tipos de importação' }).getByRole('button', { name: 'Fornecedores' }).click();
  const cabecalhos = await page.locator('.grade-campos .campo > b').allTextContents();
  const valoresPorCampo: Record<string, string> = {
    'Tipo de Pessoa': 'JURIDICA', 'Nome': nome, 'Nome Fantasia': `${nome} Fantasia`,
    'Email': `compras.${identificador}@example.test`, 'Inscrição Estadual': 'ISENTO',
    'Celular': '81999990000', 'Telefone': '8133330000', 'CEP': '50000000',
    'Logradouro': 'Rua da Oficina QA', 'Número': '42', 'Complemento': 'Sala 3',
    'Bairro': 'Centro', 'Cidade': 'Recife', 'UF': 'PE', 'Classificação': 'B',
    'Observações': 'Registro sintético importado pelo Playwright em DEV',
  };
  const csv = [cabecalhos, cabecalhos.map(cabecalho => valoresPorCampo[cabecalho] ?? '')]
    .map(colunas => colunas.map(valor => `"${valor.replaceAll('"', '""')}"`).join(';')).join('\r\n');
  await page.locator('input[type="file"]').setInputFiles({ name: 'fornecedores-qa.csv', mimeType: 'text/csv', buffer: Buffer.from(`\uFEFF${csv}\r\n`, 'utf8') });
  await page.getByRole('button', { name: 'Validar arquivo' }).click();
  await expect(page.getByText('Validação local concluída')).toBeVisible();
  const envio = page.waitForResponse(response => response.request().method() === 'POST'
    && new URL(response.url()).pathname.endsWith('/v1/fornecedores/referencia/importar'));
  await page.locator('footer').getByRole('button', { name: 'Importar fornecedores' }).click();
  await page.getByRole('dialog', { name: 'Importar fornecedores' }).getByRole('button', { name: 'Importar fornecedores' }).click();
  const resposta = await envio;
  expect(resposta.ok()).toBe(true);
  await expect(page.getByRole('heading', { name: 'Importação concluída' })).toBeVisible();
  await expect(page.getByText('1 fornecedor(es) foram gravados no cadastro da empresa autenticada.')).toBeVisible();

  await page.goto('/fornecedor/lista', { waitUntil: 'domcontentloaded' });
  const busca = page.waitForResponse(response => {
    const url = new URL(response.url());
    return url.pathname === '/api/v1/fornecedores' && url.searchParams.get('search') === nome;
  });
  await page.getByRole('searchbox', { name: 'Pesquisar fornecedores' }).fill(nome);
  expect((await busca).ok()).toBe(true);
  const linha = page.getByRole('row').filter({ hasText: nome });
  await expect(linha).toBeVisible();
  await expect(linha).toContainText(`compras.${identificador}@example.test`);
  await expect(linha).toContainText('8133330000');
});

test('valida tipo, documento e email de Fornecedores antes de enviar o lote', { tag: ['@regression', '@integracoes', '@csv', '@security'] }, async ({ page }) => {
  test.setTimeout(15_000);
  let envios = 0;
  page.on('request', request => {
    if (request.method() === 'POST' && new URL(request.url()).pathname.endsWith('/v1/fornecedores/referencia/importar')) envios++;
  });
  await page.goto('/importacoes/visual', { waitUntil: 'domcontentloaded' });
  await page.getByRole('navigation', { name: 'Tipos de importação' }).getByRole('button', { name: 'Fornecedores' }).click();
  const cabecalhos = await page.locator('.grade-campos .campo > b').allTextContents();
  const linhas: Record<string, string>[] = [
    { 'Tipo de Pessoa': 'JURIDICA', 'Nome': 'Fornecedor válido', 'CNPJ': '11222333000181' },
    { 'Tipo de Pessoa': 'JURIDICA', 'Nome': 'Documento repetido', 'CNPJ': '11222333000181' },
    { 'Tipo de Pessoa': 'FISICA', 'Nome': 'Documento incompatível', 'CNPJ': '11222333000181' },
    { 'Tipo de Pessoa': 'JURIDICA', 'Nome': 'Dois documentos', 'CPF': '52998224725', 'CNPJ': '11222333000181' },
    { 'Tipo de Pessoa': 'JURIDICA', 'Nome': 'Email inválido', 'Email': 'sem-arroba' },
    { 'Tipo de Pessoa': 'JURIDICA', 'Nome': 'CEP inválido', 'CEP': '5000' },
    { 'Tipo de Pessoa': 'OUTRA', 'Nome': 'Tipo inválido' },
    { 'Tipo de Pessoa': 'JURIDICA', 'Nome': 'Classificação inválida', 'Classificação': 'Z' },
    { 'Tipo de Pessoa': 'JURIDICA', 'Nome': 'UF inválida', 'UF': 'ZZ' },
  ];
  const csv = [cabecalhos, ...linhas.map(linha => cabecalhos.map(cabecalho => linha[cabecalho] ?? ''))]
    .map(colunas => colunas.map(valor => `"${valor.replaceAll('"', '""')}"`).join(';')).join('\r\n');
  await page.locator('input[type="file"]').setInputFiles({ name: 'fornecedores-regras-invalidas.csv', mimeType: 'text/csv', buffer: Buffer.from(`\uFEFF${csv}\r\n`) });
  await page.getByRole('button', { name: 'Validar arquivo' }).click();
  const erros = page.locator('.tabela-erros');
  await expect(erros).toContainText('Documento repetido neste arquivo');
  await expect(erros).toContainText('CNPJ não é permitido para pessoa física');
  await expect(erros).toContainText('Informe somente um documento por fornecedor');
  await expect(erros).toContainText('Informe um email válido');
  await expect(erros).toContainText('Informe um CEP válido com 8 dígitos');
  await expect(erros).toContainText('Valor não permitido. Opções: FISICA, JURIDICA.');
  await expect(erros).toContainText('Valor não permitido. Opções: OUTROS, A, B, C, D, E.');
  await expect(erros).toContainText('Valor não permitido. Opções: AC, AL, AM, AP, BA, CE, DF, ES, GO, MA, MG, MS, MT, PA, PB, PE, PI, PR, RJ, RN, RO, RR, RS, SC, SE, SP, TO.');
  await expect(page.locator('footer').getByRole('button', { name: 'Corrigir arquivo' })).toBeEnabled();
  expect(envios).toBe(0);
});

test('valida máscara, natureza e códigos repetidos de Plano de contas sem enviar', { tag: ['@regression', '@integracoes', '@csv', '@security'] }, async ({ page }) => {
  test.setTimeout(15_000);
  let envios = 0;
  page.on('request', request => {
    if (request.method() === 'POST' && new URL(request.url()).pathname.endsWith('/v1/financeiro/plano-contas/importar')) envios++;
  });
  await page.goto('/importacoes/visual', { waitUntil: 'domcontentloaded' });
  await page.getByRole('navigation', { name: 'Tipos de importação' }).getByRole('button', { name: 'Plano de contas' }).click();
  const cabecalhos = await page.locator('.grade-campos .campo > b').allTextContents();
  const linhas: Record<string, string>[] = [
    { 'Código': '8245.', 'Descrição': 'Conta pai de QA', 'Receita/Despesa': 'D' },
    { 'Código': '8245.', 'Descrição': 'Conta repetida', 'Receita/Despesa': 'D' },
    { 'Código': '82.1', 'Descrição': 'Máscara inválida', 'Receita/Despesa': 'R' },
    { 'Código': '8245.0001', 'Descrição': 'Natureza inválida', 'Receita/Despesa': 'X' },
  ];
  const csv = [cabecalhos, ...linhas.map(linha => cabecalhos.map(cabecalho => linha[cabecalho] ?? ''))]
    .map(colunas => colunas.map(valor => `"${valor.replaceAll('"', '""')}"`).join(';')).join('\r\n');
  await page.locator('input[type="file"]').setInputFiles({ name: 'plano-contas-regras-invalidas.csv', mimeType: 'text/csv', buffer: Buffer.from(`\uFEFF${csv}\r\n`) });
  await page.getByRole('button', { name: 'Validar arquivo' }).click();
  const erros = page.locator('.tabela-erros');
  await expect(erros).toContainText('Código repetido neste arquivo');
  await expect(erros).toContainText('Use o código de conta pai 0000. ou de conta filha 0000.0000.');
  await expect(erros).toContainText('Valor não permitido. Opções: R, D.');
  await expect(page.locator('footer').getByRole('button', { name: 'Corrigir arquivo' })).toBeEnabled();
  expect(envios).toBe(0);
});

test('importa contas pai e filha em lote e consulta o histórico no DEV', { tag: ['@regression', '@integracoes', '@persistence', '@security', '@a11y'] }, async ({ page }) => {
  test.setTimeout(30_000);
  const codigoPai = `${1000 + (Date.now() % 9000)}.`;
  const codigoFilha = `${codigoPai}0001`;
  await page.goto('/importacoes/visual', { waitUntil: 'domcontentloaded' });
  await page.getByRole('navigation', { name: 'Tipos de importação' }).getByRole('button', { name: 'Plano de contas' }).click();
  const cabecalhos = await page.locator('.grade-campos .campo > b').allTextContents();
  const valores: Record<string, string>[] = [
    { 'Código': codigoFilha, 'Descrição': 'Conta filha importada QA', 'Receita/Despesa': 'R' },
    { 'Código': codigoPai, 'Descrição': 'Conta pai importada QA', 'Receita/Despesa': 'R' },
  ];
  const csv = [cabecalhos, ...valores.map(linha => cabecalhos.map(cabecalho => linha[cabecalho] ?? ''))]
    .map(colunas => colunas.map(valor => `"${valor.replaceAll('"', '""')}"`).join(';')).join('\r\n');
  await page.locator('input[type="file"]').setInputFiles({ name: 'plano-contas-qa.csv', mimeType: 'text/csv', buffer: Buffer.from(`\uFEFF${csv}\r\n`) });
  await page.getByRole('button', { name: 'Validar arquivo' }).click();
  await expect(page.getByText('Validação local concluída')).toBeVisible();
  const envio = page.waitForResponse(response => response.request().method() === 'POST'
    && new URL(response.url()).pathname.endsWith('/v1/financeiro/plano-contas/importar'));
  await page.locator('footer').getByRole('button', { name: 'Importar contas' }).click();
  await page.getByRole('dialog', { name: 'Importar contas' }).getByRole('button', { name: 'Importar contas' }).click();
  const resposta = await envio;
  expect(resposta.status()).toBe(201);
  const payload = await resposta.json();
  expect(payload).toEqual({ data: { importados: 2, execucaoId: expect.any(Number) }, message: null, code: null, errors: null, timestamp: expect.any(String) });
  await expect(page.getByRole('heading', { name: 'Importação concluída' })).toBeVisible();
  await expect(page.getByText('2 conta(s) foram gravadas no plano de contas da empresa autenticada.')).toBeVisible();
  await expect(page.locator('.historico-execucao-id')).toContainText(`#${payload.data.execucaoId}`);
  await page.getByRole('button', { name: 'Ver histórico' }).click();
  await expect(page.getByRole('heading', { level: 2, name: 'Histórico', exact: true })).toBeVisible();
  await page.getByRole('combobox').selectOption('PLANO_CONTAS');
  await page.getByRole('button', { name: 'Filtrar e atualizar' }).click();
  const execucao = page.locator('.historico-item').first();
  await expect(execucao).toContainText('plano-contas-qa.csv');
  await expect(execucao).toContainText('Concluída');
  await execucao.click();
  await expect(page.getByRole('heading', { name: `Execução #${payload.data.execucaoId}` })).toBeVisible();
  await expect(page.locator('.historico-detalhe')).toContainText('Importados: 2');
  for (const width of [320, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  }
  const auditoriaHistorico = await new AxeBuilder({ page })
    .include('.importacao-backdrop')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  if (auditoriaHistorico.violations.length) {
    console.error(JSON.stringify(auditoriaHistorico.violations.map(violacao => ({
      id: violacao.id,
      help: violacao.help,
      nodes: violacao.nodes.map(no => ({ target: no.target, html: no.html, summary: no.failureSummary })),
    })), null, 2));
  }
  expect(auditoriaHistorico.violations.map(violacao => ({ id: violacao.id, impact: violacao.impact }))).toEqual([]);
});

test('recusa regras específicas de Serviços antes de habilitar a gravação', { tag: ['@regression', '@integracoes', '@csv', '@security'] }, async ({ page }) => {
  test.setTimeout(15_000);
  let envios = 0;
  page.on('request', request => {
    if (request.method() === 'POST' && new URL(request.url()).pathname.endsWith('/v1/recursos/servicos/importar')) envios++;
  });
  await page.goto('/importacoes/visual', { waitUntil: 'domcontentloaded' });
  await page.getByRole('navigation', { name: 'Tipos de importação' }).getByRole('button', { name: 'Serviços' }).click();
  const cabecalhos = await page.locator('.grade-campos .campo > b').allTextContents();
  const linhas: Record<string, string>[] = [
    { 'Código do Serviço': 'DUP-LOCAL', 'Descrição': 'Primeira ocorrência', 'Unidade': 'Hr' },
    { 'Código do Serviço': 'DUP-LOCAL', 'Descrição': 'Duplicado local', 'Unidade': 'Hr' },
    { 'Código do Serviço': 'REF-LOCAL', 'Descrição': 'Referência não persistida', 'Unidade': 'Hr', 'Código Temporário (Referência)': 'REF-ORIGEM' },
    { 'Código do Serviço': 'SUB-LOCAL', 'Descrição': 'Subárea sem área', 'Unidade': 'Hr', 'Subárea': 'Motor' },
    { 'Código do Serviço': 'TEMPO-LOCAL', 'Descrição': 'Tempo inválido', 'Unidade': 'Hr', 'Tempo': '0' },
  ];
  const csv = [cabecalhos, ...linhas.map(linha => cabecalhos.map(cabecalho => linha[cabecalho] ?? ''))]
    .map(colunas => colunas.map(valor => `"${valor.replaceAll('"', '""')}"`).join(';')).join('\r\n');
  await page.locator('input[type="file"]').setInputFiles({ name: 'servicos-regras-invalidas.csv', mimeType: 'text/csv', buffer: Buffer.from(`\uFEFF${csv}\r\n`) });
  await page.getByRole('button', { name: 'Validar arquivo' }).click();
  const erros = page.locator('.tabela-erros');
  await expect(erros).toContainText('Código repetido neste arquivo');
  await expect(erros).toContainText('não possui campo para persistir a referência temporária');
  await expect(erros).toContainText('Informe Área quando Subárea estiver preenchida.');
  await expect(erros).toContainText('Informe horas positivas');
  await expect(page.locator('footer').getByRole('button', { name: 'Corrigir arquivo' })).toBeEnabled();
  expect(envios).toBe(0);
});

test('pode cancelar a confirmação antes de enviar qualquer serviço', { tag: ['@regression', '@integracoes', '@security'] }, async ({ page }) => {
  test.setTimeout(15_000);
  let envios = 0;
  page.on('request', request => {
    if (request.method() === 'POST' && new URL(request.url()).pathname.endsWith('/v1/recursos/servicos/importar')) envios++;
  });
  await page.goto('/importacoes/visual', { waitUntil: 'domcontentloaded' });
  await page.getByRole('navigation', { name: 'Tipos de importação' }).getByRole('button', { name: 'Serviços' }).click();
  const cabecalhos = await page.locator('.grade-campos .campo > b').allTextContents();
  const valoresPorCampo: Record<string, string> = { 'Código do Serviço': 'QA-CANCEL', 'Descrição': 'Serviço cancelado', 'Unidade': 'Hr' };
  const csv = [cabecalhos, cabecalhos.map(nome => valoresPorCampo[nome] ?? '')]
    .map(colunas => colunas.map(valor => `"${valor.replaceAll('"', '""')}"`).join(';')).join('\r\n');
  await page.locator('input[type="file"]').setInputFiles({ name: 'servicos-cancelados.csv', mimeType: 'text/csv', buffer: Buffer.from(`\uFEFF${csv}\r\n`) });
  await page.getByRole('button', { name: 'Validar arquivo' }).click();
  await expect(page.getByText('Validação local concluída')).toBeVisible();
  await page.locator('footer').getByRole('button', { name: 'Importar serviços' }).click();
  const confirmacao = page.getByRole('dialog', { name: 'Importar serviços' });
  await expect(confirmacao).toBeVisible();
  await confirmacao.getByRole('button', { name: 'Revisar depois' }).click({ timeout: 5_000 });
  await expect(confirmacao).toBeHidden({ timeout: 3_000 });
  await expect(page.locator('footer').getByRole('button', { name: 'Importar serviços' })).toBeEnabled();
  expect(envios).toBe(0);
});

test('confirma, persiste e rejeita duplicidade no catálogo de Serviços do tenant DEV', { tag: ['@regression', '@integracoes', '@persistence', '@security'] }, async ({ page }) => {
  test.setTimeout(45_000);
  const codigo = `QA-IMP-${crypto.randomUUID().slice(0, 8)}`;
  await page.goto('/importacoes/visual', { waitUntil: 'domcontentloaded' });
  await page.getByRole('navigation', { name: 'Tipos de importação' }).getByRole('button', { name: 'Serviços' }).click();
  const cabecalhos = await page.locator('.grade-campos .campo > b').allTextContents();
  const valoresPorCampo: Record<string, string> = {
    'Código do Serviço': codigo,
    'Descrição': `Serviço QA ${codigo}`,
    'Unidade': 'Hr',
    'Área': '',
    'Subárea': '',
    'Tempo': '1,25',
    'Código Temporário (Referência)': '',
    'Observação': 'Registro sintético criado pelo Playwright em DEV',
  };
  const linha = cabecalhos.map(cabecalho => valoresPorCampo[cabecalho] ?? '');
  const csv = [cabecalhos, linha].map(colunas => colunas.map(valor => `"${valor.replaceAll('"', '""')}"`).join(';')).join('\r\n');
  await page.locator('input[type="file"]').setInputFiles({
    name: 'servicos-qa.csv', mimeType: 'text/csv', buffer: Buffer.from(`\uFEFF${csv}\r\n`, 'utf8'),
  });
  await page.getByRole('button', { name: 'Validar arquivo' }).click();
  await expect(page.getByText('Validação local concluída')).toBeVisible();
  const enviar = page.waitForResponse(response => response.request().method() === 'POST'
    && new URL(response.url()).pathname.endsWith('/v1/recursos/servicos/importar'));
  await page.locator('footer').getByRole('button', { name: 'Importar serviços' }).click();
  const confirmacao = page.getByRole('dialog', { name: 'Importar serviços' });
  await expect(confirmacao).toBeVisible();
  await confirmacao.getByRole('button', { name: 'Importar serviços' }).click();
  const resposta = await enviar;
  expect(resposta.ok()).toBe(true);
  await expect(page.getByRole('heading', { name: 'Importação concluída' })).toBeVisible();
  await expect(page.getByText('1 serviço(s) foram gravados no catálogo da empresa autenticada.')).toBeVisible();

  await page.goto('/produtos-servicos/servicos', { waitUntil: 'domcontentloaded' });
  const busca = page.getByRole('searchbox', { name: 'Pesquisar por descrição' });
  await busca.fill(`Serviço QA ${codigo}`);
  await page.getByRole('button', { name: 'Buscar', exact: true }).click();
  await expect(page.getByRole('row').filter({ hasText: codigo })).toBeVisible();
  await expect(page.getByRole('row').filter({ hasText: codigo })).toContainText('Serviço QA');

  await page.goto('/importacoes/visual', { waitUntil: 'domcontentloaded' });
  await page.getByRole('navigation', { name: 'Tipos de importação' }).getByRole('button', { name: 'Serviços' }).click();
  const valoresDuplicados = { ...valoresPorCampo, 'Descrição': `Serviço QA duplicado ${codigo}` };
  const linhaDuplicada = cabecalhos.map(cabecalho => valoresDuplicados[cabecalho] ?? '');
  const csvDuplicado = [cabecalhos, linhaDuplicada]
    .map(colunas => colunas.map(valor => `"${valor.replaceAll('"', '""')}"`).join(';')).join('\r\n');
  await page.locator('input[type="file"]').setInputFiles({
    name: 'servico-duplicado.csv', mimeType: 'text/csv', buffer: Buffer.from(`\uFEFF${csvDuplicado}\r\n`, 'utf8'),
  });
  await page.getByRole('button', { name: 'Validar arquivo' }).click();
  await expect(page.getByText('Validação local concluída')).toBeVisible();
  const duplicidade = page.waitForResponse(response => response.request().method() === 'POST'
    && new URL(response.url()).pathname.endsWith('/v1/recursos/servicos/importar'));
  await page.locator('footer').getByRole('button', { name: 'Importar serviços' }).click();
  await page.getByRole('dialog', { name: 'Importar serviços' }).getByRole('button', { name: 'Importar serviços' }).click();
  const rejeicao = await duplicidade;
  expect(rejeicao.status()).toBe(400);
  await expect(page.locator('.erro-selecao')).toContainText('Já existe um serviço cadastrado com este código nesta empresa.');
  await expect(page.locator('.erro-selecao')).toContainText('Nenhum serviço foi gravado; o lote foi rejeitado por completo.');

  await page.getByRole('navigation', { name: 'Tipos de importação' }).getByRole('button', { name: 'Histórico' }).click();
  await page.getByRole('combobox').selectOption('SERVICOS');
  await page.getByRole('button', { name: 'Filtrar e atualizar' }).click();
  const rejeitada = page.locator('.historico-item').first();
  await expect(rejeitada).toContainText('servico-duplicado.csv');
  await expect(rejeitada).toContainText('Rejeitada');
  await rejeitada.click();
  await expect(page.locator('.historico-mensagem')).toHaveText('Lote rejeitado. Nenhum registro foi gravado.');
  const relatorio = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Baixar resumo da rejeição (CSV)' }).click();
  const downloadRelatorio = await relatorio;
  expect(downloadRelatorio.suggestedFilename()).toMatch(/^resumo-rejeicao-importacao-\d+\.csv$/);
  const conteudoRelatorio = await readFile((await downloadRelatorio.path())!, 'utf8');
  expect(conteudoRelatorio.replace(/^\uFEFF/, '')).toContain('Lote rejeitado. Nenhum registro foi gravado.');

  await page.goto('/produtos-servicos/servicos', { waitUntil: 'domcontentloaded' });
  await page.getByRole('searchbox', { name: 'Pesquisar por descrição' }).fill(`Serviço QA ${codigo}`);
  await page.getByRole('button', { name: 'Buscar', exact: true }).click();
  await expect(page.getByRole('row').filter({ hasText: codigo })).toHaveCount(1);
});

test('recusa extensão inválida, aponta erros reais de cabeçalho e linha e exporta relatório', { tag: ['@regression', '@integracoes', '@csv'] }, async ({ page }) => {
  test.setTimeout(45_000);
  await page.goto('/importacoes/visual', { waitUntil: 'domcontentloaded' });
  const tipo = page.getByRole('navigation', { name: 'Tipos de importação' }).getByRole('button', { name: 'Clientes' });
  await tipo.click();
  const cabecalhos = await page.locator('.grade-campos .campo > b').allTextContents();
  const input = page.locator('input[type="file"]');

  await input.setInputFiles({ name: 'notas.txt', mimeType: 'text/plain', buffer: Buffer.from('não é csv') });
  await expect(page.getByRole('alert')).toContainText('extensão .csv');

  await input.setInputFiles({ name: 'cabecalho-incorreto.csv', mimeType: 'text/csv', buffer: Buffer.from('Codigo;Nome\n1;Teste') });
  await page.getByRole('button', { name: 'Validar arquivo' }).click();
  await expect(page.locator('.cartao-estado h2', { hasText: 'Não foi possível validar o arquivo' })).toBeVisible();
  await expect(page.locator('.tabela-erros')).toContainText('Código do Cliente');
  const errosCabecalho = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Baixar relatório de erros' }).click();
  const downloadCabecalho = await errosCabecalho;
  expect(await readFile((await downloadCabecalho.path())! , 'utf8')).toContain('esperada');

  await page.getByRole('button', { name: 'Corrigir arquivo' }).click();
  const valores = cabecalhos.map(cabecalho => cabecalho === 'Nome' ? 'Cliente' : cabecalho === 'CPF/CNPJ' ? '=1+1' : '');
  valores.push('EXTRA');
  const conteudo = [cabecalhos, valores].map(colunas => colunas.join(';')).join('\r\n');
  await input.setInputFiles({ name: 'linhas-invalidas.csv', mimeType: 'text/csv', buffer: Buffer.from(conteudo) });
  await page.getByRole('button', { name: 'Validar arquivo' }).click();
  await expect(page.locator('.tabela-erros')).toContainText('Campo obrigatório não informado');
  await expect(page.locator('.tabela-erros')).toContainText('CPF ou CNPJ válido');
  await expect(page.locator('.tabela-erros')).toContainText('Esperadas');
  const errosLinha = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Baixar relatório de erros' }).click();
  const downloadLinha = await errosLinha;
  const relatorio = await readFile((await downloadLinha.path())!, 'utf8');
  expect(relatorio).toContain('Código do Cliente');
  expect(relatorio).toContain("'=1+1");

  await page.getByRole('navigation', { name: 'Tipos de importação' }).getByRole('button', { name: 'Histórico' }).click();
  await expect(page.getByRole('heading', { name: 'Histórico', exact: true })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Filtros do histórico' })).toBeVisible();
});

test('interrompe o CSV quando excede o limite de linhas do modelo', { tag: ['@regression', '@integracoes', '@csv'] }, async ({ page }) => {
  test.setTimeout(45_000);
  await page.goto('/importacoes/visual', { waitUntil: 'domcontentloaded' });
  const nav = page.getByRole('navigation', { name: 'Tipos de importação' });
  await nav.getByRole('button', { name: 'NCM' }).click();
  const cabecalhos = await page.locator('.grade-campos .campo > b').allTextContents();
  const linhaNcm = cabecalhos.map((_, indice) => indice === 0 ? '12345678' : '').join(';');
  const conteudo = [cabecalhos.join(';'), ...Array.from({ length: 5001 }, () => linhaNcm)].join('\r\n');
  await page.locator('input[type="file"]').setInputFiles({
    name: 'ncm-acima-do-limite.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from(conteudo),
  });
  await page.getByRole('button', { name: 'Validar arquivo' }).click();
  await expect(page.locator('.tabela-erros')).toContainText('O limite é de 5000 linhas de dados.');
});
