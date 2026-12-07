const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const { chromium, expect, request } = require('@playwright/test');

async function main() {
  const baseURL = process.env.PORTAL_E2E_BASE_URL;
  const backendURL = process.env.PORTAL_E2E_BACKEND_URL;
  const screenshot = process.env.PORTAL_E2E_SCREENSHOT;
  const email = process.env.PORTAL_E2E_EMAIL;
  const password = process.env.PORTAL_E2E_PASSWORD;
  const vinculoId = process.env.PORTAL_E2E_VINCULO_ID;
  const appointmentId = process.env.PORTAL_E2E_APPOINTMENT_ID;
  const cancellationAppointmentId = process.env.PORTAL_E2E_CANCEL_APPOINTMENT_ID;
  const completedAppointmentId = process.env.PORTAL_E2E_COMPLETED_APPOINTMENT_ID;
  const noShowAppointmentId = process.env.PORTAL_E2E_NO_SHOW_APPOINTMENT_ID;
  const internalCredential = process.env.PORTAL_E2E_INTERNAL_CREDENTIAL;
  const tenantId = process.env.PORTAL_E2E_TENANT_ID;
  const preferredDate = process.env.PORTAL_E2E_PREFERRED_DATE;
  const proposedDate = process.env.PORTAL_E2E_PROPOSED_DATE;
  const expiresAt = process.env.PORTAL_E2E_EXPIRES_AT;
  assert(baseURL && backendURL && screenshot && email && password && vinculoId && appointmentId && cancellationAppointmentId &&
    completedAppointmentId && noShowAppointmentId &&
    internalCredential && tenantId && preferredDate && proposedDate && expiresAt,
  'Portal rescheduling Playwright configuration is incomplete.');

  const browser = await chromium.launch({
    executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || '/usr/bin/chromium',
    args: ['--no-sandbox'],
  });
  const officeApi = await request.newContext();
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
    const pageErrors = [];
    page.on('pageerror', (error) => pageErrors.push(error.message));

    await page.goto(`${baseURL}/login?next=%2Fagendamentos`, { waitUntil: 'domcontentloaded' });
    await page.getByLabel('E-mail cadastrado').fill(email);
    await page.locator('#password').fill(password);
    await page.getByRole('button', { name: 'Entrar na minha conta' }).click();
    await page.waitForURL('**/agendamentos', { timeout: 15000 });

    const historyResponse = await page.request.get(`${baseURL}/api/portal/agendamentos/historico`, {
      headers: { 'X-Portal-Vinculo': vinculoId },
    });
    assert.equal(historyResponse.status(), 200);
    const history = await historyResponse.json();
    assert.equal(history.find((item) => item.id === completedAppointmentId)?.status, 'CONCLUIDO');
    assert.equal(history.find((item) => item.id === noShowAppointmentId)?.status, 'NAO_COMPARECEU');
    await expect(page.getByText('Atendimento concluído pela oficina')).toBeVisible();
    await expect(page.getByText('Registrado pela oficina: não compareceu')).toBeVisible();
    await expect(page.locator(`[data-testid="portal-agendamento-historico-${completedAppointmentId}"] button`)).toHaveCount(0);
    await expect(page.locator(`[data-testid="portal-agendamento-historico-${noShowAppointmentId}"] button`)).toHaveCount(0);

    const original = page.locator(`[data-testid="portal-compromisso-${appointmentId}"]`);
    await expect(original).toBeVisible({ timeout: 15000 });
    await original.getByRole('button', { name: 'Solicitar reagendamento' }).click();
    await page.locator(`#reagendamento-data-${appointmentId}`).fill(preferredDate);
    await page.locator(`#reagendamento-hora-${appointmentId}`).fill('11:30');
    await page.locator(`#reagendamento-motivo-${appointmentId}`).fill('Ajuste de agenda validado no Portal');
    await original.getByRole('button', { name: 'Enviar solicitação' }).click();
    await expect(original.getByText(/horário atual continua confirmado/i)).toBeVisible();
    await expect(page.getByText('Aguardando análise da oficina')).toBeVisible();

    const listResponse = await page.request.get(`${baseURL}/api/portal/agendamentos/reagendamentos`, {
      headers: { 'X-Portal-Vinculo': vinculoId },
    });
    assert.equal(listResponse.status(), 200);
    const requests = await listResponse.json();
    const pending = requests.find((item) => item.agendamentoOriginalId === appointmentId);
    assert(pending, 'The client request was not persisted by the Portal BFF.');

    const proposalResponse = await officeApi.post(
      `${backendURL}/v1/agendamentos/reagendamentos-portal/${pending.id}/contraproposta`,
      {
        headers: {
          Authorization: `Bearer ${internalCredential}`,
          'X-Tenant-Id': tenantId,
        },
        data: {
          dataAgendamento: proposedDate,
          horaInicio: '14:00',
          horaFim: '15:00',
          expiraEm: expiresAt,
        },
      },
    );
    assert.equal(proposalResponse.status(), 200, await proposalResponse.text());
    const proposal = await proposalResponse.json();
    assert.equal(proposal.data.estado, 'CONTRAPROPOSTO');
    assert.equal(proposal.data.agendamentoNovoId, null);

    await page.reload({ waitUntil: 'domcontentloaded' });
    const requestCard = page.locator(`[data-testid="portal-reagendamento-${pending.id}"]`);
    await expect(requestCard).toBeVisible({ timeout: 15000 });
    const [year, month, day] = proposedDate.split('-');
    await expect(requestCard.getByText(new RegExp(`Opção da oficina: ${day}/${month}/${year} · 14:00–15:00`))).toBeVisible();
    await expect(original.getByText(/horário atual continua confirmado/i)).toBeVisible();
    await requestCard.getByRole('button', { name: 'Aceitar novo horário' }).click();

    await expect(page.getByText('Opção aceita. O novo horário foi confirmado e o anterior foi liberado.')).toBeVisible();
    await expect(page.getByText('Novo horário confirmado')).toBeVisible();
    await expect(original).toHaveCount(0);
    const currentCommitments = page.locator('[data-testid^="portal-compromisso-"]');
    await expect(currentCommitments).toHaveCount(2);
    const updatedCommitmentsResponse = await page.request.get(`${baseURL}/api/portal/agendamentos/compromissos`, {
      headers: { 'X-Portal-Vinculo': vinculoId },
    });
    assert.equal(updatedCommitmentsResponse.status(), 200);
    const updatedCommitments = await updatedCommitmentsResponse.json();
    const newBooking = updatedCommitments.find((item) =>
      item.dataAgendamento === proposedDate && item.horaInicio.startsWith('14:00'));
    assert(newBooking, 'The new booking was not returned by the Portal BFF.');
    await expect(page.locator(`[data-testid="portal-compromisso-${newBooking.id}"]`)).toBeVisible();
    await expect(page.locator(`[data-testid="portal-compromisso-${newBooking.id}"] time`))
      .toHaveAttribute('datetime', `${proposedDate}T14:00:00`);

    const cancellationCommitment = page.locator(`[data-testid="portal-compromisso-${cancellationAppointmentId}"]`);
    await expect(cancellationCommitment).toBeVisible();
    await cancellationCommitment.getByRole('button', { name: 'Solicitar cancelamento' }).click();
    await page.locator(`#cancelamento-observacao-${cancellationAppointmentId}`).fill('Não poderei comparecer neste horário.');
    await cancellationCommitment.getByRole('button', { name: 'Enviar pedido de cancelamento' }).click();
    await expect(cancellationCommitment.getByText(/pedido de cancelamento enviado/i)).toBeVisible();
    await expect(cancellationCommitment).toBeVisible();
    await expect(page.getByText('Aguardando resposta da oficina')).toBeVisible();

    const cancellationsResponse = await page.request.get(`${baseURL}/api/portal/agendamentos/cancelamentos`, {
      headers: { 'X-Portal-Vinculo': vinculoId },
    });
    assert.equal(cancellationsResponse.status(), 200);
    const cancellations = await cancellationsResponse.json();
    const cancellation = cancellations.find((item) => item.agendamentoId === cancellationAppointmentId);
    assert(cancellation, 'The client cancellation request was not persisted by the Portal BFF.');
    assert.equal(cancellation.status, 'SOLICITADO');

    const decisionResponse = await officeApi.patch(
      `${backendURL}/v1/agendamentos/cancelamentos-portal/${cancellation.id}/confirmar`,
      { headers: { Authorization: `Bearer ${internalCredential}`, 'X-Tenant-Id': tenantId } },
    );
    assert.equal(decisionResponse.status(), 200, await decisionResponse.text());
    const decision = await decisionResponse.json();
    assert.equal(decision.data.status, 'CANCELADO');

    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.locator(`[data-testid="portal-compromisso-${cancellationAppointmentId}"]`)).toHaveCount(0);
    const cancellationCard = page.locator(`[data-testid="portal-cancelamento-${cancellation.id}"]`);
    await expect(cancellationCard).toBeVisible({ timeout: 15000 });
    await expect(cancellationCard.getByText('Cancelamento confirmado pela oficina')).toBeVisible();
    await expect(page.locator('[data-testid^="portal-compromisso-"]')).toHaveCount(1);
    assert.deepEqual(pageErrors, [], 'The Portal page raised browser errors.');

    await fs.mkdir(require('node:path').dirname(screenshot), { recursive: true });
    await page.screenshot({ path: screenshot, fullPage: true });
    console.log('Portal agenda UI: internal completion/no-show statuses, rescheduling and cancellation passed.');
  } finally {
    await officeApi.dispose();
    await browser.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
