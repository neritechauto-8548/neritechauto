import { test, expect } from '@playwright/test';
import path from 'node:path';
import { readFile } from 'node:fs/promises';

test.use({ baseURL: 'http://localhost:4200', storageState: path.resolve(__dirname, '../playwright/.auth/compras.json') });

test('executa CRUD autenticado de diagnóstico com dependências TESTE_MVP isoladas', async ({ page }, testInfo) => {
  test.setTimeout(120_000);
  const sufixo = `${Date.now()}`.slice(-8);
  const nomeCliente = `TESTE_MVP_DIAGNOSTICO_${sufixo}`;
  const placa = `TMVP${sufixo.slice(-6)}`;
  const relatoInicial = `TESTE_MVP_relato_${sufixo}`;
  const relatoAtualizado = `TESTE_MVP_atualizado_${sufixo}`;
  let clienteId: number | undefined;
  let veiculoId: number | undefined;
  let diagnosticoId: number | undefined;

  const api = async (method: string, endpoint: string, data?: unknown) => page.evaluate(async ({ method, endpoint, data }) => {
    const token = JSON.parse(localStorage.getItem('ng-matero-token') || '{}');
    const headers: Record<string, string> = {};
    if (token.access_token) headers.Authorization = `${token.token_type || 'Bearer'} ${token.access_token}`;
    if (data !== undefined) headers['Content-Type'] = 'application/json';
    const response = await fetch(`/api${endpoint}`, {
      method,
      headers,
      body: data === undefined ? undefined : JSON.stringify(data),
    });
    const raw = await response.text();
    const body = raw ? JSON.parse(raw) : null;
    return { status: response.status, data: body?.data, message: body?.message || body?.detail || body?.error, errors: body?.errors, bodyKeys: Object.keys(body || {}) };
  }, { method, endpoint, data });

  const exige = (resultado: { status: number; message?: string; errors?: unknown; bodyKeys?: string[]; data?: unknown }, esperado: number, acao: string) => {
    const dados = String(JSON.stringify(resultado.data) ?? 'undefined').slice(0, 500);
    expect(resultado.status, `${acao}: ${resultado.status} ${resultado.message || ''} ${JSON.stringify(resultado.errors || '')} data=${dados} campos=${(resultado.bodyKeys || []).join(',')}`).toBe(esperado);
  };

  try {
    await page.goto('/diagnostico', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('main.diagnostics-page')).toBeVisible();
    const cliente = await api('POST', '/v1/clientes', {
      tipoCliente: 'PESSOA_FISICA', nomeCompleto: nomeCliente, status: 'ATIVO',
      origemCliente: 'OUTROS', observacoesGerais: 'Fixture temporária para CRUD de diagnóstico.',
    });
    exige(cliente, 201, 'Criação do cliente sintético');
    clienteId = cliente.data.id;

    const veiculo = await api('POST', '/v1/veiculos', {
      clienteId, placa, chassi: `TESTE_MVP${sufixo}`, corExterna: 'Cinza', status: 'ATIVO',
    });
    exige(veiculo, 201, 'Criação do veículo sintético');
    veiculoId = veiculo.data.id;

    await page.getByRole('button', { name: 'Novo diagnóstico' }).first().click();
    await expect(page.getByRole('heading', { name: 'Gerar diagnóstico' })).toBeVisible();
    await expect(page.getByText('Buscando veículos cadastrados…')).toBeHidden({ timeout: 20_000 });
    await page.locator('.vehicle-option').filter({ hasText: placa }).click();
    await page.getByRole('button', { name: /Continuar/ }).click();
    const horaLocal = new Date(Date.now() - new Date().getTimezoneOffset() * 60_000 - 3_600_000).toISOString().slice(0, 16);
    await page.locator('input[type="datetime-local"]').fill(horaLocal);
    await page.locator('textarea').fill(relatoInicial);
    await page.getByRole('button', { name: /Continuar/ }).click();
    await page.getByRole('button', { name: /Salvar diagnóstico/ }).click();

    const linha = page.locator('main.diagnostics-page tbody tr').filter({ hasText: nomeCliente });
    await expect(linha).toBeVisible({ timeout: 20_000 });
    const listagem = await api('GET', '/v1/diagnosticos?page=0&size=100&sort=dataDiagnostico,desc');
    exige(listagem, 200, 'Leitura dos diagnósticos persistidos');
    const registro = listagem.data.content.find((item: { veiculoId: number }) => item.veiculoId === veiculoId);
    expect(registro, 'O registro criado deve ser encontrado pela API após salvar no drawer.').toBeTruthy();
    diagnosticoId = registro.id;

    await linha.click();
    await expect(page.getByText(relatoInicial)).toBeVisible({ timeout: 20_000 });
    await page.getByRole('button', { name: 'Abrir edição' }).click();
    await expect(page.getByRole('heading', { name: 'Gerar diagnóstico' })).toBeVisible();
    await page.locator('textarea').fill(relatoAtualizado);
    await page.getByRole('button', { name: /Continuar/ }).click();
    await page.getByRole('button', { name: /Salvar diagnóstico/ }).click();
    await expect(page.getByText(relatoAtualizado)).toBeVisible({ timeout: 20_000 });

    const atualizado = await api('GET', `/v1/diagnosticos/${diagnosticoId}`);
    exige(atualizado, 200, 'Leitura do diagnóstico atualizado');
    expect(atualizado.data.relatoCliente).toBe(relatoAtualizado);

    const respostaPdf = page.waitForResponse(response => response.url().includes(`/v1/relatorios/diagnostico/${diagnosticoId}`));
    const downloadPdf = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Baixar PDF' }).click();
    const response = await respostaPdf;
    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toContain('application/pdf');
    const download = await downloadPdf;
    const pdfPath = testInfo.outputPath(`diagnostico-${diagnosticoId}.pdf`);
    await download.saveAs(pdfPath);
    const pdf = await readFile(pdfPath);
    expect(pdf.subarray(0, 4).toString('ascii')).toBe('%PDF');

    await page.getByRole('link', { name: 'Diagnósticos' }).click();
    const linhaAtual = page.locator('main.diagnostics-page tbody tr').filter({ hasText: nomeCliente });
    await expect(linhaAtual).toBeVisible();
    await linhaAtual.getByRole('button', { name: 'Excluir diagnóstico' }).click();
    await expect(page.getByText(new RegExp(`Deseja excluir o diagnóstico de.*${nomeCliente}`))).toBeVisible();
    await page.getByRole('button', { name: 'Excluir', exact: true }).last().click();
    await expect(linhaAtual).toHaveCount(0, { timeout: 20_000 });
    const excluido = await api('GET', `/v1/diagnosticos/${diagnosticoId}`);
    exige(excluido, 404, 'Confirmação da exclusão no backend');
  } finally {
    const limpeza: string[] = [];
    if (diagnosticoId) {
      const resultado = await api('DELETE', `/v1/diagnosticos/${diagnosticoId}`);
      if (![204, 404].includes(resultado.status)) limpeza.push(`diagnóstico=${resultado.status}`);
    }
    if (veiculoId && placa.startsWith('TMVP')) {
      const resultado = await api('DELETE', `/v1/veiculos/${veiculoId}`);
      if (![204, 404].includes(resultado.status)) limpeza.push(`veículo=${resultado.status}`);
    }
    if (clienteId && nomeCliente.startsWith('TESTE_MVP_')) {
      const resultado = await api('DELETE', `/v1/clientes/${clienteId}`);
      if (![204, 404].includes(resultado.status)) limpeza.push(`cliente=${resultado.status}`);
    }
    expect(limpeza, `Não foi possível remover todos os fixtures sintéticos: ${limpeza.join(', ')}`).toEqual([]);
  }
});
