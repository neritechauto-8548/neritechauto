import { expect, test, type Page } from './../../../playwright/fixtures/index';

async function abrirVeiculos(page: Page): Promise<void> {
  await page.goto('/veiculo', { waitUntil: 'commit' });
  const titulo = page.getByRole('heading', { level: 1, name: /Gerenciar veículos/ });
  try {
    await expect(titulo).toBeVisible({ timeout: 20_000 });
  } catch (erro) {
    const carregando = page.getByRole('heading', { name: 'Carregando...', exact: true });
    if (!await carregando.or(page.getByRole('progressbar')).first().isVisible()) throw erro;
    await page.reload({ waitUntil: 'commit' });
    await expect(titulo).toBeVisible({ timeout: 35_000 });
  }
}

test('cadastra manualmente, pesquisa, edita e exclui um veículo fictício', { tag: ["@regression","@write","@clientes","@crud"] }, async ({ page, apiURL }, info) => {
  test.setTimeout(180_000);
  await abrirVeiculos(page);
  const credenciais = await page.evaluate(() => {
    const token = JSON.parse(localStorage.getItem('ng-matero-token') ?? 'null');
    const tenant = JSON.parse(localStorage.getItem('tenantId') ?? 'null');
    const tenantId = typeof tenant === 'object' ? tenant?.id ?? tenant?.empresaId ?? tenant?.tenantId : tenant;
    return { token: token?.access_token, tenantId: Number(tenantId) };
  });
  expect(Boolean(credenciais.token)).toBe(true);
  expect(credenciais.tenantId).toBeGreaterThan(0);
  const headers = { Authorization: `Bearer ${credenciais.token}`, 'X-Tenant-Id': String(credenciais.tenantId) };
  const clienteNome = 'Cliente Veículos QA ' + Date.now();
  const respostaCliente = await page.request.post(`${apiURL}/v1/clientes`, {
    headers,
    data: { tipoCliente: 'PESSOA_FISICA', nomeCompleto: clienteNome, status: 'ATIVO' },
  });
  expect(respostaCliente.status()).toBe(201);
  const clientePayload = await respostaCliente.json();
  const clienteId = Number(clientePayload?.data?.id ?? clientePayload?.id);
  expect(Number.isSafeInteger(clienteId) && clienteId > 0).toBe(true);
  let placa: string | undefined;
  try {
    await page.getByRole('button', { name: /Abrir menu do usuário/ }).click();
    await page.getByRole('menuitem', { name: 'Texto em negrito', exact: true }).click();
    await expect(page.locator('html')).toHaveClass(/tema-texto-negrito/);
    const pesquisa = page.getByRole('searchbox', { name: 'Pesquisar veículos' });
    await expect(pesquisa).toHaveCSS('font-weight', '550');
    placa = 'QAV' + String(Date.now() % 10000).padStart(4, '0');
    const modelo = 'Modelo QA ' + placa;
    const novo = page.getByRole('button', { name: /Novo veículo/ });
    await novo.click();
    const cadastro = page.getByRole('dialog', { name: 'Cadastro de veículo', exact: true });
    await cadastro.getByRole('button', { name: 'Selecionar cliente', exact: true }).click();
    await cadastro.getByRole('searchbox', { name: /Pesquisar cliente/ }).fill(clienteNome);
    await cadastro.getByRole('option', { name: new RegExp(clienteNome) }).click();
    await cadastro.getByRole('combobox', { name: 'Identificação do veículo' }).selectOption({ label: 'Preencher manualmente' });
    await cadastro.getByPlaceholder('ABC1D23', { exact: true }).fill(placa);
    const marca = cadastro.getByRole('textbox', { name: 'Marca', exact: true });
    await expect(marca).toHaveCSS('font-weight', '550');
    await marca.fill('Marca QA');
    await cadastro.getByRole('textbox', { name: 'Modelo', exact: true }).fill(modelo);
    await cadastro.getByRole('textbox', { name: 'Versão', exact: true }).fill('Versão QA');
    await expect(cadastro.getByText('Foto indisponível')).toBeVisible();
    const salvar = cadastro.getByRole('button', { name: /Salvar$/ });
    await expect(salvar).toBeEnabled();

    for (const width of [320, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      const retangulo = await salvar.boundingBox();
      expect(retangulo).not.toBeNull();
      expect(retangulo!.x).toBeGreaterThanOrEqual(0);
      expect(retangulo!.x + retangulo!.width).toBeLessThanOrEqual(width);
      await page.screenshot({ path: info.outputPath(`cadastro-${width}.png`) });
    }

    await salvar.click();
    await expect(cadastro).toBeHidden({ timeout: 20_000 });
    await abrirVeiculos(page);
    const consulta = page.waitForResponse(resposta => {
      const url = new URL(resposta.url());
      return url.pathname.endsWith('/v1/veiculos/pagina') && url.searchParams.get('busca') === placa;
    });
    await pesquisa.fill(placa);
    expect((await consulta).ok()).toBe(true);
    const editar = page.getByRole('button', { name: modelo, exact: true });
    await editar.click();
    const versao = cadastro.getByRole('textbox', { name: 'Versão', exact: true });
    await expect(versao).toHaveValue('Versão QA', { timeout: 20_000 });
    await versao.fill('Versão QA revisada');
    await salvar.click();
    await expect(cadastro).toBeHidden({ timeout: 20_000 });
    await expect(page.getByRole('row').filter({ has: editar })).toContainText('Versão QA revisada');
    await page.getByRole('button', { name: 'Excluir veículo ' + placa, exact: true }).click();
    await page.getByRole('dialog', { name: 'Excluir veículo', exact: true })
      .getByRole('button', { name: 'Excluir veículo', exact: true }).click();
    await expect(editar).toHaveCount(0);
  } finally {
    const respostaVeiculos = await page.request.get(`${apiURL}/v1/veiculos`, {
      headers,
      params: { clienteId },
    });
    if (respostaVeiculos.ok()) {
      const body = await respostaVeiculos.json();
      const veiculos = Array.isArray(body) ? body : body?.data?.content ?? body?.data ?? [];
      for (const veiculo of veiculos) {
        if (placa && String(veiculo.placa ?? '').toUpperCase() === placa.toUpperCase()) {
          const limpezaVeiculo = await page.request.delete(`${apiURL}/v1/veiculos/${veiculo.id}`, { headers });
          expect(limpezaVeiculo.status()).toBe(204);
        }
      }
    }
    const limpezaCliente = await page.request.delete(`${apiURL}/v1/clientes/${clienteId}`, { headers });
    expect([204, 404]).toContain(limpezaCliente.status());
  }
});
