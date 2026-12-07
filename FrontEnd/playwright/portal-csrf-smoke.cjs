const assert = require('node:assert/strict');
const { chromium } = require('@playwright/test');

async function main() {
  const baseURL = process.env.PORTAL_E2E_BASE_URL;
  const email = process.env.PORTAL_E2E_CSRF_EMAIL;
  const password = process.env.PORTAL_E2E_CSRF_PASSWORD;
  const loginAttackEmail = process.env.PORTAL_E2E_CSRF_LOGIN_ATTACK_EMAIL;
  const loginAttackPassword = process.env.PORTAL_E2E_CSRF_LOGIN_ATTACK_PASSWORD;
  const recoveryEmail = process.env.PORTAL_E2E_CSRF_RECOVERY_EMAIL;
  const officeLinkId = process.env.PORTAL_E2E_CSRF_OFFICE_LINK_ID;
  const quoteId = process.env.PORTAL_E2E_CSRF_QUOTE_ID;
  const itemIds = (process.env.PORTAL_E2E_CSRF_ITEM_IDS || '').split(',').filter(Boolean);
  const inviteToken = process.env.PORTAL_E2E_CSRF_INVITE_TOKEN;
  const activationToken = process.env.PORTAL_E2E_CSRF_ACTIVATION_TOKEN;
  const resetToken = process.env.PORTAL_E2E_CSRF_RESET_TOKEN;
  const emailConfirmationToken = process.env.PORTAL_E2E_CSRF_EMAIL_CONFIRM_TOKEN;
  const quoteRevision = Number(process.env.PORTAL_E2E_CSRF_QUOTE_REVISION || '1');
  assert(baseURL && email && password && loginAttackEmail && loginAttackPassword && recoveryEmail && officeLinkId && quoteId && itemIds.length > 0
    && inviteToken && activationToken && resetToken && emailConfirmationToken,
  'Portal CSRF E2E configuration is incomplete.');

  const routes = [
    { path: '/api/portal/consulta', body: { cpf: '52998224725', numeroOs: 'CSRF-TEST', codigoAcesso: 'ABC123' } },
    { path: '/api/portal/login', body: { email: loginAttackEmail, senha: loginAttackPassword } },
    { path: '/api/portal/logout', body: {} },
    { path: '/api/portal/recuperacao', body: { email: recoveryEmail } },
    { path: '/api/portal/recuperacao/redefinir', body: { token: resetToken, novaSenha: 'senha nova csrf teste 2026' } },
    { path: '/api/portal/convites/validar', body: { token: activationToken } },
    { path: '/api/portal/convites/ativar', body: { token: activationToken, nome: 'Cliente CSRF QA', senha: 'senha nova csrf teste 2026', aceite: true } },
    { path: '/api/portal/convites/aceitar', body: { token: inviteToken } },
    { path: `/api/portal/oficinas/${officeLinkId}/selecionar`, body: {} },
    { path: '/api/portal/conta/email', body: { novoEmail: 'csrf-alteracao@example.invalid', senhaAtual: password } },
    { path: '/api/portal/conta/email/confirmar', body: { token: emailConfirmationToken } },
    {
      path: `/api/portal/orcamentos/${quoteId}/decisao`,
      headers: { 'X-Portal-Vinculo': officeLinkId, 'Idempotency-Key': 'csrf-probe-0001' },
      body: { numeroRevisao: quoteRevision, itens: itemIds.map(itemId => ({ itemId, decisao: 'APROVAR' })) },
    },
    { path: '/api/portal/os/1/decision', body: { decisao: 'APROVAR' } },
    { path: `/api/portal/shared-checklist/00000000-0000-4000-8000-000000000000`, body: { resposta: 'APROVADO' } },
  ];

  const browser = await chromium.launch({
    executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || '/usr/bin/chromium',
    args: ['--no-sandbox'],
  });
  try {
    const context = await browser.newContext({ locale: 'pt-BR' });
    const page = await context.newPage();
    await page.goto(`${baseURL}/login`);
    await page.locator('#email').fill(email);
    await page.locator('#password').fill(password);
    const loginResponse = page.waitForResponse(response => new URL(response.url()).pathname === '/api/portal/login');
    await page.getByRole('button', { name: /entrar na minha conta/i }).click();
    assert.equal((await loginResponse).status(), 200, 'A same-origin login control must succeed.');

    const cookies = await context.cookies(baseURL);
    const sessionCookie = cookies.find(cookie => cookie.name === 'nt_portal_session');
    assert(sessionCookie?.value, 'The positive control must issue the Portal session cookie.');
    const cookieHeader = `nt_portal_session=${sessionCookie.value}`;
    assert.equal((await page.request.get(`${baseURL}/api/portal/sessao`)).status(), 200);

    for (const route of routes) {
      const response = await page.request.post(`${baseURL}${route.path}`, {
        data: route.body,
        headers: {
          ...route.headers,
          Origin: 'https://attacker.invalid',
          Cookie: cookieHeader,
        },
      });
      assert.equal(response.status(), 403, `Cross-origin ${route.path} must be rejected.`);
    }

    // Node fetch does not add Origin or Referer; this exercises the cross-site Fetch Metadata fallback.
    for (const route of routes) {
      const response = await fetch(`${baseURL}${route.path}`, {
        method: 'POST',
        headers: {
          ...route.headers,
          'Content-Type': 'application/x-www-form-urlencoded',
          'Sec-Fetch-Site': 'cross-site',
          Cookie: cookieHeader,
        },
        body: new URLSearchParams({ payload: JSON.stringify(route.body) }),
        redirect: 'manual',
      });
      assert.equal(response.status, 403, `Cross-site request without Origin/Referer to ${route.path} must be rejected.`);
    }

    assert.equal((await context.cookies(baseURL)).find(cookie => cookie.name === 'nt_portal_session')?.value,
      sessionCookie.value, 'CSRF-denied logout or confirmation must preserve the active cookie.');
    assert.equal((await page.request.get(`${baseURL}/api/portal/sessao`)).status(), 200,
      'The authenticated session must remain active after every rejected request.');
  } finally {
    await browser.close();
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
