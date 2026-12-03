import { Routes } from '@angular/router';
import { authGuard, permissionGuard, subscriptionGuard } from '@core';
import { AdminLayout } from '@theme/admin-layout/admin-layout';
import { AuthLayout } from '@theme/auth-layout/auth-layout';
import { Dashboard } from './routes/dashboard/dashboard';
import { Error403 } from './routes/sessions/error-403';
import { Error404 } from './routes/sessions/error-404';
import { Error500 } from './routes/sessions/error-500';
import { Login } from './routes/sessions/login/login';
import { Recover } from './routes/sessions/recover/recover';
import { ResetPassword } from './routes/sessions/reset-password/reset-password';
import { HistoricoNotificacoes } from './routes/notificacoes/historico-notificacoes';

export const routes: Routes = [
  {
    path: '',
    component: AdminLayout,
    canActivate: [authGuard, subscriptionGuard],
    canActivateChild: [authGuard, subscriptionGuard, permissionGuard],
    children: [
      { path: '', redirectTo: 'home', pathMatch: 'full' },
      { path: 'home', component: Dashboard, data: { title: 'Início' } },
      { path: 'importacoes', redirectTo: 'importacoes/visual', pathMatch: 'full' },
      { path: 'importacoes/visual', loadComponent: () => import('./routes/importacoes/importacoes-visual').then(m => m.ImportacoesVisual), data: { title: 'Importações' } },
      { path: 'notificacoes', component: HistoricoNotificacoes, data: { title: 'Notificações' } },
      { path: 'dashboard', redirectTo: 'home', pathMatch: 'full' },
      { path: 'checklists-operacionais', redirectTo: 'configuracoes/checklist', pathMatch: 'full' },
      { path: '403', component: Error403 },
      { path: '404', component: Error404 },
      { path: '500', component: Error500 },
      {
        path: 'profile',
        loadChildren: () => import('./routes/profile/profile.routes').then(m => m.routes),
      },
      {
        path: 'cliente',
        loadChildren: () => import('./routes/cliente/cliente.routes').then(m => m.routes),
      },
      {
        path: 'recepcao',
        loadChildren: () => import('./routes/recepcao/recepcao.routes').then(m => m.routes),
      },
      {
        path: 'configuracoes',
        loadChildren: () => import('./routes/configuracoes/configuracoes.routes').then(m => m.routes),
      },
      {
        path: 'veiculo',
        loadChildren: () => import('./routes/veiculo/veiculo.routes').then(m => m.routes),
      },
      {
        path: 'fornecedor',
        loadChildren: () => import('./routes/fornecedor/fornecedor.routes').then(m => m.routes),
      },
      {
        path: 'os',
        loadChildren: () => import('./routes/os/os.routes').then(m => m.routes),
      },
      {
        path: 'diagnostico',
        loadChildren: () => import('./routes/diagnostico/diagnostico.routes').then(m => m.routes),
      },
      {
        path: 'patio',
        data: { title: 'Gestão de Pátio', requiredPermissions: ['GERAL_USUARIO', 'ADMIN'], permissionMode: 'any' },
          children: [
            { path: '', pathMatch: 'full', loadComponent: () => import('./routes/patio/patio-workspace').then(m => m.PatioWorkspaceComponent) },
            { path: 'operacao', loadComponent: () => import('./routes/patio/patio').then(m => m.PatioComponent) },
          ],
      },
      {
        path: 'pdv',
        loadChildren: () => import('./routes/pdv/pdv.routes').then(m => m.routes),
      },
      {
        path: 'relatorios',
        loadChildren: () => import('./routes/relatorios/relatorios.routes').then(m => m.routes),
      },
      {
        path: 'agendamento',
        loadChildren: () => import('./routes/agendamento/agendamento.routes').then(m => m.routes),
      },
      {
        path: 'fiscal',
        loadChildren: () => import('./routes/fiscal/fiscal.routes').then(m => m.routes),
      },
      {
        path: 'financeiro',
        loadChildren: () => import('./routes/financeiro/financeiro.routes').then(m => m.routes),
      },
      {
        path: 'produtos-servicos',
        loadChildren: () => import('./routes/produtos-servicos/produtos-servicos.routes').then(m => m.routes),
      },
      {
        path: 'kits',
        canActivate: [permissionGuard],
        data: { title: 'Kits', requiredPermissions: ['PS_LISTAR_PROD', 'ADMIN'], permissionMode: 'any' },
        loadComponent: () => import('./routes/kits/kits').then(m => m.Kits),
      },
      {
        path: 'correcoes-estoque',
        canActivate: [permissionGuard],
        data: {
          title: 'Ajustes de estoque',
          requiredPermissions: ['ADMIN', 'perm_correcao_estoque_correcao_estoque'],
          permissionMode: 'any',
        },
        loadComponent: () => import('./routes/produtos-servicos/correcoes-estoque/correcoes-estoque').then(m => m.CorrecoesEstoque),
      },
      {
        path: 'orcamento',
        canActivate: [permissionGuard],
        data: { requiredPermissions: 'GERAL_ORCAMENTO' },
        loadChildren: () => import('./routes/orcamento/orcamento.routes').then(m => m.routes),
      },
      {
        path: 'admin',
        loadChildren: () => import('./routes/admin/admin.routes').then(m => m.routes),
      },
    ],
  },
  {
    path: 'auth',
    component: AuthLayout,
    children: [
      { path: 'login', component: Login },
      { path: 'recover', component: Recover },
      { path: 'reset-password', component: ResetPassword },
    ],
  },
  { path: 'proposta/:token', loadComponent: () => import('./routes/orcamento/proposta-publica').then(m => m.PropostaPublicaComponent) },
  { path: '**', redirectTo: '404' },
];
