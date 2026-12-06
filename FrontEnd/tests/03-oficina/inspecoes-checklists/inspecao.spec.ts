import { expect, test } from './../../../playwright/fixtures/index';

const TEMPLATE_TITLE = 'TESTE_MVP_CHECKLIST_INSPECAO_E2E';
const TEMPLATE_ITEM = 'TESTE_MVP_ITEM_INSPECAO_E2E';
const EVIDENCE_CONTEXT = 'TESTE_MVP_CHECKLIST_EVIDENCIAS_E2E';
const EXTRA_ITEM = 'TESTE_MVP_ITEM_EXTRA_INSPECAO_E2E';

function apiData<T>(payload: T | { data?: T }): T {
  return payload && typeof payload === 'object' && 'data' in payload
    ? (payload as { data: T }).data
    : payload as T;
}

test('cria, executa e encerra uma inspeção sem gerar ordem de serviço', { tag: ['@regression', '@write', '@oficina', '@integration', '@persistence'] }, async ({ page }) => {
  test.setTimeout(150_000);
  await page.goto('/configuracoes/checklist');
  await expect(page.getByRole('heading', { name: 'Checklist de veículos' })).toBeVisible({ timeout: 30_000 });

  await page.getByRole('button', { name: 'Personalizado' }).click();
  let templateRow = page.locator('tr.data-row').filter({ hasText: TEMPLATE_TITLE });
  if (await templateRow.count() === 0) {
    await page.getByRole('button', { name: 'Novo checklist' }).first().click();
    await page.getByPlaceholder('Ex.: Check list Injeção Eletrônica').fill(TEMPLATE_TITLE);
    await page.locator('select[name="tipoVeiculo"]').selectOption('OUTRO');
    const createTemplate = page.waitForResponse(response => response.url().includes('/v1/ordens-servico/checklists') && response.request().method() === 'POST');
    await page.getByRole('button', { name: 'Confirmar Checklist' }).click();
    expect((await createTemplate).status()).toBe(201);
    templateRow = page.locator('tr.data-row').filter({ hasText: TEMPLATE_TITLE });
    await expect(templateRow).toBeVisible({ timeout: 30_000 });
  }

  await templateRow.getByRole('button', { name: 'Ver itens' }).click();
  const existingItem = page.locator('.item-line').filter({ hasText: TEMPLATE_ITEM });
  const emptyTemplate = page.getByText('Nenhum item neste checklist.');
  await expect.poll(async () => {
    if (await existingItem.isVisible()) return 'item';
    if (await emptyTemplate.isVisible()) return 'empty';
    return 'loading';
  }, { timeout: 30_000 }).not.toBe('loading');
  if (await existingItem.count() === 0) {
    await templateRow.getByRole('button', { name: 'Adicionar item' }).click();
    await page.getByPlaceholder('Ex.: Correia dentada').fill(TEMPLATE_ITEM);
    const createItem = page.waitForResponse(response => response.url().includes('/v1/ordens-servico/it-checklist') && response.request().method() === 'POST');
    await page.getByRole('button', { name: 'Confirmar Item' }).click();
    expect((await createItem).status()).toBe(201);
  }

  await page.getByRole('button', { name: 'Veículos' }).click();
  await expect(page.getByText('Carregando inspeções…')).toHaveCount(0);
  const matchingRows = page.locator('tr.inspection-row').filter({ hasText: TEMPLATE_TITLE });
  let inspectionRow = matchingRows;
  type InspectionDetail = { inspecao: { id: number; status: string; origem: string }; itens: Array<{ descricao: string; id: number }> };
  let detail: InspectionDetail | undefined;
  let inspectionId: number | undefined;

  for (let index = 0; index < await matchingRows.count(); index++) {
    const candidateRow = matchingRows.nth(index);
    const detailResponse = page.waitForResponse(response => response.request().method() === 'GET'
      && /\/v1\/checklists\/inspecoes\/\d+$/.test(new URL(response.url()).pathname));
    await candidateRow.click();
    const candidate = apiData(await (await detailResponse).json()) as InspectionDetail;
    if (candidate.inspecao.origem === 'CHECK_IN') {
      detail = candidate;
      inspectionId = candidate.inspecao.id;
      inspectionRow = candidateRow;
      break;
    }
    await page.locator('.inspection-drawer').getByRole('button', { name: 'Fechar', exact: true }).click();
    await expect(page.locator('.inspection-drawer')).not.toBeVisible();
  }

  if (!detail) {
    const vehicleOptionsResponse = page.waitForResponse(response =>
      response.request().method() === 'GET' && response.url().includes('/v1/checklists/inspecoes/veiculos'));
    await page.locator('header.page-heading').getByRole('button', { name: 'Nova análise' }).click();
    const vehicleOptions = await vehicleOptionsResponse;
    expect(vehicleOptions.status()).toBe(200);
    const vehicles = apiData(await vehicleOptions.json()) as Array<{ id: number; placa: string; tipoVeiculo: string }>;
    expect(vehicles.length, 'o tenant QA DEV precisa ter ao menos um veículo cadastrado').toBeGreaterThan(0);
    const vehicle = vehicles[0];
    const drawer = page.locator('.inspection-drawer');
    await drawer.locator('.vehicle-option').filter({ hasText: vehicle.placa }).click();

    const templateSelect = drawer.locator('section.drawer-section').nth(1).locator('select');
    const templateOption = templateSelect.locator('option').filter({ hasText: TEMPLATE_TITLE });
    await expect(templateOption).toHaveCount(1);
    const templateId = await templateOption.getAttribute('value');
    expect(templateId).toBeTruthy();
    await templateSelect.selectOption(templateId as string);
    await drawer.getByPlaceholder('Nome do inspetor').fill('Automação QA');
    await drawer.getByPlaceholder('Contexto para o inspetor').fill(TEMPLATE_TITLE);
    await drawer.locator('.form-grid select').first().selectOption('CHECK_IN');

    const createInspection = page.waitForResponse(response => response.url().includes('/v1/checklists/inspecoes') && response.request().method() === 'POST');
    await drawer.getByRole('button', { name: 'Criar inspeção' }).click();
    const created = await createInspection;
    expect(created.status()).toBe(201);
    const createdDetail = apiData(await created.json()) as { inspecao: { id: number; origem: string; status: string; tipoVeiculo: string }; itens: Array<{ descricao: string }> };
    expect(createdDetail.inspecao.origem).toBe('CHECK_IN');
    expect(createdDetail.inspecao.status).toBe('PENDENTE');
    expect(createdDetail.inspecao.tipoVeiculo).toBe(vehicle.tipoVeiculo || '');
    expect(createdDetail.itens.map(item => item.descricao)).toContain(TEMPLATE_ITEM);
    inspectionId = createdDetail.inspecao.id;

    inspectionRow = page.locator('tr.inspection-row').filter({ hasText: vehicle.placa }).filter({ hasText: TEMPLATE_TITLE })
      .filter({ has: page.locator('.status-pill[data-status="PENDENTE"]') });
    await expect(inspectionRow).toBeVisible({ timeout: 30_000 });
  }

  expect(inspectionId).toBeTruthy();
  const detailDrawer = page.locator('.inspection-drawer');
  if (!detail) {
    const detailResponse = page.waitForResponse(response => response.request().method() === 'GET'
      && new URL(response.url()).pathname.endsWith(`/v1/checklists/inspecoes/${inspectionId}`));
    await inspectionRow.click();
    detail = apiData(await (await detailResponse).json()) as InspectionDetail;
  }
  expect(detail.inspecao.origem).toBe('CHECK_IN');
  expect(detail.itens.map(item => item.descricao)).toContain(TEMPLATE_ITEM);
  await expect(detailDrawer.getByText(TEMPLATE_ITEM)).toBeVisible();

  if (!['CONCLUIDA', 'RECUSADA'].includes(detail.inspecao.status)) {
    await detailDrawer.locator('.item-actions button').first().click();
    const updateItem = page.waitForResponse(response => response.url().includes(`/v1/checklists/inspecoes/${inspectionId}/itens/`) && response.request().method() === 'PUT');
    await detailDrawer.getByRole('button', { name: 'Salvar' }).click();
    expect((await updateItem).status()).toBe(200);
    await expect(detailDrawer.getByText('Em execução')).toBeVisible({ timeout: 30_000 });
    await detailDrawer.getByRole('button', { name: 'Fechar sem gerar' }).click();
    const closeInspection = page.waitForResponse(response => response.url().includes(`/v1/checklists/inspecoes/${inspectionId}/fechar`) && response.request().method() === 'POST');
    await page.getByRole('button', { name: 'Finalizar checklist' }).click();
    const closed = await closeInspection;
    expect(closed.status()).toBe(200);
    const closure = apiData(await closed.json()) as { status: string; ordemServicoId: number | null };
    expect(closure.status).toBe('CONCLUIDA');
    expect(closure.ordemServicoId).toBeNull();
  }

  await expect(inspectionRow.locator('.status-pill')).toHaveText('Concluída');
  const closedDrawer = page.locator('.inspection-drawer');
  await expect(closedDrawer).toBeVisible();
  await expect(closedDrawer.getByRole('button', { name: 'Fechar sem gerar' })).toBeDisabled();
  await expect(closedDrawer.getByRole('button', { name: 'Gerar O.S. e fechar' })).toBeDisabled();
});

test('compartilha inspeção e gera ordem de serviço ao fechar', { tag: ['@regression', '@write', '@oficina', '@integration', '@persistence', '@security'] }, async ({ page }) => {
  test.setTimeout(150_000);
  const listResponse = page.waitForResponse(response => response.request().method() === 'GET'
    && new URL(response.url()).pathname.endsWith('/v1/checklists/inspecoes'));
  await page.goto('/configuracoes/checklist');
  await expect(page.getByRole('heading', { name: 'Checklist de veículos' })).toBeVisible({ timeout: 30_000 });
  await page.getByRole('button', { name: 'Veículos' }).click();
  await expect(page.getByText('Carregando inspeções…')).toHaveCount(0);
  const currentPage = apiData(await (await listResponse).json()) as { content: Array<{ id: number; checklist: string; origem: string; status: string; ordemServicoId: number | null; veiculoPlaca: string }> };
  const existing = currentPage.content.find(item => item.checklist === TEMPLATE_TITLE && item.origem === 'OS');
  if (existing?.ordemServicoId) {
    expect(existing.status).toBe('CONCLUIDA');
    expect(existing.ordemServicoId).toBeGreaterThan(0);
    return;
  }
  expect(existing?.status, 'fixture de O.S. não pode estar encerrada sem vínculo').not.toBe('CONCLUIDA');

  let inspectionId = existing?.id;
  let vehiclePlate = existing?.veiculoPlaca;
  const expectedStatus = existing?.status || 'PENDENTE';
  if (!existing) {
    const vehicleOptionsResponse = page.waitForResponse(response => response.request().method() === 'GET'
      && new URL(response.url()).pathname.endsWith('/v1/checklists/inspecoes/veiculos'));
    await page.locator('header.page-heading').getByRole('button', { name: 'Nova análise' }).click();
    const vehicleOptions = await vehicleOptionsResponse;
    expect(vehicleOptions.status()).toBe(200);
    const vehicles = apiData(await vehicleOptions.json()) as Array<{ id: number; placa: string }>;
    expect(vehicles.length).toBeGreaterThan(0);
    const vehicle = vehicles[0];
    vehiclePlate = vehicle.placa;
    const drawer = page.locator('.inspection-drawer');
    await drawer.locator('.vehicle-option').filter({ hasText: vehicle.placa }).click();
    const templateSelect = drawer.locator('section.drawer-section').nth(1).locator('select');
    const templateOption = templateSelect.locator('option').filter({ hasText: TEMPLATE_TITLE });
    await expect(templateOption).toHaveCount(1);
    const templateId = await templateOption.getAttribute('value');
    expect(templateId).toBeTruthy();
    await templateSelect.selectOption(templateId as string);
    await drawer.getByPlaceholder('Nome do inspetor').fill('Automação QA');
    await drawer.getByPlaceholder('Contexto para o inspetor').fill('TESTE_MVP_CHECKLIST_INSPECAO_OS_E2E');
    await drawer.locator('.form-grid select').first().selectOption('OS');
    const createInspection = page.waitForResponse(response => response.request().method() === 'POST'
      && new URL(response.url()).pathname.endsWith('/v1/checklists/inspecoes'));
    await drawer.getByRole('button', { name: 'Criar inspeção' }).click();
    const created = await createInspection;
    expect(created.status()).toBe(201);
    const createdDetail = apiData(await created.json()) as { inspecao: { id: number; origem: string; status: string }; itens: Array<{ descricao: string }> };
    inspectionId = createdDetail.inspecao.id;
    expect(createdDetail.inspecao.origem).toBe('OS');
    expect(createdDetail.inspecao.status).toBe('PENDENTE');
    expect(createdDetail.itens.map(item => item.descricao)).toContain(TEMPLATE_ITEM);
  }

  expect(inspectionId).toBeTruthy();
  expect(vehiclePlate).toBeTruthy();
  const rowsForVehicle = page.locator('tr.inspection-row').filter({ hasText: vehiclePlate as string }).filter({ hasText: TEMPLATE_TITLE });
  const inspectionRow = rowsForVehicle.filter({ has: page.locator(`.status-pill[data-status="${expectedStatus}"]`) });
  await expect(inspectionRow).toBeVisible({ timeout: 30_000 });
  const detailResponse = page.waitForResponse(response => response.request().method() === 'GET'
    && new URL(response.url()).pathname.endsWith(`/v1/checklists/inspecoes/${inspectionId}`));
  await inspectionRow.click();
  const detail = apiData(await (await detailResponse).json()) as { inspecao: { id: number; status: string }; itens: Array<{ descricao: string }> };
  expect(detail.itens.map(item => item.descricao)).toContain(TEMPLATE_ITEM);
  const detailDrawer = page.locator('.inspection-drawer');
  await expect(detailDrawer.getByText(TEMPLATE_ITEM)).toBeVisible();

  const shareResponsePromise = page.waitForResponse(response => response.request().method() === 'POST'
    && new URL(response.url()).pathname.endsWith(`/v1/checklists/inspecoes/${inspectionId}/compartilhar`));
  await detailDrawer.getByRole('button', { name: /Compartilhar/ }).click();
  const shareResponse = await shareResponsePromise;
  expect(shareResponse.status()).toBe(200);
  const shared = apiData(await shareResponse.json()) as { token: string; url: string };
  expect(shared.token).toMatch(/^[0-9a-f-]{36}$/i);
  await expect(detailDrawer.getByText(shared.url, { exact: true })).toBeVisible();

  const publicEndpoint = new URL(shareResponse.url());
  publicEndpoint.pathname = publicEndpoint.pathname.replace(/\/\d+\/compartilhar$/, `/publico/${shared.token}`);
  const publicResponse = await page.request.get(publicEndpoint.toString());
  expect(publicResponse.status()).toBe(200);
  const publicDetail = apiData(await publicResponse.json()) as { inspecao: { id: number; cliente: string; inspetor: string }; itens: Array<{ descricao: string }> };
  expect(publicDetail.inspecao.id).toBe(inspectionId);
  expect(publicDetail.inspecao.cliente).toBe('');
  expect(publicDetail.inspecao.inspetor).toBe('');
  expect(publicDetail.itens.map(item => item.descricao)).toContain(TEMPLATE_ITEM);

  const osFields = detailDrawer.getByRole('group', { name: 'Dados de entrada para a ordem de serviço' });
  await osFields.getByRole('spinbutton').fill('123456');
  const fuelLevel = osFields.getByRole('combobox');
  for (const label of ['Vazio', 'Reserva', '1/4', '1/2', '3/4', 'Cheio']) {
    await expect(fuelLevel.locator('option').filter({ hasText: label })).toHaveCount(1);
  }
  await fuelLevel.selectOption({ label: '1/2' });
  const closeResponsePromise = page.waitForResponse(response => response.request().method() === 'POST'
    && new URL(response.url()).pathname.endsWith(`/v1/checklists/inspecoes/${inspectionId}/fechar`));
  const refreshedListPromise = page.waitForResponse(response => response.request().method() === 'GET'
    && new URL(response.url()).pathname.endsWith('/v1/checklists/inspecoes'));
  await detailDrawer.getByRole('button', { name: 'Gerar O.S. e fechar' }).click();
  await page.getByRole('button', { name: 'Finalizar checklist' }).click();
  const closeResponse = await closeResponsePromise;
  expect(closeResponse.status()).toBe(200);
  const closure = apiData(await closeResponse.json()) as { status: string; ordemServicoId: number | null; numeroOrdemServico: string | null };
  expect(closure.status).toBe('CONCLUIDA');
  expect(closure.ordemServicoId).toBeGreaterThan(0);
  expect(closure.numeroOrdemServico).toMatch(/^INS-/);

  const refreshedPage = apiData(await (await refreshedListPromise).json()) as { content: Array<{ id: number; status: string; ordemServicoId: number | null }> };
  const persisted = refreshedPage.content.find(item => item.id === inspectionId);
  expect(persisted?.status).toBe('CONCLUIDA');
  expect(persisted?.ordemServicoId).toBe(closure.ordemServicoId);
  await expect(page.locator('tr.inspection-row').filter({ hasText: TEMPLATE_TITLE })
    .filter({ has: page.locator('.status-pill[data-status="CONCLUIDA"]') })).toHaveCount(2);
});

test('adiciona e remove item extra e persiste evidência de imagem', { tag: ['@regression', '@write', '@oficina', '@integration', '@persistence'] }, async ({ page }) => {
  test.setTimeout(150_000);
  await page.goto('/configuracoes/checklist');
  await expect(page.getByRole('heading', { name: 'Checklist de veículos' })).toBeVisible({ timeout: 30_000 });

  const listResponse = page.waitForResponse(response => response.request().method() === 'GET'
    && new URL(response.url()).pathname.endsWith('/v1/checklists/inspecoes'));
  await page.getByRole('button', { name: 'Veículos' }).click();
  const currentPage = apiData(await (await listResponse).json()) as { content: Array<{ id: number; veiculoPlaca: string; checklist: string; status: string; observacoes?: string }> };
  const existing = currentPage.content.find(item => item.observacoes === EVIDENCE_CONTEXT);
  let inspectionId: number;
  let vehiclePlate: string;

  if (existing) {
    inspectionId = existing.id;
    vehiclePlate = existing.veiculoPlaca;
  } else {
    const vehicleOptionsResponse = page.waitForResponse(response => response.request().method() === 'GET'
      && new URL(response.url()).pathname.endsWith('/v1/checklists/inspecoes/veiculos'));
    await page.locator('header.page-heading').getByRole('button', { name: 'Nova análise' }).click();
    const vehicleOptions = await vehicleOptionsResponse;
    expect(vehicleOptions.status()).toBe(200);
    const vehicles = apiData(await vehicleOptions.json()) as Array<{ id: number; placa: string }>;
    expect(vehicles.length, 'o tenant QA DEV precisa ter ao menos um veículo cadastrado').toBeGreaterThan(0);
    const vehicle = vehicles[0];
    vehiclePlate = vehicle.placa;
    const drawer = page.locator('.inspection-drawer');
    await drawer.locator('.vehicle-option').filter({ hasText: vehicle.placa }).click();
    const templateSelect = drawer.locator('section.drawer-section').nth(1).locator('select');
    const templateOption = templateSelect.locator('option').filter({ hasText: TEMPLATE_TITLE });
    await expect(templateOption).toHaveCount(1);
    const templateId = await templateOption.getAttribute('value');
    expect(templateId).toBeTruthy();
    await templateSelect.selectOption(templateId as string);
    await drawer.getByPlaceholder('Nome do inspetor').fill('Automação QA');
    await drawer.getByPlaceholder('Contexto para o inspetor').fill(EVIDENCE_CONTEXT);
    await drawer.locator('.form-grid select').first().selectOption('CHECK_IN');

    const createInspection = page.waitForResponse(response => response.request().method() === 'POST'
      && new URL(response.url()).pathname.endsWith('/v1/checklists/inspecoes'));
    const refreshedList = page.waitForResponse(response => response.request().method() === 'GET'
      && new URL(response.url()).pathname.endsWith('/v1/checklists/inspecoes'));
    await drawer.getByRole('button', { name: 'Criar inspeção' }).click();
    const created = await createInspection;
    expect(created.status()).toBe(201);
    const detail = apiData(await created.json()) as { inspecao: { id: number; origem: string; status: string } };
    expect(detail.inspecao.origem).toBe('CHECK_IN');
    expect(detail.inspecao.status).toBe('PENDENTE');
    inspectionId = detail.inspecao.id;
    await refreshedList;
  }

  const matchingRows = page.locator('tr.inspection-row').filter({ hasText: vehiclePlate }).filter({ hasText: TEMPLATE_TITLE });
  let detailDrawer = page.locator('.inspection-drawer');
  let detailResponsePromise = page.waitForResponse(response => response.request().method() === 'GET'
    && new URL(response.url()).pathname.endsWith(`/v1/checklists/inspecoes/${inspectionId}`));
  const existingStatus = existing?.status;
  const rowToOpen = existingStatus
    ? matchingRows.filter({ has: page.locator(`.status-pill[data-status="${existingStatus}"]`) }).first()
    : matchingRows.filter({ has: page.locator('.status-pill[data-status="PENDENTE"]') }).first();
  await expect(rowToOpen).toBeVisible({ timeout: 30_000 });
  await rowToOpen.click();
  let inspectionDetail = apiData(await (await detailResponsePromise).json()) as { inspecao: { id: number; status: string; evidencias: number }; itens: Array<{ id: number; descricao: string; evidencias: number }> };
  expect(inspectionDetail.inspecao.id).toBe(inspectionId);
  await expect(detailDrawer).toBeVisible();

  if (['CONCLUIDA', 'RECUSADA'].includes(inspectionDetail.inspecao.status)) {
    expect(inspectionDetail.itens.some(item => item.descricao === EXTRA_ITEM)).toBe(false);
    expect(inspectionDetail.itens.find(item => item.descricao === TEMPLATE_ITEM)?.evidencias).toBeGreaterThan(0);
    return;
  }

  const extraItem = detailDrawer.locator('.add-item-row');
  const existingExtra = detailDrawer.locator('.inspection-item').filter({ hasText: EXTRA_ITEM });
  if (await existingExtra.count() === 0) {
    await extraItem.locator('input').fill(EXTRA_ITEM);
    const addResponsePromise = page.waitForResponse(response => response.request().method() === 'POST'
      && new URL(response.url()).pathname.endsWith(`/v1/checklists/inspecoes/${inspectionId}/itens`));
    await extraItem.getByRole('button', { name: '+ Adicionar' }).click();
    expect((await addResponsePromise).status()).toBe(201);
  }
  const addedItem = detailDrawer.locator('.inspection-item').filter({ hasText: EXTRA_ITEM });
  await expect(addedItem).toBeVisible();
  await addedItem.locator('button[title="Remover item"]').click();
  const removeResponsePromise = page.waitForResponse(response => response.request().method() === 'DELETE'
    && new URL(response.url()).pathname.includes(`/v1/checklists/inspecoes/${inspectionId}/itens/`));
  await page.getByRole('button', { name: 'Remover item', exact: true }).click();
  expect((await removeResponsePromise).status()).toBe(204);
  await expect(detailDrawer.locator('.inspection-item').filter({ hasText: EXTRA_ITEM })).toHaveCount(0);

  const templateItem = detailDrawer.locator('.inspection-item').filter({ hasText: TEMPLATE_ITEM });
  const imageBytes = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR4nGNgYAAAAAMAASsJTYQAAAAASUVORK5CYII=', 'base64');
  if ((inspectionDetail.itens.find(item => item.descricao === TEMPLATE_ITEM)?.evidencias ?? 0) === 0) {
    const uploadInput = templateItem.locator('input[type="file"]');
    const templateItemId = inspectionDetail.itens.find(item => item.descricao === TEMPLATE_ITEM)?.id;
    expect(templateItemId).toBeGreaterThan(0);
    const invalidUploadPromise = page.waitForResponse(response => response.request().method() === 'POST'
      && new URL(response.url()).pathname.endsWith(`/v1/checklists/inspecoes/${inspectionId}/itens/${templateItemId}/evidencias`));
    await uploadInput.setInputFiles({ name: 'evidencia.txt', mimeType: 'text/plain', buffer: Buffer.from('formato inválido') });
    const invalidUpload = await invalidUploadPromise;
    expect(invalidUpload.status()).toBe(400);

    const validUploadPromise = page.waitForResponse(response => response.request().method() === 'POST'
      && new URL(response.url()).pathname.endsWith(`/v1/checklists/inspecoes/${inspectionId}/itens/${templateItemId}/evidencias`));
    const refreshedDetailPromise = page.waitForResponse(response => response.request().method() === 'GET'
      && new URL(response.url()).pathname.endsWith(`/v1/checklists/inspecoes/${inspectionId}`));
    await uploadInput.setInputFiles({ name: 'evidencia.png', mimeType: 'image/png', buffer: imageBytes });
    const uploaded = await validUploadPromise;
    expect(uploaded.status()).toBe(201);
    const evidence = apiData(await uploaded.json()) as { id: number; nomeArquivo: string; tipoConteudo: string; tamanhoBytes: number };
    expect(evidence.id).toBeGreaterThan(0);
    expect(evidence.tipoConteudo).toBe('image/png');
    expect(evidence.tamanhoBytes).toBe(imageBytes.length);

    const evidenceUrl = new URL(uploaded.url());
    evidenceUrl.pathname = evidenceUrl.pathname.replace(/\/\d+\/itens\/\d+\/evidencias$/, `/evidencias/${evidence.id}`);
    const downloaded = await page.evaluate(async (path: string) => {
      const stored = localStorage.getItem('ng-matero-token');
      if (!stored) throw new Error('Sessão autenticada de QA ausente.');
      const accessToken = JSON.parse(stored).access_token;
      const payloadPart = accessToken.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
      const tenant = JSON.parse(atob(payloadPart)).empresaId || JSON.parse(atob(payloadPart)).tenantId;
      const response = await fetch(path, { headers: { Authorization: `Bearer ${accessToken}`, 'X-Tenant-Id': String(tenant) } });
      return { status: response.status, contentType: response.headers.get('content-type'), bytes: Array.from(new Uint8Array(await response.arrayBuffer())) };
    }, `${evidenceUrl.pathname}${evidenceUrl.search}`);
    expect(downloaded.status).toBe(200);
    expect(downloaded.bytes).toEqual(Array.from(imageBytes));
    await refreshedDetailPromise;
  }

  await expect(templateItem.locator('.item-footer > span')).toHaveText('1 anexo');
  await detailDrawer.getByRole('button', { name: 'Fechar sem gerar' }).click();
  const closeResponsePromise = page.waitForResponse(response => response.request().method() === 'POST'
    && new URL(response.url()).pathname.endsWith(`/v1/checklists/inspecoes/${inspectionId}/fechar`));
  await page.getByRole('button', { name: 'Finalizar checklist' }).click();
  expect((await closeResponsePromise).status()).toBe(200);
});
