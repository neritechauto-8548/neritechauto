import { Routes } from '@angular/router';
import { Cliente } from './cliente/cliente';
import { CadastroCliente } from './cadastro-cliente/cadastro-cliente';
import { permissionGuard } from '@core';

export const routes: Routes = [
  { path: '', redirectTo: 'listar', pathMatch: 'full' },
  { path: 'listar', component: Cliente, data: { title: 'Clientes' } },
  { path: 'cadastro', component: CadastroCliente, data: { title: 'Novo Cliente' } },
  { path: 'editar/:uuid', component: CadastroCliente, data: { title: 'Editar Cliente', breadcrumb: ['Clientes', 'Editar Cliente'] } },
  { path: 'solicitacoes', redirectTo: 'agendamento', pathMatch: 'full' },
  { path: 'agendamento', loadComponent: () => import('./solicitacoes/solicitacoes').then(m => m.SolicitacoesAgendamento),
    canActivate: [permissionGuard], data: { title: 'Agendamento', requiredPermissions: 'GERAL_AGENDAMENTO_VISUALIZAR' } },
  { path: 'historico-veiculos', loadComponent: () => import('./historico-veiculos/historico-veiculos').then(m => m.HistoricoVeiculos),
    canActivate: [permissionGuard],
    data: { title: 'Histórico de veículos', requiredPermissions: ['GERAL_USUARIO', 'VEICULO_VISUALIZAR', 'perm_cliente_visualizar_veiculo', 'ADMIN'], permissionMode: 'any' } },
  { path: 'historico-veiculos/:id', loadComponent: () => import('./historico-veiculos/historico-veiculo-detalhe').then(m => m.HistoricoVeiculoDetalhe),
    canActivate: [permissionGuard],
    data: { title: 'Histórico do veículo', requiredPermissions: ['GERAL_USUARIO', 'VEICULO_VISUALIZAR', 'perm_cliente_visualizar_veiculo', 'ADMIN'], permissionMode: 'any' } },
  { path: 'indicadores', loadComponent: () => import('./indicadores/indicadores').then(m => m.ClientesIndicadores), data: { title: 'Indicadores', breadcrumb: ['Clientes', 'Indicadores'] } },
  {
    path: 'crm',
    children: [
      {
        path: '',
        pathMatch: 'full',
        loadComponent: () => import('./crm/crm').then(m => m.Crm),
        data: { title: 'CRM' },
      },
      {
        path: 'comunicacao',
        loadComponent: () => import('./crm/comunicacao/comunicacao').then(m => m.Comunicacao),
        data: { title: 'Comunicação' },
      },
      {
        path: 'templates-email',
        loadComponent: () => import('./crm/templates-email/templates-email').then(m => m.TemplatesEmailCrm),
        data: { title: 'Templates de e-mail' },
      },
      {
        path: 'campanhas',
        loadComponent: () => import('./crm/campanhas/campanhas').then(m => m.CampanhasCrm),
        data: { title: 'Campanhas' },
      },
      {
        path: 'pesquisa',
        loadComponent: () => import('../configuracoes/questionamento/questionamento').then(m => m.Questionamento),
        data: { title: 'Questionamento de pesquisa' },
      },
    ],
  },
];
