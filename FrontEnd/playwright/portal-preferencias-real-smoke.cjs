const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const { chromium, expect } = require('@playwright/test');

async function main() {
  const baseURL = process.env.PORTAL_E2E_BASE_URL;
  const email = process.env.PORTAL_E2E_EMAIL;
  const password = process.env.PORTAL_E2E_PASSWORD;
  const desktopScreenshot = process.env.PORTAL_E2E_DESKTOP_SCREENSHOT;
  const mobileScreenshot = process.env.PORTAL_E2E_MOBILE_SCREENSHOT;
  for (const [name, value] of Object.entries({ baseURL, email, password, desktopScreenshot, mobileScreenshot })) {
    assert.ok(value, `Missing required environment value: ${name}`);
  }

  const browser = await chromium.launch({
    headless: true,
    executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || '/usr/bin/chromium',
  });
  try {
    const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, locale: 'pt-BR' });
    const page = await context.newPage();
    await page.goto(`${baseURL}/login?next=%2Fconta`);
    await page.locator('#email').fill(email);
    await page.locator('#password').fill(password);
    await Promise.all([
      page.waitForURL((url) => url.pathname === '/conta', { timeout: 30_000 }),
      page.getByRole('button', { name: /entrar na minha conta/i }).click(),
    ]);

    await expect(page.getByRole('heading', { name: 'Minha conta', exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Preferências de comunicação', exact: true })).toBeVisible();
    const checkboxes = page.getByRole('checkbox');
    await expect(checkboxes).toHaveCount(10);

    const agendamentoPortal = page.getByRole('checkbox', {
      name: 'Receber atualizações de agendamentos no Portal',
    });
    await expect(agendamentoPortal).toBeChecked();
    await agendamentoPortal.uncheck();
    await page.getByRole('button', { name: 'Salvar preferências' }).click();
    await expect(page.getByText('Preferências salvas.', { exact: true })).toBeVisible();

    const response = await page.request.get(`${baseURL}/api/portal/preferencias`);
    assert.equal(response.status(), 200, 'The authenticated BFF did not return preferences.');
    assert.match(response.headers()['cache-control'] || '', /no-store/i, 'Preferences must not be cached.');
    const saved = await response.json();
    assert.equal(saved.versao, 1, 'The browser must observe the incremented preference version.');
    assert.equal(saved.itens.length, 10, 'Only the ten operational preferences should be configurable.');
    assert.equal(saved.itens.find((item) => item.finalidade === 'AGENDAMENTO' && item.canal === 'PORTAL')?.habilitada,
      false, 'The BFF did not return the saved preference.');
    assert.equal(saved.itens.some((item) => item.finalidade === 'SEGURANCA'), false,
      'Security communications must not be configurable.');

    const theme = page.getByRole('combobox', { name: 'Tema da interface' });
    const root = page.locator('html');
    await expect(theme).toHaveValue('system');
    await page.emulateMedia({ colorScheme: 'light' });
    await expect(root).toHaveAttribute('data-theme', 'light');
    await theme.selectOption('dark');
    await expect(root).toHaveAttribute('data-theme', 'dark');
    const manualDarkScreenshot = desktopScreenshot.replace(/\.png$/i, '-manual-dark.png');
    await fs.mkdir(require('node:path').dirname(manualDarkScreenshot), { recursive: true });
    await page.screenshot({ path: manualDarkScreenshot, fullPage: true });
    await page.emulateMedia({ colorScheme: 'light' });
    await expect(root).toHaveAttribute('data-theme', 'dark');
    await page.reload();
    await expect(theme).toHaveValue('dark');
    await expect(root).toHaveAttribute('data-theme', 'dark');
    await theme.selectOption('light');
    await expect(root).toHaveAttribute('data-theme', 'light');
    await page.emulateMedia({ colorScheme: 'dark' });
    await expect(root).toHaveAttribute('data-theme', 'light');
    await page.reload();
    await expect(theme).toHaveValue('light');
    await expect(root).toHaveAttribute('data-theme', 'light');
    await theme.selectOption('system');
    await page.emulateMedia({ colorScheme: 'dark' });
    await expect(root).toHaveAttribute('data-theme', 'dark');
    await page.emulateMedia({ colorScheme: 'light' });
    await expect(root).toHaveAttribute('data-theme', 'light');

    const navigation = page.getByRole('navigation', { name: 'Navegação do Portal' });
    await expect(navigation.getByRole('link')).toHaveCount(7);
    const destinations = [
      { href: '/inicio', label: 'Início' },
      { href: '/agendamentos', label: 'Agendamentos' },
      { href: '/veiculos', label: 'Meus veículos' },
      { href: '/servicos', label: 'Meus serviços' },
      { href: '/orcamentos', label: 'Orçamentos' },
      { href: '/documentos', label: 'Documentos' },
      { href: '/conta', label: 'Minha conta' },
    ];
    await page.locator('.portal-logout').focus();
    for (const destination of destinations) {
      await page.keyboard.press('Tab');
      const link = navigation.getByRole('link', { name: destination.label, exact: true });
      await expect(link).toBeFocused();
      assert.equal(await link.evaluate((element) => element.matches(':focus-visible')), true,
        `Keyboard focus is not visible on ${destination.label}.`);
      await Promise.all([
        page.waitForURL((url) => url.pathname === destination.href, { timeout: 15_000 }),
        page.keyboard.press('Enter'),
      ]);
      await expect(link).toHaveAttribute('aria-current', 'page');
    }

    await fs.mkdir(require('node:path').dirname(desktopScreenshot), { recursive: true });
    await page.screenshot({ path: desktopScreenshot, fullPage: true });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Preferências de comunicação', exact: true })).toBeVisible();
    await expect(agendamentoPortal).not.toBeChecked();
    const dimensions = await page.evaluate(() => ({
      viewport: document.documentElement.clientWidth,
      content: document.documentElement.scrollWidth,
    }));
    assert.ok(dimensions.content <= dimensions.viewport,
      `Mobile layout overflows horizontally: ${JSON.stringify(dimensions)}`);
    await page.emulateMedia({ colorScheme: 'dark' });
    await expect(root).toHaveAttribute('data-theme', 'dark');
    const systemDarkScreenshot = mobileScreenshot.replace(/\.png$/i, '-system-dark.png');
    await fs.mkdir(require('node:path').dirname(systemDarkScreenshot), { recursive: true });
    await page.screenshot({ path: systemDarkScreenshot, fullPage: true });
    await page.emulateMedia({ colorScheme: 'light' });
    await expect(root).toHaveAttribute('data-theme', 'light');
    await fs.mkdir(require('node:path').dirname(mobileScreenshot), { recursive: true });
    await page.screenshot({ path: mobileScreenshot, fullPage: true });
    await context.close();
  } finally {
    await browser.close();
  }
}

main().catch((error) => {
  console.error(error?.stack || String(error));
  process.exitCode = 1;
});
