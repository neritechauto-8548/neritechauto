import { Routes } from '@angular/router';
import { permissionGuard } from '@core';
import { Estoque } from './estoque/estoque';
import { CadastroProduto } from './cadastro-produto/cadastro-produto';
import { IncluirXml } from './incluir-xml/incluir-xml';
import { RecursosComponent } from './servicos/recursos.component';
import { DetalheProduto } from './detalhe-produto/detalhe-produto';
import { ConsultaPecas } from './consulta-pecas/consulta-pecas';

export const routes: Routes = [
  { path: '', redirectTo: 'estoque', pathMatch: 'full' },
  { path: 'entregas-devolucoes/:id', canActivate: [permissionGuard], loadComponent: () => import('./entregas-devolucoes/entregas-devolucoes').then(m => m.EntregasDevolucoes), data: { title: 'Detalhe da entrega ou devolução', permissionMode: 'any', requiredPermissions: ['ADMIN', 'GERAL_USUARIO', 'OS_EDITAR', 'perm_material_entrega_materiais', 'perm_material_visualizar_entrega_materiais', 'perm_material_entregar_material', 'perm_material_devolver_material'] } },
  { path: 'entregas-devolucoes', canActivate: [permissionGuard], loadComponent: () => import('./entregas-devolucoes/entregas-devolucoes').then(m => m.EntregasDevolucoes), data: { title: 'Entrega e devolução de materiais', permissionMode: 'any', requiredPermissions: ['ADMIN', 'GERAL_USUARIO', 'OS_EDITAR', 'perm_material_entrega_materiais', 'perm_material_visualizar_entrega_materiais', 'perm_material_entregar_material', 'perm_material_devolver_material'] } },
  { path: 'estoque', component: Estoque, data: { title: 'Estoque' } },
  { path: 'insumos', component: Estoque, data: { title: 'Insumos' } },
  { path: 'grupos', canActivate: [permissionGuard], loadComponent: () => import('./grupos-pecas').then(m => m.GruposPecasComponent), data: { title: 'Grupos', permissionMode: 'any', requiredPermissions: ['ADMIN', 'perm_grupo_visualizar_grupos', 'perm_grupo_adicionar_grupos', 'perm_grupo_editar_grupos', 'perm_grupo_excluir_grupos', 'perm_grupo_relatorio_grupos'] } },
  { path: 'fabricantes', canActivate: [permissionGuard], loadComponent: () => import('./fabricantes-pecas').then(m => m.FabricantesPecasComponent), data: { title: 'Fabricantes', permissionMode: 'any', requiredPermissions: ['ADMIN', 'perm_fabricante_visualizar_fabricantes', 'perm_fabricante_relatorios_fabricantes', 'perm_fabricante_ativar_desativar_fabricantes'] } },
  { path: 'produto/:id', component: DetalheProduto, data: { title: 'Detalhes da peça' } },
  { path: 'consulta-pecas', component: ConsultaPecas, data: { title: 'Consulta de peças' } },
  { path: 'consulta-pecas/:id', component: ConsultaPecas, data: { title: 'Detalhes da peça consultada' } },
  { path: 'cotacoes/:id', canActivate: [permissionGuard], loadComponent: () => import('./cotacoes/cotacoes').then(m => m.Cotacoes), data: { title: 'Detalhes da cotação', requiredPermissions: ['ADMIN', 'perm_cotacao_visualizar_cotacoes', 'perm_cotacao_cotacoes', 'perm_cotacao_adicionar_cotacao', 'perm_cotacao_editar_cotacao'], permissionMode: 'any' } },
  { path: 'cotacoes', canActivate: [permissionGuard], loadComponent: () => import('./cotacoes/cotacoes').then(m => m.Cotacoes), data: { title: 'Cotações', requiredPermissions: ['ADMIN', 'perm_cotacao_visualizar_cotacoes', 'perm_cotacao_cotacoes', 'perm_cotacao_adicionar_cotacao', 'perm_cotacao_editar_cotacao'], permissionMode: 'any' } },
  { path: 'cadastro-produto', component: CadastroProduto, data: { title: 'Novo Produto' } },
  { path: 'cadastro-produto/:id', component: CadastroProduto, data: { title: 'Editar Produto' } },
  { path: 'incluir-xml', component: IncluirXml, data: { title: 'Importar XML' } },
  { path: 'servicos', component: RecursosComponent, canActivate: [permissionGuard], data: { title: 'Serviços', requiredPermissions: ['PS_LISTAR_SERV','ADMIN'], permissionMode: 'any' } },
  { path: 'recursos', component: RecursosComponent, canActivate: [permissionGuard], data: { title: 'Gestão de recursos', requiredPermissions: ['PS_LISTAR_SERV','GERAL_CONFIG_SISTEMA','ADMIN'], permissionMode: 'any' } },
];
