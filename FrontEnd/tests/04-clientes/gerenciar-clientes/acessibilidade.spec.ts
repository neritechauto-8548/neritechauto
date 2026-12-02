import { expect, test, type Locator } from '@playwright/test';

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

test('listagem e drawer de clientes mantêm nomes acessíveis, teclado e reflow estreito', {
  tag: ['@a11y', '@clientes', '@regression'],
}, async ({ page }, testInfo) => {
  await page.goto('/cliente/listar', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { level: 1, name: /Gerenciar clientes/i })).toBeVisible();
  await expect(page.getByRole('main')).toHaveCount(1);

  expect(await controlesSemNome(page), 'controles interativos visíveis devem ter nome acessível').toEqual([]);

  for (const width of [320, 375, 768, 1280]) {
    await page.setViewportSize({ width, height: 900 });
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

  await page.setViewportSize({ width: 320, height: 900 });
  const acionarCadastro = page.getByRole('button', { name: /Novo cliente/i });
  await acionarCadastro.click();
  const drawer = page.getByRole('dialog', { name: /Cadastro de cliente/i });
  await expect(drawer).toBeVisible();
  await expect(drawer).toHaveAttribute('aria-modal', 'true');
  expect(await controlesSemNome(drawer), 'controles visíveis do drawer devem ter nome acessível').toEqual([]);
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

  await page.keyboard.press('Escape');
  await expect(drawer).toBeHidden();
  await expect(acionarCadastro).toBeFocused();
});
