import { expect, test } from '@playwright/test';

const empresa = {
  id: 42, nomeFantasia: 'Oficina QA', razaoSocial: 'Oficina QA Ltda.', documento: '12.345.678/0001-99',
  email: 'contato@example.test', telefone: null, cidade: 'Fortaleza', estado: 'CE', plano: null,
  statusOperacional: 'ATIVA', statusAssinatura: 'ATIVA', bloqueioAdministrativo: false, acessoLiberado: true,
  inicioAvaliacao: null, fimAvaliacao: null, proximaCobranca: null, quantidadeUsuarios: 2,
  ultimoAcessoEm: null, cadastradaEm: '2026-01-10T09:00:00',
};

test('abre chamado, registra nota interna e atualiza o estado com histórico', { tag: ['@regression', '@backoffice', '@suporte'] }, async ({ page }) => {
  await page.route('**/v1/backoffice/auth/me', route => route.fulfill({ json: {
    id: 17, nome: 'Administradora QA', email: 'support@example.test', perfis: ['SUPORTE'],
    permissoes: ['dashboard.visualizar', 'empresas.visualizar', 'suporte.visualizar', 'suporte.editar'],
  } }));
  let chamadoCriado = false;
  let status = 'ABERTO';
  let responsavelId: number | null = null;
  let responsavel: string | null = null;
  let interacoes = [{ id: 1, administradorId: 17, administrador: 'Administradora QA', tipo: 'ABERTURA', statusAnterior: null, statusNovo: null, conteudo: 'Cliente relata falha ao entrar no sistema.', criadoEm: '2026-11-29T10:00:00' }];
  await page.route(/\/v1\/backoffice\/suporte\/chamados(?:\?.*)?$/, async route => {
    await route.fulfill({ json: { itens: chamadoCriado ? [{
      id: 501, empresaId: 42, empresa: 'Oficina QA', solicitanteNome: 'Pessoa QA', solicitanteEmail: 'pessoa@example.test',
      assunto: 'Falha de acesso', categoria: 'ACESSO', prioridade: 'ALTA', status, responsavelId, responsavel,
      slaVenceEm: '2026-11-29T18:00:00', criadoEm: '2026-11-29T10:00:00', atualizadoEm: '2026-11-29T10:00:00',
    }] : [], pagina: 0, tamanho: 25, totalItens: Number(chamadoCriado), totalPaginas: Number(chamadoCriado) } });
  });
  await page.route(/\/v1\/backoffice\/empresas\?.*$/, route => route.fulfill({ json: { itens: [empresa], pagina: 0, tamanho: 10, totalItens: 1, totalPaginas: 1 } }));
  await page.route('**/v1/backoffice/suporte/chamados/responsaveis', route => route.fulfill({ json: [{ id: 17, nome: 'Administradora QA' }] }));
  await page.route('**/v1/backoffice/suporte/chamados', async route => {
    if (route.request().method() !== 'POST') return route.fallback();
    const payload = route.request().postDataJSON();
    expect(payload).toMatchObject({ empresaId: 42, solicitanteNome: 'Pessoa QA', categoria: 'ACESSO', prioridade: 'ALTA' });
    chamadoCriado = true;
    await route.fulfill({ status: 201, json: 501 });
  });
  await page.route(/\/v1\/backoffice\/suporte\/chamados\/501(?:\/interacoes|\/responsavel)?(?:\?.*)?$/, async route => {
    const url = new URL(route.request().url());
    if (url.pathname.endsWith('/interacoes')) {
      const payload = route.request().postDataJSON();
      const statusAnterior = status;
      if (payload.tipo === 'MUDANCA_STATUS') status = payload.novoStatus;
      interacoes = [...interacoes, { id: interacoes.length + 1, administradorId: 17, administrador: 'Administradora QA', tipo: payload.tipo, statusAnterior: payload.tipo === 'MUDANCA_STATUS' ? statusAnterior : null, statusNovo: payload.tipo === 'MUDANCA_STATUS' ? payload.novoStatus : null, conteudo: payload.conteudo, criadoEm: '2026-11-29T11:00:00' }];
      await route.fulfill({ status: 204 });
      return;
    }
    if (url.pathname.endsWith('/responsavel')) {
      responsavelId = route.request().postDataJSON().responsavelId;
      responsavel = responsavelId === 17 ? 'Administradora QA' : null;
      interacoes = [...interacoes, { id: interacoes.length + 1, administradorId: 17, administrador: 'Administradora QA', tipo: 'MUDANCA_RESPONSAVEL', statusAnterior: null, statusNovo: null, conteudo: `Responsável alterado de sem responsável para ${responsavel ?? 'sem responsável'}.`, criadoEm: '2026-11-29T10:30:00' }];
      await route.fulfill({ status: 204 });
      return;
    }
    await route.fulfill({ json: {
      chamado: { id: 501, empresaId: 42, empresa: 'Oficina QA', solicitanteNome: 'Pessoa QA', solicitanteEmail: 'pessoa@example.test', assunto: 'Falha de acesso', categoria: 'ACESSO', prioridade: 'ALTA', status, responsavelId, responsavel, slaVenceEm: '2026-11-29T18:00:00', criadoEm: '2026-11-29T10:00:00', atualizadoEm: '2026-11-29T10:00:00' },
      interacoes,
    } });
  });

  await page.goto('/suporte', { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: 'Abrir chamado' }).click();
  await page.getByLabel('Buscar oficina').fill('Oficina');
  await page.getByRole('button', { name: /Oficina QA/ }).click();
  await page.getByLabel('Solicitante', { exact: true }).fill('Pessoa QA');
  await page.getByLabel('E-mail do solicitante').fill('pessoa@example.test');
  await page.getByLabel('Assunto').fill('Falha de acesso');
  await page.getByLabel('Categoria do chamado').selectOption('ACESSO');
  await page.getByLabel('Prioridade do chamado').selectOption('ALTA');
  await page.getByLabel('Descrição inicial').fill('Cliente relata falha ao entrar no sistema.');
  await page.getByRole('button', { name: 'Criar chamado' }).click();
  await expect(page.getByRole('heading', { name: /Chamado #501/ })).toBeVisible();
  await expect(page.getByText('Abertura do chamado')).toBeVisible();
  await page.getByLabel('Responsável do chamado').selectOption('17');
  await page.getByRole('button', { name: 'Atribuir' }).click();
  await expect(page.getByText('Responsável alterado de sem responsável para Administradora QA.')).toBeVisible();
  await page.getByLabel('Tipo').selectOption('NOTA_INTERNA');
  await page.getByLabel('Nota / justificativa').fill('Acesso confirmado e instruções encaminhadas internamente.');
  await page.getByRole('button', { name: 'Adicionar nota interna' }).click();
  await expect(page.getByText('Acesso confirmado e instruções encaminhadas internamente.')).toBeVisible();
  await page.getByLabel('Tipo').selectOption('MUDANCA_STATUS');
  await page.getByLabel('Novo estado').selectOption('RESOLVIDO');
  await page.getByLabel('Nota / justificativa').fill('A oficina confirmou que voltou a acessar.');
  await page.getByRole('button', { name: 'Atualizar estado' }).click();
  await expect(page.locator('.support-detail-meta .status-badge')).toHaveText('Resolvido');
  await expect(page.getByText('Aberto → Resolvido')).toBeVisible();
});
