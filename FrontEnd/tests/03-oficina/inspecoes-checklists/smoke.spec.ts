import { expect, test } from './../../../playwright/fixtures/index';

const QA_TEMPLATE_TITLE = 'TESTE_MVP_CHECKLIST_INSPECAO_E2E';

function apiData<T>(payload: T | { data?: T }): T {
  return payload && typeof payload === 'object' && 'data' in payload
    ? (payload as { data: T }).data
    : payload as T;
}

test('abre a central de checklist com sessão autenticada', { tag: ["@regression","@write","@oficina","@smoke","@navigation","@security"] }, async ({ page }) => {
  test.setTimeout(90_000);
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  const response = await page.goto('/configuracoes/checklist');
  expect(response?.status()).toBe(200);
  await expect(page.getByRole('heading', { name: 'Checklist de veículos' })).toBeVisible({ timeout: 30000 });
  await page.screenshot({ path: 'playwright/results/evidence/checklist-central-smoke.png', animations: 'disabled', timeout: 55_000 });
  expect(errors).toEqual([]);

  const typeFilter = page.getByRole('combobox', { name: 'Tipo do veículo' });
  const filteredInspections = page.waitForResponse(response => {
    if (response.request().method() !== 'GET') return false;
    const url = new URL(response.url());
    return url.pathname.endsWith('/v1/checklists/inspecoes') && url.searchParams.get('tipoVeiculo') === 'HATCH';
  });
  await typeFilter.selectOption('HATCH');
  const filteredResponse = await filteredInspections;
  expect(filteredResponse.status()).toBe(200);
  const filteredPage = apiData(await filteredResponse.json()) as { content: Array<{ tipoVeiculo: string }> };
  expect(Array.isArray(filteredPage.content)).toBe(true);
  expect(filteredPage.content.every(inspection => inspection.tipoVeiculo === 'HATCH')).toBe(true);

  const resetFilter = page.waitForResponse(response => response.request().method() === 'GET'
    && new URL(response.url()).pathname.endsWith('/v1/checklists/inspecoes')
    && !new URL(response.url()).searchParams.get('tipoVeiculo'));
  await typeFilter.selectOption('');
  expect((await resetFilter).status()).toBe(200);
  const searchedInspections = page.waitForResponse(response => response.request().method() === 'GET'
    && new URL(response.url()).pathname.endsWith('/v1/checklists/inspecoes')
    && new URL(response.url()).searchParams.get('busca') === QA_TEMPLATE_TITLE);
  await page.getByRole('textbox', { name: 'Pesquisar checklist' }).fill(QA_TEMPLATE_TITLE);
  const searchedResponse = await searchedInspections;
  expect(searchedResponse.status()).toBe(200);
  const searchedPage = apiData(await searchedResponse.json()) as { content: Array<{ checklist: string }> };
  expect(searchedPage.content.length).toBeGreaterThan(0);
  expect(searchedPage.content.every(inspection => inspection.checklist === QA_TEMPLATE_TITLE)).toBe(true);

  const responsePromise = page.waitForResponse(response => response.url().includes('/v1/relatorios/checklist-em-branco'));
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Checklist em branco' }).click();
  const pdfResponse = await responsePromise;
  expect(pdfResponse.status()).toBe(200);
  expect(pdfResponse.headers()['content-type']).toContain('application/pdf');
  const file = await downloadPromise;
  expect(file.suggestedFilename()).toBe('checklist-em-branco.pdf');
  await file.saveAs('playwright/results/evidence/checklist-em-branco-gerado.pdf');

  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator('header.page-heading').getByRole('button', { name: 'Nova análise' }).click();
  const drawer = page.locator('.inspection-drawer');
  await expect(drawer.getByRole('heading', { name: 'Checklist do veículo' })).toBeVisible();
  const inspector = drawer.getByPlaceholder('Nome do inspetor');
  await expect(inspector).toHaveAttribute('maxlength', '120');
  await expect(drawer.getByPlaceholder('Nome do revisor')).toHaveAttribute('maxlength', '120');
  await expect(drawer.getByPlaceholder('Contexto para o inspetor')).toHaveAttribute('maxlength', '1000');
  const createInspection = drawer.getByRole('button', { name: 'Criar inspeção' });
  const templateSelect = drawer.locator('section.drawer-section').nth(1).locator('select');
  const templateOption = templateSelect.locator('option').filter({ hasText: QA_TEMPLATE_TITLE });
  await expect(templateOption).toHaveCount(1);
  const templateId = await templateOption.getAttribute('value');
  expect(templateId).toBeTruthy();
  await templateSelect.selectOption(templateId as string);
  await inspector.fill('Automação QA');
  await expect(createInspection).toBeDisabled();
  await expect(drawer.locator('.vehicle-option').first()).toBeVisible();
  await drawer.locator('.vehicle-option').first().click();
  await expect(createInspection).toBeEnabled();
  await inspector.fill('');
  await expect(createInspection).toBeDisabled();
  await inspector.fill('Automação QA');
  await templateSelect.selectOption({ label: 'Selecione um template' });
  await expect(createInspection).toBeDisabled();
  await templateSelect.selectOption(templateId as string);
  await expect(createInspection).toBeEnabled();
  const mobileLayout = await page.evaluate(() => ({
    viewport: window.innerWidth,
    document: document.documentElement.scrollWidth,
    drawerRight: document.querySelector('.inspection-drawer')?.getBoundingClientRect().right ?? 0,
  }));
  expect(mobileLayout.document).toBeLessThanOrEqual(mobileLayout.viewport);
  expect(mobileLayout.drawerRight).toBeLessThanOrEqual(mobileLayout.viewport + 1);
  const unnamedControls = await drawer.evaluate(element => Array.from(element.querySelectorAll('input,select,textarea,button'))
    .filter(control => {
      const field = control as HTMLInputElement;
      if (field.type === 'hidden') return false;
      if (field instanceof HTMLButtonElement) return !(field.getAttribute('aria-label') || field.textContent?.trim());
      return !(field.getAttribute('aria-label') || field.labels?.length);
    }).map(control => control.tagName.toLowerCase()));
  expect(unnamedControls).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(drawer).not.toBeVisible();
});
