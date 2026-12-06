import { expect, test } from './../../../playwright/fixtures/index';

let fixtureTitle = '';

function apiData<T>(payload: T | { data?: T }): T {
  return payload && typeof payload === 'object' && 'data' in payload
    ? (payload as { data: T }).data
    : payload as T;
}

test.afterEach(async ({ page }) => {
  test.setTimeout(30_000);
  if (!fixtureTitle) return;
  const row = page.locator('tr.data-row').filter({ hasText: fixtureTitle });
  if (await row.count()) {
    await row.getByRole('button', { name: 'Excluir checklist' }).click();
    await page.getByRole('button', { name: 'Excluir Definitivamente' }).click();
    await expect(row).toHaveCount(0, { timeout: 15_000 });
  }
  fixtureTitle = '';
});

test('persiste e remove um template de checklist e seu item de teste', { tag: ["@regression","@write","@oficina","@crud"] }, async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('/configuracoes/checklist');
  await expect(page.getByRole('heading', { name: 'Checklist de veículos' })).toBeVisible({ timeout: 30_000 });
  await page.getByRole('button', { name: 'Personalizado' }).click();

  const typeFilter = page.getByRole('combobox', { name: 'Tipo do veículo' });
  for (const vehicleType of ['CARRO', 'HATCH', 'SEDAN', 'SUV', 'PICKUP', 'MOTO', 'MOTO_NAKED', 'MOTO_SCOOTER', 'MOTO_ESPORTIVA', 'MOTO_OFF_ROAD', 'CAMINHAO', 'CAMINHAO_BAU', 'UTILITARIO', 'OUTRO']) {
    await expect(typeFilter.locator(`option[value="${vehicleType}"]`)).toHaveCount(1);
  }

  for (const leftover of ['TESTE_MVP_CHECKLIST_1794531087295', 'TESTE_MVP_CHECKLIST_1794531189688']) {
    const row = page.locator('tr.data-row').filter({ hasText: leftover });
    if (await row.count()) {
      await row.getByRole('button', { name: 'Excluir checklist' }).click();
      await page.getByRole('button', { name: 'Excluir Definitivamente' }).click();
      await expect(row).toHaveCount(0);
    }
  }

  await page.getByRole('button', { name: 'Novo checklist' }).first().click();

  const original = `TESTE_MVP_CHECKLIST_${Date.now()}`;
  const updated = `${original}_EDITADO`;
  fixtureTitle = original;
  const titleInput = page.getByPlaceholder('Ex.: Check list Injeção Eletrônica');
  await expect(titleInput).toHaveAttribute('maxlength', '255');
  await titleInput.fill('A');
  await page.getByRole('button', { name: 'Confirmar Checklist' }).click();
  await expect(page.getByText('O título do checklist deve ter pelo menos 2 caracteres.')).toBeVisible();
  await titleInput.fill(original);
  const createResponse = page.waitForResponse(response => response.url().includes('/v1/ordens-servico/checklists') && response.request().method() === 'POST', { timeout: 30_000 });
  await page.getByRole('button', { name: 'Confirmar Checklist' }).click();
  const response = await createResponse;
  expect(response.status(), (await response.text()).slice(0, 500)).toBe(201);
  let row = page.locator('tr.data-row').filter({ hasText: original });
  await expect(row).toBeVisible({ timeout: 30_000 });

  await page.getByRole('button', { name: 'Novo checklist' }).first().click();
  await page.getByPlaceholder('Ex.: Check list Injeção Eletrônica').fill(original.toLocaleLowerCase('pt-BR'));
  const duplicateResponse = page.waitForResponse(response => response.url().includes('/v1/ordens-servico/checklists') && response.request().method() === 'POST', { timeout: 30_000 });
  await page.getByRole('button', { name: 'Confirmar Checklist' }).click();
  expect((await duplicateResponse).status()).toBe(400);
  await expect(page.getByText('Já existe um checklist cadastrado com esta descrição.')).toHaveCount(1);

  await row.click();
  await page.getByPlaceholder('Ex.: Check list Injeção Eletrônica').fill(updated);
  await page.getByRole('button', { name: 'Salvar Alterações' }).click();
  row = page.locator('tr.data-row').filter({ hasText: updated });
  await expect(row).toBeVisible({ timeout: 30_000 });
  fixtureTitle = updated;

  await row.getByRole('button', { name: 'Adicionar item' }).click();
  const itemInput = page.getByPlaceholder('Ex.: Correia dentada');
  await expect(itemInput).toHaveAttribute('maxlength', '255');
  await itemInput.fill('A');
  await page.getByRole('button', { name: 'Confirmar Item' }).click();
  await expect(page.getByText('A descrição do item de checklist deve ter pelo menos 2 caracteres.')).toBeVisible();
  await itemInput.fill(`${updated}_ITEM`);
  const itemResponse = page.waitForResponse(response => response.url().includes('/v1/ordens-servico/it-checklist') && response.request().method() === 'POST', { timeout: 30_000 });
  await page.getByRole('button', { name: 'Confirmar Item' }).click();
  const itemCreated = await itemResponse;
  expect(itemCreated.status(), (await itemCreated.text()).slice(0, 500)).toBe(201);
  await expect(row.locator('td').nth(2)).toHaveText('1');
  await row.getByRole('button', { name: 'Ver itens' }).click();
  const editedItemTitle = `${updated}_ITEM_EDITADO`;
  let itemLine = page.locator('.item-line').filter({ hasText: `${updated}_ITEM` });
  await expect(itemLine).toBeVisible();
  await itemLine.getByRole('button', { name: 'Editar item' }).click();
  await itemInput.fill(editedItemTitle);
  await page.locator('select[name="prioridade"]').selectOption('BAIXA');
  const itemUpdatePromise = page.waitForResponse(response => response.url().includes('/v1/ordens-servico/it-checklist/') && response.request().method() === 'PUT', { timeout: 30_000 });
  await page.getByRole('button', { name: 'Salvar Alterações' }).click();
  const itemUpdate = await itemUpdatePromise;
  expect(itemUpdate.status()).toBe(200);
  const updatedItem = apiData(await itemUpdate.json()) as { dsItChecklist: string; prioridade: string };
  expect(updatedItem.dsItChecklist).toBe(editedItemTitle);
  expect(updatedItem.prioridade).toBe('BAIXA');
  itemLine = page.locator('.item-line').filter({ hasText: editedItemTitle });
  await expect(itemLine).toBeVisible();

  await page.reload();
  await page.getByRole('button', { name: 'Personalizado' }).click();
  row = page.locator('tr.data-row').filter({ hasText: updated });
  await expect(row).toBeVisible({ timeout: 30_000 });
  await row.getByRole('button', { name: 'Ver itens' }).click();
  itemLine = page.locator('.item-line').filter({ hasText: editedItemTitle });
  await expect(itemLine).toBeVisible();
  const itemDeletePromise = page.waitForResponse(response => response.url().includes('/v1/ordens-servico/it-checklist/') && response.request().method() === 'DELETE', { timeout: 30_000 });
  await itemLine.getByRole('button', { name: 'Excluir item' }).click();
  await page.getByRole('button', { name: 'Excluir Item', exact: true }).click();
  expect((await itemDeletePromise).status()).toBe(204);
  await expect(itemLine).toHaveCount(0);
  await expect(row.locator('td').nth(2)).toHaveText('0');

  await row.getByRole('button', { name: 'Excluir checklist' }).click();
  await page.getByRole('button', { name: 'Excluir Definitivamente' }).click();
  await expect(row).toHaveCount(0, { timeout: 30_000 });
});
