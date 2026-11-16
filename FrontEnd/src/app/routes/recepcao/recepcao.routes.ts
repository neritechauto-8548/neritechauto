import { Routes } from '@angular/router';
import { permissionGuard } from '@core';

export const routes: Routes = [
  { path: '', redirectTo: 'fila', pathMatch: 'full' },
  {
    path: 'fila',
    canActivate: [permissionGuard],
    data: { title: 'Fila de Recepção', permissions: ['GERAL_USUARIO'] },
    loadComponent: () => import('./recepcao-fila').then(m => m.RecepcaoFila),
  },
  {
    path: 'check-in',
    canActivate: [permissionGuard],
    data: { title: 'Entrada do veículo', permissions: ['GERAL_USUARIO'] },
    loadComponent: () => import('./recepcao-check-in').then(m => m.RecepcaoCheckIn),
  },
  {
    path: 'check-in/:agendamentoId',
    canActivate: [permissionGuard],
    data: { title: 'Entrada do veículo', permissions: ['GERAL_USUARIO'] },
    loadComponent: () => import('./recepcao-check-in').then(m => m.RecepcaoCheckIn),
  },
];
