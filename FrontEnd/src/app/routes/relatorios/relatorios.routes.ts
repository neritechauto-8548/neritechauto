import { Routes } from '@angular/router';
import { RelatorioVendas } from './relatorio-vendas/relatorio-vendas';
import { RelatorioContas } from './relatorio-contas/relatorio-contas';
import { RelatorioEstoque } from './relatorio-estoque/relatorio-estoque';
import { RelatorioReceitas } from './relatorio-receitas/relatorio-receitas';
import { RelatorioReceitasDespesas } from './relatorio-receitas-despesas/relatorio-receitas-despesas';
import { RelatorioFluxoCaixa } from './relatorio-fluxo-caixa/relatorio-fluxo-caixa';
import { RelatorioUsoSistema } from './relatorio-uso-sistema/relatorio-uso-sistema';
import { RelatorioDespesas } from './relatorio-despesas/relatorio-despesas';
import { RelatorioQuestionarios } from './relatorio-questionarios/relatorio-questionarios';
import { RelatorioAniversariantes } from './relatorio-aniversariantes/relatorio-aniversariantes';
import { RelatorioProdutos } from './relatorio-produtos/relatorio-produtos';
import { RelatorioClientes } from './relatorio-clientes/relatorio-clientes';
import { RelatorioCurvaAbc } from './relatorio-curva-abc/relatorio-curva-abc';
import { RelatorioCurvaAbcEstoque } from './relatorio-curva-abc-estoque/relatorio-curva-abc-estoque';
import { RelatorioEntregaMateriais } from './relatorio-entrega-materiais/relatorio-entrega-materiais';
import { RelatorioEstoqueConsolidado } from './relatorio-estoque-consolidado/relatorio-estoque-consolidado';
import { RelatorioEstoqueMinimo } from './relatorio-estoque-minimo/relatorio-estoque-minimo';
import { RelatorioPecas } from './relatorio-pecas/relatorio-pecas';
import { RelatorioInsumos } from './relatorio-insumos/relatorio-insumos';
import { RelatorioFabricantesPecas } from './relatorio-fabricantes-pecas/relatorio-fabricantes-pecas';
import { RelatorioGruposPecas } from './relatorio-grupos-pecas/relatorio-grupos-pecas';

export const routes: Routes = [
  { path: 'movimento-diario', component: RelatorioCurvaAbc, data: { title: 'Movimento diário' } },
  { path: '', redirectTo: 'curva-abc', pathMatch: 'full' },
  { path: 'curva-abc', component: RelatorioCurvaAbc, data: { title: 'Curva ABC' } },
  { path: 'faturamento', component: RelatorioCurvaAbc, data: { title: 'Faturamento' } },
  { path: 'auditoria', component: RelatorioCurvaAbc, data: { title: 'Auditoria' } },
  { path: 'custo', component: RelatorioCurvaAbc, data: { title: 'Custo' } },
  { path: 'patio', component: RelatorioCurvaAbc, data: { title: 'Gestão de pátio' } },
  { path: 'servicos-futuros', component: RelatorioCurvaAbc, data: { title: 'Serviços futuros' } },
  { path: 'proximas-revisoes', component: RelatorioCurvaAbc, data: { title: 'Próximas revisões' } },
  { path: 'ordens-servico', component: RelatorioCurvaAbc, data: { title: 'Ordens de serviço' } },
  { path: 'os-financeiro', component: RelatorioCurvaAbc, data: { title: 'OS x Financeiro' } },
  { path: 'os-nota', component: RelatorioCurvaAbc, data: { title: 'OS x Nota fiscal' } },
  { path: 'venda-direta', component: RelatorioCurvaAbc, data: { title: 'Venda direta' } },
  { path: 'vd-financeiro', component: RelatorioCurvaAbc, data: { title: 'VD x Financeiro' } },
  { path: 'clientes', component: RelatorioCurvaAbc, data: { title: 'Clientes' } },
  { path: 'clientes-sem-movimentacao', component: RelatorioCurvaAbc, data: { title: 'Clientes sem movimentação' } },
  { path: 'relatorio-veiculos', component: RelatorioCurvaAbc, data: { title: 'Veículos' } },
  { path: 'historico-veiculos-relatorio', component: RelatorioCurvaAbc, data: { title: 'Histórico de veículos' } },
  { path: 'veiculos-sem-movimentacao', component: RelatorioCurvaAbc, data: { title: 'Veículos sem movimentação' } },
  { path: 'funcionarios', component: RelatorioCurvaAbc, data: { title: 'Funcionários' } },
  { path: 'comissao-movimentacao', component: RelatorioCurvaAbc, data: { title: 'Comissão por movimentação' } },
  { path: 'comissao-financeiro', component: RelatorioCurvaAbc, data: { title: 'Comissão por financeiro' } },
  { path: 'comissao-funcionario', component: RelatorioCurvaAbc, data: { title: 'Comissão por funcionário' } },
  { path: 'horas-vendidas', component: RelatorioCurvaAbc, data: { title: 'Horas vendidas' } },
  { path: 'custo-hora', component: RelatorioCurvaAbc, data: { title: 'Custo da hora' } },
  { path: 'areas', component: RelatorioCurvaAbc, data: { title: 'Áreas' } },
  { path: 'seguradoras', component: RelatorioCurvaAbc, data: { title: 'Seguradoras' } },
  { path: 'fornecedores', component: RelatorioCurvaAbc, data: { title: 'Fornecedores' } },
  { path: 'servicos', component: RelatorioCurvaAbc, data: { title: 'Serviços' } },
  { path: 'compras', component: RelatorioCurvaAbc, data: { title: 'Compras' } },
  { path: 'compras-devolvidas', component: RelatorioCurvaAbc, data: { title: 'Compras devolvidas' } },
  { path: 'cotacoes', component: RelatorioCurvaAbc, data: { title: 'Cotação' } },
  { path: 'curva-abc-compras', component: RelatorioCurvaAbc, data: { title: 'Curva ABC de compras' } },
  { path: 'curva-abc-estoque', component: RelatorioCurvaAbc, data: { title: 'Curva ABC de estoque' } },
  { path: 'entrega-materiais', component: RelatorioCurvaAbc, data: { title: 'Entrega de materiais' } },
  { path: 'estoque-consolidado', component: RelatorioCurvaAbc, data: { title: 'Estoque consolidado' } },
  { path: 'estoque-minimo', component: RelatorioCurvaAbc, data: { title: 'Estoque mínimo' } },
  { path: 'pecas', component: RelatorioCurvaAbc, data: { title: 'Peças' } },
  { path: 'insumos', component: RelatorioCurvaAbc, data: { title: 'Insumos' } },
  { path: 'fabricantes', component: RelatorioCurvaAbc, data: { title: 'Fabricantes' } },
  { path: 'grupos', component: RelatorioCurvaAbc, data: { title: 'Grupos' } },
  { path: 'kits', component: RelatorioCurvaAbc, data: { title: 'Kits' } },
  { path: 'contas-pagar', component: RelatorioCurvaAbc, data: { title: 'Contas a pagar' } },
  { path: 'contas-receber', component: RelatorioCurvaAbc, data: { title: 'Contas a receber' } },
  { path: 'balancete', component: RelatorioCurvaAbc, data: { title: 'Balancete' } },
  { path: 'fluxo-caixa', component: RelatorioCurvaAbc, data: { title: 'Fluxo de caixa' } },
  { path: 'movimento-caixa', component: RelatorioCurvaAbc, data: { title: 'Movimento de caixa' } },
  { path: 'demonstrativo-resultado', component: RelatorioCurvaAbc, data: { title: 'Demonstrativo de resultado' } },
  { path: 'dre-planos', component: RelatorioCurvaAbc, data: { title: 'DRE por planos de contas' } },
  { path: 'boletos', component: RelatorioCurvaAbc, data: { title: 'Boletos bancários' } },
  { path: 'plano-contas', component: RelatorioCurvaAbc, data: { title: 'Plano de contas' } },
  { path: 'tipos-documento', component: RelatorioCurvaAbc, data: { title: 'Tipos de documento' } },
  { path: 'nota-fiscal', component: RelatorioCurvaAbc, data: { title: 'Nota fiscal' } },
  { path: 'vendas-cst', component: RelatorioCurvaAbc, data: { title: 'Vendas por CST' } },
  { path: 'ncm', component: RelatorioCurvaAbc, data: { title: 'NCM' } },
  { path: 'relatorio-vendas', component: RelatorioVendas },
  { path: 'relatorio-contas', component: RelatorioContas },
  { path: 'relatorio-estoque', component: RelatorioEstoque },
  { path: 'relatorio-receitas', component: RelatorioReceitas },
  { path: 'relatorio-receitas-despesas', component: RelatorioReceitasDespesas },
  { path: 'relatorio-fluxo-caixa', component: RelatorioFluxoCaixa },
  { path: 'relatorio-uso-sistema', component: RelatorioUsoSistema },
  { path: 'relatorio-despesas', component: RelatorioDespesas },
  { path: 'relatorio-questionarios', component: RelatorioQuestionarios },
  { path: 'relatorio-aniversariantes', component: RelatorioAniversariantes },
  { path: 'relatorio-produtos', component: RelatorioProdutos },
  { path: 'relatorio-clientes', component: RelatorioClientes },
];
