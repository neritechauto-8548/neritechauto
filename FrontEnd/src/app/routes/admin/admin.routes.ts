import { Routes } from '@angular/router';
import { AdminDashboardComponent } from './admin-dashboard/admin-dashboard.component';
import { permissionGuard } from '@core/authentication/permission-guard';

export const routes: Routes = [
  { path: 'dashboard', component: AdminDashboardComponent, canActivate: [permissionGuard], data: { title: 'Admin Dashboard', requiredPermissions: ['ADMIN_PLATAFORMA'] } },
  { path: 'assinaturas', loadComponent: () => import('./assinaturas/assinaturas-admin').then(m => m.AssinaturasAdminComponent), canActivate: [permissionGuard], data: { title: 'Administração de Assinaturas', requiredPermissions: ['ADMIN_PLATAFORMA'] } },
];
