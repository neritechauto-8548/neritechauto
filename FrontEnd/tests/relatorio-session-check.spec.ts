import { test } from '@playwright/test';
import path from 'node:path';

test.use({ baseURL: 'http://localhost:4200', storageState: path.resolve(__dirname, '../playwright/.auth/compras.json') });

test('consulta identidade da sessão de QA de forma somente leitura', async ({ page }) => {
  test.setTimeout(55_000);
  page.setDefaultTimeout(10_000);
  page.setDefaultNavigationTimeout(60_000);
  const identity: any[] = [];
  page.on('response', async response => {
    if (/\/usuarios\/me(?:\?|$)/.test(response.url())) {
      let body: any = {};
      try { body = await response.json(); } catch { /* não JSON */ }
      const profile = body?.data ?? body?.usuario ?? body;
      identity.push({status: response.status(), keys: Object.keys(profile ?? {}), id: profile?.id,
        empresaId: profile?.empresaId ?? profile?.empresa?.id, roles: profile?.roles});
    }
  });
  await page.goto('/relatorios/relatorio-vendas', {waitUntil:'commit', timeout:20_000});
  try {
    await page.waitForResponse(response => /\/usuarios\/me(?:\?|$)/.test(response.url()), {timeout:20_000});
  } catch { /* registrar ausência de resposta do perfil */ }
  console.log(JSON.stringify({url:page.url(), identity}));
});
