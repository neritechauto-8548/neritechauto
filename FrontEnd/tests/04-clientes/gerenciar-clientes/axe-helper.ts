import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';

const tagsWcagAa = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

export async function violacoesAxeWcagAa(page: Page, escopos: string[]) {
  const builder = new AxeBuilder({ page });
  for (const seletor of escopos) builder.include(seletor);
  // Axe desativa `target-size` por padrão mesmo ao filtrar por wcag22aa.
  // Habilitá-la explicitamente cobre o requisito 2.5.8 nos mesmos estados já varridos.
  const resultado = await builder.options({
    runOnly: { type: 'tag', values: tagsWcagAa },
    rules: { 'target-size': { enabled: true } },
  }).analyze();
  return resultado.violations.map(({ id, impact, nodes }) => ({
    id,
    impact,
    alvos: nodes.map(({ target, failureSummary }) => ({ target, failureSummary })),
  }));
}

export async function violacoesAxeWcagAaNosTemas(page: Page, escopos: string[]) {
  const elementoRaiz = page.locator('html');
  const classesOriginais = await elementoRaiz.getAttribute('class');
  const analises: Partial<Record<'claro' | 'escuro', Awaited<ReturnType<typeof violacoesAxeWcagAa>>>> = {};

  try {
    for (const temaEscuro of [false, true]) {
      await elementoRaiz.evaluate((elemento, escuro) => elemento.classList.toggle('theme-dark', escuro), temaEscuro);
      analises[temaEscuro ? 'escuro' : 'claro'] = await violacoesAxeWcagAa(page, escopos);
    }
  } finally {
    await elementoRaiz.evaluate((elemento, classes) => {
      if (classes === null) elemento.removeAttribute('class');
      else elemento.setAttribute('class', classes);
    }, classesOriginais);
  }

  return analises;
}
