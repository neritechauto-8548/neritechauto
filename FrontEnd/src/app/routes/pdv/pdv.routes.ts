import { Routes } from '@angular/router';
import { ListarVendasPDV } from './listar-vendas/listar-vendas';
import { VendaBalcaoPDV } from './venda-balcao/venda-balcao';
import { DetalheVenda } from './detalhe-venda';
import { IndicadoresVendaDireta } from './indicadores-venda';

export const routes: Routes = [
  { path: '', redirectTo: 'listar-vendas', pathMatch: 'full' },
  { path: 'listar-vendas', component: ListarVendasPDV },
  { path: 'detalhe-venda/:id', component: DetalheVenda },
  { path: 'indicadores', component: IndicadoresVendaDireta },
  { path: 'venda-balcao', component: VendaBalcaoPDV },
  { path: 'venda-balcao/:id', component: VendaBalcaoPDV },
];
