import { Routes } from '@angular/router';
import { Veiculo } from './veiculo/veiculo';
import { CadastroVeiculo } from './cadastro-veiculo/cadastro-veiculo';

export const routes: Routes = [
  { path: '', component: Veiculo, data: { title: 'Gerenciar veículos', breadcrumb: ['Clientes', 'Gerenciar veículos'] } },
  { path: 'cadastro', component: CadastroVeiculo },
  { path: 'editar/:id', component: CadastroVeiculo },
];
