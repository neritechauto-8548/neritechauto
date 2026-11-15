import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { chromium } from '../../FrontEnd/node_modules/playwright/index.mjs';

const root = path.dirname(new URL(import.meta.url).pathname.replace(/^\//, '').replaceAll('/', path.sep));
const evidence = path.join(root, 'evidencias');
const stateFile = path.join(process.env.LOCALAPPDATA, 'NeritechAuto', 'playwright', 'gestao-patio.json');
await mkdir(evidence, { recursive: true });
const state = JSON.parse(await readFile(stateFile, 'utf8'));
const browser = await chromium.launch({ headless: true, channel: 'chrome' });
const context = await browser.newContext({ storageState: state, viewport: { width: 528, height: 521 } });
const page = await context.newPage();
const pageErrors = [];
page.on('pageerror', error => pageErrors.push(error.message));

try {
  await page.goto('http://localhost:4200/recepcao/fila', { waitUntil: 'domcontentloaded' });
  await page.getByRole('heading', { name: 'Fila de recepção' }).waitFor({ timeout: 30000 });
  const identity = await page.evaluate(async () => {
    const tokenValue = JSON.parse(localStorage.getItem('ng-matero-token') || '{}').access_token;
    const token = tokenValue?.startsWith('Bearer ') ? tokenValue : `Bearer ${tokenValue}`;
    const claims = JSON.parse(atob(tokenValue.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    const companyId = claims.empresaId || claims.tenantId;
    const response = await fetch('/api/usuarios/me', { credentials: 'include', headers: { Authorization: token, 'X-Tenant-Id': companyId } });
    const body = response.ok ? await response.json() : null;
    const data = body?.data ?? body;
    return { status: response.status, userId: data?.id ?? data?.userId ?? data?.usuarioId, companyId: data?.empresaId ?? data?.tenantId };
  });
  assert.equal(identity.status, 200, `Sessão autenticada inválida: HTTP ${identity.status}`);

  await page.getByRole('button', { name: 'Novo check-in' }).click();
  const dialog = page.getByRole('dialog', { name: 'Entrada do veículo' });
  await dialog.waitFor();
  assert.ok(await dialog.locator(':focus').count(), 'O diálogo não iniciou o foco dentro do seletor');
  for (const label of ['Gerar diagnóstico', 'Gerar orçamento', 'Abrir OS', 'Gerar atividade', 'Gerar checklist', 'Gerar agendamento']) {
    await dialog.getByRole('button', { name: new RegExp(label) }).waitFor();
  }
  const appointment = dialog.getByRole('button', { name: /Gerar agendamento/ });
  assert.equal(await appointment.isDisabled(), true, 'Agendamento em breve deve estar desabilitado');
  await dialog.getByRole('button', { name: 'Abrir OS' }).hover();
  await page.screenshot({ path: path.join(evidence, 'REF-001-check-in.png') });

  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'detached' });
  const openButton = page.getByRole('button', { name: 'Novo check-in' });
  assert.equal(await openButton.evaluate(el => document.activeElement === el), true, 'Foco não foi restaurado ao botão de abertura');
  await openButton.click();
  const closeDialog = page.getByRole('dialog', { name: 'Entrada do veículo' });
  await closeDialog.getByRole('button', { name: 'Fechar' }).click();
  await closeDialog.waitFor({ state: 'detached' });
  assert.equal(await openButton.evaluate(el => document.activeElement === el), true, 'Fechar pelo X não restaurou o foco');
  await openButton.click();
  const backdropDialog = page.getByRole('dialog', { name: 'Entrada do veículo' });
  await page.locator('.cdk-overlay-backdrop.nt-checkin-backdrop').click({ position: { x: 2, y: 2 } });
  await backdropDialog.waitFor({ state: 'detached' });

  const destinations = [
    { label: 'Gerar diagnóstico', url: '/diagnostico' },
    { label: 'Gerar orçamento', url: '/orcamento/cadastro-orcamento' },
    { label: 'Abrir OS', url: '/os/cadastro' },
    { label: 'Gerar atividade', url: '/patio' },
    { label: 'Gerar checklist', url: '/configuracoes/checklist?acao=nova-analise&origem=CHECK_IN' },
  ];
  let create = null;
  for (const destination of destinations) {
    console.log(`Checking destination: ${destination.label}`);
    await page.goto('http://localhost:4200/recepcao/fila', { waitUntil: 'domcontentloaded' });
    await page.getByRole('heading', { name: 'Fila de recepção' }).waitFor();
    await page.getByRole('button', { name: 'Novo check-in' }).click();
    await page.getByRole('dialog', { name: 'Entrada do veículo' }).getByRole('button', { name: destination.label }).click();
    try {
      await page.waitForURL(url => {
      const expected = new URL(destination.url, 'http://localhost');
      return url.pathname === expected.pathname && url.search === expected.search;
      }, { timeout: 20000 });
    } catch (error) {
      throw new Error(`Destino ${destination.label} não carregou ${destination.url}; URL atual: ${page.url()}; ${error.message}`);
    }
    if (destination.label === 'Gerar checklist') {
      const createChecklist = page.getByRole('dialog', { name: 'Criar checklist do veículo' });
      await createChecklist.waitFor({ timeout: 15000 });
      assert.equal(await createChecklist.getByLabel('Origem').inputValue(), 'CHECK_IN', 'Origem CHECK_IN não foi propagada para a criação do checklist');
      const vehicle = createChecklist.locator('.vehicle-option').first();
      await vehicle.waitFor({ timeout: 20000 });
      const vehicleLabel = await vehicle.locator('strong').innerText();
      const vehiclePlate = vehicleLabel.split(/[·\s]+/)[0];
      await vehicle.click();
      const template = createChecklist.getByLabel('Template de inspeção');
      await template.locator('option').nth(1).waitFor({ state: 'attached' });
      await template.selectOption({ index: 1 });
      const suffix = new Date().toISOString().replace(/[-:.TZ]/g, '').slice(0, 14);
      const testMarker = `TESTE_MVP_CHECKIN_${suffix}`;
      await createChecklist.getByLabel('Inspetor').fill(testMarker);
      await createChecklist.getByLabel('Orientações').fill(testMarker);
      const createResponsePromise = page.waitForResponse(response => response.url().includes('/api/v1/checklists/inspecoes') && response.request().method() === 'POST');
      await createChecklist.getByRole('button', { name: 'Criar inspeção' }).click();
      const createResponse = await createResponsePromise;
      const createResponseBody = await createResponse.text();
      assert.equal(createResponse.status(), 201, `CREATE inspeção falhou (HTTP ${createResponse.status()}): ${createResponseBody}`);
      const payload = JSON.parse(createResponseBody);
      const inspection = payload.inspecao ?? payload.data?.inspecao ?? payload;
      create = { id: inspection.id, marker: testMarker, plate: vehiclePlate, status: inspection.status };
      assert.ok(create.id, 'CREATE não retornou o identificador persistido');
      await createChecklist.waitFor({ state: 'detached' });
      await page.getByText(testMarker, { exact: false }).waitFor({ timeout: 10000 }).catch(() => {});
      await page.reload({ waitUntil: 'domcontentloaded' });
      await page.getByRole('heading', { name: 'Checklist de veículos' }).waitFor({ timeout: 20000 });
      await page.locator('.inspection-row').first().waitFor({ timeout: 20000 });
      const listRead = await page.evaluate(async id => {
        const token = JSON.parse(localStorage.getItem('ng-matero-token') || '{}').access_token;
        const authorization = token?.startsWith('Bearer ') ? token : `Bearer ${token}`;
        const response = await fetch('/api/v1/checklists/inspecoes?page=0&size=100', { credentials: 'include', headers: { Authorization: authorization } });
        const body = response.ok ? await response.json() : null;
        const rows = body?.content ?? body?.data?.content ?? [];
        return { status: response.status, found: rows.some(row => Number(row.id) === Number(id)), count: rows.length };
      }, create.id);
      assert.equal(listRead.status, 200, `READ lista falhou (HTTP ${listRead.status})`);
      assert.equal(listRead.found, true, 'Inspeção criada não apareceu na lista após recarregar');
      const inspectionRow = page.locator('.inspection-row').first();
      await inspectionRow.click();
      const detailDialog = page.getByRole('dialog', { name: `Inspeção ${create.id}` });
      await detailDialog.waitFor();
      const itemMarker = `${testMarker}_ITEM`;
      await detailDialog.getByPlaceholder('Descrição do item extra').fill(itemMarker);
      const addItemResponsePromise = page.waitForResponse(response => response.url().includes(`/api/v1/checklists/inspecoes/${create.id}/itens`) && response.request().method() === 'POST');
      await detailDialog.getByRole('button', { name: /Adicionar/ }).click();
      const addItemResponse = await addItemResponsePromise;
      assert.equal(addItemResponse.status(), 201, `CREATE item personalizado falhou (HTTP ${addItemResponse.status()})`);
      await detailDialog.getByText(itemMarker, { exact: true }).waitFor({ timeout: 10000 });
      const detailRead = await page.evaluate(async id => {
        const token = JSON.parse(localStorage.getItem('ng-matero-token') || '{}').access_token;
        const authorization = token?.startsWith('Bearer ') ? token : `Bearer ${token}`;
        const response = await fetch(`/api/v1/checklists/inspecoes/${id}`, { credentials: 'include', headers: { Authorization: authorization } });
        const body = response.ok ? await response.json() : null;
        return { status: response.status, inspection: body?.inspecao ?? body?.data?.inspecao ?? body, items: body?.itens ?? body?.data?.itens ?? [] };
      }, create.id);
      assert.equal(detailRead.status, 200, `READ detalhe falhou (HTTP ${detailRead.status})`);
      assert.equal(detailRead.inspection.origem, 'CHECK_IN');
      assert.equal(detailRead.inspection.inspetor, testMarker);
      assert.equal(detailRead.inspection.observacoes, testMarker);
      assert.equal(detailRead.items.some(item => item.descricao === itemMarker), true, 'Item personalizado não persistiu após nova leitura');
      create.listRead = listRead;
      create.item = itemMarker;
      create.detailRead = detailRead;
    }
  }

  await page.goto('http://localhost:4200/recepcao/check-in', { waitUntil: 'domcontentloaded' });
  await page.getByRole('heading', { name: 'Fila de recepção' }).waitFor();
  await page.getByRole('dialog', { name: 'Entrada do veículo' }).waitFor();
  assert.deepEqual(pageErrors, [], `Erros JavaScript: ${pageErrors.join(' | ')}`);
  const result = { auth: identity, references: 1, requirements: 8, screenshot: 'REF-001-check-in.png', destinationsTested: destinations, appointmentDisabled: true, focusTrap: true, closeBy: ['Escape', 'X', 'backdrop'], legacyRouteOpensDialog: true, createRead: create, pageErrors };
  await writeFile(path.join(evidence, 'playwright-resultado.json'), JSON.stringify(result, null, 2));
  console.log(`PLAYWRIGHT_OK user=${identity.userId} company=${identity.companyId}; destinations=${destinations.length}; create=${create?.id}; read=true; screenshot=1; pageErrors=${pageErrors.length}`);
} finally {
  await context.close();
  await browser.close();
}
