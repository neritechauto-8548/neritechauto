import { expect, test } from '@playwright/test';

test.use({ storageState: 'playwright/.auth/compras.json', viewport: { width: 1440, height: 1000 } });

let fixtureTitle = '';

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

test('persiste e remove um template de checklist e seu item de teste', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('http://localhost:4200/configuracoes/checklist');
  await expect(page.getByRole('heading', { name: 'Checklist de veículos' })).toBeVisible({ timeout: 30_000 });
  await page.getByRole('button', { name: 'Personalizado' }).click();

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
  await page.getByPlaceholder('Ex.: Check list Injeção Eletrônica').fill(original);
  const createResponse = page.waitForResponse(response => response.url().includes('/v1/ordens-servico/checklists') && response.request().method() === 'POST', { timeout: 30_000 });
  await page.getByRole('button', { name: 'Confirmar Checklist' }).click();
  const response = await createResponse;
  expect(response.status(), (await response.text()).slice(0, 500)).toBe(201);
  let row = page.locator('tr.data-row').filter({ hasText: original });
  await expect(row).toBeVisible({ timeout: 30_000 });

  await row.click();
  await page.getByPlaceholder('Ex.: Check list Injeção Eletrônica').fill(updated);
  await page.getByRole('button', { name: 'Salvar Alterações' }).click();
  row = page.locator('tr.data-row').filter({ hasText: updated });
  await expect(row).toBeVisible({ timeout: 30_000 });
  fixtureTitle = updated;

  await row.getByRole('button', { name: 'Adicionar item' }).click();
  await page.getByPlaceholder('Ex.: Correia dentada').fill(`${updated}_ITEM`);
  const itemResponse = page.waitForResponse(response => response.url().includes('/v1/ordens-servico/it-checklist') && response.request().method() === 'POST', { timeout: 30_000 });
  await page.getByRole('button', { name: 'Confirmar Item' }).click();
  const itemCreated = await itemResponse;
  expect(itemCreated.status(), (await itemCreated.text()).slice(0, 500)).toBe(201);
  await expect(row.locator('td').nth(2)).toHaveText('1');
  await row.getByRole('button', { name: 'Ver itens' }).click();
  await expect(page.getByText(`${updated}_ITEM`)).toBeVisible();

  await row.getByRole('button', { name: 'Excluir checklist' }).click();
  await page.getByRole('button', { name: 'Excluir Definitivamente' }).click();
  await expect(row).toHaveCount(0, { timeout: 30_000 });
});
