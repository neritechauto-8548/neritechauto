import { Routes } from '@angular/router';
import { permissionGuard } from '@core';
import { ListarVendasPDV } from './listar-vendas/listar-vendas';
import { VendaBalcaoPDV } from './venda-balcao/venda-balcao';
import { DetalheVenda } from './detalhe-venda';
import { IndicadoresVendaDireta } from './indicadores-venda';
import { PdvCentral } from './pdv-central';

export const routes: Routes = [
  {
    path: '', component: PdvCentral, canActivate: [permissionGuard],
    data: { requiredPermissions: ['ADMIN', 'perm_venda_visualizar_vendas', 'perm_venda_criar_nova_venda'], permissionMode: 'any' },
  },
  {
    path: 'listar-vendas', component: ListarVendasPDV, canActivate: [permissionGuard],
    data: { requiredPermissions: ['ADMIN', 'perm_venda_visualizar_vendas'], permissionMode: 'any' },
  },
  {
    path: 'detalhe-venda/:id', component: DetalheVenda, canActivate: [permissionGuard],
    data: { requiredPermissions: ['ADMIN', 'perm_venda_visualizar_vendas'], permissionMode: 'any' },
  },
  {
    path: 'indicadores', component: IndicadoresVendaDireta, canActivate: [permissionGuard],
    data: { requiredPermissions: ['ADMIN', 'perm_venda_visualizar_vendas'], permissionMode: 'any' },
  },
  {
    path: 'venda-balcao', component: VendaBalcaoPDV, canActivate: [permissionGuard],
    data: { requiredPermissions: ['ADMIN', 'perm_venda_criar_nova_venda'], permissionMode: 'any' },
  },
  {
    path: 'venda-balcao/:id', component: VendaBalcaoPDV, canActivate: [permissionGuard],
    data: { requiredPermissions: ['ADMIN', 'perm_venda_editar_venda'], permissionMode: 'any' },
  },
];
