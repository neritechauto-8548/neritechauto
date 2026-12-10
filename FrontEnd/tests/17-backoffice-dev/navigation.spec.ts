import { expect, test } from '@playwright/test';

const permissaoPorRota: Record<string, string> = {
  '/': 'dashboard.visualizar',
  '/empresas': 'empresas.visualizar',
  '/usuarios/oficinas': 'usuarios.visualizar',
  '/assinaturas': 'assinaturas.visualizar',
  '/assinaturas/planos': 'assinaturas.visualizar',
  '/assinaturas/eventos': 'assinaturas.visualizar',
  '/financeiro': 'financeiro.visualizar',
  '/catalogo': 'catalogo.visualizar',
  '/catalogo/atualizacoes': 'catalogo.visualizar',
  '/catalogo/importacoes': 'catalogo.visualizar',
  '/comunicacao': 'comunicacao.editar',
  '/monitoramento': 'monitoramento.visualizar',
  '/integracoes': 'integracoes.visualizar',
  '/relatorios': 'relatorios.visualizar',
  '/usuarios': 'usuarios.visualizar',
  '/usuarios/perfis': 'usuarios.visualizar',
  '/auditoria': 'auditoria.visualizar',
  '/administracao': 'administracao.editar',
  '/comunicacao/modelos': 'comunicacao.editar',
};

test('menu do Backoffice mostra apenas rotas implementadas e cobertas pelas permissões da sessão', async ({ page }) => {
  const identity = page.waitForResponse(response =>
    response.request().method() === 'GET' && new URL(response.url()).pathname.endsWith('/api/v1/backoffice/auth/me'));
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: 'Visão geral' })).toBeVisible();
  const identityResponse = await identity;
  expect(identityResponse.status()).toBe(200);
  const identityBody = await identityResponse.json() as { data?: { permissoes: string[] }; permissoes?: string[] };
  const permissoes = identityBody.data?.permissoes ?? identityBody.permissoes ?? [];

  const menu = page.locator('#backoffice-sidebar nav');
  await expect(menu.locator('[aria-disabled="true"]')).toHaveCount(0);

  const destinos = await menu.getByRole('link').evaluateAll(links =>
    links.map(link => new URL((link as HTMLAnchorElement).href).pathname),
  );
  expect(destinos.length).toBeGreaterThan(0);
  expect(destinos.every(destino => destino in permissaoPorRota)).toBeTruthy();
  for (const destino of destinos) expect(permissoes).toContain(permissaoPorRota[destino]);

  for (const itemIndisponivel of [
    'Visão geral comercial',
    'Avaliações gratuitas',
    'Conversões',
    'Contas a pagar e receber',
    'Movimentações financeiras',
    'Site institucional',
    'Analytics',
    'Processamentos',
    'Links úteis',
    'Documentos jurídicos',
    'Histórico de aceites',
    'Privacidade e LGPD',
    'Dados da empresa',
    'Configurações de e-mail',
  ]) {
    await expect(menu.getByText(itemIndisponivel, { exact: true })).toHaveCount(0);
  }
});

test('perfis DEV não exibem os grants revogados por V404', async ({ page }) => {
  await page.goto('/usuarios/perfis', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: 'Perfis de acesso' })).toBeVisible();

  const cardDoPerfil = (nome: string) => page.locator('.access-profile-card').filter({
    has: page.getByRole('heading', { name: nome, exact: true }),
  });

  const financeiro = cardDoPerfil('Financeiro');
  await expect(financeiro).toContainText('5 permissões');
  await expect(financeiro).toContainText('assinaturas.visualizar');
  await expect(financeiro).toContainText('financeiro.visualizar');
  await expect(financeiro).not.toContainText('assinaturas.editar');

  const operacoes = cardDoPerfil('Operações');
  await expect(operacoes).toContainText('4 permissões');
  await expect(operacoes).toContainText('monitoramento.visualizar');
  await expect(operacoes).not.toContainText('empresas.visualizar');

  const suporte = cardDoPerfil('Suporte');
  await expect(suporte).toContainText('4 permissões');
  await expect(suporte).not.toContainText('comunicacao.editar');
  await expect(suporte).not.toContainText('auditoria.visualizar');
  await expect(suporte).not.toContainText('usuarios.visualizar');

  const administrador = cardDoPerfil('Administrador da plataforma');
  await expect(administrador).toContainText('0 permissões');
});
