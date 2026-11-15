import { Routes } from '@angular/router';
import { DiagnosticosLista } from './diagnosticos-lista';

export const routes: Routes = [
  { path: '', component: DiagnosticosLista, data: { title: 'Diagnósticos', requiredPermissions: ['ADMIN', 'perm_diagnostico_visualizar_diagnostico'], permissionMode: 'any' } },
  { path: ':id', loadComponent: () => import('./diagnostico-detalhe').then(m => m.DiagnosticoDetalhe), data: { title: 'Detalhe do diagnóstico', requiredPermissions: ['ADMIN', 'perm_diagnostico_visualizar_diagnostico'], permissionMode: 'any' } },
];
