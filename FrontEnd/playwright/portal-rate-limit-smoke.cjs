const assert = require('node:assert/strict');
const { chromium, expect } = require('@playwright/test');

async function main() {
  const baseURL = process.env.PORTAL_E2E_BASE_URL;
  const email = process.env.PORTAL_E2E_RATE_LIMIT_EMAIL;
  const password = process.env.PORTAL_E2E_RATE_LIMIT_PASSWORD;
  const wrongPassword = process.env.PORTAL_E2E_RATE_LIMIT_WRONG_PASSWORD;
  const screenshot = process.env.PORTAL_E2E_RATE_LIMIT_SCREENSHOT;
  assert(baseURL && email && password && wrongPassword && screenshot, 'Portal rate-limit E2E configuration is incomplete.');

  const browser = await chromium.launch({
    executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || '/usr/bin/chromium',
    args: ['--no-sandbox'],
  });
  try {
    const context = await browser.newContext({ locale: 'pt-BR' });
    const page = await context.newPage();
    await page.goto(`${baseURL}/login`);

    const error = page.locator('.alert-error[role="alert"]');
    for (let attempt = 1; attempt <= 5; attempt += 1) {
      await page.locator('#email').fill(email);
      await page.locator('#password').fill(wrongPassword);
      const loginResponse = page.waitForResponse(response => new URL(response.url()).pathname === '/api/portal/login');
      await page.getByRole('button', { name: /entrar na minha conta/i }).click();
      assert.equal((await loginResponse).status(), 401, `Invalid login ${attempt} must be counted and rejected.`);
      await expect(error).toBeVisible();
    }

    await page.locator('#password').fill(wrongPassword);
    const blockedFailureResponse = page.waitForResponse(response => new URL(response.url()).pathname === '/api/portal/login');
    await page.getByRole('button', { name: /entrar na minha conta/i }).click();
    assert.equal((await blockedFailureResponse).status(), 429, 'A login after five failures must be rate limited.');
    await expect(error).toContainText(/muitas tentativas/i);

    await page.locator('#password').fill(password);
    const blockedValidResponse = page.waitForResponse(response => new URL(response.url()).pathname === '/api/portal/login');
    await page.getByRole('button', { name: /entrar na minha conta/i }).click();
    assert.equal((await blockedValidResponse).status(), 429, 'A valid password must remain blocked during the lockout window.');
    await expect(error).toContainText(/muitas tentativas/i);
    assert.equal((await context.cookies()).some(cookie => cookie.name === 'nt_portal_session'), false,
      'Rate-limited login must not issue a Portal session cookie.');
    assert.equal((await page.request.get(`${baseURL}/api/portal/sessao`)).status(), 401,
      'Rate-limited login must not create a backend session.');
    await page.screenshot({ path: screenshot, fullPage: true });

    const recoveryMessages = [];
    for (let attempt = 1; attempt <= 4; attempt += 1) {
      const response = await page.request.post(`${baseURL}/api/portal/recuperacao`, { data: { email } });
      assert.equal(response.status(), 202, `Recovery request ${attempt} must preserve the neutral response.`);
      recoveryMessages.push((await response.json()).message);
    }
    assert(recoveryMessages[0], 'Recovery response must include its neutral message.');
    assert(recoveryMessages.every(message => message === recoveryMessages[0]),
      'Rate limited recovery requests must keep the same neutral response.');
  } finally {
    await browser.close();
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
