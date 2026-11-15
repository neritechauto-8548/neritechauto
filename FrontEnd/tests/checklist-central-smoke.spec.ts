import { expect, test } from '@playwright/test';

test.use({ storageState: 'playwright/.auth/compras.json', viewport: { width: 1440, height: 1000 } });

test('abre a central de checklist com sessão autenticada', async ({ page }) => {
  test.setTimeout(90_000);
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  const response = await page.goto('http://localhost:4200/configuracoes/checklist');
  expect(response?.status()).toBe(200);
  await expect(page.getByRole('heading', { name: 'Checklist de veículos' })).toBeVisible({ timeout: 30000 });
  await page.screenshot({ path: 'playwright/artifacts/checklist-central-smoke.png', animations: 'disabled', timeout: 55_000 });
  expect(errors).toEqual([]);

  const responsePromise = page.waitForResponse(response => response.url().includes('/v1/relatorios/checklist-em-branco'));
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Checklist em branco' }).click();
  const pdfResponse = await responsePromise;
  expect(pdfResponse.status()).toBe(200);
  expect(pdfResponse.headers()['content-type']).toContain('application/pdf');
  const file = await downloadPromise;
  expect(file.suggestedFilename()).toBe('checklist-em-branco.pdf');
  await file.saveAs('playwright/artifacts/checklist-em-branco-gerado.pdf');
});
