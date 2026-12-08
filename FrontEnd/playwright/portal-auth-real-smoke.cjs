const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium, expect, request } = require('@playwright/test');

async function main() {
  const baseURL = process.env.PORTAL_E2E_BASE_URL;
  const email = process.env.PORTAL_E2E_EMAIL;
  const password = process.env.PORTAL_E2E_PASSWORD;
  const screenshot = process.env.PORTAL_E2E_SCREENSHOT;
  const mobileScreenshot = process.env.PORTAL_E2E_MOBILE_SCREENSHOT;
  const zoomScreenshot = process.env.PORTAL_E2E_ZOOM_SCREENSHOT;
  const quoteId = process.env.PORTAL_E2E_ORCAMENTO_ID;
  const quoteNumber = process.env.PORTAL_E2E_ORCAMENTO_NUMERO;
  const quoteItemIds = process.env.PORTAL_E2E_QUOTE_ITEM_IDS?.split(',').filter(Boolean) || [];
  const partialQuoteId = process.env.PORTAL_E2E_PARTIAL_ORCAMENTO_ID;
  const partialQuoteItemIds = process.env.PORTAL_E2E_PARTIAL_QUOTE_ITEM_IDS?.split(',').filter(Boolean) || [];
  const partialQuoteScreenshot = process.env.PORTAL_E2E_PARTIAL_QUOTE_SCREENSHOT;
  const conflictQuoteScreenshot = process.env.PORTAL_E2E_CONFLICT_QUOTE_SCREENSHOT;
  const quoteScreenshot = process.env.PORTAL_E2E_QUOTE_SCREENSHOT;
  const privateQuoteFieldsScreenshot = process.env.PORTAL_E2E_PRIVATE_FIELDS_SCREENSHOT;
  const privateQuoteObservation = process.env.PORTAL_E2E_PRIVATE_OBSERVATION;
  const privateQuoteCost = process.env.PORTAL_E2E_PRIVATE_COST;
  const reviewQuoteId = process.env.PORTAL_E2E_REVIEW_ORCAMENTO_ID;
  const reviewQuoteScreenshot = process.env.PORTAL_E2E_REVIEW_QUOTE_SCREENSHOT;
  const receiptScreenshot = process.env.PORTAL_E2E_RECEIPT_SCREENSHOT;
  const receiptPdf = process.env.PORTAL_E2E_RECEIPT_PDF;
  const documentsScreenshot = process.env.PORTAL_E2E_DOCS_SCREENSHOT;
  const documentsPdf = process.env.PORTAL_E2E_DOCS_PDF;
  const documentsVersionPdf = process.env.PORTAL_E2E_DOCS_VERSION_PDF;
  const legacyVersionId = process.env.PORTAL_E2E_LEGACY_VERSION_ID;
  const thirdPartyVersionId = process.env.PORTAL_E2E_THIRD_PARTY_VERSION_ID;
  const inviteToken = process.env.PORTAL_E2E_INVITE_TOKEN;
  const inviteEmail = process.env.PORTAL_E2E_INVITE_EMAIL;
  const inviteScreenshot = process.env.PORTAL_E2E_INVITE_SCREENSHOT;
  const wrongEmail = process.env.PORTAL_E2E_WRONG_EMAIL;
  const wrongPassword = process.env.PORTAL_E2E_WRONG_PASSWORD;
  const backendURL = process.env.PORTAL_E2E_BACKEND_URL;
  const portalCredential = process.env.PORTAL_E2E_PORTAL_CREDENTIAL;
  const internalCredential = process.env.PORTAL_E2E_INTERNAL_CREDENTIAL;
  const internalTenantId = process.env.PORTAL_E2E_INTERNAL_TENANT_ID;
  const internalClientId = process.env.PORTAL_E2E_INTERNAL_CLIENT_ID;
  const noInviteEmail = process.env.PORTAL_E2E_NO_INVITE_EMAIL;
  const noInvitePassword = process.env.PORTAL_E2E_NO_INVITE_PASSWORD;
  const noInviteScreenshot = process.env.PORTAL_E2E_NO_INVITE_SCREENSHOT;
  const concurrentInviteTokenA = process.env.PORTAL_E2E_CONCURRENT_INVITE_TOKEN_A;
  const concurrentInviteTokenB = process.env.PORTAL_E2E_CONCURRENT_INVITE_TOKEN_B;
  const concurrentInviteEmail = process.env.PORTAL_E2E_CONCURRENT_INVITE_EMAIL;
  const concurrentInviteScreenshotA = process.env.PORTAL_E2E_CONCURRENT_INVITE_SCREENSHOT_A;
  const concurrentInviteScreenshotB = process.env.PORTAL_E2E_CONCURRENT_INVITE_SCREENSHOT_B;
  const recoveryEmail = process.env.PORTAL_E2E_RECOVERY_EMAIL;
  const recoveryUnknownEmail = process.env.PORTAL_E2E_RECOVERY_UNKNOWN_EMAIL;
  const recoveryOldCredential = process.env.PORTAL_E2E_RECOVERY_OLD_CREDENTIAL;
  const resetValidToken = process.env.PORTAL_E2E_RESET_VALID_TOKEN;
  const resetExpiredToken = process.env.PORTAL_E2E_RESET_EXPIRED_TOKEN;
  const resetPassword = process.env.PORTAL_E2E_RESET_PASSWORD;
  const resetExpiredScreenshot = process.env.PORTAL_E2E_RESET_EXPIRED_SCREENSHOT;
  const resetSuccessScreenshot = process.env.PORTAL_E2E_RESET_SUCCESS_SCREENSHOT;
  const resetReplayScreenshot = process.env.PORTAL_E2E_RESET_REPLAY_SCREENSHOT;
  const recoveryScreenshot = process.env.PORTAL_E2E_RECOVERY_SCREENSHOT;
  const changeEmail = process.env.PORTAL_E2E_CHANGE_EMAIL;
  const changePassword = process.env.PORTAL_E2E_CHANGE_PASSWORD;
  const changeEmailTarget = process.env.PORTAL_E2E_CHANGE_EMAIL_TARGET;
  const changeEmailScreenshot = process.env.PORTAL_E2E_CHANGE_EMAIL_SCREENSHOT;
  const confirmationEmailToken = process.env.PORTAL_E2E_CONFIRM_EMAIL_TOKEN;
  const confirmationEmailOldCredential = process.env.PORTAL_E2E_CONFIRM_EMAIL_OLD_CREDENTIAL;
  const confirmationEmailScreenshot = process.env.PORTAL_E2E_CONFIRM_EMAIL_SCREENSHOT;
  const officeSwitchVinculoA = process.env.PORTAL_E2E_OFFICE_SWITCH_VINCULO_A;
  const officeSwitchVinculoB = process.env.PORTAL_E2E_OFFICE_SWITCH_VINCULO_B;
  const officeSwitchVehicleBId = process.env.PORTAL_E2E_OFFICE_SWITCH_VEHICLE_B_ID;
  const officeSwitchServiceB = process.env.PORTAL_E2E_OFFICE_SWITCH_SERVICE_B;
  const officeSwitchServiceOrderBNumber = process.env.PORTAL_E2E_OFFICE_SWITCH_SERVICE_ORDER_B;
  const officeSwitchQuoteBId = process.env.PORTAL_E2E_OFFICE_SWITCH_QUOTE_B_ID;
  const officeSwitchQuoteBNumber = process.env.PORTAL_E2E_OFFICE_SWITCH_QUOTE_B_NUMBER;
  const officeSwitchPlateA = process.env.PORTAL_E2E_OFFICE_SWITCH_PLATE_A;
  const officeSwitchPlateB = process.env.PORTAL_E2E_OFFICE_SWITCH_PLATE_B;
  const officeSwitchPlateB2 = process.env.PORTAL_E2E_OFFICE_SWITCH_PLATE_B2;
  const officeSwitchClearedScreenshot = process.env.PORTAL_E2E_OFFICE_SWITCH_CLEARED_SCREENSHOT;
  const officeSwitchResultScreenshot = process.env.PORTAL_E2E_OFFICE_SWITCH_RESULT_SCREENSHOT;
  const officeTabsScreenshotA = process.env.PORTAL_E2E_OFFICE_TABS_SCREENSHOT_A;
  const officeTabsScreenshotB = process.env.PORTAL_E2E_OFFICE_TABS_SCREENSHOT_B;
  const officeAbEvidenceDirectory = process.env.PORTAL_E2E_OFFICE_AB_EVIDENCE_DIR;
  const unmeasuredKmPlate = process.env.PORTAL_E2E_KM_UNMEASURED_PLATE;
  const measuredZeroKmPlate = process.env.PORTAL_E2E_KM_MEASURED_ZERO_PLATE;
  const mileageScreenshot = process.env.PORTAL_E2E_KM_SCREENSHOT;
  const internalPrivacyCpf = process.env.PORTAL_E2E_INTERNAL_PRIVACY_CPF;
  const internalPrivacyClientObservation = process.env.PORTAL_E2E_INTERNAL_PRIVACY_CLIENT_OBSERVATION;
  const internalPrivacyVehicleObservation = process.env.PORTAL_E2E_INTERNAL_PRIVACY_VEHICLE_OBSERVATION;
  const internalPrivacyCommissionedName = process.env.PORTAL_E2E_INTERNAL_PRIVACY_COMMISSIONED_NAME;
  const internalPrivacyScreenshot = process.env.PORTAL_E2E_INTERNAL_PRIVACY_SCREENSHOT;
  const previousOwnerName = process.env.PORTAL_E2E_PREVIOUS_OWNER_NAME;
  const previousOwnerEmail = process.env.PORTAL_E2E_PREVIOUS_OWNER_EMAIL;
  const previousOwnerScreenshot = process.env.PORTAL_E2E_PREVIOUS_OWNER_SCREENSHOT;
  const patioVehicleId = process.env.PORTAL_E2E_PATIO_VEICULO_ID;
  const appointmentRequestVehicleId = process.env.PORTAL_E2E_AGD_VEICULO_ID;
  const appointmentRequestDate = process.env.PORTAL_E2E_AGD_DATA_PREFERIDA;
  const appointmentRequestService = process.env.PORTAL_E2E_AGD_SERVICO;
  const appointmentRequestScreenshot = process.env.PORTAL_E2E_AGD_SCREENSHOT;
  const appointmentCounterproposalId = process.env.PORTAL_E2E_AGD_CONTRAPROPOSTA_ID;
  const appointmentCounterproposalDate = process.env.PORTAL_E2E_AGD_CONTRAPROPOSTA_DATA;
  const appointmentCounterproposalStart = process.env.PORTAL_E2E_AGD_CONTRAPROPOSTA_INICIO;
  const appointmentCounterproposalEnd = process.env.PORTAL_E2E_AGD_CONTRAPROPOSTA_FIM;
  const appointmentCounterproposalExpiry = process.env.PORTAL_E2E_AGD_CONTRAPROPOSTA_EXPIRA_EM;
  const appointmentCounterproposalScreenshot = process.env.PORTAL_E2E_AGD_CONTRAPROPOSTA_SCREENSHOT;
  const appointmentCounterproposalAcceptedScreenshot = process.env.PORTAL_E2E_AGD_CONTRAPROPOSTA_ACEITA_SCREENSHOT;
  const patioReceptionScreenshot = process.env.PORTAL_E2E_PATIO_RECEPCAO_SCREENSHOT;
  const patioDeliveryScreenshot = process.env.PORTAL_E2E_PATIO_ENTREGA_SCREENSHOT;
  const patioMobileDeliveryScreenshot = process.env.PORTAL_E2E_PATIO_MOBILE_ENTREGA_SCREENSHOT;
  const patioPrivateObservation = process.env.PORTAL_E2E_PATIO_PRIVATE_OBSERVATION;
  const patioPrivateMediaId = process.env.PORTAL_E2E_PATIO_PRIVATE_MEDIA_ID;
  const patioPrivateMediaName = process.env.PORTAL_E2E_PATIO_PRIVATE_MEDIA_NAME;
  const patioPrivateMediaScreenshot = process.env.PORTAL_E2E_PATIO_PRIVATE_MEDIA_SCREENSHOT;
  const patioPublishedMediaId = process.env.PORTAL_E2E_PATIO_PUBLISHED_MEDIA_ID;
  const patioPublishedMediaName = process.env.PORTAL_E2E_PATIO_PUBLISHED_MEDIA_NAME;
  const patioPublishedMediaScreenshot = process.env.PORTAL_E2E_PATIO_PUBLISHED_MEDIA_SCREENSHOT;
  const patioAdminCredential = process.env.PORTAL_E2E_PATIO_ADMIN_CREDENTIAL;
  const patioTenantId = process.env.PORTAL_E2E_PATIO_TENANT_ID;
  const patioClientId = process.env.PORTAL_E2E_PATIO_CLIENT_ID;
  const serviceDiagnosis = process.env.PORTAL_E2E_SERVICE_DIAGNOSIS;
  const servicePrivate = process.env.PORTAL_E2E_SERVICE_PRIVATE;
  const serviceApprovalStatus = process.env.PORTAL_E2E_SERVICE_APPROVAL_STATUS;
  const servicePartsStatus = process.env.PORTAL_E2E_SERVICE_PARTS_STATUS;
  const serviceExecutionStatus = process.env.PORTAL_E2E_SERVICE_EXECUTION_STATUS;
  const serviceExecutionStarted = process.env.PORTAL_E2E_SERVICE_EXECUTION_STARTED;
  const serviceReadyStatus = process.env.PORTAL_E2E_SERVICE_READY_STATUS;
  const serviceReadyAt = process.env.PORTAL_E2E_SERVICE_READY_AT;
  const serviceForecast = process.env.PORTAL_E2E_SERVICE_FORECAST;
  const serviceForecastMissing = process.env.PORTAL_E2E_SERVICE_FORECAST_MISSING;
  const serviceUnmappedOrder = process.env.PORTAL_E2E_SERVICE_UNMAPPED_ORDER;
  const serviceUnmappedStatus = process.env.PORTAL_E2E_SERVICE_UNMAPPED_STATUS;
  const serviceStatusScreenshot = process.env.PORTAL_E2E_SERVICE_STATUS_SCREENSHOT;
  assert(baseURL && email && password && screenshot && mobileScreenshot && zoomScreenshot && quoteId && quoteNumber && quoteItemIds.length === 2 && partialQuoteId && partialQuoteItemIds.length === 2 && partialQuoteScreenshot && conflictQuoteScreenshot && quoteScreenshot && privateQuoteFieldsScreenshot && privateQuoteObservation && privateQuoteCost && reviewQuoteId && reviewQuoteScreenshot && receiptScreenshot && receiptPdf && documentsScreenshot && documentsPdf &&
      inviteToken && inviteEmail && inviteScreenshot && wrongEmail && wrongPassword && backendURL && portalCredential &&
      documentsVersionPdf && legacyVersionId && thirdPartyVersionId && internalCredential && internalTenantId && internalClientId && noInviteEmail && noInvitePassword && noInviteScreenshot &&
      concurrentInviteTokenA && concurrentInviteTokenB && concurrentInviteEmail && concurrentInviteScreenshotA && concurrentInviteScreenshotB &&
      recoveryEmail && recoveryUnknownEmail && recoveryOldCredential && resetValidToken && resetExpiredToken && resetPassword &&
      resetExpiredScreenshot && resetSuccessScreenshot && resetReplayScreenshot && recoveryScreenshot &&
      changeEmail && changePassword && changeEmailTarget && changeEmailScreenshot && confirmationEmailToken &&
      confirmationEmailOldCredential && confirmationEmailScreenshot && officeSwitchVinculoA && officeSwitchVinculoB &&
      officeSwitchPlateA && officeSwitchPlateB && officeSwitchPlateB2 && officeSwitchVehicleBId && officeSwitchServiceB &&
      officeSwitchServiceOrderBNumber && officeSwitchQuoteBId && officeSwitchQuoteBNumber && officeSwitchClearedScreenshot &&
      officeSwitchResultScreenshot && officeAbEvidenceDirectory &&
      officeTabsScreenshotA && officeTabsScreenshotB && unmeasuredKmPlate && measuredZeroKmPlate && mileageScreenshot &&
      internalPrivacyCpf && internalPrivacyClientObservation && internalPrivacyVehicleObservation &&
      internalPrivacyCommissionedName && internalPrivacyScreenshot &&
      previousOwnerName && previousOwnerEmail && previousOwnerScreenshot &&
      patioVehicleId && appointmentRequestVehicleId && appointmentRequestDate && appointmentRequestService && appointmentRequestScreenshot &&
      patioReceptionScreenshot && patioDeliveryScreenshot && patioMobileDeliveryScreenshot && patioPrivateObservation && patioPrivateMediaId && patioPrivateMediaName &&
      patioPrivateMediaScreenshot && patioPublishedMediaId && patioPublishedMediaName && patioPublishedMediaScreenshot &&
      patioAdminCredential && patioTenantId && patioClientId &&
      serviceDiagnosis && servicePrivate &&
      serviceApprovalStatus && servicePartsStatus && serviceExecutionStatus && serviceExecutionStarted &&
      serviceReadyStatus && serviceReadyAt && serviceForecast && serviceForecastMissing &&
      serviceUnmappedOrder && serviceUnmappedStatus && serviceStatusScreenshot,
    'Portal E2E configuration is incomplete.');

  const browser = await chromium.launch({
    executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || '/usr/bin/chromium',
    args: ['--no-sandbox'],
  });
  try {
    const anonymousRequest = await request.newContext();
    try {
      const deniedDecision = await anonymousRequest.post(`${baseURL}/api/portal/orcamentos/${quoteId}/decisao`, {
        headers: { 'X-Portal-Vinculo': officeSwitchVinculoA, 'Idempotency-Key': 'portal-anonymous-smoke-01' },
        data: {
          numeroRevisao: 1,
          itens: quoteItemIds.map(itemId => ({ itemId, decisao: 'APROVAR' })),
        },
      });
      assert.equal(deniedDecision.status(), 401, 'The BFF must reject an unauthenticated quote decision.');
      assert.match(deniedDecision.headers()['content-type'] || '', /application\/json/i,
        'An unauthenticated decision must return a JSON error.');
      assert.equal((await deniedDecision.text()).includes(String(quoteId)), false,
        'The unauthenticated error must not disclose the quote identifier.');
    } finally {
      await anonymousRequest.dispose();
    }
    const context = await browser.newContext({ locale: 'pt-BR' });
    const page = await context.newPage();
    await page.goto(`${baseURL}/veiculos`);
    await page.waitForURL((url) => url.pathname === '/login');
    assert.equal(new URL(page.url()).searchParams.get('next'), '/veiculos', 'The protected deep link must survive the login redirect.');
    const crossSiteLogin = await page.request.post(`${baseURL}/api/portal/login`, {
      headers: { Origin: 'https://attacker.invalid', 'Content-Type': 'application/json' },
      data: { email, senha: password },
    });
    assert.equal(crossSiteLogin.status(), 403, 'The BFF must reject a cross-origin login attempt.');
    await page.locator('#email').fill(email);
    await page.locator('#password').fill(`${password}-invalid`);
    await page.getByRole('button', { name: /entrar na minha conta/i }).click();
    const rejectedLogin = page.locator('.alert-error[role="alert"]');
    await expect(rejectedLogin).toBeVisible();
    await expect(rejectedLogin).toContainText(/inválid|não foi possível/i);
    assert.equal(new URL(page.url()).pathname, '/login', 'Invalid credentials must not leave the login screen.');
    assert.equal((await context.cookies()).some((cookie) => cookie.name === 'nt_portal_session'), false,
      'Invalid credentials must not create a Portal session cookie.');
    await page.locator('#email').focus();
    await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(() => document.activeElement?.id), 'password', 'Keyboard order must move from e-mail to password.');
    assert.equal(await page.evaluate(() => document.activeElement?.matches(':focus-visible')), true,
      'The password field must show a visible keyboard focus indicator.');
    await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(() => document.activeElement?.classList.contains('password-toggle')), true,
      'Keyboard order must expose the password visibility control.');
    await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(() => document.activeElement?.matches('button[type="submit"]')), true,
      'Keyboard order must reach the login submit button.');
    assert.equal(await page.evaluate(() => document.activeElement?.matches(':focus-visible')), true,
      'The login submit button must show a visible keyboard focus indicator.');
    await page.locator('#password').fill(password);
    let loginStatus = 'no-response';
    let loginFailure = 'none';
    let originState = 'unknown';
    page.on('response', (response) => {
      if (new URL(response.url()).pathname === '/api/portal/login') loginStatus = String(response.status());
    });
    page.on('request', (request) => {
      if (new URL(request.url()).pathname === '/api/portal/login') {
        const headers = request.headers();
        originState = `${headers.origin || 'missing-origin'}/${headers.referer || 'missing-referer'}/${headers['sec-fetch-site'] || 'missing-fetch-site'}/${headers['content-type'] || 'missing-content-type'}`;
      }
    });
    page.on('requestfailed', (request) => {
      if (new URL(request.url()).pathname === '/api/portal/login') loginFailure = request.failure()?.errorText || 'request-failed';
    });
    await page.getByRole('button', { name: /entrar na minha conta/i }).click();
    const redirected = page.waitForURL('**/veiculos', { timeout: 30_000 }).then(() => true);
    const rejected = page.locator('.alert-error').waitFor({ state: 'visible', timeout: 30_000 })
      .then(async () => {
        await page.screenshot({ path: `${screenshot}.login-failure.png`, fullPage: true });
        throw new Error(`Portal login rejected (${loginStatus}; ${loginFailure}; ${originState}; ${page.url()}): ${(await page.locator('.alert-error').innerText()).slice(0, 200)}`);
      });
    if (!(await Promise.race([redirected, rejected]))) throw new Error('Portal login did not redirect.');
    await page.waitForURL('**/veiculos', { timeout: 10_000 });

    const sessionCookie = (await context.cookies()).find((cookie) => cookie.name === 'nt_portal_session');
    assert(sessionCookie, 'The Portal session cookie was not issued.');
    assert.equal(sessionCookie.httpOnly, true, 'The Portal credential cookie must be HttpOnly.');
    assert.equal(sessionCookie.sameSite, 'Lax', 'The Portal credential cookie must use SameSite=Lax.');
    assert.equal(sessionCookie.secure, true, 'The production Portal credential cookie must be Secure.');

    const sessionResponse = await page.request.get(`${baseURL}/api/portal/sessao`);
    assert.equal(sessionResponse.status(), 200, 'The BFF did not return the authenticated session.');
    assert.match(sessionResponse.headers()['cache-control'] || '', /no-store/);
    const session = await sessionResponse.json();
    assert.equal(session.conta.email, email, 'The authenticated account does not match the invited account.');
    assert.equal(Object.hasOwn(session, 'credencial'), false, 'The browser response must not expose the opaque credential.');

    await page.goto(`${baseURL}/agendamentos`);
    await expect(page.getByRole('heading', { name: 'Agendamentos', exact: true })).toBeVisible();
    await expect(page.getByText('Este pedido não reserva automaticamente um horário.')).toBeVisible();
    await page.locator('#agendamento-veiculo').selectOption(appointmentRequestVehicleId);
    await page.locator('#agendamento-servico').fill(appointmentRequestService);
    await page.locator('#agendamento-data').fill(appointmentRequestDate);
    await page.locator('#agendamento-periodo').selectOption('MANHA');
    await page.locator('#agendamento-observacoes').fill('Confirmar ruído na partida');
    const [appointmentResponse] = await Promise.all([
      page.waitForResponse((response) => new URL(response.url()).pathname === '/api/portal/agendamentos' &&
        response.request().method() === 'POST'),
      page.getByRole('button', { name: 'Enviar pedido' }).click(),
    ]);
    assert.equal(appointmentResponse.status(), 201, 'The authenticated Portal BFF must accept the appointment request.');
    const appointmentRequest = await appointmentResponse.json();
    assert.match(appointmentRequest.id || '', /^[1-9]\d{0,18}$/);
    assert.equal(appointmentRequest.veiculoId, appointmentRequestVehicleId);
    assert.equal(appointmentRequest.dataPreferida, appointmentRequestDate);
    assert.equal(appointmentRequest.periodoPreferido, 'MANHA');
    assert.equal(appointmentRequest.servicoDesejado, appointmentRequestService);
    assert.equal(appointmentRequest.status, 'AGUARDANDO');
    assert.equal(appointmentRequest.repetida, false);
    const idempotencyKey = appointmentResponse.request().headers()['idempotency-key'];
    assert.match(idempotencyKey || '', /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i);
    await expect(page.getByRole('status')).toContainText('ainda não reserva um horário');
    await expect(page.getByText(appointmentRequestService, { exact: true })).toBeVisible();
    const appointmentListResponse = await page.request.get(`${baseURL}/api/portal/agendamentos`, {
      headers: { 'X-Portal-Vinculo': officeSwitchVinculoA },
    });
    assert.equal(appointmentListResponse.status(), 200);
    const appointmentList = await appointmentListResponse.json();
    assert(appointmentList.some((item) => item.id === appointmentRequest.id),
      'The request must remain visible in the authenticated Portal list.');
    const replayResponse = await page.request.post(`${baseURL}/api/portal/agendamentos`, {
      headers: { 'X-Portal-Vinculo': officeSwitchVinculoA, 'Idempotency-Key': idempotencyKey },
      data: { veiculoId: appointmentRequestVehicleId, servicoDesejado: appointmentRequestService,
        dataPreferida: appointmentRequestDate, periodoPreferido: 'MANHA', observacoes: 'Confirmar ruído na partida' },
    });
    assert.equal(replayResponse.status(), 200);
    const replayedAppointment = await replayResponse.json();
    assert.equal(replayedAppointment.id, appointmentRequest.id);
    assert.equal(replayedAppointment.repetida, true);
    const conflictingReplay = await page.request.post(`${baseURL}/api/portal/agendamentos`, {
      headers: { 'X-Portal-Vinculo': officeSwitchVinculoA, 'Idempotency-Key': idempotencyKey },
      data: { veiculoId: appointmentRequestVehicleId, servicoDesejado: `${appointmentRequestService} diferente`,
        dataPreferida: appointmentRequestDate, periodoPreferido: 'MANHA', observacoes: 'Confirmar ruído na partida' },
    });
    assert.equal(conflictingReplay.status(), 409);
    await page.screenshot({ path: appointmentRequestScreenshot, fullPage: true });

    if (appointmentCounterproposalId && appointmentCounterproposalDate && appointmentCounterproposalStart &&
        appointmentCounterproposalEnd && appointmentCounterproposalExpiry && appointmentCounterproposalScreenshot && appointmentCounterproposalAcceptedScreenshot) {
      const counterproposalCard = page.getByTestId(`portal-agendamento-${appointmentCounterproposalId}`);
      await expect(counterproposalCard).toContainText('Aguardando sua resposta');
      await expect(counterproposalCard).toContainText('Disponível até');
      await expect(counterproposalCard).toContainText(appointmentCounterproposalDate.split('-').reverse().join('/'));
      await expect(counterproposalCard).toContainText(appointmentCounterproposalStart.slice(0, 5));
      await expect(counterproposalCard).toContainText(appointmentCounterproposalEnd.slice(0, 5));
      await page.screenshot({ path: appointmentCounterproposalScreenshot, fullPage: true });
      const [acceptanceResponse] = await Promise.all([
        page.waitForResponse((response) => new URL(response.url()).pathname ===
          `/api/portal/agendamentos/${appointmentCounterproposalId}/aceitar-contraproposta` &&
          response.request().method() === 'POST'),
        counterproposalCard.getByRole('button', { name: 'Aceitar horário proposto' }).click(),
      ]);
      assert.equal(acceptanceResponse.status(), 200, 'The authenticated customer must accept the current office proposal.');
      const acceptedCounterproposal = await acceptanceResponse.json();
      assert.equal(acceptedCounterproposal.id, appointmentCounterproposalId);
      assert.equal(acceptedCounterproposal.status, 'AGENDADO');
      assert.equal(acceptedCounterproposal.dataAgendamento, appointmentCounterproposalDate);
      assert.equal(acceptedCounterproposal.horaInicio, appointmentCounterproposalStart);
      assert.equal(acceptedCounterproposal.horaFim, appointmentCounterproposalEnd);
      assert.ok(Date.parse(acceptedCounterproposal.expiraEm) > Date.now());
      await expect(counterproposalCard).toContainText('Agendamento realizado');
      await expect(page.getByText('Contraproposta aceita. O horário foi confirmado na agenda da oficina.')).toBeVisible();
      await page.screenshot({ path: appointmentCounterproposalAcceptedScreenshot, fullPage: true });
    }

    await page.goto(`${baseURL}/servicos`);
    await expect(page.getByRole('heading', { name: 'Meus serviços' })).toBeVisible();
    await expect(page.getByText('Acompanhe as etapas dos serviços e os diagnósticos que a oficina compartilhou com você.')).toBeVisible();
    await expect(page.getByText(serviceDiagnosis, { exact: false })).toBeVisible();
    await expect(page.getByText(serviceApprovalStatus, { exact: false })).toBeVisible();
    await expect(page.getByText(servicePartsStatus, { exact: false })).toBeVisible();
    await expect(page.getByText(serviceExecutionStatus, { exact: false })).toBeVisible();
    await expect(page.getByText(serviceExecutionStarted, { exact: false })).toBeVisible();
    await expect(page.getByText(serviceReadyStatus, { exact: false })).toBeVisible();
    await expect(page.getByText(serviceReadyAt, { exact: false })).toBeVisible();
    await expect(page.getByText(serviceForecast, { exact: false })).toBeVisible();
    await expect(page.getByText(serviceForecastMissing, { exact: false }).first()).toBeVisible();
    const serviceProjection = await page.request.get(`${baseURL}/api/portal/servicos/andamentos`, {
      headers: { 'X-Portal-Vinculo': officeSwitchVinculoA },
    });
    assert.equal(serviceProjection.status(), 200);
    const serviceProjectionJson = JSON.stringify(await serviceProjection.json());
    assert.equal(serviceProjectionJson.includes(serviceUnmappedOrder), false,
      'An unmapped internal status must not be projected as a Portal stage.');
    assert.equal(serviceProjectionJson.includes(serviceUnmappedStatus), false,
      'An unmapped internal status name must not leak into the Portal response.');
    await expect(page.locator('body')).not.toContainText(serviceUnmappedOrder);
    await expect(page.locator('body')).not.toContainText(serviceUnmappedStatus);
    assert.equal(await page.getByText(servicePrivate, { exact: false }).count(), 0,
      'Internal diagnosis notes must not appear in the authenticated Portal screen.');
    await page.screenshot({ path: serviceStatusScreenshot, fullPage: true });

    const portalCredentialOnInternalApi = await page.request.get(`${backendURL}/v1/clientes/${internalClientId}`, {
      headers: { Authorization: `Bearer ${portalCredential}`, 'X-Tenant-Id': internalTenantId },
    });
    assert.equal(portalCredentialOnInternalApi.status(), 403,
      'A Portal session must not grant access to a SaaS customer API, even when the email is shared.');
    const internalCredentialOnPortalApi = await page.request.get(`${backendURL}/v1/portal/sessao`, {
      headers: { Authorization: `Bearer ${internalCredential}` },
    });
    assert.equal(internalCredentialOnPortalApi.status(), 401,
      'An internal employee session must not authenticate as a Portal customer.');
    const internalCredentialOnInternalApi = await page.request.get(`${backendURL}/v1/clientes/${internalClientId}`, {
      headers: { Authorization: `Bearer ${internalCredential}`, 'X-Tenant-Id': internalTenantId },
    });
    assert.equal(internalCredentialOnInternalApi.status(), 200,
      'The internal credential for the shared email must retain its own internal authority.');

    const desktopViewport = page.viewportSize() || { width: 1280, height: 720 };
    const verifyResponsiveRoute = async (width, route, heading) => {
      await page.setViewportSize({ width, height: 844 });
      await page.goto(`${baseURL}${route}`);
      await expect(page.getByRole('heading', { name: heading })).toBeVisible();
      if (route === '/veiculos') await expect(page.getByText('PW12345')).toBeVisible();
      if (route === '/orcamentos') await expect(page.locator('.portal-quote-card').first()).toBeVisible();
      if (route === '/servicos') {
        await expect(page.getByText(serviceDiagnosis, { exact: false })).toBeVisible();
        await expect(page.getByText(serviceApprovalStatus, { exact: false })).toBeVisible();
        await expect(page.getByText(servicePartsStatus, { exact: false })).toBeVisible();
        await expect(page.getByText(serviceExecutionStatus, { exact: false })).toBeVisible();
        await expect(page.getByText(serviceExecutionStarted, { exact: false })).toBeVisible();
        await expect(page.getByText(serviceReadyStatus, { exact: false })).toBeVisible();
        await expect(page.getByText(serviceReadyAt, { exact: false })).toBeVisible();
        await expect(page.getByText(serviceForecast, { exact: false })).toBeVisible();
        await expect(page.getByText(serviceForecastMissing, { exact: false }).first()).toBeVisible();
      }
      const dimensions = await page.evaluate(() => ({ viewport: window.innerWidth, document: document.documentElement.scrollWidth, body: document.body.scrollWidth }));
      assert(dimensions.document <= dimensions.viewport + 1 && dimensions.body <= dimensions.viewport + 1,
        `${route} must not create horizontal page overflow at ${width}px: ${JSON.stringify(dimensions)}`);
    };
    await verifyResponsiveRoute(390, '/veiculos', 'Meus veículos');
    await page.screenshot({ path: mobileScreenshot, fullPage: true });
    await verifyResponsiveRoute(390, '/orcamentos', 'Orçamentos');
    await verifyResponsiveRoute(390, '/servicos', 'Meus serviços');
    await verifyResponsiveRoute(640, '/veiculos', 'Meus veículos');
    await page.screenshot({ path: zoomScreenshot, fullPage: true });
    await verifyResponsiveRoute(640, '/orcamentos', 'Orçamentos');
    await verifyResponsiveRoute(640, '/servicos', 'Meus serviços');
    await page.setViewportSize(desktopViewport);

    await page.goto(`${baseURL}/inicio`);
    await expect(page.locator('.portal-metric-value')).toHaveText('1');
    await page.goto(`${baseURL}/veiculos`);
    await expect(page.getByRole('heading', { name: 'Meus veículos' })).toBeVisible();
    await expect(page.getByText('PW12345')).toBeVisible();
    await expect(page.getByText(previousOwnerName)).toHaveCount(0);
    await expect(page.getByText(previousOwnerEmail)).toHaveCount(0);
    await expect(page.locator('.portal-pagination span')).toHaveText('Página 1 de 1');
    await page.screenshot({ path: screenshot, fullPage: true });
    await page.screenshot({ path: previousOwnerScreenshot, fullPage: true });
    const vehicleHistoryResponse = await page.request.get(`${backendURL}/v1/portal/veiculos?page=0&size=20`, {
      headers: { Authorization: `Bearer ${portalCredential}`, 'X-Portal-Vinculo': officeSwitchVinculoA },
    });
    assert.equal(vehicleHistoryResponse.status(), 200, 'The real customer API must return the current vehicle summary.');
    const vehicleHistoryPage = await vehicleHistoryResponse.json();
    const currentVehicle = vehicleHistoryPage.items.find(vehicle => vehicle.placa === 'PW12345');
    assert(currentVehicle, 'The transferred vehicle must remain visible to its current owner.');
    const currentVehicleJson = JSON.stringify(currentVehicle);
    assert.equal(currentVehicleJson.includes(previousOwnerName), false, 'The vehicle API must not expose the previous owner name.');
    assert.equal(currentVehicleJson.includes(previousOwnerEmail), false, 'The vehicle API must not expose the previous owner email.');
    for (const field of ['clienteId', 'clienteAnteriorId', 'clienteNovoId', 'proprietarioAnterior', 'emailProprietarioAnterior', 'historicoProprietarios']) {
      assert.equal(Object.hasOwn(currentVehicle, field), false, `The vehicle summary must omit ${field}.`);
    }

    await page.goto(`${baseURL}/veiculos/${patioVehicleId}`);
    await expect(page.getByRole('heading', { name: 'Histórico de recepção' })).toBeVisible();
    await expect(page.getByText('PW12345')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Chegadas confirmadas' })).toBeVisible();
    const receptionHeadings = page.getByRole('heading', { name: 'Veículo recebido pela oficina', exact: true });
    await expect(receptionHeadings).toHaveCount(3);
    await expect(receptionHeadings.nth(0)).toBeVisible();
    await expect(receptionHeadings.nth(1)).toBeVisible();
    await expect(receptionHeadings.nth(2)).toBeVisible();
    await expect(page.getByText(patioPrivateObservation, { exact: true })).toHaveCount(0);
    await expect(page.getByText('NOTA INTERNA PLAYWRIGHT NÃO EXPOR', { exact: true })).toHaveCount(0);
    const patioReceiptLinks = page.getByRole('link', { name: 'Baixar comprovante de entrada (PDF)' });
    await expect(patioReceiptLinks).toHaveCount(3);
    const receiptHref = await patioReceiptLinks.first().getAttribute('href');
    assert.match(receiptHref || '', new RegExp(`/api/portal/veiculos/${patioVehicleId}/recepcoes/\\d+/comprovante\\?vinculo=`),
      'A tela deve vincular o download a um evento real e ao vínculo selecionado.');
    const patioReceiptResponse = await page.request.get(new URL(receiptHref, baseURL).toString());
    assert.equal(patioReceiptResponse.status(), 200, 'The authenticated Portal BFF must issue the authorized entry receipt.');
    assert.match(patioReceiptResponse.headers()['content-type'] || '', /application\/pdf/i);
    assert.match(patioReceiptResponse.headers()['cache-control'] || '', /no-store.*private|private.*no-store/i);
    assert.equal(patioReceiptResponse.headers()['x-content-type-options'], 'nosniff');
    assert.match(patioReceiptResponse.headers()['content-disposition'] || '', /attachment; filename="comprovante-entrada-\d+\.pdf"/);
    const patioReceiptBytes = await patioReceiptResponse.body();
    assert.equal(patioReceiptBytes.subarray(0, 5).toString('ascii'), '%PDF-');
    assert(patioReceiptBytes.length > 1000, 'The authorized entry receipt must contain a generated PDF.');
    assert.equal(patioReceiptBytes.toString('latin1').includes(patioPrivateObservation), false,
      'The generated receipt must not disclose internal workshop observations.');
    const deliveryHeadings = page.getByRole('heading', { name: 'Veículo entregue pela oficina', exact: true });
    await expect(deliveryHeadings).toHaveCount(1);
    const deliveryLink = page.getByRole('link', { name: 'Baixar comprovante de entrega (PDF)' });
    await expect(deliveryLink).toHaveCount(1);
    const deliveryHref = await deliveryLink.getAttribute('href');
    assert.match(deliveryHref || '', new RegExp(`/api/portal/veiculos/${patioVehicleId}/entregas/\\d+/comprovante\\?vinculo=`),
      'A entrega deve vincular o download ao evento real e vínculo selecionado.');
    const deliveryResponse = await page.request.get(new URL(deliveryHref, baseURL).toString());
    assert.equal(deliveryResponse.status(), 200, 'The authenticated Portal BFF must issue the authorized delivery receipt.');
    assert.match(deliveryResponse.headers()['content-type'] || '', /application\/pdf/i);
    assert.match(deliveryResponse.headers()['cache-control'] || '', /no-store.*private|private.*no-store/i);
    assert.equal(deliveryResponse.headers()['x-content-type-options'], 'nosniff');
    assert.match(deliveryResponse.headers()['content-disposition'] || '', /attachment; filename="comprovante-entrega-\d+\.pdf"/);
    const deliveryBytes = await deliveryResponse.body();
    assert.equal(deliveryBytes.subarray(0, 5).toString('ascii'), '%PDF-');
    assert(deliveryBytes.length > 1000, 'The authorized delivery receipt must contain a generated PDF.');
    await page.screenshot({ path: patioDeliveryScreenshot, fullPage: true });

    const mobileContext = await browser.newContext({
      locale: 'pt-BR',
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
      deviceScaleFactor: 2,
    });
    try {
      const mobilePage = await mobileContext.newPage();
      await mobilePage.goto(`${baseURL}/login`);
      await mobilePage.locator('#email').fill(email);
      await mobilePage.locator('#password').fill(password);
      await mobilePage.getByRole('button', { name: /entrar na minha conta/i }).tap();
      await mobilePage.waitForURL('**/inicio', { timeout: 30_000 });
      await mobilePage.goto(`${baseURL}/veiculos/${patioVehicleId}`);
      await expect(mobilePage.getByRole('heading', { name: 'Histórico de recepção' })).toBeVisible();
      await expect(mobilePage.getByRole('heading', { name: 'Veículo entregue pela oficina', exact: true })).toBeVisible();
      const mobileDeliveryLink = mobilePage.getByRole('link', { name: 'Baixar comprovante de entrega (PDF)' });
      await expect(mobileDeliveryLink).toBeVisible();
      const mobileDimensions = await mobilePage.evaluate(() => ({
        viewport: window.innerWidth,
        document: document.documentElement.scrollWidth,
        body: document.body.scrollWidth,
      }));
      assert(mobileDimensions.document <= mobileDimensions.viewport + 1 &&
        mobileDimensions.body <= mobileDimensions.viewport + 1,
      `The authenticated delivery history must fit a 390px mobile viewport: ${JSON.stringify(mobileDimensions)}`);
      await mobilePage.screenshot({ path: patioMobileDeliveryScreenshot, fullPage: true });
      const [mobileDownload] = await Promise.all([
        mobilePage.waitForEvent('download'),
        mobileDeliveryLink.tap(),
      ]);
      const mobilePdf = await fs.readFile(await mobileDownload.path());
      assert.equal(mobilePdf.subarray(0, 5).toString('ascii'), '%PDF-',
        'The authenticated mobile flow must download a PDF through the Portal BFF.');
      assert(mobilePdf.length > 1000, 'The mobile delivery receipt must contain the generated PDF.');
      assert.match(mobileDownload.suggestedFilename(), /^comprovante-entrega-\d+\.pdf$/);
    } finally {
      await mobileContext.close();
    }
    const receptionDateTimes = await page.locator('section[aria-label="Chegadas físicas registradas"] time')
      .evaluateAll((times) => times.map((time) => time.getAttribute('datetime')));
    assert.equal(receptionDateTimes.length, 3, 'All authorized physical arrivals must appear in history.');
    assert(receptionDateTimes[0] > receptionDateTimes[1] && receptionDateTimes[1] > receptionDateTimes[2],
      'Physical arrivals must appear newest first.');
    await page.screenshot({ path: patioReceptionScreenshot, fullPage: true });
    await expect(page.getByText(patioPrivateMediaName, { exact: true })).toHaveCount(0);
    const patioMediaBff = await page.request.get(`${baseURL}/api/portal/veiculos/${patioVehicleId}/midias`, {
      headers: { 'X-Portal-Vinculo': officeSwitchVinculoA },
    });
    assert.equal(patioMediaBff.status(), 200, 'The Portal BFF must list authorized published vehicle media.');
    assert.match(patioMediaBff.headers()['cache-control'] || '', /no-store/);
    const patioMediaProjection = await patioMediaBff.json();
    assert.equal(patioMediaProjection.length, 1, 'Only the published media may appear in the Portal list.');
    assert.equal(patioMediaProjection[0].id, patioPublishedMediaId);
    assert.equal(patioMediaProjection[0].nomeArquivo, patioPublishedMediaName);
    const patioMediaProjectionJson = JSON.stringify(patioMediaProjection);
    for (const privateField of [patioPrivateMediaName, 'INTERNO', 'caminho_armazenamento', 'tamanho_bytes']) {
      assert.equal(patioMediaProjectionJson.includes(privateField), false,
        `The Portal BFF media list must omit ${privateField}.`);
    }
    const patioMediaDirect = await page.request.get(
      `${backendURL}/v1/portal/veiculos/${patioVehicleId}/midias`,
      { headers: { Authorization: `Bearer ${portalCredential}`, 'X-Portal-Vinculo': officeSwitchVinculoA } },
    );
    assert.equal(patioMediaDirect.status(), 200, 'The real Portal API must list published vehicle media.');
    assert.match(patioMediaDirect.headers()['cache-control'] || '', /no-store/);
    assert.deepEqual(await patioMediaDirect.json(), patioMediaProjection,
      'The BFF must preserve the sanitized media projection returned by the real API.');
    const patioMediaDownload = await page.request.get(
      `${baseURL}/api/portal/veiculos/${patioVehicleId}/midias/${patioPublishedMediaId}/arquivo?vinculo=${encodeURIComponent(officeSwitchVinculoA)}`,
    );
    assert.equal(patioMediaDownload.status(), 200, 'The BFF must stream an authorized published image.');
    assert.match(patioMediaDownload.headers()['cache-control'] || '', /no-store/);
    assert.equal(patioMediaDownload.headers()['x-content-type-options'], 'nosniff');
    assert.match(patioMediaDownload.headers()['content-type'] || '', /^image\/png/i);
    const publishedBytes = await patioMediaDownload.body();
    assert.deepEqual([...publishedBytes.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10],
      'The Portal must stream the original PNG bytes.');
    const privateMediaViaBff = await page.request.get(
      `${baseURL}/api/portal/veiculos/${patioVehicleId}/midias/${patioPrivateMediaId}/arquivo?vinculo=${encodeURIComponent(officeSwitchVinculoA)}`,
    );
    assert.equal(privateMediaViaBff.status(), 404, 'The BFF must not download internal media through the Portal API.');
    assert.equal((await privateMediaViaBff.text()).includes(patioPrivateMediaName), false,
      'The denied media response must not reveal the private file name.');
    const patioHistoryBff = await page.request.get(`${baseURL}/api/portal/veiculos/${patioVehicleId}/recepcoes`, {
      headers: { 'X-Portal-Vinculo': officeSwitchVinculoA },
    });
    assert.equal(patioHistoryBff.status(), 200, 'The portal BFF must return the authorized reception projection.');
    const patioHistoryProjection = await patioHistoryBff.json();
    assert.equal(patioHistoryProjection.recepcoes.length, 3, 'The BFF must preserve the three authorized receipts.');
    assert(patioHistoryProjection.recepcoes[0].recebidaEm > patioHistoryProjection.recepcoes[1].recebidaEm,
      'The BFF must preserve newest-first reception ordering.');
    const patioProjection = JSON.stringify(patioHistoryProjection);
    for (const privateValue of [patioPrivateObservation, 'NOTA INTERNA PLAYWRIGHT NÃO EXPOR', patioPrivateMediaName]) {
      assert.equal(patioProjection.includes(privateValue), false,
        `The Portal history projection must omit ${privateValue}.`);
    }
    for (const privateField of ['observacaoInicial', 'observacao_inicial', 'observacoesInternas',
      'observacoes_internas', 'caminho_armazenamento']) {
      assert.equal(Object.hasOwn(patioHistoryProjection, privateField), false,
        `The Portal history projection must omit ${privateField}.`);
    }
    const patioDeliveriesBff = await page.request.get(`${baseURL}/api/portal/veiculos/${patioVehicleId}/entregas`, {
      headers: { 'X-Portal-Vinculo': officeSwitchVinculoA },
    });
    assert.equal(patioDeliveriesBff.status(), 200, 'The Portal BFF must return the authorized physical-delivery projection.');
    assert.match(patioDeliveriesBff.headers()['cache-control'] || '', /no-store/);
    const patioDeliveriesProjection = await patioDeliveriesBff.json();
    assert.equal(patioDeliveriesProjection.entregas.length, 1, 'Only the actual delivered event may be listed.');
    assert.match(patioDeliveriesProjection.entregas[0].id, /^[1-9]\d{0,18}$/);
    assert(Number.isFinite(Date.parse(patioDeliveriesProjection.entregas[0].entregueEm)));
    const privateMediaDirect = await page.request.get(
      `${backendURL}/v1/patio/midias/${patioPrivateMediaId}/arquivo`,
      { headers: { Authorization: `Bearer ${portalCredential}`, 'X-Portal-Vinculo': officeSwitchVinculoA } },
    );
    assert.equal(privateMediaDirect.status(), 403, 'A Portal credential must not authorize access to the internal media route.');
    assert.doesNotMatch(privateMediaDirect.headers()['content-type'] || '', /^image\//i);
    const portalPublishedImage = page.getByRole('img', { name: patioPublishedMediaName, exact: true });
    await expect(portalPublishedImage).toBeVisible();
    assert.equal(await portalPublishedImage.evaluate((image) => image.complete && image.naturalWidth > 0), true,
      'The published image must render from the Portal BFF stream.');
    await expect(page.getByText(patioPrivateMediaName, { exact: true })).toHaveCount(0);
    await page.screenshot({ path: patioPrivateMediaScreenshot, fullPage: true });
    await page.screenshot({ path: patioPublishedMediaScreenshot, fullPage: true });

    await page.goto(`${baseURL}/orcamentos`);
    await expect(page.getByRole('heading', { name: 'Orçamentos' })).toBeVisible();
    await page.getByLabel('Filtrar por status').selectOption('AGUARDANDO');
    await page.getByLabel('Buscar orçamento, veículo ou placa').fill('PW12345');
    await page.getByRole('button', { name: 'Buscar' }).click();
    const originalQuoteCard = page.locator('.portal-quote-card').filter({
      has: page.locator(`a[href="/orcamentos/${quoteId}"]`),
    });
    await expect(originalQuoteCard.getByRole('heading', { name: /Orçamento ORC-/i })).toBeVisible();
    await expect(originalQuoteCard.locator('.portal-quote-status-aguardando')).toBeVisible();
    await originalQuoteCard.getByRole('link', { name: /Consultar orçamento/i }).click();
    await page.waitForURL(`**/orcamentos/${quoteId}`);
    await expect(page.getByRole('heading', { name: /Orçamento ORC-/i })).toBeVisible();
    await expect(page.getByText('Serviço sintético do Portal')).toBeVisible();
    await expect(page.getByText('Serviço catálogo Portal', { exact: true })).toBeVisible();
    await expect(page.getByText(/125,00/).first()).toBeVisible();
    await expect(page.getByRole('button', { name: /aprovar|recusar/i })).toHaveCount(0);
    await expect(page.getByText(privateQuoteObservation)).toHaveCount(0);
    await expect(page.locator('body')).not.toContainText(privateQuoteCost);
    const ownQuoteDetail = await page.request.get(`${baseURL}/api/portal/orcamentos/${quoteId}`, {
      headers: { 'X-Portal-Vinculo': officeSwitchVinculoA },
    });
    assert.equal(ownQuoteDetail.status(), 200, 'The customer must retain access to the public quote details.');
    const ownQuoteJson = JSON.stringify(await ownQuoteDetail.json());
    for (const privateMarker of [privateQuoteObservation, '37.41', '"custo"', 'instrucoesExecucao', 'observacoesInternas', 'precoCusto']) {
      assert.equal(ownQuoteJson.toLowerCase().includes(privateMarker.toLowerCase()), false,
        `The Portal BFF quote detail must not expose ${privateMarker}.`);
    }
    await page.screenshot({ path: privateQuoteFieldsScreenshot, fullPage: true });
    await page.screenshot({ path: quoteScreenshot, fullPage: true });
    const approvalChoices = page.getByLabel('Aprovar', { exact: true });
    const approvalChoiceCount = await approvalChoices.count();
    assert.equal(approvalChoiceCount, 2, 'The quote fixture must include its public service and catalog service.');
    for (let index = 0; index < approvalChoiceCount; index += 1) await approvalChoices.nth(index).check();
    page.once('dialog', dialog => dialog.accept());
    await page.getByRole('button', { name: 'Registrar decisão' }).click();
    await expect(page.getByRole('status')).toContainText('Decisão registrada. Identificador do recibo:');
    await expect(page.locator('.portal-quote-status-aprovado')).toBeVisible();
    await page.getByRole('link', { name: 'Consultar comprovante' }).click();
    await page.waitForURL('**/orcamentos/recibos/*');
    const receiptId = new URL(page.url()).pathname.split('/').at(-1);
    assert.match(receiptId || '', /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
      'The decision must produce a valid receipt identifier.');
    await expect(page.getByRole('heading', { name: 'Comprovante da decisão' })).toBeVisible();
    await expect(page.getByText('Serviço sintético do Portal')).toBeVisible();
    await expect(page.getByText('Aprovado integralmente')).toBeVisible();
    await page.screenshot({ path: receiptScreenshot, fullPage: true });
    const pdfDownload = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Baixar comprovante PDF' }).click();
    const download = await pdfDownload;
    await download.saveAs(receiptPdf);
    const pdfBytes = await fs.readFile(receiptPdf);
    assert.equal(pdfBytes.subarray(0, 5).toString('ascii'), '%PDF-', 'The receipt download must be a valid PDF.');
    assert(pdfBytes.length > 1000, 'The receipt PDF must contain a rendered document.');

    await page.goto(`${baseURL}/orcamentos/${partialQuoteId}`);
    await expect(page.getByRole('heading', { name: /Orçamento ORC-/i })).toBeVisible();
    await expect(page.locator('.portal-quote-status-aguardando')).toBeVisible();
    await expect(page.getByLabel('Aprovar', { exact: true })).toHaveCount(2);
    await page.getByLabel('Aprovar', { exact: true }).nth(0).check();
    await page.getByLabel('Recusar', { exact: true }).nth(1).check();
    let staleRevisionRequests = 0;
    const decisionResponseStatuses = [];
    page.on('response', response => {
      if (response.url().endsWith(`/api/portal/orcamentos/${partialQuoteId}/decisao`)) {
        decisionResponseStatuses.push(response.status());
      }
    });
    await page.route(`**/api/portal/orcamentos/${partialQuoteId}/decisao`, async route => {
      if (staleRevisionRequests === 0) {
        staleRevisionRequests += 1;
        const payload = JSON.parse(route.request().postData() || '{}');
        payload.numeroRevisao += 1;
        await route.continue({ postData: JSON.stringify(payload) });
        return;
      }
      await route.continue();
    });
    page.once('dialog', dialog => dialog.accept());
    await page.getByRole('button', { name: 'Registrar decisão' }).click();
    const decisionAlert = page.locator('.portal-quote-decision-submit .portal-error');
    await expect(decisionAlert).toContainText('Os dados foram alterados. Atualize a página e tente novamente.');
    assert.equal(staleRevisionRequests, 1, 'The real BFF must receive one deliberately stale revision request.');
    assert.deepEqual(decisionResponseStatuses, [409], 'The stale revision must produce an HTTP 409 at the browser.');
    await page.screenshot({ path: conflictQuoteScreenshot, fullPage: true });
    page.once('dialog', dialog => dialog.accept());
    await page.getByRole('button', { name: 'Registrar decisão' }).click();
    await expect(page.getByRole('status')).toContainText('Decisão registrada. Identificador do recibo:');
    assert.deepEqual(decisionResponseStatuses, [409, 200], 'Retrying the same selection must succeed after the conflict.');
    await expect(page.locator('.portal-quote-status-parcialmente_aprovado')).toBeVisible();
    await expect(page.getByText('Aprovado parcialmente')).toBeVisible();
    await page.screenshot({ path: partialQuoteScreenshot, fullPage: true });
    const partialQuoteAfterDecision = await page.request.get(`${baseURL}/api/portal/orcamentos/${partialQuoteId}`, {
      headers: { 'X-Portal-Vinculo': officeSwitchVinculoA },
    });
    assert.equal(partialQuoteAfterDecision.status(), 200);
    const partialQuoteJson = await partialQuoteAfterDecision.json();
    assert.equal(partialQuoteJson.orcamento.status, 'PARCIALMENTE_APROVADO');
    assert.deepEqual(partialQuoteJson.itens.map(item => item.resposta), ['APROVADO', 'REJEITADO']);

    const documentsResponse = await page.request.get(
      `${baseURL}/api/portal/documentos?veiculoId=${patioVehicleId}&dataDe=2020-01-01&dataAte=2035-12-31&size=50`,
      { headers: { 'X-Portal-Vinculo': officeSwitchVinculoA } },
    );
    assert.equal(documentsResponse.status(), 200, 'The authenticated Portal must list the authorized document hub.');
    assert.match(documentsResponse.headers()['cache-control'] || '', /no-store/);
    const documents = await documentsResponse.json();
    const documentTypes = documents.items.map(item => item.tipo);
    assert(!documents.items.some(item => item.id === `V-${legacyVersionId}`),
      'A legacy published revision without a stored PDF must not be listed as a downloadable document.');
    assert(!documents.items.some(item => item.id === `V-${thirdPartyVersionId}`),
      'A published PDF belonging to a different customer in the same office must not be listed.');
    for (const type of ['ORCAMENTO_PUBLICADO', 'COMPROVANTE_APROVACAO', 'COMPROVANTE_ENTRADA', 'COMPROVANTE_ENTREGA']) {
      assert(documentTypes.includes(type), `The document hub must include the issued ${type} artifact.`);
    }
    assert(documentTypes.every(type => ['ORCAMENTO_PUBLICADO', 'COMPROVANTE_APROVACAO', 'COMPROVANTE_ENTRADA', 'COMPROVANTE_ENTREGA'].includes(type)),
      'The document hub must not invent unavailable document categories.');
    const approvalDocument = documents.items.find(item =>
      item.tipo === 'COMPROVANTE_APROVACAO' && item.numero === quoteNumber);
    const receptionDocument = documents.items.find(item => item.tipo === 'COMPROVANTE_ENTRADA');
    const deliveryDocument = documents.items.find(item => item.tipo === 'COMPROVANTE_ENTREGA');
    const publishedQuoteDocument = documents.items.find(item => item.tipo === 'ORCAMENTO_PUBLICADO'
      && item.numero === approvalDocument?.numero);
    assert(publishedQuoteDocument && approvalDocument && receptionDocument && deliveryDocument,
      'The expected source documents must be available.');
    const approvalDateParts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit',
    }).formatToParts(new Date(approvalDocument.disponibilizadoEm));
    const approvalDate = `${approvalDateParts.find(part => part.type === 'year').value}-${approvalDateParts.find(part => part.type === 'month').value}-${approvalDateParts.find(part => part.type === 'day').value}`;
    const approvalFilter = await page.request.get(
      `${baseURL}/api/portal/documentos?veiculoId=${patioVehicleId}&tipo=COMPROVANTE_APROVACAO&dataDe=${approvalDate}&dataAte=${approvalDate}&q=${encodeURIComponent(approvalDocument.numero)}`,
      { headers: { 'X-Portal-Vinculo': officeSwitchVinculoA } },
    );
    assert.equal(approvalFilter.status(), 200, 'The Portal BFF must support combined document filters.');
    const filteredApprovals = await approvalFilter.json();
    assert.equal(filteredApprovals.total, 1);
    assert.equal(filteredApprovals.items[0].id, approvalDocument.id);
    const dateOutsideFixture = await page.request.get(
      `${baseURL}/api/portal/documentos?veiculoId=${patioVehicleId}&dataDe=1900-01-01&dataAte=1900-12-31`,
      { headers: { 'X-Portal-Vinculo': officeSwitchVinculoA } },
    );
    assert.equal(dateOutsideFixture.status(), 200);
    assert.equal((await dateOutsideFixture.json()).total, 0, 'A valid period with no issued documents must be empty.');
    for (const document of [receptionDocument, deliveryDocument]) {
      const typeFilter = await page.request.get(
        `${baseURL}/api/portal/documentos?veiculoId=${patioVehicleId}&tipo=${document.tipo}&dataDe=2020-01-01&dataAte=2035-12-31`,
        { headers: { 'X-Portal-Vinculo': officeSwitchVinculoA } },
      );
      assert.equal(typeFilter.status(), 200);
      const filtered = await typeFilter.json();
      assert(filtered.items.some(item => item.id === document.id), `The ${document.tipo} filter must return its source artifact.`);
    }
    const emptyFilter = await page.request.get(
      `${baseURL}/api/portal/documentos?veiculoId=${patioVehicleId}&q=nao-existe-ct-doc-001`,
      { headers: { 'X-Portal-Vinculo': officeSwitchVinculoA } },
    );
    assert.equal(emptyFilter.status(), 200);
    assert.equal((await emptyFilter.json()).total, 0, 'A non-matching search must return an empty result.');
    const unsupportedTypeFilter = await page.request.get(
      `${baseURL}/api/portal/documentos?tipo=NOTA_FISCAL`,
      { headers: { 'X-Portal-Vinculo': officeSwitchVinculoA } },
    );
    assert.equal(unsupportedTypeFilter.status(), 400, 'The Portal BFF must reject unsupported document categories.');
    const reversedPeriodFilter = await page.request.get(
      `${baseURL}/api/portal/documentos?dataDe=2035-12-31&dataAte=2020-01-01`,
      { headers: { 'X-Portal-Vinculo': officeSwitchVinculoA } },
    );
    assert.equal(reversedPeriodFilter.status(), 400, 'The Portal BFF must reject reversed date ranges.');
    const downloadableDocument = await page.request.get(
      `${baseURL}/api/portal/documentos/${encodeURIComponent(approvalDocument.id)}/pdf?download=1`,
      { headers: { 'X-Portal-Vinculo': officeSwitchVinculoA } },
    );
    assert.equal(downloadableDocument.status(), 200, 'The authorized document hub must provide the source PDF.');
    assert.match(downloadableDocument.headers()['content-type'] || '', /application\/pdf/i);
    assert.match(downloadableDocument.headers()['content-disposition'] || '', /attachment/i);
    assert.equal((await downloadableDocument.body()).subarray(0, 5).toString('ascii'), '%PDF-');
    await page.goto(`${baseURL}/documentos`);
    await expect(page.getByRole('heading', { name: 'Documentos', exact: true })).toBeVisible();
    await expect(page.getByText('Comprovante de aprovação do orçamento', { exact: true }).first()).toBeVisible();
    await page.getByLabel('Filtrar por veículo', { exact: true }).selectOption(patioVehicleId);
    await page.getByLabel('Filtrar por tipo de documento', { exact: true }).selectOption('COMPROVANTE_APROVACAO');
    await page.getByLabel('Disponibilizado a partir de').fill('2020-01-01');
    await page.getByLabel('Disponibilizado até').fill('2035-12-31');
    await page.getByLabel('Buscar documento, número, veículo ou placa').fill(approvalDocument.numero);
    const [filteredDocumentsResponse] = await Promise.all([
      page.waitForResponse(response => {
        const url = new URL(response.url());
        return url.pathname === '/api/portal/documentos' && url.searchParams.get('veiculoId') === patioVehicleId &&
          url.searchParams.get('tipo') === 'COMPROVANTE_APROVACAO' && url.searchParams.get('q') === approvalDocument.numero;
      }),
      page.getByRole('button', { name: 'Buscar' }).click(),
    ]);
    assert.equal(filteredDocumentsResponse.status(), 200, 'The document screen filter must return authorized documents.');
    const filteredDocuments = await filteredDocumentsResponse.json();
    await expect(page.locator('.portal-document-card')).toHaveCount(filteredDocuments.items.length);
    const approvalDocumentCard = page.locator('.portal-document-card').filter({ hasText: approvalDocument.numero });
    await expect(approvalDocumentCard).toHaveCount(1);
    await expect(approvalDocumentCard.getByRole('heading', {
      name: 'Comprovante de aprovação do orçamento', exact: true,
    })).toBeVisible();
    await expect(approvalDocumentCard.getByRole('link', {
      name: 'Visualizar Comprovante de aprovação do orçamento', exact: true,
    })).toBeVisible();
    await page.screenshot({ path: documentsScreenshot, fullPage: true });
    const hubDownload = page.waitForEvent('download');
    await approvalDocumentCard.getByRole('link', {
      name: 'Baixar Comprovante de aprovação do orçamento', exact: true,
    }).click();
    const hubPdfDownload = await hubDownload;
    await hubPdfDownload.saveAs(documentsPdf);
    const hubPdfBytes = await fs.readFile(documentsPdf);
    assert.equal(hubPdfBytes.subarray(0, 5).toString('ascii'), '%PDF-', 'The document hub download must contain a PDF.');
    assert(hubPdfBytes.length > 1000, 'The document hub must return a non-empty rendered source PDF.');
    assert.equal(publishedQuoteDocument.numero, approvalDocument.numero,
      'The published proposal PDF must identify the same proposal as its decision receipt.');
    const versionPdfResponse = await page.request.get(
      `${baseURL}/api/portal/documentos/${encodeURIComponent(publishedQuoteDocument.id)}/pdf?download=1`,
      { headers: { 'X-Portal-Vinculo': officeSwitchVinculoA } },
    );
    assert.equal(versionPdfResponse.status(), 200, 'The published version PDF must be available through the authenticated BFF.');
    assert.match(versionPdfResponse.headers()['content-type'] || '', /application\/pdf/i);
    assert.match(versionPdfResponse.headers()['content-disposition'] || '', /attachment/i);
    const expectedVersionPdfName = `orcamento-versao-${publishedQuoteDocument.id.slice(2)}.pdf`;
    assert.equal(versionPdfResponse.headers()['content-disposition'], `attachment; filename="${expectedVersionPdfName}"`,
      'The published PDF download must use the sanitized version filename.');
    assert.match(versionPdfResponse.headers()['cache-control'] || '', /no-store/);
    const versionPdfBytes = await versionPdfResponse.body();
    assert.equal(versionPdfBytes.subarray(0, 5).toString('ascii'), '%PDF-');
    assert(versionPdfBytes.length > 1000);
    await fs.writeFile(documentsVersionPdf, versionPdfBytes);
    const unavailableLegacyBffPdf = await page.request.get(
      `${baseURL}/api/portal/documentos/V-${encodeURIComponent(legacyVersionId)}/pdf?download=1`,
      { headers: { 'X-Portal-Vinculo': officeSwitchVinculoA } },
    );
    assert.equal(unavailableLegacyBffPdf.status(), 404,
      'The BFF must return not found for a legacy revision that has no stored PDF.');
    assert.doesNotMatch(unavailableLegacyBffPdf.headers()['content-type'] || '', /application\/pdf/i);
    const unavailableLegacyApiPdf = await page.request.get(
      `${backendURL}/v1/portal/documentos/revisoes/${encodeURIComponent(legacyVersionId)}/pdf`,
      { headers: { Authorization: `Bearer ${portalCredential}`, 'X-Portal-Vinculo': officeSwitchVinculoA } },
    );
    assert.equal(unavailableLegacyApiPdf.status(), 404,
      'The real Portal API must return not found for a legacy revision that has no stored PDF.');
    assert.doesNotMatch(unavailableLegacyApiPdf.headers()['content-type'] || '', /application\/pdf/i);
    const thirdPartyBffPdf = await page.request.get(
      `${baseURL}/api/portal/documentos/V-${encodeURIComponent(thirdPartyVersionId)}/pdf?download=1`,
      { headers: { 'X-Portal-Vinculo': officeSwitchVinculoA } },
    );
    assert.equal(thirdPartyBffPdf.status(), 404,
      'The BFF must deny another customer’s PDF in the same office.');
    assert.doesNotMatch(thirdPartyBffPdf.headers()['content-type'] || '', /application\/pdf/i);
    const thirdPartyApiPdf = await page.request.get(
      `${backendURL}/v1/portal/documentos/revisoes/${encodeURIComponent(thirdPartyVersionId)}/pdf`,
      { headers: { Authorization: `Bearer ${portalCredential}`, 'X-Portal-Vinculo': officeSwitchVinculoA } },
    );
    assert.equal(thirdPartyApiPdf.status(), 404,
      'The real Portal API must deny another customer’s PDF in the same office.');
    assert.doesNotMatch(thirdPartyApiPdf.headers()['content-type'] || '', /application\/pdf/i);

    await page.goto(`${baseURL}/orcamentos`);
    await page.getByLabel('Filtrar por status').selectOption('EM_REVISAO');
    await page.getByLabel('Buscar orçamento, veículo ou placa').fill('PW12345');
    await page.getByRole('button', { name: 'Buscar' }).click();
    await page.getByRole('link', { name: /Consultar orçamento/i }).click();
    await page.waitForURL(`**/orcamentos/${reviewQuoteId}`);
    await expect(page.getByText('Em revisão pela oficina')).toBeVisible();
    await expect(page.getByLabel('Aprovar', { exact: true })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Registrar decisão' })).toHaveCount(0);
    await page.screenshot({ path: reviewQuoteScreenshot, fullPage: true });

    await page.getByRole('button', { name: 'Sair da conta' }).click();
    await page.waitForURL('**/login');
    const revokedSession = await page.request.get(`${baseURL}/api/portal/sessao`);
    assert.equal(revokedSession.status(), 401, 'Logout did not revoke the backend session.');
    assert.equal((await context.cookies()).some((cookie) => cookie.name === 'nt_portal_session'), false,
      'Logout did not clear the browser session cookie.');

    await page.goto(`${baseURL}/login?next=%2F%2Fattacker.invalid`);
    await page.locator('#email').fill(email);
    await page.locator('#password').fill(password);
    await page.getByRole('button', { name: /entrar na minha conta/i }).click();
    await page.waitForURL((url) => url.pathname === '/inicio', { timeout: 30_000 });
    assert.equal(new URL(page.url()).origin, new URL(baseURL).origin, 'An external deep link must not escape the Portal origin.');
    await page.getByRole('button', { name: 'Sair da conta' }).click();
    await page.waitForURL((url) => url.pathname === '/login');
    await page.goto(`${baseURL}/convite#token=${inviteToken}`);
    await expect(page.getByRole('heading', { name: 'Acesse sua oficina.' })).toBeVisible();
    await expect(page.locator('#invite-email')).toBeVisible();
    assert.equal(new URL(page.url()).hash, '', 'The invitation token must be removed from browser history after it is read.');
    await page.locator('#invite-email').fill(wrongEmail);
    await page.locator('#invite-existing-password').fill(wrongPassword);
    await page.getByRole('button', { name: 'Entrar e aceitar convite' }).click();
    await expect(page.locator('.invite-error')).toContainText(/não corresponde ao convite/i);
    await expect(page.getByRole('button', { name: 'Sair e tentar com outra conta' })).toBeVisible();
    await page.screenshot({ path: inviteScreenshot, fullPage: true });
    await page.getByRole('button', { name: 'Sair e tentar com outra conta' }).click();
    await expect(page.locator('#invite-email')).toBeEnabled();
    await expect(page.locator('#invite-email')).toHaveValue('');
    await page.locator('#invite-email').fill(inviteEmail);
    await page.locator('#invite-existing-password').fill(password);
    const invitedLoginResponse = page.waitForResponse(response => new URL(response.url()).pathname === '/api/portal/login');
    await page.getByRole('button', { name: 'Entrar e aceitar convite' }).click();
    const invitedLogin = await invitedLoginResponse;
    if (!invitedLogin.ok()) {
      const body = await invitedLogin.json().catch(() => ({}));
      throw new Error(`Invited account login failed (${invitedLogin.status()}): ${body.message || 'no message'}`);
    }
    let inviteAcceptance;
    try {
      inviteAcceptance = await page.waitForResponse(response => new URL(response.url()).pathname === '/api/portal/convites/aceitar', { timeout: 10_000 });
    } catch {
      const message = await page.locator('.invite-error').innerText().catch(() => 'no invitation form error');
      await page.screenshot({ path: `${inviteScreenshot}.accept-request-missing.png`, fullPage: true });
      throw new Error(`Invitation accept request was not sent after login: ${message}`);
    }
    if (!inviteAcceptance.ok()) {
      const body = await inviteAcceptance.json().catch(() => ({}));
      throw new Error(`Invitation acceptance failed (${inviteAcceptance.status()}): ${body.message || 'no message'}`);
    }
    try {
      await page.waitForURL((url) => url.pathname === '/inicio', { timeout: 30_000 });
    } catch {
      await page.screenshot({ path: `${inviteScreenshot}.accepted-failure.png`, fullPage: true });
      throw new Error(`Invitation was accepted but navigation did not complete: ${page.url()}`);
    }
    const acceptedInviteSession = await page.request.get(`${baseURL}/api/portal/sessao`);
    assert.equal(acceptedInviteSession.status(), 200, 'Accepting an existing-account invitation must establish an authenticated Portal session.');
    const acceptedSessionData = await acceptedInviteSession.json();
    assert.equal(acceptedSessionData.conta.email, inviteEmail, 'The accepted invitation must belong to the invited identity.');
    assert.deepEqual(acceptedSessionData.oficinas.map(office => office.vinculoId).sort(),
      [officeSwitchVinculoA, officeSwitchVinculoB].sort(), 'The authenticated customer must have both active office links.');
    const foreignDocuments = await page.request.get(`${baseURL}/api/portal/documentos?size=50`, {
      headers: { 'X-Portal-Vinculo': officeSwitchVinculoB },
    });
    assert.equal(foreignDocuments.status(), 200);
    const foreignDocumentIds = (await foreignDocuments.json()).items.map(item => item.id);
    assert.equal(foreignDocumentIds.includes(approvalDocument.id), false,
      'An active link to another office must not list the first office’s issued receipt.');
    const foreignDocumentDownload = await page.request.get(
      `${baseURL}/api/portal/documentos/${encodeURIComponent(approvalDocument.id)}/pdf`,
      { headers: { 'X-Portal-Vinculo': officeSwitchVinculoB } },
    );
    assert.equal(foreignDocumentDownload.status(), 404,
      'A different active office link must not download the first office’s source artifact.');
    const foreignPublishedQuotePdf = await page.request.get(
      `${baseURL}/api/portal/documentos/${encodeURIComponent(publishedQuoteDocument.id)}/pdf?download=1`,
      { headers: { 'X-Portal-Vinculo': officeSwitchVinculoB } },
    );
    assert.equal(foreignPublishedQuotePdf.status(), 404,
      'A different active office link must not download the published proposal PDF.');
    const foreignOfficeQuote = await page.request.get(`${baseURL}/api/portal/orcamentos/${quoteId}`, {
      headers: { 'X-Portal-Vinculo': officeSwitchVinculoB },
    });
    assert.equal(foreignOfficeQuote.status(), 404,
      'An active link to another office must not read a quote issued to the first office.');
    assert.match(foreignOfficeQuote.headers()['content-type'] || '', /application\/json/i,
      'A denied quote detail must return a safe JSON error.');
    const foreignQuoteError = await foreignOfficeQuote.text();
    assert.equal(foreignQuoteError.includes(String(quoteId)), false, 'The denial response must not echo the quote identifier.');
    assert.equal(foreignQuoteError.includes('Serviço sintético do Portal'), false,
      'The denial response must not expose quote items.');
    const foreignOfficeReceipt = await page.request.get(
      `${baseURL}/api/portal/orcamentos/recibos/${receiptId}/pdf`,
      { headers: { 'X-Portal-Vinculo': officeSwitchVinculoB } },
    );
    assert.equal(foreignOfficeReceipt.status(), 404,
      'An active link to another office must not download a receipt issued to the first office.');
    assert.match(foreignOfficeReceipt.headers()['content-type'] || '', /application\/json/i,
      'A denied receipt download must return a safe JSON error, not PDF bytes.');
    const foreignReceiptError = await foreignOfficeReceipt.text();
    assert.equal(foreignReceiptError.includes(receiptId), false, 'The denial response must not echo the receipt identifier.');
    assert.equal(foreignReceiptError.includes('%PDF-'), false, 'The denial response must not contain PDF bytes.');
    const officeSelector = page.getByLabel('Selecionar oficina');
    await expect(officeSelector).toBeVisible();
    await officeSelector.selectOption(officeSwitchVinculoA);
    await expect(officeSelector).toHaveValue(officeSwitchVinculoA);
    await page.goto(`${baseURL}/inicio`);
    await expect(page.locator('.portal-metric-value')).toHaveText('1');
    await page.goto(`${baseURL}/veiculos`);
    await expect(page.getByText(officeSwitchPlateA)).toBeVisible();
    await expect(page.getByText(officeSwitchPlateB)).toHaveCount(0);
    await expect(page.getByText(officeSwitchPlateB2)).toHaveCount(0);

    let releaseOfficeSwitch;
    let notifyOfficeSwitchPaused;
    const officeSwitchPaused = new Promise(resolve => { notifyOfficeSwitchPaused = resolve; });
    const releaseOfficeSwitchRequest = new Promise(resolve => { releaseOfficeSwitch = resolve; });
    const officeSwitchPath = `**/api/portal/oficinas/${officeSwitchVinculoB}/selecionar`;
    await page.route(officeSwitchPath, async route => {
      notifyOfficeSwitchPaused();
      await releaseOfficeSwitchRequest;
      await route.continue();
    });
    const officeSwitchAction = officeSelector.selectOption(officeSwitchVinculoB);
    await officeSwitchPaused;
    try {
      await expect(page.locator('.portal-vehicle-card')).toHaveCount(0);
      await expect(page.getByText(officeSwitchPlateA)).toHaveCount(0);
      await expect(page.getByRole('heading', { name: 'Meus veículos' })).toHaveCount(0);
      await page.screenshot({ path: officeSwitchClearedScreenshot, fullPage: true });
    } finally {
      releaseOfficeSwitch();
      await officeSwitchAction;
      await page.unroute(officeSwitchPath);
    }
    await expect(officeSelector).toHaveValue(officeSwitchVinculoB);
    await expect(page.getByText(officeSwitchPlateB)).toBeVisible();
    await expect(page.getByText(officeSwitchPlateB2)).toBeVisible();
    await expect(page.getByText(officeSwitchPlateA)).toHaveCount(0);
    await page.screenshot({ path: officeSwitchResultScreenshot, fullPage: true });
    const officeBVehicles = await page.request.get(`${baseURL}/api/portal/veiculos?page=0&size=20`, {
      headers: { 'X-Portal-Vinculo': officeSwitchVinculoB },
    });
    assert.equal(officeBVehicles.status(), 200, 'The selected office vehicle list must remain available through the authenticated BFF.');
    const officeBVehiclePage = await officeBVehicles.json();
    assert.equal(officeBVehiclePage.total, 2, 'The selected office must return both of its synthetic vehicles.');
    assert.deepEqual(officeBVehiclePage.items.map(vehicle => vehicle.placa).sort(),
      [officeSwitchPlateB, officeSwitchPlateB2].sort(), 'Only the two vehicles linked to office B may be returned.');
    assert.equal(officeBVehiclePage.items.some(vehicle => vehicle.placa === officeSwitchPlateA), false,
      'A vehicle from the previous office must not leak into the selected office list.');

    await page.goto(`${baseURL}/agendamentos`);
    await expect(page.getByRole('heading', { name: 'Agendamentos', exact: true })).toBeVisible();
    const officeBAppointmentService = `Pedido de revisão isolado da oficina B ${officeSwitchVinculoB}`;
    await page.locator('#agendamento-veiculo').selectOption(officeSwitchVehicleBId);
    await page.locator('#agendamento-servico').fill(officeBAppointmentService);
    await page.locator('#agendamento-data').fill(appointmentRequestDate);
    await page.locator('#agendamento-periodo').selectOption('TARDE');
    await page.locator('#agendamento-observacoes').fill('Solicitação sintética A/B da oficina B');
    const [officeBAppointmentResponse] = await Promise.all([
      page.waitForResponse(response => new URL(response.url()).pathname === '/api/portal/agendamentos' &&
        response.request().method() === 'POST'),
      page.getByRole('button', { name: 'Enviar pedido' }).click(),
    ]);
    assert.equal(officeBAppointmentResponse.status(), 201,
      'The customer must be able to create an appointment request scoped to office B.');
    const officeBAppointment = await officeBAppointmentResponse.json();
    assert.equal(officeBAppointment.veiculoId, officeSwitchVehicleBId);
    assert.equal(officeBAppointment.servicoDesejado, officeBAppointmentService);
    await expect(page.getByText(officeBAppointmentService, { exact: true })).toBeVisible();

    await page.goto(`${baseURL}/orcamentos/${officeSwitchQuoteBId}`);
    await expect(page.getByRole('heading', { name: `Orçamento ${officeSwitchQuoteBNumber}`, exact: true })).toBeVisible();
    const officeBApprovalChoices = page.getByLabel('Aprovar', { exact: true });
    await expect(officeBApprovalChoices).toHaveCount(1);
    await officeBApprovalChoices.check();
    page.once('dialog', dialog => dialog.accept());
    const [officeBDecisionResponse] = await Promise.all([
      page.waitForResponse(response => new URL(response.url()).pathname ===
        `/api/portal/orcamentos/${officeSwitchQuoteBId}/decisao`),
      page.getByRole('button', { name: 'Registrar decisão' }).click(),
    ]);
    assert.equal(officeBDecisionResponse.status(), 200,
      'The real Portal must persist the decision for the quote issued by office B.');
    await expect(page.getByRole('status')).toContainText('Decisão registrada. Identificador do recibo:');
    await page.getByRole('link', { name: 'Consultar comprovante' }).click();
    await page.waitForURL('**/orcamentos/recibos/*');
    const officeBReceiptId = new URL(page.url()).pathname.split('/').at(-1);
    assert.match(officeBReceiptId || '', /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
      'The office B decision must issue its own receipt.');

    const appointmentsA = await page.request.get(`${baseURL}/api/portal/agendamentos`, {
      headers: { 'X-Portal-Vinculo': officeSwitchVinculoA },
    });
    const appointmentsB = await page.request.get(`${baseURL}/api/portal/agendamentos`, {
      headers: { 'X-Portal-Vinculo': officeSwitchVinculoB },
    });
    assert.equal(appointmentsA.status(), 200);
    assert.equal(appointmentsB.status(), 200);
    const appointmentsAItems = await appointmentsA.json();
    const appointmentsBItems = await appointmentsB.json();
    assert(appointmentsAItems.some(item => item.id === appointmentRequest.id),
      'Office A must retain its real appointment request in the scoped list.');
    assert.equal(appointmentsAItems.some(item => item.id === officeBAppointment.id), false,
      'Office A must not receive the appointment request created for office B.');
    assert(appointmentsBItems.some(item => item.id === officeBAppointment.id),
      'Office B must retain its real appointment request in the scoped list.');
    assert.equal(appointmentsBItems.some(item => item.id === appointmentRequest.id), false,
      'Office B must not receive the appointment request created for office A.');

    const diagnosesA = await page.request.get(`${baseURL}/api/portal/servicos/diagnosticos`, {
      headers: { 'X-Portal-Vinculo': officeSwitchVinculoA },
    });
    const diagnosesB = await page.request.get(`${baseURL}/api/portal/servicos/diagnosticos`, {
      headers: { 'X-Portal-Vinculo': officeSwitchVinculoB },
    });
    assert.equal(diagnosesA.status(), 200);
    assert.equal(diagnosesB.status(), 200);
    const diagnosesAJson = JSON.stringify(await diagnosesA.json());
    const diagnosesBJson = JSON.stringify(await diagnosesB.json());
    assert(diagnosesAJson.includes(serviceDiagnosis), 'Office A must retain its own public service diagnosis.');
    assert(diagnosesBJson.includes(officeSwitchServiceB), 'Office B must retain its own public service diagnosis.');
    assert.equal(diagnosesBJson.includes(serviceDiagnosis), false,
      'The service diagnosis published by office A must not enter office B service projections.');
    assert.equal(diagnosesAJson.includes(officeSwitchServiceB), false,
      'The service diagnosis published by office B must not enter office A service projections.');
    const serviceStagesA = await page.request.get(`${baseURL}/api/portal/servicos/andamentos`, {
      headers: { 'X-Portal-Vinculo': officeSwitchVinculoA },
    });
    const serviceStagesB = await page.request.get(`${baseURL}/api/portal/servicos/andamentos`, {
      headers: { 'X-Portal-Vinculo': officeSwitchVinculoB },
    });
    assert.equal(serviceStagesA.status(), 200);
    assert.equal(serviceStagesB.status(), 200);
    assert.equal(JSON.stringify(await serviceStagesA.json()).includes(officeSwitchServiceOrderBNumber), false,
      'Office A must not receive the order number created for office B.');
    assert(JSON.stringify(await serviceStagesB.json()).includes(officeSwitchServiceOrderBNumber),
      'Office B must receive the service stage for its own order.');

    const quoteA = await page.request.get(`${baseURL}/api/portal/orcamentos/${quoteId}`, {
      headers: { 'X-Portal-Vinculo': officeSwitchVinculoA },
    });
    const officeAQuoteFromB = await page.request.get(`${baseURL}/api/portal/orcamentos/${quoteId}`, {
      headers: { 'X-Portal-Vinculo': officeSwitchVinculoB },
    });
    assert.equal(quoteA.status(), 200, 'Office A must retain access to its own published quote.');
    assert.equal(officeAQuoteFromB.status(), 404, 'Office B must not read a quote issued by office A.');
    const quoteB = await page.request.get(`${baseURL}/api/portal/orcamentos/${officeSwitchQuoteBId}`, {
      headers: { 'X-Portal-Vinculo': officeSwitchVinculoB },
    });
    const officeBQuoteFromA = await page.request.get(`${baseURL}/api/portal/orcamentos/${officeSwitchQuoteBId}`, {
      headers: { 'X-Portal-Vinculo': officeSwitchVinculoA },
    });
    assert.equal(quoteB.status(), 200, 'Office B must retain access to its own published quote.');
    assert.equal(officeBQuoteFromA.status(), 404, 'Office A must not read a quote issued by office B.');

    assert(documents.items.some(item => item.id === approvalDocument.id),
      'Office A must retain its issued decision receipt in the document hub.');
    const documentsB = await page.request.get(`${baseURL}/api/portal/documentos?size=50`, {
      headers: { 'X-Portal-Vinculo': officeSwitchVinculoB },
    });
    assert.equal(documentsB.status(), 200);
    const documentsBItems = (await documentsB.json()).items;
    const approvalDocumentB = documentsBItems.find(item =>
      item.tipo === 'COMPROVANTE_APROVACAO' && item.numero === officeSwitchQuoteBNumber);
    assert(approvalDocumentB, 'The office B decision must be published as its own document.');
    assert.equal(documentsBItems.some(item => item.id === approvalDocument.id), false,
      'Office B must not list office A decision receipts.');
    assert.equal(documents.items.some(item => item.numero === officeSwitchQuoteBNumber), false,
      'Office A must not list documents issued by office B.');
    const officeBReceiptPdf = await page.request.get(
      `${baseURL}/api/portal/documentos/${encodeURIComponent(approvalDocumentB.id)}/pdf?download=1`,
      { headers: { 'X-Portal-Vinculo': officeSwitchVinculoB } },
    );
    assert.equal(officeBReceiptPdf.status(), 200, 'Office B must download its own decision receipt.');
    assert.equal((await officeBReceiptPdf.body()).subarray(0, 5).toString('ascii'), '%PDF-');
    const officeBCrossReceiptPdf = await page.request.get(
      `${baseURL}/api/portal/documentos/${encodeURIComponent(approvalDocumentB.id)}/pdf?download=1`,
      { headers: { 'X-Portal-Vinculo': officeSwitchVinculoA } },
    );
    assert.equal(officeBCrossReceiptPdf.status(), 404,
      'Office A must not download a decision receipt issued by office B.');

    let officeAccountPreferenceSnapshot;
    const officeAbScreens = [
      {
        slug: 'inicio', route: '/inicio', heading: null,
        verifyA: async () => await expect(page.locator('.portal-metric-value')).toHaveText('1'),
        verifyB: async () => await expect(page.locator('.portal-metric-value')).toHaveText('2'),
      },
      {
        slug: 'agendamentos', route: '/agendamentos', heading: 'Agendamentos',
        verifyA: async () => await expect(page.getByText(appointmentRequestService, { exact: true })).toBeVisible(),
        verifyB: async () => {
          await expect(page.getByText(officeBAppointmentService, { exact: true })).toBeVisible();
          await expect(page.getByText(appointmentRequestService, { exact: true })).toHaveCount(0);
        },
      },
      {
        slug: 'veiculos', route: '/veiculos', heading: 'Meus veículos',
        verifyA: async () => {
          await expect(page.getByText(officeSwitchPlateA)).toBeVisible();
          await expect(page.getByText(officeSwitchPlateB)).toHaveCount(0);
          await expect(page.getByText(officeSwitchPlateB2)).toHaveCount(0);
        },
        verifyB: async () => {
          await expect(page.getByText(officeSwitchPlateB)).toBeVisible();
          await expect(page.getByText(officeSwitchPlateB2)).toBeVisible();
          await expect(page.getByText(officeSwitchPlateA)).toHaveCount(0);
        },
      },
      {
        slug: 'servicos', route: '/servicos', heading: 'Meus serviços',
        verifyA: async () => await expect(page.getByText(serviceDiagnosis, { exact: false })).toBeVisible(),
        verifyB: async () => {
          await expect(page.getByText(officeSwitchServiceB, { exact: false })).toBeVisible();
          await expect(page.getByRole('heading', {
            name: `Ordem de serviço ${officeSwitchServiceOrderBNumber}`, exact: true,
          })).toBeVisible();
          await expect(page.getByText(serviceDiagnosis, { exact: false })).toHaveCount(0);
        },
      },
      {
        slug: 'orcamentos', route: '/orcamentos', heading: 'Orçamentos',
        verifyA: async () => {
          await expect(page.locator('.portal-quote-card').first()).toBeVisible();
          await expect(page.getByText(quoteNumber, { exact: false })).toBeVisible();
          await expect(page.locator('.portal-quote-card').filter({ hasText: officeSwitchQuoteBNumber })).toHaveCount(0);
        },
        verifyB: async () => {
          const quoteBCard = page.locator('.portal-quote-card').filter({ hasText: officeSwitchQuoteBNumber });
          await expect(quoteBCard).toHaveCount(1);
          await expect(quoteBCard).toBeVisible();
          await expect(page.getByText(quoteNumber, { exact: false })).toHaveCount(0);
        },
      },
      {
        slug: 'documentos', route: '/documentos', heading: 'Documentos',
        verifyA: async () => {
          const approvalDocumentPath = `/api/portal/documentos/${encodeURIComponent(approvalDocument.id)}/pdf`;
          const approvalDocumentCard = page.locator('.portal-document-card').filter({
            has: page.locator(`a[href^="${approvalDocumentPath}"]`),
          });
          await expect(approvalDocumentCard).toHaveCount(1);
          await expect(approvalDocumentCard).toContainText(approvalDocument.numero);
          await expect(page.getByText(officeSwitchQuoteBNumber, { exact: false })).toHaveCount(0);
        },
        verifyB: async () => {
          const approvalDocumentBPath = `/api/portal/documentos/${encodeURIComponent(approvalDocumentB.id)}/pdf`;
          const approvalDocumentBCard = page.locator('.portal-document-card').filter({
            has: page.locator(`a[href^="${approvalDocumentBPath}"]`),
          });
          await expect(approvalDocumentBCard).toHaveCount(1);
          await expect(approvalDocumentBCard).toContainText(officeSwitchQuoteBNumber);
          const approvalDocumentAPath = `/api/portal/documentos/${encodeURIComponent(approvalDocument.id)}/pdf`;
          const approvalDocumentACard = page.locator('.portal-document-card').filter({
            has: page.locator(`a[href^="${approvalDocumentAPath}"]`),
          });
          await expect(approvalDocumentACard).toHaveCount(0);
        },
      },
      {
        slug: 'conta', route: '/conta', heading: 'Minha conta',
        verifyA: async () => {
          await expect(page.getByText(email, { exact: true })).toBeVisible();
          await expect(page.locator('.portal-pref-form input[type="checkbox"]')).toHaveCount(10);
          officeAccountPreferenceSnapshot = await page.locator('.portal-pref-form input[type="checkbox"]')
            .evaluateAll(inputs => inputs.map(input => input.checked));
        },
        verifyB: async () => {
          await expect(page.getByText(email, { exact: true })).toBeVisible();
          await expect(page.locator('.portal-pref-form input[type="checkbox"]')).toHaveCount(10);
          const preferences = await page.locator('.portal-pref-form input[type="checkbox"]')
            .evaluateAll(inputs => inputs.map(input => input.checked));
          assert.deepEqual(preferences, officeAccountPreferenceSnapshot,
            'The account-scoped communication preferences must remain identical while switching office context.');
        },
      },
    ];
    await fs.mkdir(officeAbEvidenceDirectory, { recursive: true });
    for (const screen of officeAbScreens) {
      for (const [officeId, context, verify] of [
        [officeSwitchVinculoA, 'A', screen.verifyA],
        [officeSwitchVinculoB, 'B', screen.verifyB],
      ]) {
        if (await officeSelector.inputValue() !== officeId) {
          await officeSelector.selectOption(officeId);
          await expect(officeSelector).toHaveValue(officeId);
        }
        await page.goto(`${baseURL}${screen.route}`);
        if (screen.heading) await expect(page.getByRole('heading', { name: screen.heading, exact: true })).toBeVisible();
        else await expect(page.locator('h1')).toContainText('Olá,');
        await verify();
        await page.screenshot({
          path: path.join(officeAbEvidenceDirectory, `portal-ct-ops-003-${screen.slug}-${context}.png`),
          fullPage: true,
        });
      }
    }

    await page.goto(`${baseURL}/inicio`);
    await expect(page.locator('.portal-metric-value')).toHaveText('2');
    await officeSelector.selectOption(officeSwitchVinculoA);
    await expect(officeSelector).toHaveValue(officeSwitchVinculoA);
    await expect(page.locator('.portal-metric-value')).toHaveText('1');
    await page.goto(`${baseURL}/veiculos`);
    await expect(page.getByText(officeSwitchPlateA)).toBeVisible();
    await expect(page.getByText(officeSwitchPlateB)).toHaveCount(0);
    await expect(page.getByText(officeSwitchPlateB2)).toHaveCount(0);
    await page.screenshot({ path: officeTabsScreenshotA, fullPage: true });

    const secondOfficeTab = await context.newPage();
    await secondOfficeTab.goto(`${baseURL}/veiculos`);
    const secondOfficeSelector = secondOfficeTab.getByLabel('Selecionar oficina');
    await expect(secondOfficeSelector).toBeEnabled();
    await secondOfficeSelector.selectOption(officeSwitchVinculoA);
    await expect(secondOfficeSelector).toHaveValue(officeSwitchVinculoA);
    await expect(secondOfficeTab.getByText(officeSwitchPlateA)).toBeVisible();
    await expect(secondOfficeTab.getByText(officeSwitchPlateB)).toHaveCount(0);
    await expect(secondOfficeTab.getByText(officeSwitchPlateB2)).toHaveCount(0);

    let releaseSecondTabSwitch;
    let notifySecondTabSwitchPaused;
    const secondTabSwitchPaused = new Promise(resolve => { notifySecondTabSwitchPaused = resolve; });
    const releaseSecondTabSwitchRequest = new Promise(resolve => { releaseSecondTabSwitch = resolve; });
    const secondTabSwitchPath = `**/api/portal/oficinas/${officeSwitchVinculoB}/selecionar`;
    await secondOfficeTab.route(secondTabSwitchPath, async route => {
      notifySecondTabSwitchPaused();
      await releaseSecondTabSwitchRequest;
      await route.continue();
    });
    const secondTabSwitchAction = secondOfficeSelector.selectOption(officeSwitchVinculoB);
    await secondTabSwitchPaused;
    try {
      await expect(secondOfficeTab.locator('.portal-vehicle-card')).toHaveCount(0);
      await expect(page.getByLabel('Selecionar oficina')).toHaveValue(officeSwitchVinculoA);
      await expect(page.getByText(officeSwitchPlateA)).toBeVisible();
      await expect(page.getByText(officeSwitchPlateB)).toHaveCount(0);
      await expect(page.getByText(officeSwitchPlateB2)).toHaveCount(0);
      assert.equal(await page.evaluate(() => window.sessionStorage.getItem('portal-vinculo')), officeSwitchVinculoA,
        'Selecting an office in a second tab must not change the first tab preference.');
    } finally {
      releaseSecondTabSwitch();
      await secondTabSwitchAction;
      await secondOfficeTab.unroute(secondTabSwitchPath);
    }
    await expect(secondOfficeSelector).toHaveValue(officeSwitchVinculoB);
    await expect(secondOfficeTab.getByText(officeSwitchPlateB)).toBeVisible();
    await expect(secondOfficeTab.getByText(officeSwitchPlateB2)).toBeVisible();
    await expect(secondOfficeTab.getByText(officeSwitchPlateA)).toHaveCount(0);
    await expect(page.getByLabel('Selecionar oficina')).toHaveValue(officeSwitchVinculoA);
    await expect(page.getByText(officeSwitchPlateA)).toBeVisible();
    await expect(page.getByText(officeSwitchPlateB)).toHaveCount(0);
    await expect(page.getByText(officeSwitchPlateB2)).toHaveCount(0);
    assert.equal(await page.evaluate(() => window.sessionStorage.getItem('portal-vinculo')), officeSwitchVinculoA);
    assert.equal(await secondOfficeTab.evaluate(() => window.sessionStorage.getItem('portal-vinculo')), officeSwitchVinculoB);
    await secondOfficeTab.screenshot({ path: officeTabsScreenshotB, fullPage: true });

    const kmUnmeasuredCreated = await page.request.post(`${backendURL}/v1/veiculos`, {
      headers: { Authorization: `Bearer ${patioAdminCredential}`, 'X-Tenant-Id': patioTenantId },
      data: { clienteId: Number(patioClientId), placa: unmeasuredKmPlate },
    });
    assert.equal(kmUnmeasuredCreated.status(), 201, 'A vehicle without a supplied odometer reading must be created.');
    const kmMeasuredZeroCreated = await page.request.post(`${backendURL}/v1/veiculos`, {
      headers: { Authorization: `Bearer ${patioAdminCredential}`, 'X-Tenant-Id': patioTenantId },
      data: { clienteId: Number(patioClientId), placa: measuredZeroKmPlate, quilometragemAtual: 0 },
    });
    assert.equal(kmMeasuredZeroCreated.status(), 201, 'An explicitly supplied zero reading must be accepted and recorded.');

    const mileageProjection = await page.request.get(`${baseURL}/api/portal/veiculos?page=0&size=20`, {
      headers: { 'X-Portal-Vinculo': officeSwitchVinculoA },
    });
    assert.equal(mileageProjection.status(), 200);
    const mileageProjectionBody = await mileageProjection.json();
    const mileageVehicles = mileageProjectionBody.items;
    const internalCanaries = [internalPrivacyCpf, internalPrivacyClientObservation,
      internalPrivacyVehicleObservation, internalPrivacyCommissionedName];
    const serializedVehicleProjection = JSON.stringify(mileageProjectionBody);
    for (const canary of internalCanaries) {
      assert.equal(serializedVehicleProjection.includes(canary), false,
        'The vehicle BFF projection must not include customer or workshop internal canaries.');
    }
    for (const vehicle of mileageVehicles) {
      for (const internalField of ['cpf', 'comissionado', 'comissionadoId', 'comissionado_id',
        'observacoes', 'observacoesGerais', 'observacoesInternas']) {
        assert.equal(Object.hasOwn(vehicle, internalField), false,
          `The Portal vehicle DTO must not contain ${internalField}.`);
      }
    }
    const unmeasuredVehicle = mileageVehicles.find(vehicle => vehicle.placa === unmeasuredKmPlate);
    const measuredZeroVehicle = mileageVehicles.find(vehicle => vehicle.placa === measuredZeroKmPlate);
    assert(unmeasuredVehicle, 'The current customer must see the vehicle without a measured odometer.');
    assert.equal(unmeasuredVehicle.quilometragem, null, 'A default zero must not be presented as a measurement.');
    assert.equal(unmeasuredVehicle.quilometragemRegistradaEm, null);
    assert(measuredZeroVehicle, 'The current customer must see the explicitly measured zero vehicle.');
    assert.equal(measuredZeroVehicle.quilometragem, 0, 'An explicitly recorded zero remains a valid measured value.');
    assert.ok(measuredZeroVehicle.quilometragemRegistradaEm, 'A measured zero must carry its registration time.');
    const vehicleWithRecommendation = mileageVehicles.find(vehicle => vehicle.placa === officeSwitchPlateA);
    assert(vehicleWithRecommendation, 'The authorized vehicle with maintenance information must be listed.');
    assert.equal(vehicleWithRecommendation.proximaRevisaoKm, 20000);
    assert.equal(vehicleWithRecommendation.proximaRevisaoData, '2027-05-01');
    assert.equal(unmeasuredVehicle.proximaRevisaoKm, null);
    assert.equal(unmeasuredVehicle.proximaRevisaoData, null);
    assert.equal(measuredZeroVehicle.proximaRevisaoKm, null);
    assert.equal(measuredZeroVehicle.proximaRevisaoData, null);

    await page.goto(`${baseURL}/veiculos`);
    const unmeasuredVehicleCard = page.locator('.portal-vehicle-card').filter({ hasText: unmeasuredKmPlate });
    const measuredZeroVehicleCard = page.locator('.portal-vehicle-card').filter({ hasText: measuredZeroKmPlate });
    const vehicleWithRecommendationCard = page.locator('.portal-vehicle-card').filter({ hasText: officeSwitchPlateA });
    await expect(unmeasuredVehicleCard).toHaveCount(1);
    await expect(unmeasuredVehicleCard.locator('.portal-vehicle-km')).toHaveCount(0);
    await expect(unmeasuredVehicleCard.locator('.portal-vehicle-maintenance')).toHaveCount(0);
    await expect(measuredZeroVehicleCard.locator('.portal-vehicle-km')).toHaveText('0 km');
    await expect(measuredZeroVehicleCard.locator('.portal-vehicle-maintenance')).toHaveCount(0);
    await expect(vehicleWithRecommendationCard.locator('.portal-vehicle-maintenance'))
      .toHaveText('Próxima manutenção informada pela oficina: 20.000 km · 01/05/2027');
    const vehiclePageText = await page.locator('body').innerText();
    for (const canary of internalCanaries) {
      assert.equal(vehiclePageText.includes(canary), false,
        'The customer screen must not render customer or workshop internal canaries.');
    }
    await page.screenshot({ path: mileageScreenshot, fullPage: true });
    await page.screenshot({ path: internalPrivacyScreenshot, fullPage: true });

    await page.getByRole('button', { name: 'Sair da conta' }).click();
    await page.waitForURL((url) => url.pathname === '/login');
    await page.locator('#email').fill(noInviteEmail);
    await page.locator('#password').fill(noInvitePassword);
    await page.getByRole('button', { name: /entrar na minha conta/i }).click();
    await page.waitForURL((url) => url.pathname === '/inicio', { timeout: 30_000 });
    await expect(page.locator('.portal-error')).toContainText(/não possui uma oficina com acesso ativo/i);
    const noInviteOffices = await page.request.get(`${baseURL}/api/portal/oficinas`);
    assert.equal(noInviteOffices.status(), 200);
    assert.deepEqual(await noInviteOffices.json(), [], 'Matching customer and Portal emails must not create a link without an invitation.');
    await page.screenshot({ path: noInviteScreenshot, fullPage: true });
    await page.getByRole('button', { name: 'Sair da conta' }).click();
    await page.waitForURL((url) => url.pathname === '/login');

    const activationContextA = await browser.newContext({ locale: 'pt-BR' });
    const activationContextB = await browser.newContext({ locale: 'pt-BR' });
    try {
      const activationPageA = await activationContextA.newPage();
      const activationPageB = await activationContextB.newPage();
      await Promise.all([
        activationPageA.goto(`${baseURL}/convite#token=${concurrentInviteTokenA}`),
        activationPageB.goto(`${baseURL}/convite#token=${concurrentInviteTokenB}`),
      ]);
      await Promise.all([
        expect(activationPageA.locator('#invite-name')).toBeVisible(),
        expect(activationPageB.locator('#invite-name')).toBeVisible(),
      ]);
      assert.equal(new URL(activationPageA.url()).hash, '', 'The first-time activation token must be removed from browser history.');
      assert.equal(new URL(activationPageB.url()).hash, '', 'The second activation token must be removed from browser history.');
      for (const activationPage of [activationPageA, activationPageB]) {
        await activationPage.locator('#invite-name').fill('Cliente Ativado Concorrentemente');
        await activationPage.locator('#invite-password').fill('frase de ativação concorrente do Portal 2026');
        await activationPage.locator('#invite-confirmation').fill('frase de ativação concorrente do Portal 2026');
        await activationPage.getByLabel(/Confirmo que sou o titular deste convite/).check();
      }

      let requestCount = 0;
      let releaseActivations;
      const bothRequestsReady = new Promise(resolve => { releaseActivations = resolve; });
      const synchronizeActivation = async route => {
        requestCount += 1;
        if (requestCount === 2) releaseActivations();
        await bothRequestsReady;
        await route.continue();
      };
      await Promise.all([
        activationPageA.route('**/api/portal/convites/ativar', synchronizeActivation),
        activationPageB.route('**/api/portal/convites/ativar', synchronizeActivation),
      ]);
      const activationResponseA = activationPageA.waitForResponse(response => new URL(response.url()).pathname === '/api/portal/convites/ativar');
      const activationResponseB = activationPageB.waitForResponse(response => new URL(response.url()).pathname === '/api/portal/convites/ativar');
      await Promise.all([
        activationPageA.getByRole('button', { name: /Ativar meu acesso/ }).click(),
        activationPageB.getByRole('button', { name: /Ativar meu acesso/ }).click(),
      ]);
      const [responseA, responseB] = await Promise.all([activationResponseA, activationResponseB]);
      const statuses = [responseA.status(), responseB.status()];
      assert.equal(statuses.filter(status => status === 200).length, 1, `Exactly one concurrent activation must succeed; received ${statuses.join(', ')}.`);
      assert.equal(statuses.filter(status => status === 409).length, 1, `The second activation must conflict; received ${statuses.join(', ')}.`);
      const winner = statuses[0] === 200 ? activationPageA : activationPageB;
      const loser = statuses[0] === 200 ? activationPageB : activationPageA;
      await Promise.all([
        winner.waitForURL(url => url.pathname === '/inicio', { timeout: 30_000 }),
        expect(loser.locator('.invite-error')).toContainText(/já foi utilizado|não está mais disponível/i),
      ]);
      await Promise.all([
        activationPageA.screenshot({ path: concurrentInviteScreenshotA, fullPage: true }),
        activationPageB.screenshot({ path: concurrentInviteScreenshotB, fullPage: true }),
      ]);
      const winnerSession = await winner.request.get(`${baseURL}/api/portal/sessao`);
      assert.equal(winnerSession.status(), 200, 'The successful activation must establish a Portal session.');
      assert.equal((await winnerSession.json()).conta.email, concurrentInviteEmail);
      const loserSession = await loser.request.get(`${baseURL}/api/portal/sessao`);
      assert.equal(loserSession.status(), 401, 'The rejected activation must not establish a Portal session.');
    } finally {
      await Promise.all([activationContextA.close(), activationContextB.close()]);
    }

    await page.goto(`${baseURL}/redefinir-senha#token=${resetExpiredToken}`);
    await expect(page.locator('#reset-password')).toBeEnabled();
    await page.locator('#reset-password').fill(resetPassword);
    await page.locator('#reset-confirmation').fill(resetPassword);
    const expiredResetResponse = page.waitForResponse(response => new URL(response.url()).pathname === '/api/portal/recuperacao/redefinir');
    await page.getByRole('button', { name: /Atualizar senha/ }).click();
    assert.equal((await expiredResetResponse).status(), 410, 'An expired recovery token must be rejected.');
    await expect(page.locator('.alert-error')).toContainText(/inválido ou expirou/i);
    await page.screenshot({ path: resetExpiredScreenshot, fullPage: true });

    await page.goto(`${baseURL}/redefinir-senha#token=${resetValidToken}`);
    await expect(page.locator('#reset-password')).toBeEnabled();
    await page.locator('#reset-password').fill(resetPassword);
    await page.locator('#reset-confirmation').fill(resetPassword);
    const validResetRequest = page.waitForRequest(request => new URL(request.url()).pathname === '/api/portal/recuperacao/redefinir');
    const successfulResetResponse = page.waitForResponse(response => new URL(response.url()).pathname === '/api/portal/recuperacao/redefinir');
    await page.getByRole('button', { name: /Atualizar senha/ }).click();
    const [requestToken, resetResponse] = await Promise.all([validResetRequest, successfulResetResponse]);
    assert.equal(requestToken.postDataJSON().token, resetValidToken, 'The reset form must submit the token from the email fragment.');
    assert.equal(resetResponse.status(), 204, `The valid one-time token must reset the password: ${await resetResponse.text()}`);
    await expect(page.getByRole('status')).toContainText(/Senha atualizada/i);
    assert.equal(new URL(page.url()).hash, '', 'The recovery token must not remain in the browser URL.');
    await page.screenshot({ path: resetSuccessScreenshot, fullPage: true });

    await page.goto(`${baseURL}/redefinir-senha#token=${resetValidToken}`);
    await expect(page.locator('#reset-password')).toBeEnabled();
    await page.locator('#reset-password').fill(resetPassword);
    await page.locator('#reset-confirmation').fill(resetPassword);
    const replayedResetResponse = page.waitForResponse(response => new URL(response.url()).pathname === '/api/portal/recuperacao/redefinir');
    await page.getByRole('button', { name: /Atualizar senha/ }).click();
    assert.equal((await replayedResetResponse).status(), 410, 'A consumed recovery token must not be reused.');
    await expect(page.locator('.alert-error')).toContainText(/inválido ou expirou/i);
    await page.screenshot({ path: resetReplayScreenshot, fullPage: true });

    const oldRecoverySession = await page.request.get(`${backendURL}/v1/portal/sessao`, {
      headers: { Authorization: `Bearer ${recoveryOldCredential}` },
    });
    assert.equal(oldRecoverySession.status(), 401, 'Password recovery must revoke existing Portal sessions.');
    await page.goto(`${baseURL}/login`);
    await page.locator('#email').fill(recoveryEmail);
    await page.locator('#password').fill(resetPassword);
    await page.getByRole('button', { name: /entrar na minha conta/i }).click();
    await page.waitForURL(url => url.pathname === '/inicio', { timeout: 30_000 });
    await page.getByRole('button', { name: 'Sair da conta' }).click();
    await page.waitForURL(url => url.pathname === '/login');

    await page.goto(`${baseURL}/recuperar-senha`);
    await page.locator('#recovery-email').fill(recoveryEmail);
    const existingRecoveryResponse = page.waitForResponse(response => new URL(response.url()).pathname === '/api/portal/recuperacao');
    await page.getByRole('button', { name: /Enviar instruções/ }).click();
    const existingResponse = await existingRecoveryResponse;
    assert.equal(existingResponse.status(), 202);
    await expect(page.getByRole('status')).toBeVisible();
    const existingMessage = await page.getByRole('status').innerText();
    await page.screenshot({ path: recoveryScreenshot, fullPage: true });

    await page.locator('#recovery-email').fill(recoveryUnknownEmail);
    const unknownRecoveryResponse = page.waitForResponse(response => new URL(response.url()).pathname === '/api/portal/recuperacao');
    await page.getByRole('button', { name: /Enviar instruções/ }).click();
    const unknownResponse = await unknownRecoveryResponse;
    assert.equal(unknownResponse.status(), 202);
    await expect(page.getByRole('status')).toHaveText(existingMessage);

    const changeContext = await browser.newContext({ locale: 'pt-BR' });
    const changePage = await changeContext.newPage();
    await changePage.goto(`${baseURL}/login`);
    await changePage.locator('#email').fill(changeEmail);
    await changePage.locator('#password').fill(changePassword);
    await changePage.getByRole('button', { name: /entrar na minha conta/i }).click();
    await changePage.waitForURL(url => url.pathname === '/inicio', { timeout: 30_000 });
    await changePage.goto(`${baseURL}/conta`);
    await expect(changePage.getByRole('heading', { name: 'Minha conta' })).toBeVisible();
    await expect(changePage.getByText(changeEmail, { exact: true })).toBeVisible();
    await changePage.locator('#account-new-email').fill(changeEmailTarget);
    await changePage.locator('#account-current-password').fill(`${changePassword}-incorreta`);
    const rejectedChange = changePage.waitForResponse(response => new URL(response.url()).pathname === '/api/portal/conta/email');
    await changePage.getByRole('button', { name: /Solicitar alteração/i }).click();
    assert.equal((await rejectedChange).status(), 403, 'An incorrect current password must reject the email change.');
    await expect(changePage.locator('.alert-error[role="alert"]')).toContainText(/senha atual não confere/i);
    await changePage.locator('#account-current-password').fill(changePassword);
    const requestedChange = changePage.waitForResponse(response => new URL(response.url()).pathname === '/api/portal/conta/email');
    await changePage.getByRole('button', { name: /Solicitar alteração/i }).click();
    assert.equal((await requestedChange).status(), 202, 'A reauthenticated email change must be registered.');
    await expect(changePage.getByRole('status')).toContainText(/confirmação pelo link de verificação/i);
    const unchangedSession = await changePage.request.get(`${baseURL}/api/portal/sessao`);
    assert.equal(unchangedSession.status(), 200, 'An email change must wait for confirmation before changing the account.');
    assert.equal((await unchangedSession.json()).conta.email, changeEmail);
    await changePage.screenshot({ path: changeEmailScreenshot, fullPage: true });
    await changeContext.close();

    const confirmationContext = await browser.newContext({ locale: 'pt-BR' });
    const confirmationPage = await confirmationContext.newPage();
    const emailConfirmation = confirmationPage.waitForResponse(response =>
      new URL(response.url()).pathname === '/api/portal/conta/email/confirmar');
    await confirmationPage.goto(`${baseURL}/confirmar-email#token=${confirmationEmailToken}`);
    const emailConfirmationResponse = await emailConfirmation;
    assert.equal(emailConfirmationResponse.status(), 204, 'A valid email confirmation token must update the account.');
    await expect(confirmationPage.getByRole('status')).toContainText(/Novo e-mail confirmado/i);
    assert.equal(new URL(confirmationPage.url()).hash, '', 'The confirmation token must be removed from browser history.');
    assert.equal((await confirmationContext.cookies()).some(cookie => cookie.name === 'nt_portal_session'), false,
      'Email confirmation must not leave an authenticated session in this browser.');
    const revokedEmailSession = await confirmationPage.request.get(`${backendURL}/v1/portal/sessao`, {
      headers: { Authorization: `Bearer ${confirmationEmailOldCredential}` },
    });
    assert.equal(revokedEmailSession.status(), 401, 'Confirming an email change must invalidate existing credentials.');
    await confirmationPage.screenshot({ path: confirmationEmailScreenshot, fullPage: true });
    await confirmationContext.close();

    const revocationContext = await browser.newContext({ locale: 'pt-BR' });
    try {
      const revocationPage = await revocationContext.newPage();
      await revocationPage.goto(`${baseURL}/login`);
      await revocationPage.locator('#email').fill(email);
      await revocationPage.locator('#password').fill(resetPassword);
      await revocationPage.getByRole('button', { name: /entrar na minha conta/i }).click();
      try {
        await revocationPage.waitForURL(url => url.pathname === '/inicio', { timeout: 30_000 });
      } catch {
        throw new Error(`Portal login for CT-PAT-024 did not reach /inicio: ${revocationPage.url()} ${await revocationPage.locator('.alert-error').innerText().catch(() => 'no visible login error')}`);
      }
      const activeSessionCookie = (await revocationContext.cookies(baseURL))
        .find(cookie => cookie.name === 'nt_portal_session');
      assert(activeSessionCookie?.value, 'The fresh Portal session must provide its HttpOnly credential cookie.');
      const activeCredentialForRevocation = activeSessionCookie.value;
      const directSessionBeforeRevocation = await revocationPage.request.get(`${backendURL}/v1/portal/sessao`, {
        headers: { Authorization: `Bearer ${activeCredentialForRevocation}` },
      });
      assert.equal(directSessionBeforeRevocation.status(), 200,
        'The credential used for the post-revocation API check must be active before revocation.');
      const quotePdfBeforeLinkRevocation = await revocationPage.request.get(
        `${baseURL}/api/portal/documentos/${encodeURIComponent(publishedQuoteDocument.id)}/pdf?download=1`,
        { headers: { 'X-Portal-Vinculo': officeSwitchVinculoA } },
      );
      assert.equal(quotePdfBeforeLinkRevocation.status(), 200,
        'The active Portal link must download its published quote before revocation.');
      assert.match(quotePdfBeforeLinkRevocation.headers()['content-type'] || '', /application\/pdf/i);
      assert.equal((await quotePdfBeforeLinkRevocation.body()).subarray(0, 5).toString('ascii'), '%PDF-');
      const activeMediaBeforeRevocation = await revocationPage.request.get(
        `${baseURL}/api/portal/veiculos/${patioVehicleId}/midias/${patioPublishedMediaId}/arquivo?vinculo=${encodeURIComponent(officeSwitchVinculoA)}`,
      );
      assert.equal(activeMediaBeforeRevocation.status(), 200, 'The active Portal link must download published media before revocation.');
      assert.match(activeMediaBeforeRevocation.headers()['content-type'] || '', /^image\/png/i);
      const revokeLink = await revocationPage.request.patch(
        `${backendURL}/v1/clientes/${patioClientId}/acesso-portal/${officeSwitchVinculoA}/estado`,
        {
          headers: {
            Authorization: `Bearer ${patioAdminCredential}`,
            'X-Tenant-Id': patioTenantId,
            Origin: backendURL,
            Referer: `${backendURL}/`,
          },
          data: { estado: 'REVOGADO', motivo: 'CT-PAT-024 revogação após download permitido' },
        },
      );
      assert.equal(revokeLink.status(), 200, 'The internal administrator must revoke the vehicle Portal link.');
      assert.equal((await revokeLink.json()).data.estado, 'REVOGADO');
      const activeAccountSession = await revocationPage.request.get(`${baseURL}/api/portal/sessao`);
      assert.equal(activeAccountSession.status(), 200, 'Revoking one link must not revoke the customer account session.');
      const mediaListAfterRevocation = await revocationPage.request.get(`${baseURL}/api/portal/veiculos/${patioVehicleId}/midias`, {
        headers: { 'X-Portal-Vinculo': officeSwitchVinculoA },
      });
      assert.equal(mediaListAfterRevocation.status(), 403, 'A revoked link must immediately lose Portal media list access.');
      const mediaDownloadAfterRevocation = await revocationPage.request.get(
        `${baseURL}/api/portal/veiculos/${patioVehicleId}/midias/${patioPublishedMediaId}/arquivo?vinculo=${encodeURIComponent(officeSwitchVinculoA)}`,
      );
      assert.equal(mediaDownloadAfterRevocation.status(), 403, 'A revoked link must immediately lose Portal media download access.');
      assert.match(mediaDownloadAfterRevocation.headers()['content-type'] || '', /application\/json/i);
      assert.equal((await mediaDownloadAfterRevocation.text()).includes(patioPublishedMediaName), false,
        'A revoked-link response must not reveal the media name.');
      const quotePdfAfterLinkRevocation = await revocationPage.request.get(
        `${baseURL}/api/portal/documentos/${encodeURIComponent(publishedQuoteDocument.id)}/pdf?download=1`,
        { headers: { 'X-Portal-Vinculo': officeSwitchVinculoA } },
      );
      assert.equal(quotePdfAfterLinkRevocation.status(), 403,
        'A revoked Portal link must immediately lose published quote PDF access.');
      assert.doesNotMatch(quotePdfAfterLinkRevocation.headers()['content-type'] || '', /application\/pdf/i);
      assert.notEqual((await quotePdfAfterLinkRevocation.body()).subarray(0, 5).toString('ascii'), '%PDF-');
      const quotePdfApiAfterLinkRevocation = await revocationPage.request.get(
        `${backendURL}/v1/portal/documentos/revisoes/${encodeURIComponent(publishedQuoteDocument.id.slice(2))}/pdf`,
        { headers: { Authorization: `Bearer ${activeCredentialForRevocation}`, 'X-Portal-Vinculo': officeSwitchVinculoA } },
      );
      assert.equal(quotePdfApiAfterLinkRevocation.status(), 403,
        'The real Portal API must immediately deny published quote PDFs after link revocation.');
      assert.doesNotMatch(quotePdfApiAfterLinkRevocation.headers()['content-type'] || '', /application\/pdf/i);
    } finally {
      await revocationContext.close();
    }
    await context.close();
  } finally {
    await browser.close();
  }
  process.stdout.write('Portal Playwright real-auth flow passed.\n');
}

main().catch((error) => {
  process.stderr.write(`${error.stack || error.message}\n`);
  process.exitCode = 1;
});
