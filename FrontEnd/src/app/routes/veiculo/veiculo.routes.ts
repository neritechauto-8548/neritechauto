import { Routes } from '@angular/router';
import { permissionGuard } from '@core';
import { Veiculo } from './veiculo/veiculo';
import { CadastroVeiculo } from './cadastro-veiculo/cadastro-veiculo';

export const routes: Routes = [
  {
    path: '', component: Veiculo, canActivate: [permissionGuard],
    data: {
      title: 'Gerenciar veículos', breadcrumb: ['Clientes', 'Gerenciar veículos'],
      requiredPermissions: ['ADMIN', 'GERAL_USUARIO', 'VEICULO_VISUALIZAR', 'perm_cliente_visualizar_veiculo'],
      permissionMode: 'any',
    },
  },
  {
    path: 'cadastro', component: CadastroVeiculo, canActivate: [permissionGuard],
    data: {
      requiredPermissions: ['ADMIN', 'VEICULO_CRIAR', 'perm_cliente_criar_veiculo'],
      permissionMode: 'any',
    },
  },
  {
    path: 'editar/:id', component: CadastroVeiculo, canActivate: [permissionGuard],
    data: {
      requiredPermissions: ['ADMIN', 'VEICULO_EDITAR', 'perm_cliente_editar_veiculo'],
      permissionMode: 'any',
    },
  },
];
