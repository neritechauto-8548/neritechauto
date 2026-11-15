import { expect, test } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

test('Informativos: CRUD autenticado, filtros, destinatários, notificação e estados visuais', async ({ browser }) => {
  test.setTimeout(180_000);
  const baseUrl = process.env.INFORMATIVOS_BASE_URL ?? 'http://localhost:4200';
  const evidenceDir = path.resolve(process.cwd(), '..', 'qa-referencias', 'informativos', 'evidencias');
  const localAppData = process.env.LOCALAPPDATA ?? process.env.TEMP ?? process.cwd();
  const storageStatePath = path.join(localAppData, 'neritechauto-informativos-auth.json');
  const login = process.env.NT_TEST_USER;
  const password = process.env.NT_TEST_PASSWORD;
  if (!login || !password) throw new Error('NT_TEST_USER e NT_TEST_PASSWORD precisam estar definidos no processo de teste.');
  fs.mkdirSync(evidenceDir, { recursive: true });

  const loginContext = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const loginPage = await loginContext.newPage();
  const authFailures: string[] = [];
  loginPage.on('response', async response => {
    if (response.status() >= 400 && /\/api\//.test(response.url())) {
      const payload = await response.json().catch(() => null);
      const detail = payload && typeof payload === 'object' ? (payload.message ?? payload.error ?? payload.status) : null;
      authFailures.push(`${response.status()} ${new URL(response.url()).pathname}${detail ? `: ${detail}` : ''}`);
    }
  });
  await loginPage.goto(`${baseUrl}/auth/login`, { waitUntil: 'domcontentloaded' });
  await loginPage.locator('#email').fill(login);
  await loginPage.locator('#password').fill(password);
  await loginPage.getByRole('button', { name: /Acessar/ }).click();
  try {
    await loginPage.waitForURL(/\/home(?:[/?#]|$)/, { timeout: 12_000 });
  } catch {
    const alert = await loginPage.getByRole('alert').textContent().catch(() => '');
    throw new Error(`Login did not establish the session. Alert=${alert?.trim() ?? ''}; responses=${authFailures.join(' | ')}`);
  }
  await expect(loginPage.locator('#email')).toHaveCount(0);
  await expect(loginPage.getByRole('button', { name: /Abrir menu do usuário: Josilene M Lucena/ })).toBeVisible({ timeout: 30_000 });
  await loginContext.storageState({ path: storageStatePath });
  const context = loginContext;
  const page = loginPage;
  await page.setViewportSize({ width: 1229, height: 461 });
  const sufixo = `${Date.now()}`;
  const mensagem = `TESTE_MVP_Informativo_${sufixo}`;
  let informativoId: number | null = null;
  const notificacaoIds: number[] = [];

  const api = async (url: string, method = 'GET') => page.evaluate(async ({ url, method }) => {
    const tokenState = JSON.parse(localStorage.getItem('ng-matero-token') ?? '{}');
    const token = tokenState.access_token;
    const payload = token?.split('.')[1];
    const claims = payload ? JSON.parse(atob(payload.replace(/-/g, '+').replace(/_/g, '/'))) : {};
    const tenant = claims.empresaId ?? claims.tenantId ?? localStorage.getItem('empresaId') ?? localStorage.getItem('tenantId');
    const response = await fetch(url, {
      method,
      headers: { Authorization: `Bearer ${token}`, 'X-Tenant-Id': tenant ?? '' }
    });
    const text = await response.text();
    return { status: response.status, body: text ? JSON.parse(text) : null };
  }, { url, method });

  try {
    await page.goto(`${baseUrl}/configuracoes/informativos`, { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { name: 'Informativos', exact: true })).toBeVisible({ timeout: 30_000 });
    const anteriores = await api(`${baseUrl}/api/v1/informativos`);
    expect(anteriores.status).toBe(200);
    for (const item of anteriores.body.data.filter((item: { mensagem: string }) => item.mensagem.startsWith('TESTE_MVP_Informativo_'))) {
      await api(`${baseUrl}/api/v1/informativos/${item.id}`, 'DELETE');
    }
    const notificacoesAnteriores = await api(`${baseUrl}/api/v1/comunicacao/notificacoes?empresaId=12&page=0&size=100&sort=dataCadastro,desc`);
    expect(notificacoesAnteriores.status).toBe(200);
    for (const item of notificacoesAnteriores.body.data.content.filter((item: { mensagem: string }) => item.mensagem.startsWith('TESTE_MVP_Informativo_'))) {
      await api(`${baseUrl}/api/v1/comunicacao/notificacoes/${item.id}`, 'DELETE');
    }
    await page.goto(`${baseUrl}/configuracoes/informativos`, { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { name: 'Informativos', exact: true })).toBeVisible({ timeout: 30_000 });
    await expect(page.getByText('Nenhum informativo cadastrado')).toBeVisible({ timeout: 30_000 });
    await page.locator('main.nt-info-page').screenshot({ path: path.join(evidenceDir, 'REF-001-lista-vazia.png') });

    await page.setViewportSize({ width: 824, height: 924 });
    await page.getByRole('button', { name: /Novo informativo/ }).click();
    const drawer = page.getByRole('dialog', { name: 'Novo informativo' });
    await expect(drawer).toBeVisible();
    await drawer.getByRole('button', { name: 'Cancelar' }).click();
    await expect(drawer).toHaveCount(0);
    await expect(page.locator('tbody tr')).toHaveCount(0);
    await page.getByRole('button', { name: /Novo informativo/ }).click();
    await expect(drawer).toBeVisible();
    await expect(drawer.getByText('Máximo de 1000 caracteres')).toBeVisible();
    await expect(drawer.locator('textarea[name="mensagem"]')).toHaveAttribute('maxlength', '1000');
    await page.locator('input[name="data"]').fill('2026-11-13');
    await page.locator('p-select[name="responsavel"]').click();
    await page.locator('.p-select-option').filter({ hasText: 'Josilene M Lucena' }).click();
    await page.locator('textarea[name="mensagem"]').fill(mensagem);
    await page.locator('p-multiselect[name="grupos"]').click();
    await page.locator('.p-multiselect-option').filter({ hasText: /^ADMIN$/ }).click();
    await page.locator('textarea[name="mensagem"]').click();
    await page.locator('p-multiselect[name="usuarios"]').click();
    const destinatario = page.locator('.p-multiselect-option').filter({ hasText: /^Josilene M Lucena$/ });
    await expect(destinatario).toBeVisible();
    await destinatario.click({ force: true });
    await page.locator('textarea[name="mensagem"]').click();
    await expect(page.locator('p-multiselect[name="usuarios"]')).toContainText('Josilene M Lucena');
    await page.locator('.nt-info-drawer').screenshot({ path: path.join(evidenceDir, 'REF-002-drawer-novo.png') });

    const postPromise = page.waitForResponse(response => response.request().method() === 'POST' && /\/api\/v1\/informativos$/.test(response.url()));
    await drawer.getByRole('button', { name: /Cadastrar informativo/ }).click();
    const postResponse = await postPromise;
    expect(postResponse.status()).toBe(201);
    const postEnvelope = await postResponse.json();
    const created = postEnvelope.data;
    informativoId = created.id;
    expect(created.mensagem).toBe(mensagem);
    expect(created.destinatarios.some((item: { usuarioId: number }) => item.usuarioId === 14)).toBeTruthy();

    await expect(page.getByText(mensagem, { exact: true })).toBeVisible();
    const toastCadastro = page.locator('.nt-toast-config .p-toast-message').filter({ hasText: 'Informativo cadastrado.' });
    await toastCadastro.locator('.p-toast-close-button').click();
    await expect(toastCadastro).toHaveCount(0);
    const fetched = await api(`${baseUrl}/api/v1/informativos/${informativoId}`);
    expect(fetched.status).toBe(200);
    expect(fetched.body.data.mensagem).toBe(mensagem);
    expect(fetched.body.data.destinatarios.some((item: { usuarioId: number; grupoId: number | null }) => item.usuarioId === 14 && item.grupoId === 15)).toBeTruthy();

    const notifications = await api(`${baseUrl}/api/v1/comunicacao/notificacoes/me?page=0&size=100&sort=dataCadastro,desc`);
    expect(notifications.status).toBe(200);
    const notification = notifications.body.data.content.find((item: { mensagem: string; categoria: string }) => item.mensagem === mensagem && item.categoria === 'INFORMATIVO');
    expect(notification).toBeTruthy();
    const notificationsAll = await api(`${baseUrl}/api/v1/comunicacao/notificacoes?empresaId=12&page=0&size=100&sort=dataCadastro,desc`);
    expect(notificationsAll.status).toBe(200);
    notificacaoIds.push(...notificationsAll.body.data.content
      .filter((item: { mensagem: string; categoria: string }) => item.mensagem === mensagem && item.categoria === 'INFORMATIVO')
      .map((item: { id: number }) => item.id));
    expect(notificacaoIds.length).toBeGreaterThan(0);

    await page.setViewportSize({ width: 1214, height: 425 });
    await page.locator('input[aria-label="Pesquisar pela mensagem"]').fill(mensagem);
    await expect(page.locator('tbody tr')).toHaveCount(1);
    await page.locator('main.nt-info-page').screenshot({ path: path.join(evidenceDir, 'REF-003-lista-preenchida.png') });

    await page.locator('main.nt-info-page select').first().selectOption({ label: 'Josilene M Lucena' });
    await page.locator('input[aria-label="Filtrar por data"]').fill('2026-11-13');
    await expect(page.locator('tbody tr')).toHaveCount(1);
    await page.locator('input[aria-label="Pesquisar pela mensagem"]').fill('TESTE_MVP_sem_correspondencia');
    await expect(page.getByText('Nenhum informativo cadastrado')).toBeVisible();
    await page.locator('input[aria-label="Pesquisar pela mensagem"]').fill('');
    await expect(page.locator('tbody tr')).toHaveCount(1);

    await page.setViewportSize({ width: 842, height: 484 });
    await page.locator('tbody tr').getByRole('button', { name: /Visualizar informativo/ }).click();
    const detalhe = page.getByRole('dialog', { name: 'Informativo' });
    await expect(detalhe).toBeVisible();
    await expect(detalhe.getByText(mensagem, { exact: true })).toBeVisible();
    await expect(detalhe.getByText('13/11/2026', { exact: true })).toBeVisible();
    await page.locator('.nt-info-detail').screenshot({ path: path.join(evidenceDir, 'REF-004-modal-visualizacao.png') });
    await page.keyboard.press('Escape');

    await page.setViewportSize({ width: 1214, height: 425 });
    await page.locator('input[aria-label="Pesquisar pela mensagem"]').fill(mensagem);
    const deletePromise = page.waitForResponse(response => response.request().method() === 'DELETE' && response.url().endsWith(`/api/v1/informativos/${informativoId}`));
    await page.locator('tbody tr').getByRole('button', { name: /Excluir informativo/ }).click();
    await page.getByRole('button', { name: 'Excluir informativo', exact: true }).last().click();
    expect((await deletePromise).status()).toBe(204);
    await expect(page.getByText('Nenhum informativo cadastrado')).toBeVisible();

    for (const id of notificacaoIds) {
      const cleanup = await api(`${baseUrl}/api/v1/comunicacao/notificacoes/${id}`, 'DELETE');
      expect(cleanup.status).toBe(204);
    }
    notificacaoIds.length = 0;
    await page.setViewportSize({ width: 320, height: 800 });
    await expect(page.locator('main.nt-info-page')).toBeVisible();
    expect(await page.locator('main.nt-info-page').evaluate(element => element.scrollWidth <= element.clientWidth)).toBeTruthy();
  } finally {
    if (informativoId !== null) {
      await api(`${baseUrl}/api/v1/informativos/${informativoId}`, 'DELETE').catch(() => undefined);
    }
    for (const id of notificacaoIds) {
      await api(`${baseUrl}/api/v1/comunicacao/notificacoes/${id}`, 'DELETE').catch(() => undefined);
    }
    await context.close();
  }
});
