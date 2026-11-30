import { expect, test } from '@playwright/test';

test('apresenta séries temporais reais e troca o agrupamento', { tag: ['@regression', '@backoffice', '@dashboard'] }, async ({ page }) => {
  test.setTimeout(90_000);
  await page.route('**/v1/backoffice/auth/me', route => route.fulfill({
    json: { id: 1, nome: 'Operações QA', email: 'ops@example.test', perfis: ['OPERACOES'], permissoes: ['dashboard.visualizar'] },
  }));
  await page.route('**/v1/backoffice/dashboard/metrics**', route => {
    const agrupamento = new URL(route.request().url()).searchParams.get('agrupamento') ?? 'MES';
    return route.fulfill({ json: {
      totalOficinas: 3, oficinasOperacionalmenteAtivas: 2, oficinasComAcessoLiberado: 2,
      oficinasEmAvaliacao: 1, oficinasPagantes: 1, oficinasInadimplentes: 0,
      oficinasSuspensas: 0, oficinasCanceladas: 0, novosCadastrosHoje: 0, novosCadastrosNoMes: 1,
      assinaturasProximasVencimento: 0, mrrBrl: 99, arrBrl: 1188, receitaRecebidaBrl: 99,
      ticketMedioBrl: 99, metricasComerciaisDisponiveis: true,
      agrupamento,
      comparacao: { novosCadastrosAtual: 3, novosCadastrosAnterior: 2, receitaAtualBrl: 300, receitaAnteriorBrl: 200 },
      serieTemporal: [{ competencia: agrupamento === 'DIA' ? '2026-11-29' : '2026-11-01', novosCadastros: 1, receitaRecebidaBrl: 99 }],
    } });
  });

  await page.goto('/', { waitUntil: 'domcontentloaded' });

  await expect(page.getByRole('heading', { name: 'Visão geral' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Novas oficinas' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Receita recebida', exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Ver financeiro' })).toHaveAttribute('href', '/financeiro');
  await expect(page.locator('.dashboard-trend-chart svg.recharts-surface')).toHaveCount(2);
  await expect(page.getByRole('heading', { name: 'Novos cadastros' })).toBeVisible();
  await expect(page.getByText('+50% versus período anterior')).toHaveCount(2);
  await page.getByLabel('Agrupar por').selectOption('DIA');
  await expect(page.getByText('Cadastros nos últimos 30 dias.')).toBeVisible();
});
