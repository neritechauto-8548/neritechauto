import { expect, test } from '@playwright/test';

test('salva comunicado segmentado e modelo sem disparar envio externo', { tag: ['@regression', '@backoffice', '@comunicacao'] }, async ({ page }) => {
  test.setTimeout(90_000);
  await page.route('**/v1/backoffice/auth/me', route => route.fulfill({ json: {
    id: 47, nome: 'Operações QA', email: 'comms@example.test', perfis: ['SUPORTE'],
    permissoes: ['dashboard.visualizar', 'comunicacao.editar'],
  } }));
  await page.route('**/v1/backoffice/comunicacao/opcoes**', route => route.fulfill({ json: {
    planos: [{ id: 2, nome: 'Topada Plus' }], empresas: [{ id: 31, nome: 'Oficina QA' }],
  } }));
  let comunicado: { id: number; titulo: string; conteudo: string; audiencia: string; planoId: number | null; plano: string | null; empresaId: number | null; empresa: string | null; status: string; versao: number; criadoEm: string; atualizadoEm: string } | null = null;
  let modelo: { id: number; codigo: string; nome: string; assunto: string; corpoTexto: string; ativo: boolean; versao: number; criadoEm: string; atualizadoEm: string } | null = null;
  await page.route('**/v1/backoffice/comunicacao/comunicados**', async route => {
    if (route.request().method() === 'POST') {
      const body = route.request().postDataJSON();
      comunicado = { id: 910, ...body, plano: 'Topada Plus', empresa: null, status: 'RASCUNHO', versao: 0, criadoEm: '2026-11-29T10:00:00', atualizadoEm: '2026-11-29T10:00:00' };
      return route.fulfill({ status: 201, json: 910 });
    }
    if (route.request().method() === 'GET') {
      const itens = comunicado ? [comunicado] : [];
      return route.fulfill({ json: { itens, pagina: 0, tamanho: 25, totalItens: itens.length, totalPaginas: Number(itens.length > 0) } });
    }
    if (route.request().method() === 'PUT' && !route.request().url().endsWith('/arquivo') && comunicado) {
      const body = route.request().postDataJSON();
      comunicado = { ...comunicado, ...body, plano: null, empresa: 'Oficina QA', versao: comunicado.versao + 1, atualizadoEm: '2026-11-29T11:00:00' };
    }
    return route.fulfill({ status: 204 });
  });
  await page.route('**/v1/backoffice/comunicacao/modelos-email**', async route => {
    if (route.request().method() === 'POST') {
      const body = route.request().postDataJSON();
      modelo = { id: 911, ...body, ativo: true, versao: 0, criadoEm: '2026-11-29T10:00:00', atualizadoEm: '2026-11-29T10:00:00' };
      return route.fulfill({ status: 201, json: 911 });
    }
    if (route.request().method() === 'GET') {
      const itens = modelo ? [modelo] : [];
      return route.fulfill({ json: { itens, pagina: 0, tamanho: 25, totalItens: itens.length, totalPaginas: Number(itens.length > 0) } });
    }
    return route.fulfill({ status: 204 });
  });

  await page.goto('/comunicacao', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: 'Comunicação' })).toBeVisible();
  await expect(page.getByText(/não dispara e-mails/i)).toBeVisible();
  await page.getByRole('button', { name: 'Novo comunicado' }).click();
  await page.getByLabel('Título', { exact: true }).fill('Manutenção programada');
  await expect(page.getByRole('combobox', { name: 'Audiência' })).toBeVisible();
  await page.getByRole('combobox', { name: 'Audiência' }).selectOption('PLANO');
  await page.getByRole('combobox', { name: 'Plano' }).selectOption('2');
  await page.getByLabel('Conteúdo', { exact: true }).fill('A plataforma terá manutenção no próximo domingo à noite.');
  await page.getByRole('button', { name: 'Criar rascunho' }).click();
  await expect(page.getByRole('button', { name: 'Manutenção programada' })).toBeVisible();
  await expect(page.getByText('Plano · Topada Plus')).toBeVisible();
  await page.getByRole('button', { name: 'Manutenção programada' }).click();
  await page.getByRole('combobox', { name: 'Audiência' }).selectOption('EMPRESA');
  await page.getByLabel('Buscar empresa', { exact: true }).fill('31');
  await page.getByRole('combobox', { name: 'Empresa' }).selectOption('31');
  await page.getByRole('button', { name: 'Salvar rascunho' }).click();
  await expect(page.getByText('Empresa · Oficina QA')).toBeVisible();

  await page.getByRole('tab', { name: 'Modelos de e-mail' }).click();
  await page.getByRole('button', { name: 'Novo modelo' }).click();
  await page.getByLabel('Código', { exact: true }).fill('MANUTENCAO_PLATAFORMA');
  await page.getByLabel('Nome', { exact: true }).fill('Aviso de manutenção');
  await page.getByLabel('Assunto', { exact: true }).fill('Manutenção programada');
  await page.getByLabel('Corpo em texto simples', { exact: true }).fill('Olá, informamos que haverá uma manutenção programada na plataforma.');
  await page.getByRole('button', { name: 'Salvar modelo' }).click();
  await expect(page.getByRole('button', { name: 'Aviso de manutenção' })).toBeVisible();
});
