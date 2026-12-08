const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const { chromium, expect } = require('@playwright/test');

async function assertTextContrast(locator, label, minimum = 4.5, pseudo = null) {
  await expect(locator).toBeVisible();
  const contrast = await locator.evaluate((element, pseudoElement) => {
    const channels = (value) => {
      const numbers = value.match(/[\d.]+/g)?.map(Number) || [];
      if (numbers.length < 3) return null;
      return { r: numbers[0], g: numbers[1], b: numbers[2], a: numbers.length > 3 ? numbers[3] : 1 };
    };
    const style = window.getComputedStyle(element, pseudoElement);
    const foreground = channels(style.color);
    if (!foreground) throw new Error(`${element.tagName} has no measurable computed foreground color.`);
    let effectiveOpacity = Number(style.opacity || 1);
    let background = null;
    for (let ancestor = element; ancestor; ancestor = ancestor.parentElement) {
      if (ancestor !== element) effectiveOpacity *= Number(window.getComputedStyle(ancestor).opacity || 1);
      const candidate = channels(window.getComputedStyle(ancestor).backgroundColor);
      if (candidate && candidate.a >= 0.99) {
        background = candidate;
        break;
      }
    }
    if (!background) throw new Error(`${element.tagName} has no opaque background ancestor for contrast measurement.`);
    const luminance = ({ r, g, b }) => {
      const linear = [r, g, b].map((channel) => {
        const value = channel / 255;
        return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
    };
    const foregroundLum = luminance(foreground);
    const backgroundLum = luminance(background);
    return {
      foreground: style.color,
      foregroundAlpha: foreground.a,
      background: `rgb(${background.r}, ${background.g}, ${background.b})`,
      opacity: effectiveOpacity,
      ratio: (Math.max(foregroundLum, backgroundLum) + 0.05)
        / (Math.min(foregroundLum, backgroundLum) + 0.05),
    };
  }, pseudo);
  assert.ok(contrast.ratio >= minimum,
    `${label} contrast ${contrast.ratio.toFixed(2)}:1 is below ${minimum}:1 (${contrast.foreground} on ${contrast.background}).`);
  assert.ok(contrast.opacity >= 0.99, `${label} effective opacity is ${contrast.opacity}.`);
  assert.ok(contrast.foregroundAlpha >= 0.99,
    `${label} foreground alpha is ${contrast.foregroundAlpha}; translucent text is not scored without compositing.`);
  console.log(`Contrast verified: ${label}, ${contrast.ratio.toFixed(2)}:1.`);
}

async function verifyKeyboardFocusOrder(page, route) {
  const targets = await page.evaluate(() => {
    const selector = 'a[href],button:not([disabled]),input:not([disabled]):not([type="hidden"]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';
    return Array.from(document.querySelectorAll(selector)).filter((element) => {
      const style = window.getComputedStyle(element);
      const bounds = element.getBoundingClientRect();
      return style.display !== 'none' && style.visibility !== 'hidden' && style.opacity !== '0'
        && bounds.width > 0 && bounds.height > 0;
    }).map((element, index) => {
      element.setAttribute('data-neritech-focus-index', String(index));
      return {
        index,
        tag: element.tagName.toLowerCase(),
        type: element.getAttribute('type') || '',
        id: element.id || '',
        label: element.getAttribute('aria-label') || Array.from(element.labels || [])
          .map((label) => label.textContent.trim()).filter(Boolean).join(' / '),
      };
    });
  });
  assert.ok(targets.length > 0, `No focusable controls were found on ${route}.`);

  await page.evaluate(() => document.activeElement?.blur());
  for (let index = 0; index < targets.length; index++) {
    let segmentedFieldTabs = 0;
    while (true) {
      await page.keyboard.press('Tab');
      const active = await page.evaluate(() => ({
        index: document.activeElement?.getAttribute('data-neritech-focus-index'),
        focusVisible: document.activeElement?.matches(':focus-visible') ?? false,
        element: document.activeElement?.tagName.toLowerCase(),
      }));
      if (active.index === String(index)) {
        assert.equal(active.focusVisible, true,
          `Keyboard focus is not visible on ${route} ${JSON.stringify(targets[index])}.`);
        break;
      }

      const previousTarget = targets[Number(active.index)];
      assert.ok(previousTarget && ['date', 'time'].includes(previousTarget.type)
        && Number(active.index) === index - 1,
      `Unexpected Tab order on ${route} at ${index}/${targets.length}: ${JSON.stringify({ active, previousTarget, expected: targets[index] })}.`);
      assert.ok(segmentedFieldTabs < 4,
        `Tab did not leave segmented native field ${JSON.stringify(previousTarget)} on ${route}.`);
      // Chromium exposes date/time segments through a native shadow widget;
      // the host keeps DOM focus but :focus-visible can be false between segments.
      segmentedFieldTabs++;
    }
  }
  console.log(`Keyboard focus verified: ${route}, ${targets.length} visible controls.`);
}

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
    await assertTextContrast(page.locator('.fineprint'), 'login fineprint');
    await assertTextContrast(page.locator('.hint').first(), 'login hint');
    await assertTextContrast(page.locator('#email'), 'email placeholder', 4.5, '::placeholder');
    await page.locator('#email').fill(email);
    await page.locator('#password').fill(password);
    await Promise.all([
      page.waitForURL((url) => url.pathname === '/conta', { timeout: 30_000 }),
      page.getByRole('button', { name: /entrar na minha conta/i }).click(),
    ]);

    await page.evaluate(() => document.activeElement?.blur());
    await page.keyboard.press('Tab');
    const skipLink = page.getByRole('link', { name: 'Pular para o conteúdo principal' });
    await expect(skipLink).toBeFocused();
    assert.equal(await skipLink.evaluate((element) => element.matches(':focus-visible')), true,
      'The skip-to-content link must be visible on keyboard focus.');
    await page.keyboard.press('Enter');
    await expect(page.locator('#portal-main-content')).toBeFocused();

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
        if (width === 1440 && destination.href === '/inicio') {
          await assertTextContrast(page.locator('.portal-context-note'), 'office context note');
          await assertTextContrast(page.locator('.portal-context-note strong'), 'office context name');
        }
        if (width === 1440 && destination.href === '/veiculos') {
          await expect(page.getByText('PWKBD01', { exact: false })).toBeVisible();
          await assertTextContrast(page.locator('.portal-vehicle-copy h2').first(), 'vehicle title');
          await assertTextContrast(page.locator('.portal-vehicle-copy p').first(), 'vehicle plate and year');
          await assertTextContrast(page.locator('.portal-search>label'), 'vehicle search label');
          await assertTextContrast(page.locator('.portal-search-input input'), 'vehicle search placeholder', 4.5, '::placeholder');
          await assertTextContrast(page.locator('.portal-vehicle-card .portal-card-link'), 'vehicle history link');
        }
        const current = page.getByRole('navigation', { name: 'Navegação do Portal' })
          .getByRole('link', { name: destination.label, exact: true });
        await expect(current).toHaveAttribute('aria-current', 'page');
        if (width === 1440) await verifyKeyboardFocusOrder(page, destination.href);
        const dimensions = await page.evaluate(() => ({
          viewport: document.documentElement.clientWidth,
          document: document.documentElement.scrollWidth,
          body: document.body.scrollWidth,
        }));
        const overflowingElements = Math.max(dimensions.document, dimensions.body) > dimensions.viewport
          ? await page.evaluate(() => Array.from(document.querySelectorAll('body *')).map((element) => {
            const rect = element.getBoundingClientRect();
            return {
              tag: element.tagName.toLowerCase(),
              id: element.id,
              className: typeof element.className === 'string' ? element.className : '',
              left: Math.round(rect.left),
              right: Math.round(rect.right),
              width: Math.round(rect.width),
              scrollWidth: element.scrollWidth,
            };
          }).filter((element) => element.left < -1 || element.right > document.documentElement.clientWidth + 1)
            .slice(0, 12))
          : [];
        assert.ok(Math.max(dimensions.document, dimensions.body) <= dimensions.viewport,
          `Horizontal overflow on ${destination.href} at ${width}px: ${JSON.stringify({ dimensions, overflowingElements })}`);
      }
      if (width === 320 || width === 768) {
        const viewportScreenshot = mobileScreenshot.replace(/mobile-390\.png$/i, `${width}.png`);
        await fs.mkdir(require('node:path').dirname(viewportScreenshot), { recursive: true });
        await page.screenshot({ path: viewportScreenshot, fullPage: true });
      }
    }

    await page.goto(`${baseURL}/conta`, { waitUntil: 'domcontentloaded' });
    await theme.selectOption('dark');
    await expect(root).toHaveAttribute('data-theme', 'dark');
    await page.goto(`${baseURL}/inicio`, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('.portal-context-note')).toBeVisible();
    await assertTextContrast(page.locator('.portal-context-note'), 'dark office context note');
    await assertTextContrast(page.locator('.portal-context-note strong'), 'dark office context name');
    await page.goto(`${baseURL}/veiculos`, { waitUntil: 'domcontentloaded' });
    await expect(page.getByText('PWKBD01', { exact: false })).toBeVisible();
    await assertTextContrast(page.locator('.portal-vehicle-copy h2').first(), 'dark vehicle title');
    await assertTextContrast(page.locator('.portal-vehicle-copy p').first(), 'dark vehicle plate and year');
    await assertTextContrast(page.locator('.portal-search>label'), 'dark vehicle search label');
    await assertTextContrast(page.locator('.portal-search-input input'), 'dark vehicle search placeholder', 4.5, '::placeholder');
    await assertTextContrast(page.locator('.portal-vehicle-card .portal-card-link'), 'dark vehicle history link');
    const darkVehicleScreenshot = desktopScreenshot.replace(/\.png$/i, '-veiculos-dark.png');
    await fs.mkdir(require('node:path').dirname(darkVehicleScreenshot), { recursive: true });
    await page.screenshot({ path: darkVehicleScreenshot, fullPage: true });
    await page.goto(`${baseURL}/conta`, { waitUntil: 'domcontentloaded' });
    await theme.selectOption('system');
    await page.emulateMedia({ colorScheme: 'light' });
    await expect(root).toHaveAttribute('data-theme', 'light');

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
