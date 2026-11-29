import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.route('**/v1/backoffice/auth/me', route => route.fulfill({ json: {
    id: 23, nome: 'Operações QA', email: 'ops@example.test', perfis: ['OPERACOES'],
    permissoes: ['dashboard.visualizar', 'integracoes.visualizar', 'monitoramento.visualizar'],
  } }));
});

test('distingue configuração de integração de conectividade verificada e não expõe segredos', { tag: ['@regression', '@backoffice', '@operacao'] }, async ({ page }) => {
  await page.route('**/v1/backoffice/integracoes', route => route.fulfill({ json: [
    { codigo: 'STRIPE_API', nome: 'Stripe — API de cobrança', categoria: 'PAGAMENTOS', estado: 'CONFIGURADO_SEM_VERIFICACAO_REDE', evidencias: 'Credencial presente; conectividade não verificada nesta consulta.', validadoEm: null },
    { codigo: 'CATALOGO_PARALLELUM', nome: 'Parallelum FIPE (terceiro)', categoria: 'CATALOGO', estado: 'PENDENTE_LICENCA', evidencias: 'Fonte API; licença pendente.', validadoEm: null },
    { codigo: 'OBJECT_STORAGE', nome: 'Object Storage', categoria: 'ARQUIVOS', estado: 'NAO_IMPLEMENTADO', evidencias: 'O Backoffice ainda não possui um adaptador S3/MinIO ativo.', validadoEm: null },
  ] }));
  await page.goto('/integracoes', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: 'Integrações' })).toBeVisible();
  await expect(page.getByText('Configurado · sem verificação')).toBeVisible();
  await expect(page.getByText('Licença pendente', { exact: true })).toBeVisible();
  await expect(page.getByText('Não implementado')).toBeVisible();
  await expect(page.getByText(/sk_live|sk_test|whsec_/)).toHaveCount(0);
});

test('mostra health check e sinaliza eventos pendentes ou falhos para atenção', { tag: ['@regression', '@backoffice', '@operacao'] }, async ({ page }) => {
  await page.route('**/v1/backoffice/monitoramento', route => route.fulfill({ json: {
    componentes: [
      { codigo: 'BACKEND', nome: 'API do Backoffice', estado: 'OPERACIONAL', verificacao: 'VERIFICADO', detalhe: 'Esta resposta confirma que a API administrativa respondeu.' },
      { codigo: 'POSTGRESQL', nome: 'PostgreSQL', estado: 'OPERACIONAL', verificacao: 'HEALTH_CHECK', detalhe: 'Health check do datasource: UP.' },
    ],
    webhooksStripe: { recebidos: 2, processando: 1, falhas: 3, ultimoRecebidoEm: '2026-11-29T17:20:00', estado: 'ATENCAO', disponivel: true },
    filaSuporte: { emAberto: 8, slaVencido: 1, disponivel: true },
  } }));
  await page.goto('/monitoramento', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: 'Monitoramento' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'PostgreSQL' })).toBeVisible();
  await expect(page.getByText('Requer atenção')).toBeVisible();
  await expect(page.getByText('SLA vencido')).toBeVisible();
});
