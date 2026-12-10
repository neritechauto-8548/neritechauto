import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mkdir, writeFile } from 'node:fs/promises';

const here = dirname(fileURLToPath(import.meta.url));
const repo = resolve(here, '../../../../');
const require = createRequire(resolve(repo, 'FrontEnd/package.json'));
const { chromium } = require('playwright');
const output = resolve(here, 'evidencias');
await mkdir(output, { recursive: true });
const base = process.env.SIT_E02_BASE_URL || 'http://127.0.0.1:3011';
const widths = [320, 375, 390, 768, 1024, 1280, 1440, 1920];
const routes = ['/', '/funcionalidades', '/precos', '/sobre', '/teste-gratis', '/termos-de-uso', '/politica-de-privacidade', '/politica-de-cookies', '/dpa'];
const failures = [];
const checks = [];
const pageErrors = [];
const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', headless: true, args: ['--no-sandbox', '--no-proxy-server'] });
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, colorScheme: 'light', deviceScaleFactor: 1 });
const page = await context.newPage();
page.on('pageerror', error => pageErrors.push(error.message));
const record = (name, pass, details = '') => {
  checks.push({ name, status: pass ? 'PASS' : 'FAIL', details });
  if (!pass) failures.push({ name, details });
};
const goto = async (path) => page.goto(new URL(path, base).toString(), { waitUntil: 'domcontentloaded', timeout: 30000 });
const waitHydrated = async () => page.waitForFunction(() => Object.keys(document.querySelector('.nl-menu-toggle') || {}).some(key => key.startsWith('__reactProps$')), null, { timeout: 15000 });

try {
  for (const route of routes) {
    const response = await goto(route);
    record(`HTTP ${route}`, response?.status() === 200, `status=${response?.status()}`);
    await waitHydrated();
    await page.evaluate(() => document.fonts.ready);
    for (const width of widths) {
      await page.setViewportSize({ width, height: 900 });
      await page.waitForTimeout(80);
      const measured = await page.evaluate(() => ({
        width: innerWidth,
        documentWidth: document.documentElement.scrollWidth,
        bodyWidth: document.body.scrollWidth,
        header: Boolean(document.querySelector('.nl-site-header')),
        footer: Boolean(document.querySelector('.nl-site-footer')),
        fontLoaded: document.fonts.check('500 14px "Inter Variable"'),
      }));
      const noOverflow = measured.documentWidth <= measured.width && measured.bodyWidth <= measured.width;
      record(`Overflow ${route} @ ${width}px`, noOverflow, JSON.stringify(measured));
      if (route === '/') record(`Inter local @ ${width}px`, measured.fontLoaded, JSON.stringify(measured));
      const expectsHeader = true;
      const expectsFooter = !['/teste-gratis'].includes(route);
      if (width === 1440) {
        record(`Header presence ${route}`, measured.header === expectsHeader, JSON.stringify(measured));
        record(`Footer presence ${route}`, measured.footer === expectsFooter, JSON.stringify(measured));
      }
    }
  }

  await page.setViewportSize({ width: 1440, height: 1000 });
  await goto('/');
  await waitHydrated();
  await page.evaluate(() => document.fonts.ready);
  const headerNames = await page.locator('.nl-site-header .nl-desktop-nav a').allTextContents();
  record('Approved primary navigation labels', JSON.stringify(headerNames.map(s => s.trim())) === JSON.stringify(['Funcionalidades', 'Planos e preços', 'Sobre nós']), JSON.stringify(headerNames));
  record('Logo points to Home', await page.locator('.nl-site-header .nl-brand').getAttribute('href') === '/', 'expected href=/');
  record('Trial CTA points to /teste-gratis', await page.locator('.nl-site-header .nl-header-actions .nl-header-cta').getAttribute('href') === '/teste-gratis', 'expected href=/teste-gratis');
  const login = new URL(await page.locator('.nl-site-header .nl-header-actions .nl-login-button').getAttribute('href'));
  record('Entrar uses the DEV SaaS destination', login.hostname === '127.0.0.1' && login.port === '4200' && login.pathname === '/auth/login', login.toString());
  const footerText = await page.locator('.nl-site-footer').innerText();
  record('No Blog or WhatsApp in footer', !/blog|whatss?app/i.test(footerText), footerText.slice(0, 400));
  const legalLinks = await page.locator('.nl-site-footer a[href]').evaluateAll(nodes => nodes.map(node => node.getAttribute('href')));
  const requiredLegal = ['/termos-de-uso', '/politica-de-privacidade', '/politica-de-cookies', '/dpa'];
  record('Four legal destinations in footer', requiredLegal.every(path => legalLinks.includes(path)), JSON.stringify(legalLinks));
  record('No Blog link or visible Blog text', await page.locator('body').innerText().then(text => !/\bblog\b/i.test(text)) && await page.locator('a[href*="blog"]').count() === 0, 'body and anchor scan');
  record('DEV environment badge visible', await page.locator('.site-environment-badge').first().innerText().then(text => /DEV/i.test(text)), 'expected DEV badge');
  await page.locator('.nl-desktop-nav a[href="/funcionalidades"]').click();
  await page.waitForURL(new URL('/funcionalidades', base).toString());
  record('Desktop navigation and active state', await page.locator('.nl-desktop-nav a[href="/funcionalidades"]').getAttribute('aria-current') === 'page', `path=${new URL(page.url()).pathname}`);
  await page.locator('.nl-site-header .nl-brand').click();
  await page.waitForURL(new URL('/', base).toString());

  // Theme follows the operating-system preference until an explicit choice is stored.
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.waitForFunction(() => document.documentElement.dataset.theme === 'dark');
  const pref = page.locator('.nl-theme-picker-desktop select');
  record('System theme resolves dark', await page.locator('html').getAttribute('data-theme') === 'dark', await page.locator('html').getAttribute('data-theme'));
  await page.emulateMedia({ colorScheme: 'light' });
  await page.waitForFunction(() => document.documentElement.dataset.theme === 'light');
  record('System theme follows OS changes', await page.locator('html').getAttribute('data-theme') === 'light', await page.locator('html').getAttribute('data-theme'));
  await pref.selectOption('dark');
  await page.waitForFunction(() => document.documentElement.dataset.theme === 'dark');
  record('Dark preference applies and persists', await page.locator('html').getAttribute('data-theme') === 'dark' && await page.evaluate(() => localStorage.getItem('neritech-marketing-theme') === 'dark'), 'preference=dark');
  await page.emulateMedia({ colorScheme: 'light' });
  await page.waitForTimeout(100);
  record('Explicit theme overrides later OS changes', await page.locator('html').getAttribute('data-theme') === 'dark', await page.locator('html').getAttribute('data-theme'));
  await page.locator('.nl-desktop-nav a[href="/funcionalidades"]').click();
  await page.waitForURL(new URL('/funcionalidades', base).toString());
  record('Theme remains consistent during navigation', await page.locator('html').getAttribute('data-theme') === 'dark', `theme=${await page.locator('html').getAttribute('data-theme')}`);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await waitHydrated();
  await page.waitForFunction(() => document.documentElement.dataset.theme === 'dark');
  record('Dark preference survives reload', await page.locator('html').getAttribute('data-theme') === 'dark', await page.locator('html').getAttribute('data-theme'));
  await pref.selectOption('system');
  await page.waitForTimeout(80);
  record('System preference can be restored', await page.locator('html').getAttribute('data-theme-preference') === 'system', await page.locator('html').getAttribute('data-theme-preference'));

  // Test mobile disclosure and Escape focus restoration.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await waitHydrated();
  const toggle = page.locator('.nl-menu-toggle');
  await toggle.waitFor({ state: 'visible' });
  await page.evaluate(() => (document.activeElement instanceof HTMLElement) && document.activeElement.blur());
  await page.keyboard.press('Tab');
  const skipFocused = await page.locator('.skip-link').evaluate(el => el === document.activeElement);
  const skipOutline = await page.locator('.skip-link').evaluate(el => getComputedStyle(el).outlineStyle !== 'none' && getComputedStyle(el).outlineWidth !== '0px');
  record('Skip link is first keyboard stop with visible focus', skipFocused && skipOutline, `active=${await page.evaluate(() => document.activeElement?.className)}, outline=${skipOutline}`);
  await toggle.click();
  await page.waitForFunction(() => document.querySelector('.nl-menu-toggle')?.getAttribute('aria-expanded') === 'true');
  record('Mobile menu opens accessibly', await toggle.getAttribute('aria-expanded') === 'true' && await page.locator('#nl-mobile-nav:not([hidden])').count() === 1, `expanded=${await toggle.getAttribute('aria-expanded')}`);
  const mobileLabels = await page.locator('#nl-mobile-nav a').allTextContents();
  record('Mobile menu includes approved actions', ['Funcionalidades', 'Planos e preços', 'Sobre nós', 'Entrar', 'Teste grátis'].every(label => mobileLabels.some(value => value.trim() === label)), JSON.stringify(mobileLabels));
  const mobileTargets = await page.evaluate(() => [
    ...[...document.querySelectorAll('#nl-mobile-nav > a, #nl-mobile-nav .nl-theme-picker select')].map(el => ({ label: el.textContent?.trim() || el.getAttribute('aria-label'), height: el.getBoundingClientRect().height })),
    { label: 'menu toggle', height: document.querySelector('.nl-menu-toggle').getBoundingClientRect().height },
  ]);
  record('Mobile header touch targets are at least 44px', mobileTargets.every(target => target.height >= 44), JSON.stringify(mobileTargets));
  await page.locator('#nl-mobile-nav a').first().focus();
  await page.keyboard.press('Escape');
  record('Escape closes menu and restores focus', await toggle.getAttribute('aria-expanded') === 'false' && await toggle.evaluate(el => el === document.activeElement), `expanded=${await toggle.getAttribute('aria-expanded')}`);

  // Accessibility scan is scoped to shared chrome so page redesign is not part of this stage.
  await page.setViewportSize({ width: 1440, height: 1000 });
  const axePath = resolve(repo, 'Backoffice/node_modules/axe-core/axe.min.js');
  for (const scheme of ['light', 'dark']) {
    await page.emulateMedia({ colorScheme: scheme });
    await pref.selectOption(scheme);
    await page.waitForFunction(value => document.documentElement.dataset.theme === value, scheme);
    const actionColors = [];
    for (const selector of ['.nl-site-header .nl-header-actions .nl-header-cta', '.nl-site-footer .nl-footer-cta']) {
      const action = page.locator(selector);
      await action.evaluate(el => el.addEventListener('click', event => event.preventDefault(), { capture: true, once: true }));
      await action.hover();
      const hover = await page.evaluate(el => {
        const probe = document.createElement('span');
        probe.style.backgroundColor = getComputedStyle(document.documentElement).getPropertyValue('--site-action-hover').trim();
        document.body.append(probe);
        const expected = getComputedStyle(probe).backgroundColor;
        probe.remove();
        return { actual: getComputedStyle(el).backgroundColor, expected };
      }, await action.elementHandle());
      await page.mouse.down();
      const pressed = await page.evaluate(el => {
        const probe = document.createElement('span');
        probe.style.backgroundColor = getComputedStyle(document.documentElement).getPropertyValue('--site-action-pressed').trim();
        document.body.append(probe);
        const expected = getComputedStyle(probe).backgroundColor;
        probe.remove();
        return { actual: getComputedStyle(el).backgroundColor, expected };
      }, await action.elementHandle());
      await page.mouse.up();
      actionColors.push({ selector, hover, pressed });
    }
    record(`Primary action hover and pressed tokens ${scheme}`, actionColors.every(item => item.hover.actual === item.hover.expected && item.pressed.actual === item.pressed.expected), JSON.stringify(actionColors));
    await page.addScriptTag({ path: axePath });
    const axeResult = await page.evaluate(async () => axe.run({ include: [['.nl-site-header'], ['.nl-site-footer']] }, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] } }));
    const violations = axeResult.violations.map(v => ({ id: v.id, impact: v.impact, description: v.description, nodes: v.nodes.map(n => ({ target: n.target, summary: n.failureSummary })) }));
    const incomplete = axeResult.incomplete.map(v => ({ id: v.id, impact: v.impact, nodes: v.nodes.map(n => ({ target: n.target, summary: n.failureSummary })) }));
    await writeFile(resolve(output, `axe-${scheme}.json`), JSON.stringify({ violations, passes: axeResult.passes.map(v => v.id), incomplete }, null, 2));
    record(`axe ${scheme} chrome`, violations.length === 0, JSON.stringify(violations));
    await page.locator('.nl-site-header').screenshot({ path: resolve(output, `cabecalho-desktop-${scheme}.png`) });
    await page.locator('.nl-site-footer').screenshot({ path: resolve(output, `rodape-desktop-${scheme}.png`) });
  }
  await page.setViewportSize({ width: 390, height: 844 });
  for (const scheme of ['light', 'dark']) {
    await page.emulateMedia({ colorScheme: scheme });
    const button = page.locator('.nl-menu-toggle');
    if (await button.getAttribute('aria-expanded') !== 'true') await button.click();
    const mobileTheme = page.locator('.nl-theme-picker-mobile select');
    await mobileTheme.selectOption(scheme);
    await page.waitForFunction(value => document.documentElement.dataset.theme === value, scheme);
    await page.evaluate(() => window.scrollTo(0, 0));
    const mobileNavBottom = await page.locator('#nl-mobile-nav').evaluate(el => Math.ceil(el.getBoundingClientRect().bottom));
    await page.screenshot({ path: resolve(output, `cabecalho-mobile-${scheme}.png`), clip: { x: 0, y: 0, width: 390, height: mobileNavBottom } });
    const mobileAxe = await page.evaluate(async () => axe.run({ include: [['.nl-site-header'], ['.nl-site-footer']] }, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] } }));
    const mobileViolations = mobileAxe.violations.map(v => ({ id: v.id, impact: v.impact, nodes: v.nodes.map(n => ({ target: n.target, summary: n.failureSummary })) }));
    const mobileIncomplete = mobileAxe.incomplete.map(v => ({ id: v.id, impact: v.impact, nodes: v.nodes.map(n => ({ target: n.target, summary: n.failureSummary })) }));
    await writeFile(resolve(output, `axe-mobile-${scheme}.json`), JSON.stringify({ violations: mobileViolations, passes: mobileAxe.passes.map(v => v.id), incomplete: mobileIncomplete }, null, 2));
    record(`axe mobile ${scheme} chrome`, mobileViolations.length === 0, JSON.stringify(mobileViolations));
    await button.click();
    const footerTargets = await page.locator('.nl-site-footer').evaluate(el => [...el.querySelectorAll('.nl-footer-grid > nav a, .nl-footer-start > a:not(.nl-footer-cta), .nl-footer-cta')].map(node => ({ label: node.textContent?.trim(), height: node.getBoundingClientRect().height })));
    record(`Mobile footer touch targets are at least 44px ${scheme}`, footerTargets.length > 0 && footerTargets.every(target => target.height >= 44), JSON.stringify(footerTargets));
    await page.setViewportSize({ width: 390, height: 1300 });
    const footerTop = await page.locator('.nl-site-footer').evaluate(el => el.getBoundingClientRect().top + window.scrollY);
    await page.evaluate(top => window.scrollTo(0, top - 80), footerTop);
    await page.waitForTimeout(100);
    const footerBox = await page.locator('.nl-site-footer').evaluate(el => { const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height }; });
    await page.screenshot({ path: resolve(output, `rodape-mobile-${scheme}.png`), clip: footerBox });
  }

  for (const path of [
    '/blog',
    '/blog/checklist-vistoria-evitar-processos',
    '/blog/calculo-custo-hora-oficina',
    '/blog/tendencias-veiculos-eletricos-2026',
  ]) {
    const response = await goto(path);
    const notFound = response?.status() === 404 && await page.locator('h1').innerText().then(text => /não foi encontrada/i.test(text)).catch(() => false);
    record(`Legacy route removed ${path}`, notFound, `status=${response?.status()}; final=${new URL(page.url()).pathname}`);
  }
  for (const path of ['/bem-vindo', '/email', '/validar-telefone']) {
    await goto(path);
    record(`Auxiliary route preserved ${path}`, new URL(page.url()).pathname === '/teste-gratis', `final=${new URL(page.url()).pathname}`);
  }
  const sitemapResponse = await goto('/sitemap.xml');
  const sitemap = await sitemapResponse?.text() ?? '';
  record('Sitemap contains no Blog routes', sitemapResponse?.ok() === true && !/\/blog(?:\/|<)/i.test(sitemap), `status=${sitemapResponse?.status()}, containsBlog=${/\/blog(?:\/|<)/i.test(sitemap)}`);

  const noSystem = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await noSystem.addInitScript(() => Object.defineProperty(window, 'matchMedia', { configurable: true, value: undefined }));
  const noSystemPage = await noSystem.newPage();
  await noSystemPage.goto(new URL('/', base).toString(), { waitUntil: 'domcontentloaded' });
  await noSystemPage.waitForFunction(() => Object.keys(document.querySelector('.nl-menu-toggle') || {}).some(key => key.startsWith('__reactProps$')), null, { timeout: 15000 });
  record('Theme defaults to light when OS preference is unavailable', await noSystemPage.locator('html').getAttribute('data-theme') === 'light', await noSystemPage.locator('html').getAttribute('data-theme'));
  await noSystem.close();

  // Local storage can be unavailable; theme remains usable within the current tab.
  const blocked = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: 'light' });
  await blocked.addInitScript(() => Object.defineProperty(window, 'localStorage', { configurable: true, get() { throw new Error('storage blocked'); } }));
  const blockedPage = await blocked.newPage();
  await blockedPage.goto(new URL('/', base).toString(), { waitUntil: 'domcontentloaded' });
  await blockedPage.waitForFunction(() => Object.keys(document.querySelector('.nl-menu-toggle') || {}).some(key => key.startsWith('__reactProps$')), null, { timeout: 15000 });
  await blockedPage.locator('.nl-theme-picker-desktop select').selectOption('dark');
  record('Theme works when local storage is unavailable', await blockedPage.locator('html').getAttribute('data-theme') === 'dark', await blockedPage.locator('html').getAttribute('data-theme'));
  await blocked.close();

  await page.setViewportSize({ width: 1440, height: 900 });
  await goto('/');
  await waitHydrated();
  await page.locator('.nl-theme-picker-desktop select').selectOption('light');
  await page.screenshot({ path: resolve(output, 'regressao-desktop-light.png'), fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: resolve(output, 'regressao-mobile-light.png'), fullPage: true });

  record('No uncaught browser errors', pageErrors.length === 0, JSON.stringify(pageErrors));
} catch (error) {
  failures.push({ name: 'test execution', details: error.stack || String(error) });
} finally {
  await writeFile(resolve(output, 'playwright-summary.json'), JSON.stringify({ base, timestamp: new Date().toISOString(), widths, routes, checks, failures, pageErrors }, null, 2));
  await browser.close();
}
console.log(JSON.stringify({ checkCount: checks.length, failed: failures.length, failures }, null, 2));
if (failures.length) process.exitCode = 1;
