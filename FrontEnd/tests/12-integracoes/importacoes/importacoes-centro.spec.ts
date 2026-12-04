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

test('seleciona, valida localmente e bloqueia gravação nos nove modelos', { tag: ['@regression', '@integracoes', '@csv'] }, async ({ page }) => {
  test.setTimeout(45_000);
  await page.goto('/importacoes/visual', { waitUntil: 'domcontentloaded' });
  const nav = page.getByRole('navigation', { name: 'Tipos de importação' });
  const exemplos: Record<string, Record<string, string>> = {
    'Clientes': { 'Código do Cliente': 'CLI-1', 'Nome': 'Cliente de teste', 'CPF/CNPJ': '52998224725' },
    'Fornecedores': { 'Nome': 'Fornecedor de teste' },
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
    await expect(page.locator('footer').getByRole('button', { name: 'Gravação indisponível' })).toBeDisabled();
    await page.getByRole('button', { name: 'Descartar arquivo' }).click();
  }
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
  await expect(page.getByRole('heading', { name: 'Histórico indisponível' })).toBeVisible();
  await expect(page.getByText('Nenhuma importação é exibida como concluída ou falha.')).toBeVisible();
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
