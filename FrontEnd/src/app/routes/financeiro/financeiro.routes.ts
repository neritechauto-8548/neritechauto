import { Routes } from '@angular/router';
import { permissionGuard } from '@core';

export const routes: Routes = [
  {
    path: 'contas-bancarias',
    canActivate: [permissionGuard],
    data: { requiredPermissions: 'perm_conta_bancaria_visualizar_contas_bancarias' },
    loadComponent: () => import('../configuracoes/contas/contas').then(m => m.Contas),
  },
  {
    path: 'plano-contas',
    canActivate: [permissionGuard],
    data: { requiredPermissions: 'perm_plano_contas_visualizar_planos_contas' },
    loadComponent: () => import('./plano-contas/plano-contas').then(m => m.PlanoContas),
  },
  {
    path: 'tipos-documentos',
    canActivate: [permissionGuard],
    data: { requiredPermissions: 'perm_tipo_documento_visualizar_tipos_documentos' },
    loadComponent: () => import('./tipos-documentos/tipos-documentos').then(m => m.TiposDocumentos),
  },
  {
    path: 'tipos-documentos/:id',
    canActivate: [permissionGuard],
    data: { requiredPermissions: 'perm_tipo_documento_visualizar_tipos_documentos' },
    loadComponent: () => import('./tipos-documentos/tipos-documentos').then(m => m.TiposDocumentos),
  },
  {
    path: 'condicoes-pagamento',
    canActivate: [permissionGuard],
    data: { requiredPermissions: 'perm_pagamento_visualizar_condicoes_pagamento' },
    loadComponent: () => import('./condicoes-pagamento/condicoes-pagamento').then(m => m.CondicoesPagamento),
  },
  {
    path: 'centros-custo',
    canActivate: [permissionGuard],
    data: { requiredPermissions: 'perm_centro_custo_visualizar_centro_custo' },
    loadComponent: () => import('./centros-custo/centros-custo').then(m => m.CentrosCusto),
  },
  {
    path: 'pagar/:id',
    loadComponent: () => import('./contas-pagar/conta-pagar-detalhe').then(m => m.ContaPagarDetalheComponent),
  },
  {
    path: 'pagar',
    loadComponent: () => import('./contas-pagar/contas-pagar').then(m => m.ContasPagarComponent),
  },
  {
    path: 'receber',
    loadComponent: () => import('./contas-receber/contas-receber').then(m => m.ContasReceberComponent),
  },
  {
    path: 'calendario',
    loadComponent: () => import('./calendario/calendario').then(m => m.CalendarioFinanceiroComponent),
  },
  {
    path: 'previsoes',
    loadComponent: () => import('./previsoes/previsoes').then(m => m.PrevisoesPagamentoComponent),
  },
  {
    path: 'lancamentos-migrados',
    loadComponent: () => import('./lancamentos-migrados/lancamentos-migrados').then(m => m.LancamentosMigradosComponent),
  },
  {
    path: 'contas',
    canActivate: [permissionGuard],
    data: {
      title: 'Contas',
      requiredPermissions: [
        'ADMIN',
        'perm_contas_pagar_visualizar_contas_pagar',
        'perm_contas_receber_visualizar_contas_receber'
      ],
      permissionMode: 'any'
    },
    loadComponent: () => import('./contas/contas').then(m => m.ContasComponent),
  },
  {
    path: 'caixa',
    canActivate: [permissionGuard],
    data: { requiredPermissions: 'FIN_VIS_CAIXA' },
    loadComponent: () => import('./caixa/caixa').then(m => m.CaixaComponent),
  },
  {
    path: 'movimentacao-financeira',
    canActivate: [permissionGuard],
    data: {
      requiredPermissions: ['ADMIN', 'perm_lancamento_bancario_visualizar_movimento_caixa'],
      permissionMode: 'any'
    },
    loadComponent: () => import('./movimentacao-bancaria/movimentacao-bancaria').then(m => m.MovimentacaoBancariaComponent),
  },
  {
    path: 'boletos',
    canActivate: [permissionGuard],
    data: { requiredPermissions: 'perm_conta_visualizar_historico_boletos' },
    loadComponent: () => import('./boletos-bancarios/boletos-bancarios').then(m => m.BoletosBancariosComponent),
  },
  {
    path: 'caixas-fechado',
    loadComponent: () => import('./caixas-fechado/caixas-fechado').then(m => m.CaixasFechadoComponent),
  },
  {
    path: 'nfe',
    loadComponent: () => import('./nfe/nfe').then(m => m.NfeComponent),
  },
  {
    path: 'transferencia',
    loadComponent: () => import('./transferencia/transferencia').then(m => m.TransferenciaComponent),
  },
  {
    path: 'notas-compra',
    loadComponent: () => import('./notas-compra/notas-compra').then(m => m.NotasCompraComponent),
  },
  {
    path: 'comissoes',
    canActivate: [permissionGuard],
    data: {
      title: 'Comissões',
      breadcrumb: ['Gestão de pessoas', 'Comissões'],
      requiredPermissions: ['ADMIN', 'FIN_COMISSOES', 'GERAL_CONFIG_SISTEMA'],
      permissionMode: 'any'
    },
    loadComponent: () => import('./comissoes/comissoes').then(m => m.ComissoesComponent),
  },
  { path: '', redirectTo: 'pagar', pathMatch: 'full' },
];
