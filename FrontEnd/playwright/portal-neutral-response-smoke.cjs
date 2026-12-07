const assert = require('node:assert/strict');
const { chromium, expect } = require('@playwright/test');

async function main() {
  const baseURL = process.env.PORTAL_E2E_BASE_URL;
  const knownEmail = process.env.PORTAL_E2E_NEUTRAL_EMAIL;
  const unknownEmail = process.env.PORTAL_E2E_NEUTRAL_UNKNOWN_EMAIL;
  const wrongPassword = process.env.PORTAL_E2E_NEUTRAL_WRONG_PASSWORD;
  const screenshot = process.env.PORTAL_E2E_NEUTRAL_SCREENSHOT;
  assert(baseURL && knownEmail && unknownEmail && wrongPassword && screenshot,
    'Portal neutral-response E2E configuration is incomplete.');

  const browser = await chromium.launch({
    executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || '/usr/bin/chromium',
    args: ['--no-sandbox'],
  });
  try {
    const context = await browser.newContext({ locale: 'pt-BR' });
    const page = await context.newPage();
    await page.goto(`${baseURL}/login`);
    const loginAlert = page.locator('.alert-error[role="alert"]');
    const loginResults = [];
    for (const email of [knownEmail, unknownEmail]) {
      await page.locator('#email').fill(email);
      await page.locator('#password').fill(wrongPassword);
      const responsePromise = page.waitForResponse(response => new URL(response.url()).pathname === '/api/portal/login');
      await page.getByRole('button', { name: /entrar na minha conta/i }).click();
      const response = await responsePromise;
      assert.equal(response.status(), 401, 'Existing and unknown accounts must use the same login status.');
      await expect(loginAlert).toBeVisible();
      loginResults.push({ body: await response.json(), message: (await loginAlert.innerText()).trim() });
    }
    assert.deepEqual(loginResults[0], loginResults[1], 'Login response and UI message must not reveal account existence.');
    assert(!JSON.stringify(loginResults[0]).includes(knownEmail));
    assert.equal((await context.cookies()).some(cookie => cookie.name === 'nt_portal_session'), false,
      'Invalid credentials must not issue a Portal session cookie.');
    await page.screenshot({ path: screenshot, fullPage: true });

    await page.goto(`${baseURL}/recuperar-senha`);
    const recoveryStatus = page.locator('[role="status"]');
    const recoveryResults = [];
    for (const email of [knownEmail, unknownEmail]) {
      await page.locator('#recovery-email').fill(email);
      const responsePromise = page.waitForResponse(response => new URL(response.url()).pathname === '/api/portal/recuperacao');
      await page.getByRole('button', { name: /enviar instruções/i }).click();
      const response = await responsePromise;
      assert.equal(response.status(), 202, 'Existing and unknown recovery requests must use HTTP 202.');
      await expect(recoveryStatus).toBeVisible();
      recoveryResults.push({ body: await response.json(), message: (await recoveryStatus.innerText()).trim() });
    }
    assert.deepEqual(recoveryResults[0], recoveryResults[1],
      'Recovery response and UI message must not reveal account existence.');
    assert(!JSON.stringify(recoveryResults[0]).includes(knownEmail));
  } finally {
    await browser.close();
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
