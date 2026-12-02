import { expect, test, type Locator } from '@playwright/test';
import { violacoesAxeWcagAa } from './axe-helper';

async function controlesSemNome(scope: Locator): Promise<string[]> {
  return scope.locator(
    'button, a[href], input:not([type="hidden"]), select, textarea, [role="button"], [role="tab"]',
  ).evaluateAll((elements) => elements
    .filter((element) => {
      const node = element as HTMLElement;
      const style = getComputedStyle(node);
      if (style.display === 'none' || style.visibility === 'hidden' || node.closest('[aria-hidden="true"]')) return false;
      const ariaLabel = node.getAttribute('aria-label')?.trim();
      const labelledBy = node.getAttribute('aria-labelledby')?.split(/\s+/)
        .map(id => document.getElementById(id)?.textContent?.trim() ?? '').join(' ').trim();
      const associatedLabel = (node as HTMLInputElement).labels?.length;
      const content = node.textContent?.trim();
      const alt = node.querySelector('img[alt]')?.getAttribute('alt')?.trim();
      const title = node.getAttribute('title')?.trim();
      const value = ['submit', 'button', 'reset'].includes((node as HTMLInputElement).type)
        ? (node as HTMLInputElement).value?.trim() : '';
      return !(ariaLabel || labelledBy || associatedLabel || content || alt || title || value);
    })
    .map((element) => `${element.tagName.toLowerCase()}${element.id ? `#${element.id}` : ''}.${(element as HTMLElement).className}`));
}

async function contrastesInsuficientes(scope: Locator): Promise<Array<{ alvo: string; ratio: number; minimo: number }>> {
  return scope.evaluate((root) => {
    type Cor = { r: number; g: number; b: number; a: number };
    const cor = (value: string): Cor | null => {
      const values = value.match(/[\d.]+/g)?.map(Number);
      if (!values || values.length < 3 || !value.startsWith('rgb')) return null;
      return { r: values[0], g: values[1], b: values[2], a: values.length > 3 ? values[3] : 1 };
    };
    const compor = (frente: Cor, fundo: Cor): Cor => {
      const a = frente.a + fundo.a * (1 - frente.a);
      if (!a) return { r: 255, g: 255, b: 255, a: 1 };
      return {
        r: (frente.r * frente.a + fundo.r * fundo.a * (1 - frente.a)) / a,
        g: (frente.g * frente.a + fundo.g * fundo.a * (1 - frente.a)) / a,
        b: (frente.b * frente.a + fundo.b * fundo.a * (1 - frente.a)) / a,
        a,
      };
    };
    const luminancia = ({ r, g, b }: Cor): number => {
      const linear = (channel: number) => {
        const value = channel / 255;
        return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
      };
      return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
    };
    const contraste = (a: Cor, b: Cor) => {
      const [high, low] = [luminancia(a), luminancia(b)].sort((x, y) => y - x);
      return (high + 0.05) / (low + 0.05);
    };
    const fundoDe = (element: HTMLElement): Cor => {
      const ancestry: HTMLElement[] = [];
      for (let current: HTMLElement | null = element; current; current = current.parentElement) ancestry.push(current);
      let background: Cor = { r: 255, g: 255, b: 255, a: 1 };
      for (const current of ancestry.reverse()) {
        const candidate = cor(getComputedStyle(current).backgroundColor);
        if (candidate && candidate.a > 0) background = compor(candidate, background);
      }
      return background;
    };
    const selectors = [
      '.nt-clients-page h1', '.nt-clients-page h2', '.nt-clients-page h3', '.nt-clients-page p',
      '.nt-clients-page label', '.nt-clients-page button', '.nt-clients-page a', '.nt-clients-page span',
      '.nt-clients-page small', '.nt-clientes-tabs a', '.nt-client-quick-dialog .p-dialog-header',
      '.nt-client-quick-dialog .p-dialog-content h2', '.nt-client-quick-dialog .p-dialog-content label',
      '.nt-client-quick-dialog .p-dialog-content button',
      '.nt-client-quick-dialog .p-dialog-content input:not([type="checkbox"]), .nt-client-quick-dialog .p-dialog-content select, .nt-client-quick-dialog .p-dialog-content textarea',
      '.nt-client-quick-dialog .nt-reference-drawer-intro',
    ];
    const failures: Array<{ alvo: string; contexto: string; tema: string; cor: string; corDeFundoDireta: string; fundo: string; ratio: number; minimo: number }> = [];
    for (const element of root.querySelectorAll<HTMLElement>(selectors.join(','))) {
      const style = getComputedStyle(element);
      if (style.display === 'none' || style.visibility === 'hidden' || element.closest('[aria-hidden="true"]')
        || !element.getClientRects().length || element.matches(':disabled')
        || element.closest('button:disabled,[aria-disabled="true"]')) continue;
      const hasText = Boolean(element.textContent?.trim());
      const placeholder = element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement
        ? element.getAttribute('placeholder') : null;
      const samples = hasText ? [{ color: style.color, size: style.fontSize, weight: style.fontWeight, suffix: '' }] : [];
      if (placeholder) samples.push({ color: getComputedStyle(element, '::placeholder').color,
        size: style.fontSize, weight: style.fontWeight, suffix: '::placeholder' });
      for (const sample of samples) {
        const foreground = cor(sample.color);
        if (!foreground) continue;
        const background = fundoDe(element);
        const ratio = contraste(compor(foreground, background), background);
        const large = Number.parseFloat(sample.size) >= 24
          || (Number.parseFloat(sample.size) >= 18.66 && Number.parseInt(sample.weight, 10) >= 700);
        const minimum = large ? 3 : 4.5;
        if (ratio + 0.01 < minimum) {
          const context = [element, element.parentElement, element.parentElement?.parentElement]
            .filter((node): node is HTMLElement => Boolean(node))
            .map(node => `${node.tagName.toLowerCase()}${node.id ? `#${node.id}` : ''}${typeof node.className === 'string' && node.className.trim()
              ? `.${node.className.trim().split(/\s+/).join('.')}` : ''}[${getComputedStyle(node).backgroundColor}]`).join(' > ');
          failures.push({ alvo: `${element.tagName.toLowerCase()}${sample.suffix}`, contexto: context,
            tema: root.ownerDocument.documentElement.className, cor: sample.color, corDeFundoDireta: style.backgroundColor,
            fundo: `rgb(${Math.round(background.r)}, ${Math.round(background.g)}, ${Math.round(background.b)})`,
            ratio: Number(ratio.toFixed(2)), minimo: minimum });
        }
      }
    }
    return failures;
  });
}

test('listagem e drawer de clientes mantêm nomes acessíveis, teclado e reflow estreito', {
  tag: ['@a11y', '@clientes', '@regression'],
}, async ({ page }, testInfo) => {
  await page.goto('/cliente/listar', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { level: 1, name: /Gerenciar clientes/i })).toBeVisible();
  await expect(page.getByRole('main')).toHaveCount(1);

  expect(await controlesSemNome(page), 'controles interativos visíveis devem ter nome acessível').toEqual([]);

  for (const { width, height } of [
    { width: 320, height: 256 }, // 1280 × 1024 CSS px com ampliação equivalente a 400%.
    { width: 320, height: 900 },
    { width: 375, height: 900 },
    { width: 768, height: 900 },
    { width: 1280, height: 900 },
  ]) {
    await page.setViewportSize({ width, height });
    await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
    const overflow = await page.evaluate(() => ({
      document: document.documentElement.scrollWidth,
      body: document.body.scrollWidth,
      viewport: document.documentElement.clientWidth,
      offenders: Array.from(document.body.querySelectorAll<HTMLElement>('*'))
        .filter(element => {
          const style = getComputedStyle(element);
          const rect = element.getBoundingClientRect();
          return style.display !== 'none' && style.visibility !== 'hidden' && rect.width > 0 && rect.right > window.innerWidth + 1;
        })
        .slice(0, 8)
        .map(element => ({ tag: element.tagName, className: element.className, right: Math.round(element.getBoundingClientRect().right) })),
    }));
    expect(overflow.document, `documento sem rolagem horizontal em ${width}px`).toBeLessThanOrEqual(overflow.viewport);
    expect(overflow.body, `conteúdo sem rolagem horizontal em ${width}px: ${JSON.stringify(overflow.offenders)}`).toBeLessThanOrEqual(overflow.viewport);
    if (width === 320) {
      const abas = page.locator('nt-clientes-nav nav');
      await expect(abas.getByRole('link', { name: /Clientes/i })).toBeVisible();
      await expect(abas.getByRole('link', { name: /Veículos/i })).toBeVisible();
      await expect(abas.getByRole('link', { name: /Indicadores/i })).toBeVisible();
      const dimensoesAbas = await abas.evaluate(element => ({ scroll: element.scrollWidth, client: element.clientWidth }));
      expect(dimensoesAbas.scroll, 'as áreas de Clientes devem refluír sem rolagem horizontal').toBeLessThanOrEqual(dimensoesAbas.client);
    }
  }

  await page.addStyleTag({ content: '*,:before,:after{transition:none!important;animation:none!important;scroll-behavior:auto!important}' });
  const temaEscuroOriginal = await page.evaluate(() => document.documentElement.classList.contains('theme-dark'));
  for (const temaEscuro of [false, true]) {
    await page.evaluate(value => document.documentElement.classList.toggle('theme-dark', value), temaEscuro);
    await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
    await page.waitForTimeout(500);
    expect(await page.evaluate(() => document.documentElement.classList.contains('theme-dark')),
      'o tema solicitado deve estar aplicado durante a medição').toBe(temaEscuro);
    expect(await contrastesInsuficientes(page.locator('body')),
      `contraste AA da listagem em tema ${temaEscuro ? 'escuro' : 'claro'}`).toEqual([]);
    expect(await violacoesAxeWcagAa(page, ['.nt-clients-page']),
      `axe-core WCAG 2.2 AA da listagem em tema ${temaEscuro ? 'escuro' : 'claro'}`).toEqual([]);
  }
  await page.evaluate(value => document.documentElement.classList.toggle('theme-dark', value), temaEscuroOriginal);

  await page.setViewportSize({ width: 320, height: 900 });
  const acionarCadastro = page.getByRole('button', { name: /Novo cliente/i });
  await acionarCadastro.click();
  const drawer = page.getByRole('dialog', { name: /Cadastro de cliente/i });
  await expect(drawer).toBeVisible();
  await expect(drawer).toHaveAttribute('aria-modal', 'true');
  expect(await controlesSemNome(drawer), 'controles visíveis do drawer devem ter nome acessível').toEqual([]);
  await page.setViewportSize({ width: 320, height: 256 });
  await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
  const overflowZoom400Drawer = await page.evaluate(() => ({
    document: document.documentElement.scrollWidth,
    body: document.body.scrollWidth,
    viewport: document.documentElement.clientWidth,
  }));
  expect(overflowZoom400Drawer.document, 'reflow equivalente a 400% sem rolagem horizontal no drawer').toBeLessThanOrEqual(overflowZoom400Drawer.viewport);
  expect(overflowZoom400Drawer.body, 'conteúdo do drawer sem rolagem horizontal a 320 × 256 CSS px').toBeLessThanOrEqual(overflowZoom400Drawer.viewport);
  const salvarNoZoom400 = drawer.getByRole('button', { name: /Cadastrar cliente/i });
  await salvarNoZoom400.scrollIntoViewIfNeeded();
  const limitesSalvarNoZoom400 = await salvarNoZoom400.boundingBox();
  expect(limitesSalvarNoZoom400, 'ação final do formulário continua alcançável no reflow equivalente a 400%').not.toBeNull();
  expect(limitesSalvarNoZoom400!.y + limitesSalvarNoZoom400!.height).toBeLessThanOrEqual(256);
  await page.setViewportSize({ width: 320, height: 900 });
  await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
  const dimensoesFormulario = await drawer.evaluate(dialog => {
    const content = dialog.querySelector<HTMLElement>('.p-dialog-content')!;
    const form = content.querySelector<HTMLElement>('cadastro-cliente')!;
    const scroll = form.querySelector<HTMLElement>('.nt-ref-client-scroll')!;
    const segment = form.querySelector<HTMLElement>('.nt-ref-segment')!;
    const scrollRect = scroll.getBoundingClientRect();
    return {
      direction: getComputedStyle(content).flexDirection,
      contentWidth: content.clientWidth,
      formWidth: form.clientWidth,
      scrollWidth: scroll.scrollWidth,
      scrollClientWidth: scroll.clientWidth,
      segment: {
        width: segment.getBoundingClientRect().width,
        scrollWidth: segment.scrollWidth,
        buttons: Array.from(segment.querySelectorAll<HTMLElement>('button')).map(button => ({
          width: Math.round(button.getBoundingClientRect().width), minWidth: getComputedStyle(button).minWidth,
          flex: getComputedStyle(button).flex,
        })),
      },
      overflows: Array.from(scroll.querySelectorAll<HTMLElement>('*'))
        .filter(element => element.getBoundingClientRect().right > scrollRect.right + 1)
        .slice(0, 5)
        .map(element => ({ className: element.className, right: Math.round(element.getBoundingClientRect().right), scrollRight: Math.round(scrollRect.right) })),
    };
  });
  expect(dimensoesFormulario.direction, 'cabeçalho auxiliar e formulário devem empilhar no drawer').toBe('column');
  expect(dimensoesFormulario.formWidth).toBeGreaterThan(dimensoesFormulario.contentWidth * 0.9);
  expect(dimensoesFormulario.scrollWidth, `conteúdo do formulário deve refluír dentro do drawer: ${JSON.stringify(dimensoesFormulario)}`).toBeLessThanOrEqual(dimensoesFormulario.scrollClientWidth);

  const overflowDrawer = await page.evaluate(() => ({
    document: document.documentElement.scrollWidth,
    body: document.body.scrollWidth,
    viewport: document.documentElement.clientWidth,
    offenders: Array.from(document.body.querySelectorAll<HTMLElement>('*'))
      .filter(element => {
        const style = getComputedStyle(element);
        const rect = element.getBoundingClientRect();
        return style.display !== 'none' && style.visibility !== 'hidden' && rect.width > 0 && rect.right > window.innerWidth + 1;
      })
      .slice(0, 8)
      .map(element => ({ tag: element.tagName, className: element.className, right: Math.round(element.getBoundingClientRect().right) })),
  }));
  expect(overflowDrawer.document, 'drawer sem rolagem horizontal a 320px').toBeLessThanOrEqual(overflowDrawer.viewport);
  expect(overflowDrawer.body, `conteúdo do drawer sem rolagem horizontal a 320px: ${JSON.stringify(overflowDrawer.offenders)}`).toBeLessThanOrEqual(overflowDrawer.viewport);

  await page.keyboard.press('Tab');
  const focoVisivel = await page.evaluate(() => {
    const estilo = getComputedStyle(document.activeElement as HTMLElement);
    return (estilo.outlineStyle !== 'none' && Number.parseFloat(estilo.outlineWidth) > 0) || estilo.boxShadow !== 'none';
  });
  expect(focoVisivel, 'o foco por teclado deve ter indicador visual').toBe(true);
  await page.screenshot({ path: testInfo.outputPath('cliente-drawer-320-a11y.png'), fullPage: true });

  for (const temaEscuro of [false, true]) {
    await page.evaluate(value => document.documentElement.classList.toggle('theme-dark', value), temaEscuro);
    await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
    await page.waitForTimeout(500);
    expect(await page.evaluate(() => document.documentElement.classList.contains('theme-dark')),
      'o tema solicitado deve estar aplicado durante a medição').toBe(temaEscuro);
    expect(await contrastesInsuficientes(page.locator('body')),
      `contraste AA do drawer em tema ${temaEscuro ? 'escuro' : 'claro'}`).toEqual([]);
    expect(await violacoesAxeWcagAa(page, ['.nt-clients-page', '.nt-client-quick-dialog']),
      `axe-core WCAG 2.2 AA do drawer em tema ${temaEscuro ? 'escuro' : 'claro'}`).toEqual([]);
  }
  await page.evaluate(value => document.documentElement.classList.toggle('theme-dark', value), temaEscuroOriginal);

  await page.keyboard.press('Escape');
  await expect(drawer).toBeHidden();
  await expect(acionarCadastro).toBeFocused();
});
