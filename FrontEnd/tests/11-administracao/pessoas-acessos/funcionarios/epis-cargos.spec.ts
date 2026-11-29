import { expect, test } from './../../../../playwright/fixtures/index';

test('cadastra e exclui permanentemente um cargo sem vínculos', { tag: ["@regression","@write","@admin","@crud"] }, async ({ page, baseURL }) => {
  const empresa = Number(process.env.PLAYWRIGHT_COLABORADORES_EMPRESA_TESTE);
  test.skip(!empresa || !baseURL || !['localhost', '127.0.0.1'].includes(new URL(baseURL).hostname),
    'Aponte para a empresa da instância local de homologação.');
  await page.goto('/configuracoes/colaboradores');
  await page.getByRole('navigation', { name: 'Gestão de pessoas' }).getByRole('link', { name: 'Cargos' }).click();
  await expect.poll(() => page.evaluate(() => {
    const tenant = JSON.parse(localStorage.getItem('tenantId') ?? 'null');
    return Number(typeof tenant === 'object' ? tenant?.id ?? tenant?.empresaId ?? tenant?.tenantId : tenant);
  })).toBe(empresa);
  const nome = 'QA Mecânico ' + Date.now();
  await page.getByRole('button', { name: 'Novo cargo' }).click();
  const cadastro = page.getByRole('dialog', { name: 'Cadastro de cargo' });
  await cadastro.getByPlaceholder('Informe uma descrição do cargo').fill(nome);
  await cadastro.getByRole('checkbox', { name: 'Permite comissões' }).check();
  await cadastro.getByRole('button', { name: 'Cadastrar cargo' }).click();
  await expect(cadastro).toBeHidden();
  await page.getByRole('searchbox', { name: 'Pesquisar cargos' }).fill(nome);
  const linha = page.getByRole('row', { name: new RegExp(nome) });
  await expect(linha.getByRole('cell', { name: 'Ativo', exact: true })).toBeVisible();
  const excluir = linha.getByRole('button', { name: 'Excluir cargo ' + nome });
  const confirmacao = page.getByRole('dialog', { name: 'Excluir cargo' });
  await excluir.click();
  await confirmacao.getByRole('button', { name: 'Cancelar' }).click();
  await expect(linha).toBeVisible();
  await excluir.click();
  const remocao = page.waitForResponse(r => /\/v1\/rh\/cargos\/\d+$/.test(r.url()) && r.request().method() === 'DELETE');
  await confirmacao.getByRole('button', { name: 'Excluir cargo' }).click();
  expect((await remocao).status()).toBe(204);
  await expect(linha).toBeHidden();
  await page.reload();
  const pesquisa = page.waitForResponse(r => {
    const url = new URL(r.url());
    return url.pathname.endsWith('/v1/rh/cargos') && url.searchParams.get('q') === nome && r.ok();
  });
  await page.getByRole('searchbox', { name: 'Pesquisar cargos' }).fill(nome);
  await pesquisa;
  await expect(page.getByText('Não há dados')).toBeVisible();
});

test('registra entrega e devolução de EPI e preserva o saldo ao recarregar', { tag: ["@regression","@write","@admin","@business"] }, async ({ page, baseURL }) => {
  const empresa = Number(process.env.PLAYWRIGHT_COLABORADORES_EMPRESA_TESTE);
  test.skip(!empresa || !baseURL || !['localhost', '127.0.0.1'].includes(new URL(baseURL).hostname),
    'Aponte para a empresa da instância local de homologação.');
  const funcionarioId = Number(process.env.PLAYWRIGHT_EPI_FUNCIONARIO_TESTE);
  expect(funcionarioId, 'Informe o funcionário fictício ativo da empresa de homologação').toBeGreaterThan(0);
  await page.goto('/configuracoes/colaboradores/cadastro/' + funcionarioId);
  const sessao = await page.evaluate(() => {
    const tenant = JSON.parse(localStorage.getItem('tenantId') ?? 'null');
    return {
      empresa: Number(typeof tenant === 'object' ? tenant?.id ?? tenant?.empresaId ?? tenant?.tenantId : tenant),
      token: JSON.parse(localStorage.getItem('ng-matero-token') ?? 'null')?.access_token as string | undefined
    };
  });
  expect(sessao.empresa).toBe(empresa);
  expect(sessao.token).toBeTruthy();
  const nome = 'QA Luva ' + Date.now();
  const criado = await page.request.post('/api/v1/rh/epis', {
    headers: { Authorization: 'Bearer ' + sessao.token, 'X-Tenant-Id': String(empresa) },
    data: { nome, categoria: 'Proteção das mãos' }
  });
  expect(criado.status()).toBe(201);
  await page.getByRole('button', { name: /EPI[’']s/ }).click();
  await page.getByRole('button', { name: 'Adicionar EPI', exact: true }).click();
  const painel = page.getByRole('dialog', { name: 'Adicionar EPIs' });
  await painel.getByRole('combobox', { name: 'EPI' }).selectOption({ label: nome });
  await painel.getByLabel('Data de entrega').fill('2020-01-01');
  await painel.getByRole('spinbutton', { name: 'Quantidade' }).fill('3');
  await painel.getByRole('button', { name: 'Registrar entrega' }).click();
  await expect(painel).toBeHidden();
  const entrega = page.getByRole('row', { name: new RegExp(nome) });
  await entrega.getByRole('button', { name: 'Movimentos' }).click();
  const movimentos = page.getByRole('dialog', { name: 'Movimentos de EPI' });
  await movimentos.getByRole('button', { name: 'Devolver', exact: true }).click();
  await movimentos.getByRole('spinbutton', { name: 'Quantidade' }).fill('2');
  await movimentos.getByLabel('Motivo').fill('Devolução de homologação');
  await movimentos.getByRole('button', { name: 'Registrar movimento' }).click();
  await page.getByRole('dialog', { name: 'Devolução de EPI' }).getByRole('button', { name: 'Confirmar' }).click();
  await expect(movimentos).toBeHidden();
  await page.reload();
  await page.getByRole('button', { name: /EPI[’']s/ }).click();
  await entrega.getByRole('button', { name: 'Movimentos' }).click();
  await expect(movimentos.getByText('3 entregue(s), 1 pendente(s).')).toBeVisible();
  await expect(movimentos.getByText('Devolução de homologação')).toBeVisible();
});
