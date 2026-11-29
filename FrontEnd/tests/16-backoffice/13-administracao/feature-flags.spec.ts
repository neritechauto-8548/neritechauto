import { expect, test } from '@playwright/test';

test('cria feature flag desabilitada e altera o estado com justificativa', { tag: ['@regression', '@backoffice', '@administracao'] }, async ({ page }) => {
  test.setTimeout(90_000);
  await page.route('**/v1/backoffice/auth/me', route => route.fulfill({ json: {
    id: 17, nome: 'Administradora QA', email: 'admin@example.test', perfis: ['ADMINISTRADOR'],
    permissoes: ['dashboard.visualizar', 'administracao.editar'],
  } }));
  let flag: { id: number; codigo: string; nome: string; descricao: string; habilitada: boolean; versao: number; atualizadoEm: string } | null = null;
  await page.route('**/v1/backoffice/administracao/feature-flags**', async route => {
    if (route.request().method() === 'GET') return route.fulfill({ json: flag ? [flag] : [] });
    if (route.request().method() === 'POST') {
      const body = route.request().postDataJSON();
      flag = { id: 91, ...body, habilitada: false, versao: 0, atualizadoEm: '2026-11-29T10:00:00' };
      return route.fulfill({ status: 201, json: flag });
    }
    const body = route.request().postDataJSON();
    if (flag) flag = { ...flag, habilitada: body.habilitada, versao: flag.versao + 1, atualizadoEm: '2026-11-29T11:00:00' };
    return route.fulfill({ status: 204 });
  });

  await page.goto('/administracao', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: 'Feature flags' })).toBeVisible();
  await page.getByRole('button', { name: 'Nova flag' }).click();
  await page.getByLabel('Código').fill('catalogo.nova-pesquisa');
  await page.getByLabel('Nome').fill('Nova pesquisa do catálogo');
  await page.getByLabel('Descrição').fill('Habilita a nova experiência de pesquisa no catálogo automotivo.');
  await page.getByRole('button', { name: 'Criar desabilitada' }).click();
  await expect(page.getByText('Desabilitada', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Habilitar', exact: true }).click();
  await page.getByLabel('Justificativa').fill('Ativação autorizada para a fase de validação interna.');
  await page.getByRole('button', { name: 'Habilitar flag' }).click();
  await expect(page.getByText('Habilitada', { exact: true })).toBeVisible();
  expect(flag?.versao).toBe(1);
});
