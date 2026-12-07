const assert = require('node:assert/strict');
const { chromium } = require('playwright');

const required = [
  'PORTAL_AGENDA_OFFICE_BASE_URL',
  'PORTAL_AGENDA_OFFICE_EMAIL',
  'PORTAL_AGENDA_OFFICE_PASSWORD',
  'PORTAL_AGENDA_OFFICE_CONFIRM_ID',
  'PORTAL_AGENDA_OFFICE_REFUSE_ID',
  'PORTAL_AGENDA_OFFICE_COUNTERPROPOSE_ID',
  'PORTAL_AGENDA_OFFICE_COUNTERPROPOSE_DATE',
  'PORTAL_AGENDA_OFFICE_COUNTERPROPOSE_EXPIRA_EM',
  'PORTAL_AGENDA_OFFICE_SCREENSHOT',
];
for (const name of required) {
  if (!process.env[name]) throw new Error(`Variável obrigatória ausente: ${name}`);
}

const origin = process.env.PORTAL_AGENDA_OFFICE_BASE_URL;
const confirmationId = process.env.PORTAL_AGENDA_OFFICE_CONFIRM_ID;
const refusalId = process.env.PORTAL_AGENDA_OFFICE_REFUSE_ID;
const counterproposalId = process.env.PORTAL_AGENDA_OFFICE_COUNTERPROPOSE_ID;
const counterproposalDate = process.env.PORTAL_AGENDA_OFFICE_COUNTERPROPOSE_DATE;
const counterproposalExpiry = process.env.PORTAL_AGENDA_OFFICE_COUNTERPROPOSE_EXPIRA_EM;

(async () => {
  const launchOptions = { headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu',
      '--disable-background-networking', '--renderer-process-limit=2'] };
  if (process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH) {
    launchOptions.executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH;
  }
  const browser = await chromium.launch(launchOptions);
  try {
    const page = await browser.newPage({ viewport: { width: 1024, height: 700 }, deviceScaleFactor: 1 });
    page.setDefaultTimeout(15000);
    const pageErrors = [];
    page.on('pageerror', error => pageErrors.push(error.message));

    await page.goto(`${origin}/auth/login`, { waitUntil: 'domcontentloaded' });
    await page.getByLabel(/Usuário/).fill(process.env.PORTAL_AGENDA_OFFICE_EMAIL);
    await page.locator('#password').fill(process.env.PORTAL_AGENDA_OFFICE_PASSWORD);
    const loginResponsePromise = page.waitForResponse(response =>
      response.request().method() === 'POST' && new URL(response.url()).pathname.endsWith('/api/auth/login'));
    await page.getByRole('button', { name: /Acessar/ }).click();
    const loginResponse = await loginResponsePromise;
    const loginBody = await loginResponse.text();
    assert.equal(loginResponse.status(), 200,
      `a autenticação real da oficina deve responder 200 (${loginResponse.url()}): ${loginBody}`);
    await page.waitForURL(url => !url.pathname.includes('/auth/login'), { timeout: 30000 });

    await page.goto(`${origin}/cliente/agendamento`, { waitUntil: 'domcontentloaded' });
    await page.getByRole('heading', { name: 'Pedidos do Portal do Cliente' }).waitFor();

    const confirmationCard = page.locator(`[data-testid="pedido-portal-${confirmationId}"]`);
    await confirmationCard.waitFor();
    assert.match(await confirmationCard.innerText(), /AGD05|Revisão de suspensão|Revisão integrada/i);
    await confirmationCard.getByRole('button', { name: 'Confirmar horário' }).click();
    const confirmationDialog = page.getByRole('dialog').filter({ hasText: 'Confirmar pedido do Portal' });
    await confirmationDialog.waitFor();
    await page.locator('#portal-confirm-start').fill('09:00');
    await page.locator('#portal-confirm-end').fill('10:00');
    const confirmationForm = confirmationDialog.locator('form.portal-confirm-form');
    const formState = await confirmationForm.evaluate(form => ({
      valid: form.checkValidity(),
      invalidFields: [...form.querySelectorAll('input')]
        .filter(input => !input.checkValidity())
        .map(input => ({ id: input.id, value: input.value, validationMessage: input.validationMessage })),
    }));
    assert.equal(formState.valid, true, `o formulário de confirmação deve estar válido: ${JSON.stringify(formState)}`);
    const confirmResponsePromise = page.waitForResponse(response =>
      response.request().method() === 'POST' && new URL(response.url()).pathname.endsWith(`/solicitacoes-portal/${confirmationId}/confirmar`));
    await confirmationForm.locator('button[type="submit"]').click();
    const confirmResponse = await confirmResponsePromise;
    assert.equal(confirmResponse.status(), 200, 'a confirmação deve gravar o agendamento da oficina');
    await assert.doesNotReject(() => confirmationCard.getByText(/Horário reservado:/).waitFor());
    await assert.doesNotReject(() => confirmationCard.getByText(/09:00–10:00/).waitFor());

    const refusalCard = page.locator(`[data-testid="pedido-portal-${refusalId}"]`);
    await refusalCard.waitFor();
    await refusalCard.getByRole('button', { name: 'Recusar pedido' }).click();
    const refusalDialog = page.locator('.nt-confirmacao-global');
    const refuseResponsePromise = page.waitForResponse(response =>
      response.request().method() === 'PATCH' && new URL(response.url()).pathname.endsWith(`/solicitacoes-portal/${refusalId}/recusar`));
    await refusalDialog.getByRole('button', { name: 'Recusar pedido', exact: true }).click();
    const refuseResponse = await refuseResponsePromise;
    assert.equal(refuseResponse.status(), 200, 'a recusa confirmada deve ser persistida');
    await refusalCard.getByText('Recusado pela oficina').waitFor();

    const counterproposalCard = page.locator(`[data-testid="pedido-portal-${counterproposalId}"]`);
    await counterproposalCard.waitFor();
    await counterproposalCard.getByRole('button', { name: 'Propor outro horário' }).click();
    const counterproposalDialog = page.getByRole('dialog').filter({ hasText: 'Propor outro horário' });
    await counterproposalDialog.waitFor();
    await page.locator('#portal-counter-date').fill(counterproposalDate);
    await page.locator('#portal-counter-start').fill('14:00');
    await page.locator('#portal-counter-end').fill('15:00');
    await page.locator('#portal-counter-expira').fill(counterproposalExpiry);
    const counterproposalResponsePromise = page.waitForResponse(response =>
      response.request().method() === 'POST' && new URL(response.url()).pathname.endsWith(`/solicitacoes-portal/${counterproposalId}/contraproposta`));
    await page.getByRole('button', { name: 'Enviar opção ao cliente' }).click();
    const counterproposalResponse = await counterproposalResponsePromise;
    assert.equal(counterproposalResponse.status(), 200, 'a contraproposta precisa ser persistida sem reserva');
    const counterproposal = await counterproposalResponse.json();
    assert.equal(counterproposal.data.status, 'CONTRAPROPOSTO');
    assert.equal(counterproposal.data.dataContraproposta, counterproposalDate);
    assert.ok(Date.parse(counterproposal.data.expiraEm) > Date.now(), 'o prazo de aceite deve ser futuro');
    assert.equal(counterproposal.data.agendamentoId, null);
    await counterproposalCard.getByText(/Aguardando aceite do cliente/).waitFor();
    await counterproposalCard.getByText(new RegExp(counterproposalDate.split('-').reverse().join('/'))).waitFor();
    await counterproposalCard.getByText(/Disponível até/).waitFor();

    assert.deepEqual(pageErrors, [], 'a interface não deve lançar erros de execução');
    await page.locator('.p-toast-message').first().waitFor({ state: 'hidden', timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(6500);
    await counterproposalCard.scrollIntoViewIfNeeded();
    await page.screenshot({ path: process.env.PORTAL_AGENDA_OFFICE_SCREENSHOT, fullPage: false,
      animations: 'disabled' });
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error.stack || error.message || String(error));
  process.exitCode = 1;
});
