const assert = require('node:assert/strict');
const { chromium, expect } = require('@playwright/test');

async function main() {
  const baseURL = process.env.PORTAL_E2E_BASE_URL;
  const token = process.env.PORTAL_E2E_CHECKLIST_TOKEN;
  const screenshot = process.env.PORTAL_E2E_DIALOG_SCREENSHOT;
  assert.ok(baseURL && token && screenshot, 'Portal dialog E2E configuration is incomplete.');

  const browser = await chromium.launch({
    headless: true,
    executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || '/usr/bin/chromium',
    args: ['--no-sandbox'],
  });
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, locale: 'pt-BR' });
    const pageErrors = [];
    page.on('pageerror', error => pageErrors.push(error.message));

    const api = await page.request.get(`${baseURL}/api/portal/shared-checklist/${token}`);
    assert.equal(api.status(), 200, 'The real public checklist BFF must return its synthetic Testcontainers record.');
    assert.match(api.headers()['cache-control'] || '', /no-store/i, 'Public checklist data must not be cached.');

    const checklistRequest = page.waitForResponse(response =>
      new URL(response.url()).pathname === `/api/portal/shared-checklist/${token}`);
    const route = await page.goto(`${baseURL}/shared-checklist/${token}`);
    assert.equal(route?.status(), 200, 'The shared checklist route must load successfully.');
    const checklistResponse = await checklistRequest;
    assert.equal(checklistResponse.status(), 200,
      `The browser must load the real public checklist BFF: ${await checklistResponse.text()}`);
    await expect(page.getByRole('heading', { name: 'Dados gerais', exact: true })).toBeVisible({ timeout: 15_000 });

    const opener = page.getByRole('button', { name: 'Autorizar', exact: true });
    await opener.focus();
    await page.keyboard.press('Enter');
    const dialog = page.getByRole('dialog', { name: 'Autorizar checklist' });
    await expect(dialog).toBeVisible();
    const firstControl = dialog.getByRole('button', { name: /Limpar assinatura/ });
    const lastControl = dialog.getByRole('button', { name: 'Autorizar', exact: true });
    await expect(firstControl).toBeFocused();
    assert.equal(await firstControl.evaluate(element => element.matches(':focus-visible')), true,
      'The dialog must show a visible focus when opened from the keyboard.');
    assert.equal(await page.locator('main').evaluate(element => Boolean(element.closest('[inert]'))), true,
      'The page behind the modal must be inert while the dialog is open.');
    await page.screenshot({ path: screenshot, fullPage: true });

    await page.keyboard.press('Shift+Tab');
    await expect(lastControl).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(firstControl).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(opener).toBeFocused();
    assert.equal(await opener.evaluate(element => element.matches(':focus-visible')), true,
      'Closing with Escape must restore visible keyboard focus to the opener.');

    await page.keyboard.press('Enter');
    await expect(dialog).toBeVisible();
    await page.keyboard.press('Tab');
    const cancel = dialog.getByRole('button', { name: 'Cancelar', exact: true });
    await expect(cancel).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(dialog).toHaveCount(0);
    await expect(opener).toBeFocused();

    assert.deepEqual(pageErrors, [], `The dialog flow raised browser errors: ${pageErrors.join('; ')}`);
    process.stdout.write('Accessible checklist dialog passed: initial focus, visible focus, inert background, Tab wrap, Escape and focus restoration.\n');
  } finally {
    await browser.close();
  }
}

main().catch(error => {
  process.stderr.write(`${error.stack || error.message}\n`);
  process.exitCode = 1;
});
