import { expect, test } from '@playwright/test';

test('valida os três fatores do formulário de acesso administrativo', { tag: ['@regression', '@backoffice', '@a11y'] }, async ({ page }) => {
  await page.goto('/login', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: 'Acesso administrativo' })).toBeVisible();
  await expect(page.locator('form')).toHaveAttribute('data-client-ready', 'true');
  await page.getByRole('button', { name: 'Entrar no Backoffice' }).click();
  await expect(page.getByText('Informe um e-mail válido.')).toBeVisible();
  await expect(page.getByText('Informe sua senha.')).toBeVisible();
  await expect(page.getByText('Informe os 6 dígitos do seu aplicativo autenticador.')).toBeVisible();

  await page.getByLabel('E-mail administrativo').fill('nao-e-email');
  await page.getByLabel('Código do autenticador').fill('123');
  await page.getByRole('button', { name: 'Entrar no Backoffice' }).click();
  await expect(page.getByText('Informe um e-mail válido.')).toBeVisible();
  await expect(page.getByText('Informe os 6 dígitos do seu aplicativo autenticador.')).toBeVisible();
});
