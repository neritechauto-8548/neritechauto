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

    for (const width of [320, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      for (const destination of destinations) {
        await page.goto(`${baseURL}${destination.href}`, { waitUntil: 'domcontentloaded' });
        await expect(page.locator('.portal-page-heading h1')).toBeVisible();
        await expect(page.locator('.portal-status')).toHaveCount(0, { timeout: 10_000 });
        const current = page.getByRole('navigation', { name: 'Navegação do Portal' })
          .getByRole('link', { name: destination.label, exact: true });
        await expect(current).toHaveAttribute('aria-current', 'page');
        const dimensions = await page.evaluate(() => ({
          viewport: document.documentElement.clientWidth,
          document: document.documentElement.scrollWidth,
          body: document.body.scrollWidth,
        }));
        assert.ok(Math.max(dimensions.document, dimensions.body) <= dimensions.viewport,
          `Horizontal overflow on ${destination.href} at ${width}px: ${JSON.stringify(dimensions)}`);
      }
      if (width === 320 || width === 768) {
        const viewportScreenshot = mobileScreenshot.replace(/mobile-390\.png$/i, `${width}.png`);
        await fs.mkdir(require('node:path').dirname(viewportScreenshot), { recursive: true });
        await page.screenshot({ path: viewportScreenshot, fullPage: true });
      }
    }

    await page.setViewportSize({ width: 320, height: 844 });
    await page.goto(`${baseURL}/inicio`, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('.portal-page-heading h1')).toBeVisible();
    const mobileNavigation = page.getByRole('navigation', { name: 'Navegação do Portal' });
    const finalDestination = mobileNavigation.getByRole('link', { name: 'Minha conta', exact: true });
    const initialScroll = await mobileNavigation.evaluate((element) => ({
      left: element.scrollLeft,
      client: element.clientWidth,
      scroll: element.scrollWidth,
    }));
    assert.ok(initialScroll.scroll > initialScroll.client,
      `The mobile navigation is expected to overflow horizontally: ${JSON.stringify(initialScroll)}`);
    assert.equal(initialScroll.left, 0, 'The touch scenario must start at the first menu item.');
    const navigationBounds = await mobileNavigation.boundingBox();
    assert.ok(navigationBounds, 'The mobile navigation must have a rendered hit area.');
    const touch = await context.newCDPSession(page);
    const touchY = navigationBounds.y + navigationBounds.height / 2;
    for (let attempt = 0; attempt < 3; attempt++) {
      const finalVisible = await finalDestination.evaluate((link) => {
        const linkRect = link.getBoundingClientRect();
        const navRect = link.closest('nav').getBoundingClientRect();
        return linkRect.left >= navRect.left && linkRect.right <= navRect.right;
      });
      if (finalVisible) break;
      const startX = navigationBounds.x + navigationBounds.width - 18;
      await touch.send('Input.dispatchTouchEvent', {
        type: 'touchStart', touchPoints: [{ id: 1, x: startX, y: touchY }],
      });
      for (const x of [startX - 90, startX - 180, navigationBounds.x + 18]) {
        await touch.send('Input.dispatchTouchEvent', {
          type: 'touchMove', touchPoints: [{ id: 1, x, y: touchY }],
        });
      }
      await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await page.waitForFunction(() => {
        const nav = document.querySelector('nav[aria-label="Navegação do Portal"]');
        return nav && nav.scrollLeft > 0;
      }, null, { timeout: 2_000 }).catch(() => {});
    }
    const finalVisible = await finalDestination.evaluate((link) => {
      const linkRect = link.getBoundingClientRect();
      const navRect = link.closest('nav').getBoundingClientRect();
      return linkRect.left >= navRect.left && linkRect.right <= navRect.right;
    });
    assert.equal(finalVisible, true, 'Native touch scrolling must reveal the final menu destination.');
    const finalBounds = await finalDestination.boundingBox();
    assert.ok(finalBounds, 'The final menu link must remain hit-testable after touch scrolling.');
    await touch.send('Input.dispatchTouchEvent', {
      type: 'touchStart', touchPoints: [{ id: 1, x: finalBounds.x + finalBounds.width / 2, y: finalBounds.y + finalBounds.height / 2 }],
    });
    await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await page.waitForURL((url) => url.pathname === '/conta', { timeout: 15_000 });
    await expect(finalDestination).toHaveAttribute('aria-current', 'page');
    const scrolledNavigationScreenshot = mobileScreenshot.replace(/mobile-390\.png$/i, 'mobile-320-nav-scrolled.png');
    await fs.mkdir(require('node:path').dirname(scrolledNavigationScreenshot), { recursive: true });
    await page.screenshot({ path: scrolledNavigationScreenshot, fullPage: true });
    await touch.detach();

    await page.setViewportSize({ width: 1440, height: 1000 });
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
