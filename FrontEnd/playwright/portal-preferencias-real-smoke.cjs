const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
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

async function auditVisibleTextContrast(page, label) {
  const result = await page.evaluate(() => {
    const parse = (value) => {
      const channels = value.match(/[\d.]+/g)?.map(Number) || [];
      if (channels.length < 3) return null;
      return { r: channels[0], g: channels[1], b: channels[2], a: channels.length > 3 ? channels[3] : 1 };
    };
    const composite = (foreground, background) => ({
      r: foreground.r * foreground.a + background.r * (1 - foreground.a),
      g: foreground.g * foreground.a + background.g * (1 - foreground.a),
      b: foreground.b * foreground.a + background.b * (1 - foreground.a),
      a: 1,
    });
    const luminance = ({ r, g, b }) => {
      const linear = [r, g, b].map((channel) => {
        const value = channel / 255;
        return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
    };
    const failures = [];
    let measured = 0;
    for (const element of document.querySelectorAll('body *')) {
      if (['OPTION', 'SCRIPT', 'STYLE', 'SVG'].includes(element.tagName)
          || element.closest('[aria-hidden="true"]')
          || element.closest(':disabled,[aria-disabled="true"]')) continue;
      const text = Array.from(element.childNodes).filter((node) => node.nodeType === Node.TEXT_NODE)
        .map((node) => node.textContent.trim()).filter(Boolean).join(' ');
      if (!text) continue;
      const bounds = element.getBoundingClientRect();
      const style = getComputedStyle(element);
      if (style.display === 'none' || style.visibility === 'hidden' || bounds.width <= 0 || bounds.height <= 0) continue;
      let background = { r: 255, g: 255, b: 255, a: 1 };
      let backgroundImage = false;
      const ancestors = [];
      for (let ancestor = element; ancestor; ancestor = ancestor.parentElement) ancestors.push(ancestor);
      for (const ancestor of ancestors.reverse()) {
        const ancestorStyle = getComputedStyle(ancestor);
        if (ancestorStyle.backgroundImage !== 'none') backgroundImage = true;
        const layer = parse(ancestorStyle.backgroundColor);
        if (layer && layer.a > 0) background = composite(layer, background);
      }
      const foreground = parse(style.color);
      if (!foreground || backgroundImage || foreground.a < 0.99) {
        failures.push({ kind: 'unmeasurable', text: text.slice(0, 70), selector: `${element.tagName.toLowerCase()}.${String(element.className || '').trim().replace(/\s+/g, '.')}` });
        continue;
      }
      const opacity = ancestors.reduce((value, ancestor) => value * Number(getComputedStyle(ancestor).opacity || 1), 1);
      if (opacity < 0.99) {
        failures.push({ kind: 'opacity', opacity, text: text.slice(0, 70) });
        continue;
      }
      const fontSize = Number.parseFloat(style.fontSize) || 14;
      const fontWeight = Number.parseInt(style.fontWeight, 10) || 400;
      const minimum = fontSize >= 24 || (fontSize >= 18.66 && fontWeight >= 700) ? 3 : 4.5;
      const foregroundLuminance = luminance(foreground);
      const backgroundLuminance = luminance(background);
      const ratio = (Math.max(foregroundLuminance, backgroundLuminance) + 0.05)
        / (Math.min(foregroundLuminance, backgroundLuminance) + 0.05);
      measured++;
      if (ratio < minimum) failures.push({ kind: 'contrast', ratio: Number(ratio.toFixed(2)), minimum, text: text.slice(0, 70), foreground: style.color, background: `rgb(${Math.round(background.r)}, ${Math.round(background.g)}, ${Math.round(background.b)})` });
    }
    return { measured, failures };
  });
  assert.equal(result.failures.length, 0,
    `${label}: visible text contrast audit found ${result.failures.length} issues among ${result.measured} text nodes: ${JSON.stringify(result.failures.slice(0, 40))}`);
  console.log(`Visible text contrast audit passed: ${label}, ${result.measured} visible text nodes.`);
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
  const expectedBudgetId = process.env.PORTAL_E2E_EXPECTED_BUDGET_ID;
  const desktopScreenshot = process.env.PORTAL_E2E_DESKTOP_SCREENSHOT;
  const mobileScreenshot = process.env.PORTAL_E2E_MOBILE_SCREENSHOT;
  for (const [name, value] of Object.entries({ baseURL, email, password, expectedBudgetId, desktopScreenshot, mobileScreenshot })) {
    assert.ok(value, `Missing required environment value: ${name}`);
  }
  const screenEvidenceDirectory = path.dirname(desktopScreenshot);
  const screenshotOutputDirectory = process.env.PORTAL_E2E_SCREENSHOT_DIR || screenEvidenceDirectory;
  const captureScreenshots = process.env.PORTAL_E2E_CAPTURE_SCREENSHOTS !== 'false';

  const browser = await chromium.launch({
    headless: true,
    executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || '/usr/bin/chromium',
  });
  try {
    const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, locale: 'pt-BR' });
    const page = await context.newPage();
    async function captureScreenshot(target) {
      if (!captureScreenshots) return;
      const output = screenshotOutputDirectory === screenEvidenceDirectory
        ? target : path.join(screenshotOutputDirectory, path.basename(target));
      await fs.mkdir(path.dirname(output), { recursive: true });
      await page.screenshot({ path: output, fullPage: true });
    }
    await page.goto(`${baseURL}/login?next=%2Fconta`);
    await assertTextContrast(page.locator('.fineprint'), 'login fineprint');
    await assertTextContrast(page.locator('.hint').first(), 'login hint');
    await assertTextContrast(page.locator('#email'), 'email placeholder', 4.5, '::placeholder');
    await captureScreenshot(path.join(screenEvidenceDirectory, 'portal-screen-login-light-1440.png'));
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
    await captureScreenshot(manualDarkScreenshot);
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
    const loadingTextByRoute = {
      '/inicio': 'Carregando…',
      '/agendamentos': 'Carregando agendamentos…',
      '/veiculos': 'Carregando veículos…',
      '/servicos': 'Carregando serviços…',
      '/orcamentos': 'Carregando orçamentos…',
      '/documentos': 'Carregando documentos…',
      '/conta': 'Carregando preferências…',
    };
    const errorTextByRoute = {
      '/inicio': 'Não foi possível consultar seus agendamentos agora.',
      '/agendamentos': 'Falha de conexão ao carregar seus agendamentos. Tente novamente.',
      '/veiculos': 'Falha de conexão ao carregar os veículos. Tente novamente.',
      '/servicos': 'Falha de conexão ao consultar seus serviços. Tente novamente.',
      '/orcamentos': 'Falha de conexão ao carregar os orçamentos. Tente novamente.',
      '/documentos': 'Falha de conexão ao carregar os documentos. Tente novamente.',
      '/conta': 'Falha de conexão ao carregar as preferências.',
    };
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
        if (width === 1440) {
          await auditVisibleTextContrast(page, `${destination.href} light theme`);
          const placeholders = page.locator('input[placeholder]:visible');
          for (let index = 0; index < await placeholders.count(); index++) {
            const input = placeholders.nth(index);
            const value = await input.getAttribute('placeholder');
            if (value?.trim()) await assertTextContrast(input, `${destination.href} light placeholder ${index}`, 4.5, '::placeholder');
          }
        }
        if (width === 1440 && destination.href === '/inicio') {
          await assertTextContrast(page.locator('.portal-context-note'), 'office context note');
          await assertTextContrast(page.locator('.portal-context-note strong'), 'office context name');
          await assertTextContrast(page.locator('.portal-metric-value'), 'home vehicle metric');
          await expect(page.locator('.portal-summary-card')).toHaveCount(7);
          const shortcutTargets = ['/veiculos', '/agendamentos', '/servicos', '/orcamentos'];
          for (const [index, target] of shortcutTargets.entries()) {
            await expect(page.locator('.portal-summary-card').nth(index).getByRole('link'))
              .toHaveAttribute('href', target);
          }
          await assertTextContrast(page.locator('.portal-summary-card').nth(4).locator('.portal-summary-value'),
            'latest service date');
          await assertTextContrast(page.locator('.portal-summary-card').nth(4).locator('.ui-card-content p').nth(1),
            'latest service vehicle');
          await assertTextContrast(page.locator('.portal-summary-card').nth(6).locator('.portal-summary-value'), 'office phone');
          await assertTextContrast(page.locator('.portal-summary-card').nth(6).getByRole('link'), 'office phone action');
          const vinculoId = await page.evaluate(() => window.sessionStorage.getItem('portal-vinculo'));
          assert.ok(vinculoId, 'The authenticated Portal must retain the selected office context in this tab.');
          const homeData = await page.evaluate(async (vinculo) => {
            const headers = { 'X-Portal-Vinculo': vinculo };
            const urls = [
              '/api/portal/veiculos?page=0&size=1',
              '/api/portal/agendamentos/compromissos',
              '/api/portal/servicos/andamentos',
              '/api/portal/servicos/ultimo',
              '/api/portal/orcamentos?page=0&size=1&status=AGUARDANDO',
            ];
            const responses = await Promise.all(urls.map((url) => fetch(url, { cache: 'no-store', headers })));
            if (responses.some((response) => !response.ok)) {
              throw new Error(`Home summary APIs returned ${responses.map((response) => response.status).join(',')}.`);
            }
            const [vehicles, appointments, services, latestService, budgets] = await Promise.all(responses.map((response) => response.json()));
            const nextAppointment = [...appointments].sort((a, b) => a.dataAgendamento.localeCompare(b.dataAgendamento)
              || a.horaInicio.localeCompare(b.horaInicio))[0] || null;
            return {
              vehicles: vehicles.total,
              appointment: nextAppointment && {
                date: nextAppointment.dataAgendamento,
                time: nextAppointment.horaInicio.slice(0, 5),
              },
              service: services[0] && { number: services[0].ordemServico, stage: services[0].etapa },
              latestService,
              pendingBudgets: budgets.total,
            };
          }, vinculoId);
          assert.equal(await page.locator('.portal-metric-value').innerText(), homeData.vehicles.toLocaleString('pt-BR'));
          const homeCards = page.locator('.portal-summary-card');
          const appointmentValue = homeCards.nth(1).locator('.portal-summary-value');
          if (homeData.appointment) {
            const date = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'medium', timeZone: 'UTC' })
              .format(new Date(`${homeData.appointment.date}T12:00:00Z`));
            assert.equal(await appointmentValue.innerText(), `${date} · ${homeData.appointment.time}`);
          } else {
            assert.equal(await appointmentValue.innerText(), 'Nenhum agendamento confirmado');
          }
          const stages = {
            AGUARDANDO_APROVACAO: 'Aguardando aprovação',
            AGUARDANDO_PECAS: 'Aguardando peças',
            EM_EXECUCAO: 'Em execução',
            PRONTO_RETIRADA: 'Pronto para retirada',
          };
          assert.equal(await homeCards.nth(2).locator('.portal-summary-value').innerText(),
            homeData.service ? stages[homeData.service.stage] : 'Nenhum serviço em andamento');
          assert.equal(await homeCards.nth(3).locator('.portal-summary-value').innerText(),
            homeData.pendingBudgets.toLocaleString('pt-BR'));
          const latestServiceValue = homeCards.nth(4).locator('.portal-summary-value');
          if (homeData.latestService) {
            const date = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'medium', timeZone: 'UTC' })
              .format(new Date(`${homeData.latestService.realizadoEm.slice(0, 10)}T12:00:00Z`));
            await expect(latestServiceValue).toHaveText(date);
            await expect(homeCards.nth(4)).toContainText(homeData.latestService.placa);
            await expect(homeCards.nth(4)).toContainText(homeData.latestService.veiculo);
          } else {
            await expect(latestServiceValue).toHaveText('Nenhum serviço concluído');
          }
          const sessionResponse = await page.request.get(`${baseURL}/api/portal/sessao`);
          assert.equal(sessionResponse.status(), 200, 'The authenticated session did not expose office context.');
          const session = await sessionResponse.json();
          const selectedOffice = session.oficinas.find((office) => office.vinculoId === vinculoId);
          assert.ok(selectedOffice, 'The selected office must belong to the authenticated session.');
          assert.equal(selectedOffice.telefoneWhatsApp, '+55 11 99999-0000');
          assert.equal(await homeCards.nth(6).locator('.portal-summary-value').innerText(), selectedOffice.telefoneWhatsApp);
          await expect(homeCards.nth(6).getByRole('link', { name: /ligar para a oficina/i }))
            .toHaveAttribute('href', 'tel:+5511999990000');
        }
        if (width === 1440 && destination.href === '/veiculos') {
          await expect(page.getByText('PWKBD01', { exact: false })).toBeVisible();
          await assertTextContrast(page.locator('.portal-vehicle-copy h2').first(), 'vehicle title');
          await assertTextContrast(page.locator('.portal-vehicle-copy p').first(), 'vehicle plate and year');
          await assertTextContrast(page.locator('.portal-search>label'), 'vehicle search label');
          await assertTextContrast(page.locator('.portal-search-input input'), 'vehicle search placeholder', 4.5, '::placeholder');
          await assertTextContrast(page.locator('.portal-vehicle-card .portal-card-link'), 'vehicle history link');
        }
        if (width === 1440 && destination.href === '/orcamentos') {
          const quoteCard = page.locator('.portal-quote-card').filter({
            has: page.locator(`a[href="/orcamentos/${expectedBudgetId}"]`),
          });
          await expect(quoteCard).toHaveCount(1);
          await expect(quoteCard).toContainText('Aguardando resposta');
        }
        if (width === 1440 && destination.href === '/documentos') {
          const documentCard = page.locator('.portal-document-card');
          await expect(documentCard).toHaveCount(1);
          await expect(documentCard).toContainText('Orçamento publicado');
          await expect(documentCard.getByRole('link', { name: /visualizar/i })).toBeVisible();
          await expect(documentCard.getByRole('link', { name: /baixar pdf/i })).toBeVisible();
        }
        const current = page.getByRole('navigation', { name: 'Navegação do Portal' })
          .getByRole('link', { name: destination.label, exact: true });
        await expect(current).toHaveAttribute('aria-current', 'page');
        if (width === 1440) {
          const screen = destination.href.slice(1);
          await captureScreenshot(path.join(screenEvidenceDirectory, `portal-screen-${screen}-light-1440.png`));
        }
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
        await captureScreenshot(viewportScreenshot);
      }
    }

    await page.goto(`${baseURL}/conta`, { waitUntil: 'domcontentloaded' });
    await theme.selectOption('dark');
    await expect(root).toHaveAttribute('data-theme', 'dark');
    for (const destination of destinations) {
      await page.goto(`${baseURL}${destination.href}`, { waitUntil: 'domcontentloaded' });
      await expect(page.locator('.portal-page-heading h1')).toBeVisible();
      await expect(page.locator('.portal-status')).toHaveCount(0, { timeout: 10_000 });
      await auditVisibleTextContrast(page, `${destination.href} dark theme`);
      const placeholders = page.locator('input[placeholder]:visible');
      for (let index = 0; index < await placeholders.count(); index++) {
        const input = placeholders.nth(index);
        const value = await input.getAttribute('placeholder');
        if (value?.trim()) await assertTextContrast(input, `${destination.href} dark placeholder ${index}`, 4.5, '::placeholder');
      }
      if (destination.href === '/orcamentos') {
        const quoteCard = page.locator('.portal-quote-card').filter({
          has: page.locator(`a[href="/orcamentos/${expectedBudgetId}"]`),
        });
        await expect(quoteCard).toHaveCount(1);
        await expect(quoteCard).toContainText('Aguardando resposta');
        const filters = page.locator('.portal-quote-filters');
        const expectedSurface = await page.evaluate(() => {
          const probe = document.createElement('div');
          probe.style.backgroundColor = 'var(--ds-surface-card)';
          document.body.append(probe);
          const color = getComputedStyle(probe).backgroundColor;
          probe.remove();
          return color;
        });
        for (const control of [filters.locator('input'), filters.locator('select')]) {
          await expect(control).toBeVisible();
          assert.equal(await control.evaluate((element) => getComputedStyle(element).backgroundColor), expectedSurface,
            'Budget filters must use the active Design System card surface in dark mode.');
        }
        await assertTextContrast(filters.locator('label').first(), 'dark budget filter label');
        await assertTextContrast(filters.locator('input'), 'dark budget search placeholder', 4.5, '::placeholder');
        await assertTextContrast(filters.locator('select'), 'dark budget status text');
      }
      if (destination.href === '/documentos') {
        const documentCard = page.locator('.portal-document-card');
        await expect(documentCard).toHaveCount(1);
        await expect(documentCard).toContainText('Orçamento publicado');
        await expect(documentCard.getByRole('link', { name: /visualizar/i })).toBeVisible();
        await expect(documentCard.getByRole('link', { name: /baixar pdf/i })).toBeVisible();
      }
      const screen = destination.href.slice(1);
      await captureScreenshot(path.join(screenEvidenceDirectory, `portal-screen-${screen}-dark-1440.png`));
    }
    await page.goto(`${baseURL}/inicio`, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('.portal-context-note')).toBeVisible();
    await assertTextContrast(page.locator('.portal-context-note'), 'dark office context note');
    await assertTextContrast(page.locator('.portal-context-note strong'), 'dark office context name');
    await assertTextContrast(page.locator('.portal-metric-value'), 'dark home vehicle metric');
    await expect(page.locator('.portal-summary-card')).toHaveCount(7);
    await expect(page.locator('.portal-summary-card').nth(4).locator('.portal-summary-value'))
      .toHaveText(new Intl.DateTimeFormat('pt-BR', { dateStyle: 'medium', timeZone: 'UTC' })
        .format(new Date('2026-11-25T12:00:00Z')));
    await assertTextContrast(page.locator('.portal-summary-card').nth(4).locator('.portal-summary-value'),
      'dark latest service date');
    await assertTextContrast(page.locator('.portal-summary-card').nth(4).locator('.ui-card-content p').nth(1),
      'dark latest service vehicle');
    await assertTextContrast(page.locator('.portal-summary-card').nth(6).locator('.portal-summary-value'), 'dark office phone');
    await assertTextContrast(page.locator('.portal-summary-card').nth(6).getByRole('link'), 'dark office phone action');
    await page.goto(`${baseURL}/veiculos`, { waitUntil: 'domcontentloaded' });
    await expect(page.getByText('PWKBD01', { exact: false })).toBeVisible();
    await assertTextContrast(page.locator('.portal-vehicle-copy h2').first(), 'dark vehicle title');
    await assertTextContrast(page.locator('.portal-vehicle-copy p').first(), 'dark vehicle plate and year');
    await assertTextContrast(page.locator('.portal-search>label'), 'dark vehicle search label');
    await assertTextContrast(page.locator('.portal-search-input input'), 'dark vehicle search placeholder', 4.5, '::placeholder');
    await assertTextContrast(page.locator('.portal-vehicle-card .portal-card-link'), 'dark vehicle history link');
    const darkVehicleScreenshot = desktopScreenshot.replace(/\.png$/i, '-veiculos-dark.png');
    await captureScreenshot(darkVehicleScreenshot);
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
    await captureScreenshot(scrolledNavigationScreenshot);
    await touch.detach();

    await page.setViewportSize({ width: 1440, height: 1000 });
    await captureScreenshot(desktopScreenshot);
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
    await captureScreenshot(systemDarkScreenshot);
    await page.emulateMedia({ colorScheme: 'light' });
    await expect(root).toHaveAttribute('data-theme', 'light');
    await captureScreenshot(mobileScreenshot);

    await page.setViewportSize({ width: 1440, height: 1000 });
    for (const destination of destinations) {
      let unblockRequests;
      const requestsHeld = new Promise((resolve) => { unblockRequests = resolve; });
      const requestedPaths = new Set();
      const heldHandlers = new Set();
      const holdApi = async (route) => {
        const pathname = new URL(route.request().url()).pathname;
        if (pathname === '/api/portal/sessao' || /\/api\/portal\/oficinas\/[^/]+\/selecionar$/.test(pathname)) {
          return route.continue();
        }
        requestedPaths.add(pathname);
        const continuation = (async () => {
          await requestsHeld;
          await route.continue();
        })();
        heldHandlers.add(continuation);
        try {
          await continuation;
        } finally {
          heldHandlers.delete(continuation);
        }
      };
      const loading = destination.href === '/inicio'
        ? page.getByText(loadingTextByRoute[destination.href], { exact: true }).first()
        : page.getByRole('status').filter({ hasText: loadingTextByRoute[destination.href] });
      try {
        await page.route('**/api/portal/**', holdApi);
        console.log(`Loading state: navigating to ${destination.href}.`);
        await page.goto(`${baseURL}${destination.href}`, { waitUntil: 'domcontentloaded' });
        await expect.poll(() => requestedPaths.size, { timeout: 10_000 })
          .toBeGreaterThan(0, { message: `No Portal BFF request was held at ${destination.href}; browser URL: ${page.url()}` });
        await expect(loading).toBeVisible({ timeout: 15_000 });
        if (destination.href === '/servicos') {
          await captureScreenshot(path.join(screenEvidenceDirectory, 'portal-ct-ui-008-loading-servicos-1440.png'));
        }
        console.log(`Loading state verified: ${destination.href}, ${requestedPaths.size} real BFF request(s) held.`);
      } finally {
        unblockRequests();
        await Promise.allSettled([...heldHandlers]);
        await page.unroute('**/api/portal/**', holdApi);
      }
      await expect(loading).toHaveCount(0, { timeout: 15_000 });
    }

    const emptyAssertions = [
      { href: '/inicio', text: 'Nenhum agendamento confirmado' },
      { href: '/agendamentos', text: 'Nenhum próximo agendamento confirmado para esta oficina.' },
      { href: '/servicos', text: 'Nenhuma atualização disponível' },
    ];
    for (const item of emptyAssertions) {
      await page.goto(`${baseURL}${item.href}`, { waitUntil: 'domcontentloaded' });
      await expect(page.getByText(item.text, { exact: true })).toBeVisible();
      if (item.href !== '/inicio') {
        await captureScreenshot(path.join(screenEvidenceDirectory,
          `portal-ct-ui-008-empty-${item.href.slice(1)}-1440.png`));
      }
      console.log(`Empty state verified: ${item.href}, from real DEV test fixture.`);
    }

    await page.goto(`${baseURL}/veiculos`, { waitUntil: 'domcontentloaded' });
    await page.locator('#busca-veiculo').fill('PLACA-SEM-RESULTADO');
    await page.getByRole('button', { name: 'Buscar', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Nenhum veículo encontrado' })).toBeVisible();
    await captureScreenshot(path.join(screenEvidenceDirectory, 'portal-ct-ui-008-empty-veiculos-1440.png'));

    await page.goto(`${baseURL}/orcamentos`, { waitUntil: 'domcontentloaded' });
    await page.locator('.portal-quote-filters input').fill('ORCAMENTO-SEM-RESULTADO');
    await page.getByRole('button', { name: 'Buscar', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Nenhum orçamento corresponde aos filtros' })).toBeVisible();
    await captureScreenshot(path.join(screenEvidenceDirectory, 'portal-ct-ui-008-empty-orcamentos-1440.png'));

    await page.goto(`${baseURL}/documentos`, { waitUntil: 'domcontentloaded' });
    await page.getByPlaceholder('Ex.: orçamento, placa ou modelo').fill('DOCUMENTO-SEM-RESULTADO');
    await page.getByRole('button', { name: 'Buscar' }).click();
    await expect(page.getByRole('heading', { name: 'Nenhum documento corresponde aos filtros' })).toBeVisible();
    await captureScreenshot(path.join(screenEvidenceDirectory, 'portal-ct-ui-008-empty-documentos-1440.png'));
    await page.goto(`${baseURL}/conta`, { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { name: 'Preferências de comunicação' })).toBeVisible();
    await expect(page.getByRole('checkbox')).toHaveCount(10);
    console.log('Account has populated account/preferences state; an empty content-list state is not applicable.');

    for (const destination of destinations) {
      const failApi = async (route) => {
        const pathname = new URL(route.request().url()).pathname;
        if (pathname === '/api/portal/sessao' || /\/api\/portal\/oficinas\/[^/]+\/selecionar$/.test(pathname)) {
          return route.continue();
        }
        await route.abort('failed');
      };
      await page.route('**/api/portal/**', failApi);
      try {
        await page.goto(`${baseURL}${destination.href}`, { waitUntil: 'domcontentloaded' });
        const error = destination.href === '/inicio'
          ? page.getByText(errorTextByRoute[destination.href], { exact: true })
          : page.getByRole('alert').filter({ hasText: errorTextByRoute[destination.href] });
        await expect(error).toBeVisible({ timeout: 15_000 });
        if (destination.href === '/documentos') {
          await captureScreenshot(path.join(screenEvidenceDirectory, 'portal-ct-ui-008-error-documentos-1440.png'));
        }
        console.log(`Network failure state verified: ${destination.href}.`);
      } finally {
        await page.unroute('**/api/portal/**', failApi);
      }
    }

    await page.goto(`${baseURL}/veiculos`, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('.portal-page-heading h1')).toHaveText('Meus veículos');
    await expect(page.locator('.portal-status')).toHaveCount(0, { timeout: 15_000 });
    const preOfflineAlerts = await page.locator('[role="alert"]:not(#__next-route-announcer__)').allInnerTexts();
    assert.deepEqual(preOfflineAlerts, [],
      'The online vehicle view must be healthy before taking the browser offline.');
    await context.setOffline(true);
    try {
      assert.equal(await page.evaluate(() => navigator.onLine), false,
        'The browser must report offline before the offline retry scenario.');
      await page.locator('#busca-veiculo').fill('BUSCA-DURANTE-OFFLINE');
      await page.getByRole('button', { name: 'Buscar', exact: true }).click();
      await expect(page.getByRole('alert').filter({ hasText: 'Falha de conexão ao carregar os veículos.' }))
        .toBeVisible({ timeout: 15_000 });
      await captureScreenshot(path.join(screenEvidenceDirectory, 'portal-ct-ui-008-error-offline-veiculos-1440.png'));
      console.log('Offline state verified: the browser lost connectivity during a real BFF search request.');
    } finally {
      await context.setOffline(false);
    }
    await page.getByRole('button', { name: 'Buscar', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Nenhum veículo encontrado' })).toBeVisible({ timeout: 15_000 });
    console.log('Recovery verified: the same search completes after network restoration.');

    await page.goto(`${baseURL}/notificacoes`, { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { name: 'Notificações', exact: true })).toBeVisible();
    const notificacao = page.locator('.portal-notification-card');
    await expect(notificacao).toHaveCount(2);
    await verifyKeyboardFocusOrder(page, '/notificacoes');
    const notificacaoAgendamento = notificacao.filter({
      has: page.getByRole('heading', { name: 'Agendamento atualizado pelo Portal', exact: true }),
    });
    const notificacaoOrcamento = notificacao.filter({
      has: page.getByRole('heading', { name: 'Novo orçamento disponível', exact: true }),
    });
    await expect(notificacaoAgendamento).toBeVisible();
    await expect(notificacaoAgendamento).toContainText('A oficina confirmou uma nova atualização para seu agendamento.');
    await expect(notificacaoOrcamento).toBeVisible();
    await assertTextContrast(notificacaoAgendamento.getByRole('heading', { name: 'Agendamento atualizado pelo Portal' }),
      'notification title');
    await assertTextContrast(notificacaoAgendamento.locator('.portal-notification-content p'), 'notification message');
    await captureScreenshot(path.join(screenEvidenceDirectory, 'portal-notificacoes-operacionais-real.png'));

    await page.setViewportSize({ width: 390, height: 844 });
    const documentWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    assert.ok(documentWidth <= 390, `Notifications overflow the 390px viewport: ${documentWidth}px.`);
    await captureScreenshot(path.join(screenEvidenceDirectory, 'portal-notificacoes-operacionais-mobile-390.png'));
    const marcarLida = page.getByRole('button', { name: 'Marcar “Agendamento atualizado pelo Portal” como lida' });
    await expect(marcarLida).toBeVisible();
    await marcarLida.click();
    await page.getByRole('button', { name: 'Marcar “Novo orçamento disponível” como lida' }).click();
    await expect(page.getByRole('button', { name: /Marcar .* como lida/ })).toHaveCount(0);
    const lidas = await page.evaluate(async () => {
      const vinculo = window.sessionStorage.getItem('portal-vinculo');
      const response = await fetch('/api/portal/notificacoes?page=0&size=20&lida=true', {
        cache: 'no-store', headers: { 'X-Portal-Vinculo': vinculo || '' },
      });
      return { status: response.status, cacheControl: response.headers.get('cache-control'), data: await response.json() };
    });
    assert.equal(lidas.status, 200, 'The authenticated BFF did not return read notifications.');
    assert.match(lidas.cacheControl || '', /no-store/i, 'Notifications must not be cached.');
    assert.equal(lidas.data.total, 2, 'The read state must persist in PostgreSQL.');
    await page.getByRole('button', { name: 'Não lidas', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Nenhuma notificação', exact: true })).toBeVisible();
    console.log('Notification feed verified with authenticated API, persisted read action, and desktop/mobile screenshots.');
    await context.close();
  } finally {
    await browser.close();
  }
}

main().catch((error) => {
  console.error(error?.stack || String(error));
  process.exitCode = 1;
});
