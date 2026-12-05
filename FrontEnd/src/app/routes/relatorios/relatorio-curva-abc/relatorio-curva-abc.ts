import { RelatorioMovimentoDiario } from '../relatorio-movimento-diario/relatorio-movimento-diario';
import { CommonModule } from '@angular/common';
import { AfterViewInit, Component, OnDestroy, TemplateRef, ViewChild, ViewContainerRef, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { A11yModule } from '@angular/cdk/a11y';
import { Overlay, OverlayRef } from '@angular/cdk/overlay';
import { TemplatePortal } from '@angular/cdk/portal';
import { Router } from '@angular/router';
import { finalize } from 'rxjs/operators';
import { RelatoriosService } from '../relatorios.service';
import { RelatorioFaturamento } from '../relatorio-faturamento/relatorio-faturamento';
import { RelatorioAuditoria } from '../relatorio-auditoria/relatorio-auditoria';
import { RelatorioCusto } from '../relatorio-custo/relatorio-custo';
import { RelatorioPatio } from '../relatorio-patio/relatorio-patio';
import { RelatorioServicosFuturos } from '../relatorio-servicos-futuros/relatorio-servicos-futuros';
import { RelatorioProximasRevisoes } from '../relatorio-proximas-revisoes/relatorio-proximas-revisoes';
import { RelatorioOrdensServico } from '../relatorio-ordens-servico/relatorio-ordens-servico';
import { RelatorioOsFinanceiro } from '../relatorio-os-financeiro/relatorio-os-financeiro';
import { RelatorioOsNota } from '../relatorio-os-nota/relatorio-os-nota';
import { RelatorioVendaDireta } from '../relatorio-venda-direta/relatorio-venda-direta';
import { RelatorioVdFinanceiro } from '../relatorio-vd-financeiro/relatorio-vd-financeiro';
import { RelatorioClientesCadastro } from '../relatorio-clientes-cadastro/relatorio-clientes-cadastro';
import { RelatorioClientesSemMovimentacao } from '../relatorio-clientes-sem-movimentacao/relatorio-clientes-sem-movimentacao';
import { RelatorioVeiculos } from '../relatorio-veiculos/relatorio-veiculos';
import { RelatorioHistoricoVeiculos } from '../relatorio-historico-veiculos/relatorio-historico-veiculos';
import { RelatorioVeiculosSemMovimentacao } from '../relatorio-veiculos-sem-movimentacao/relatorio-veiculos-sem-movimentacao';
import { RelatorioFuncionarios } from '../relatorio-funcionarios/relatorio-funcionarios';
import { RelatorioComissaoMovimentacao } from '../relatorio-comissao-movimentacao/relatorio-comissao-movimentacao';
import { RelatorioComissaoFinanceiro } from '../relatorio-comissao-financeiro/relatorio-comissao-financeiro';
import { RelatorioComissaoFuncionario } from '../relatorio-comissao-funcionario/relatorio-comissao-funcionario';
import { RelatorioHorasVendidas } from '../relatorio-horas-vendidas/relatorio-horas-vendidas';
import { RelatorioCustoHora } from '../relatorio-custo-hora/relatorio-custo-hora';
import { RelatorioAreas } from '../relatorio-areas/relatorio-areas';
import { RelatorioSeguradoras } from '../relatorio-seguradoras/relatorio-seguradoras';
import { RelatorioFornecedores } from '../relatorio-fornecedores/relatorio-fornecedores';
import { RelatorioServicos } from '../relatorio-servicos/relatorio-servicos';
import { RelatorioCompras } from '../relatorio-compras/relatorio-compras';
import { RelatorioComprasDevolvidas } from '../relatorio-compras-devolvidas/relatorio-compras-devolvidas';
import { RelatorioCotacoes } from '../relatorio-cotacoes/relatorio-cotacoes';
import { RelatorioCurvaAbcCompras } from '../relatorio-curva-abc-compras/relatorio-curva-abc-compras';
import { RelatorioCurvaAbcEstoque } from '../relatorio-curva-abc-estoque/relatorio-curva-abc-estoque';
import { RelatorioEntregaMateriais } from '../relatorio-entrega-materiais/relatorio-entrega-materiais';
import { RelatorioEstoqueConsolidado } from '../relatorio-estoque-consolidado/relatorio-estoque-consolidado';
import { RelatorioEstoqueMinimo } from '../relatorio-estoque-minimo/relatorio-estoque-minimo';
import { RelatorioPecas } from '../relatorio-pecas/relatorio-pecas';
import { RelatorioInsumos } from '../relatorio-insumos/relatorio-insumos';
import { RelatorioFabricantesPecas } from '../relatorio-fabricantes-pecas/relatorio-fabricantes-pecas';
import { RelatorioGruposPecas } from '../relatorio-grupos-pecas/relatorio-grupos-pecas';
import { RelatorioKits } from '../relatorio-kits/relatorio-kits';
import { RelatorioContasPagar } from '../relatorio-contas-pagar/relatorio-contas-pagar';
import { RelatorioContasReceber } from '../relatorio-contas-receber/relatorio-contas-receber';
import { RelatorioBalancete } from '../relatorio-balancete/relatorio-balancete';
import { RelatorioFluxoCaixaGrupo } from '../relatorio-fluxo-caixa/relatorio-fluxo-caixa-grupo';
import { RelatorioMovimentoCaixaGrupo } from '../relatorio-movimento-caixa/relatorio-movimento-caixa-grupo';
import { RelatorioDemonstrativoResultado } from '../relatorio-demonstrativo-resultado/relatorio-demonstrativo-resultado';
import { RelatorioDrePlanos } from '../relatorio-dre-planos/relatorio-dre-planos';
import { RelatorioBoletos } from '../relatorio-boletos/relatorio-boletos';
import { RelatorioPlanoContas } from '../relatorio-plano-contas/relatorio-plano-contas';
import { RelatorioTiposDocumento } from '../relatorio-tipos-documento/relatorio-tipos-documento';
import { RelatorioNotaFiscal } from '../relatorio-nota-fiscal/relatorio-nota-fiscal';
import { RelatorioVendasCst } from '../relatorio-vendas-cst/relatorio-vendas-cst';
import { RelatorioNcm } from '../relatorio-ncm/relatorio-ncm';

type LinhaCurvaAbc = { clienteId: number | null; cpfCnpj: string | null; cliente: string; quantidade: number; valorTotal: number; percentual: number; percentualAcumulado: number; classe: 'A'|'B'|'C' };

@Component({
  selector: 'app-relatorio-curva-abc',
  standalone: true,
  imports: [CommonModule, FormsModule, A11yModule, RelatorioFaturamento, RelatorioAuditoria, RelatorioCusto, RelatorioPatio, RelatorioServicosFuturos, RelatorioProximasRevisoes, RelatorioOrdensServico, RelatorioOsFinanceiro, RelatorioOsNota, RelatorioVendaDireta, RelatorioVdFinanceiro, RelatorioMovimentoDiario, RelatorioClientesCadastro, RelatorioClientesSemMovimentacao, RelatorioVeiculos, RelatorioHistoricoVeiculos, RelatorioVeiculosSemMovimentacao, RelatorioFuncionarios, RelatorioComissaoMovimentacao, RelatorioComissaoFinanceiro, RelatorioComissaoFuncionario, RelatorioHorasVendidas, RelatorioCustoHora, RelatorioAreas, RelatorioSeguradoras, RelatorioFornecedores, RelatorioServicos, RelatorioCompras, RelatorioComprasDevolvidas, RelatorioCotacoes, RelatorioCurvaAbcCompras, RelatorioCurvaAbcEstoque, RelatorioEntregaMateriais, RelatorioEstoqueConsolidado, RelatorioEstoqueMinimo, RelatorioPecas, RelatorioInsumos, RelatorioFabricantesPecas, RelatorioGruposPecas, RelatorioKits, RelatorioContasPagar, RelatorioContasReceber, RelatorioBalancete, RelatorioFluxoCaixaGrupo, RelatorioMovimentoCaixaGrupo, RelatorioDemonstrativoResultado, RelatorioDrePlanos, RelatorioBoletos, RelatorioPlanoContas, RelatorioTiposDocumento, RelatorioNotaFiscal, RelatorioVendasCst, RelatorioNcm],
  templateUrl: './relatorio-curva-abc.html',
  styleUrl: './relatorio-curva-abc.scss',
})
export class RelatorioCurvaAbc implements AfterViewInit, OnDestroy {
  private readonly relatorios = inject(RelatoriosService);
  private readonly sanitizer = inject(DomSanitizer);
  private readonly overlay = inject(Overlay);
  private readonly viewContainer = inject(ViewContainerRef);
  private readonly router = inject(Router);
  private overlayRef?: OverlayRef;
  telaCheia = false;
  navegacaoMobileAberta = false;
  isFaturamento = false;
  isAuditoria = false;
  isCusto = false;
  isRelatorioCurvaAbc = false;
  isPatio = false;
  isServicosFuturos = false;
  isProximasRevisoes = false;
  isOrdensServico = false;
  isOsFinanceiro = false;
  isOsNota = false;
  isVendaDireta = false;
  isVdFinanceiro = false;
  isMovimentoDiario = false;
  isClientesCadastro = false;
  isClientesSemMovimentacao = false;
  isRelatorioVeiculos = false;
  isHistoricoVeiculos = false;
  isVeiculosSemMovimentacao = false;
  isRelatorioFuncionarios = false;
  isComissaoMovimentacao = false;
  isComissaoFinanceiro = false;
  isComissaoFuncionario = false;
  isHorasVendidas = false;
  isCustoHora = false;
  isAreas = false;
  isSeguradoras = false;
  isFornecedores = false;
  isServicos = false;
  isCompras = false;
  isComprasDevolvidas = false;
  isCotacoes = false;
  isCurvaAbcCompras = false;
  isCurvaAbcEstoque = false;
  isEntregaMateriais = false;
  isEstoqueConsolidado = false;
  isEstoqueMinimo = false;
  isPecas = false;
  isInsumos = false;
  isFabricantesPecas = false;
  isRelatorioGruposPecas = false;
  isRelatorioKits = false;
  isRelatorioContasPagar = false;
  isRelatorioContasReceber = false;
  isRelatorioBalancete = false;
  isRelatorioFluxoCaixa = false;
  isRelatorioMovimentoCaixa = false;
  isRelatorioDre = false;
  isRelatorioDrePlanos = false;
  isRelatorioBoletos = false;
  isRelatorioPlanoContas = false;
  isRelatorioTiposDocumento = false;
  isRelatorioNotaFiscal = false;
  isRelatorioVendasCst = false;
  isRelatorioNcm = false;
  @ViewChild(RelatorioDrePlanos) relatorioDrePlanos?: RelatorioDrePlanos;
  @ViewChild(RelatorioBoletos) relatorioBoletos?: RelatorioBoletos;
  @ViewChild(RelatorioPlanoContas) relatorioPlanoContas?: RelatorioPlanoContas;
  @ViewChild(RelatorioTiposDocumento) relatorioTiposDocumento?: RelatorioTiposDocumento;
  @ViewChild(RelatorioNotaFiscal) relatorioNotaFiscal?: RelatorioNotaFiscal;
  @ViewChild(RelatorioVendasCst) relatorioVendasCst?: RelatorioVendasCst;
  @ViewChild(RelatorioNcm) relatorioNcm?: RelatorioNcm;
  @ViewChild(RelatorioFluxoCaixaGrupo) relatorioFluxoCaixaGrupo?: RelatorioFluxoCaixaGrupo;
  @ViewChild(RelatorioMovimentoCaixaGrupo) relatorioMovimentoCaixaGrupo?: RelatorioMovimentoCaixaGrupo;
  @ViewChild(RelatorioDemonstrativoResultado) relatorioDemonstrativoResultado?: RelatorioDemonstrativoResultado;
  @ViewChild(RelatorioFaturamento) relatorioFaturamento?: RelatorioFaturamento;
  @ViewChild(RelatorioAuditoria) relatorioAuditoria?: RelatorioAuditoria;
  @ViewChild(RelatorioCusto) relatorioCusto?: RelatorioCusto;
  @ViewChild(RelatorioPatio) relatorioPatio?: RelatorioPatio;
  @ViewChild(RelatorioServicosFuturos) relatorioServicosFuturos?: RelatorioServicosFuturos;
  @ViewChild(RelatorioProximasRevisoes) relatorioProximasRevisoes?: RelatorioProximasRevisoes;
  @ViewChild(RelatorioMovimentoDiario) relatorioMovimentoDiario?: RelatorioMovimentoDiario;
  @ViewChild(RelatorioOrdensServico) relatorioOrdensServico?: RelatorioOrdensServico;
  @ViewChild(RelatorioOsFinanceiro) relatorioOsFinanceiro?: RelatorioOsFinanceiro;
  @ViewChild(RelatorioOsNota) relatorioOsNota?: RelatorioOsNota;
  @ViewChild(RelatorioVendaDireta) relatorioVendaDireta?: RelatorioVendaDireta;
  @ViewChild(RelatorioVdFinanceiro) relatorioVdFinanceiro?: RelatorioVdFinanceiro;
  @ViewChild(RelatorioClientesCadastro) relatorioClientesCadastro?: RelatorioClientesCadastro;
  @ViewChild(RelatorioClientesSemMovimentacao) relatorioClientesSemMovimentacao?: RelatorioClientesSemMovimentacao;
  @ViewChild(RelatorioVeiculos) relatorioVeiculos?: RelatorioVeiculos;
  @ViewChild(RelatorioHistoricoVeiculos) relatorioHistoricoVeiculos?: RelatorioHistoricoVeiculos;
  @ViewChild(RelatorioVeiculosSemMovimentacao) relatorioVeiculosSemMovimentacao?: RelatorioVeiculosSemMovimentacao;
  @ViewChild(RelatorioFuncionarios) relatorioFuncionarios?: RelatorioFuncionarios;
  @ViewChild(RelatorioComissaoMovimentacao) relatorioComissaoMovimentacao?: RelatorioComissaoMovimentacao;
  @ViewChild(RelatorioComissaoFinanceiro) relatorioComissaoFinanceiro?: RelatorioComissaoFinanceiro;
  @ViewChild(RelatorioComissaoFuncionario) relatorioComissaoFuncionario?: RelatorioComissaoFuncionario;
  @ViewChild(RelatorioHorasVendidas) relatorioHorasVendidas?: RelatorioHorasVendidas;
  @ViewChild(RelatorioCustoHora) relatorioCustoHora?: RelatorioCustoHora;
  @ViewChild(RelatorioAreas) relatorioAreas?: RelatorioAreas;
  @ViewChild(RelatorioSeguradoras) relatorioSeguradoras?: RelatorioSeguradoras;
  @ViewChild(RelatorioFornecedores) relatorioFornecedores?: RelatorioFornecedores;
  @ViewChild(RelatorioServicos) relatorioServicos?: RelatorioServicos;
  @ViewChild(RelatorioCompras) relatorioCompras?: RelatorioCompras;
  @ViewChild(RelatorioComprasDevolvidas) relatorioComprasDevolvidas?: RelatorioComprasDevolvidas;
  @ViewChild(RelatorioCotacoes) relatorioCotacoes?: RelatorioCotacoes;
  @ViewChild(RelatorioCurvaAbcCompras) relatorioCurvaAbcCompras?: RelatorioCurvaAbcCompras;
  @ViewChild('reportPortal', {static:true}) reportPortal!: TemplateRef<unknown>;
  buscaRelatorio = '';
  categoriaExpandida = 'Visão geral';
  readonly gruposNavegacao = [
    {nome:'Visão geral', itens:['Curva ABC','Faturamento','Custo','Auditoria']},
    {nome:'Gestão de pátio', itens:['Gestão de pátio']},
    {nome:'Agendamentos', itens:['Serviços futuros','Próximas revisões']},
    {nome:'Orçamentos & Serv.', itens:['Ordens de serviço','Movimento diário','OS x Financeiro','OS x Nota fiscal']},
    {nome:'Venda direta', itens:['Venda direta','VD x Financeiro']},
    {nome:'Clientes', itens:['Clientes','Clientes sem movimentação','Veículos','Histórico de veículos','Veículos sem movimentação']},
    {nome:'Gestão de pessoas', itens:['Funcionários','Comissão por movimentação','Comissão por financeiro','Comissão por funcionário','Horas vendidas','Custo da hora']},
    {nome:'Gestão de recursos', itens:['Áreas','Seguradoras','Fornecedores','Serviços']},
    {nome:'Peças & Estoque', itens:['Compras','Compras devolvidas','Cotação','Curva ABC de compras','Curva ABC de estoque','Entrega de materiais','Estoque consolidado','Estoque mínimo','Peças','Insumos','Fabricantes','Grupos','Kits']},
    {nome:'Financeiro', itens:['Contas a pagar','Contas a receber','Balancete','Fluxo de caixa','Movimento de caixa','Demonstrativo de resultado','DRE por planos de contas','Boletos bancários','Plano de contas','Tipos de documento']},
    {nome:'Fiscal', itens:['Nota fiscal','Vendas por CST','NCM']},
  ];
  readonly empresaId = this.idEmpresaSessao();
  readonly referencias = [
    {value:'ENTRADA',label:'Entrada'}, {value:'AUTORIZACAO',label:'Autorização'},
    {value:'FECHAMENTO',label:'Fechamento'}, {value:'PREVISAO_ENTREGA',label:'Previsão de entrega'}, {value:'ENTREGA',label:'Entrega'},
  ];
  readonly fontes = [{value:'OS',label:'Ordens de serviço'}, {value:'VENDA_DIRETA',label:'Vendas diretas'}, {value:'AMBOS',label:'Ambos'}];
  readonly tipos = [
    {value:'ORCAMENTO',label:'Orçamento'}, {value:'GARANTIA',label:'Garantia'}, {value:'REPARO',label:'Retorno'},
    {value:'CORTESIA',label:'Cortesia'}, {value:'PERDA_TOTAL',label:'Perda total'}, {value:'REVISAO',label:'Revisão'},
  ];
  readonly situacoes = [{value:'ABERTOS',label:'Abertos'}, {value:'AUTORIZADOS',label:'Autorizados'}, {value:'FECHADOS',label:'Fechados'}, {value:'CANCELADOS',label:'Cancelados'}];
  readonly itens = [
    {value:'PECAS',label:'Peças',description:'Peças aplicadas nas ordens de serviço.'},
    {value:'PECAS_FORNECIDAS',label:'Peças fornecidas',description:'Peças fornecidas pelo cliente ou por terceiros.'},
    {value:'SERVICOS',label:'Serviços',description:'Serviços executados pela oficina.'},
    {value:'SERVICOS_TERCEIROS',label:'Serviços de terceiros',description:'Serviços executados por fornecedores parceiros.'},
  ];
  dataInicio = this.primeiroDiaMes();
  dataFim = this.dataHoje();
  referencia = 'AUTORIZACAO';
  fonte = 'AMBOS';
  classificacao: 'QUANTIDADE'|'VALOR' = 'QUANTIDADE';
  situacoesSelecionadas = ['ABERTOS'];
  tiposSelecionados = ['ORCAMENTO'];
  itensSelecionados = ['PECAS','SERVICOS'];
  linhas: LinhaCurvaAbc[] = [];
  carregando = false;
  erro = '';
  consultado = false;
  previewUrl: string | null = null;
  previewSafeUrl: SafeResourceUrl | null = null;

  ngAfterViewInit(): void {
    this.isRelatorioCurvaAbc = this.router.url.endsWith('/relatorios/curva-abc');
    this.isFaturamento = this.router.url.includes('/faturamento');
    this.isAuditoria = this.router.url.includes('/auditoria');
    this.isCusto = this.router.url.includes('/custo');
    this.isPatio = this.router.url.includes('/patio');
    this.isServicosFuturos = this.router.url.includes('/servicos-futuros');
    this.isProximasRevisoes = this.router.url.includes('/proximas-revisoes');
    this.isOrdensServico = this.router.url.includes('/ordens-servico');
    this.isOsFinanceiro = this.router.url.includes('/os-financeiro');
    this.isOsNota = this.router.url.includes('/os-nota');
    this.isVendaDireta = this.router.url.includes('/venda-direta');
    this.isVdFinanceiro = this.router.url.includes('/vd-financeiro');
    this.isMovimentoDiario = this.router.url.includes('/movimento-diario');
    this.isClientesCadastro = this.router.url.includes('/clientes');
    this.isClientesSemMovimentacao = this.router.url.includes('/clientes-sem-movimentacao');
    if(this.isClientesSemMovimentacao) this.isClientesCadastro=false;
    this.isRelatorioVeiculos = this.router.url.includes('/relatorio-veiculos');
    this.isHistoricoVeiculos = this.router.url.includes('/historico-veiculos-relatorio');
    this.isVeiculosSemMovimentacao = this.router.url.includes('/veiculos-sem-movimentacao');
    this.isRelatorioFuncionarios = this.router.url.includes('/funcionarios');
    this.isComissaoMovimentacao = this.router.url.includes('/comissao-movimentacao');
    this.isComissaoFinanceiro = this.router.url.includes('/comissao-financeiro');
    this.isComissaoFuncionario = this.router.url.includes('/comissao-funcionario');
    this.isHorasVendidas = this.router.url.includes('/horas-vendidas');
    this.isCustoHora = this.router.url.includes('/custo-hora');
    this.isAreas = this.router.url.includes('/areas');
    this.isSeguradoras = this.router.url.includes('/seguradoras');
    this.isFornecedores = this.router.url.endsWith('/relatorios/fornecedores');
    this.isServicos = this.router.url.endsWith('/relatorios/servicos');
    this.isCompras = this.router.url.endsWith('/relatorios/compras');
    this.isComprasDevolvidas = this.router.url.endsWith('/relatorios/compras-devolvidas');
    this.isCotacoes = this.router.url.endsWith('/relatorios/cotacoes');
    this.isCurvaAbcCompras = this.router.url.endsWith('/relatorios/curva-abc-compras');
    this.isCurvaAbcEstoque = this.router.url.endsWith('/relatorios/curva-abc-estoque');
    this.isEntregaMateriais = this.router.url.endsWith('/relatorios/entrega-materiais');
    this.isEstoqueConsolidado = this.router.url.endsWith('/relatorios/estoque-consolidado');
    this.isEstoqueMinimo = this.router.url.endsWith('/relatorios/estoque-minimo');
    this.isPecas = this.router.url.endsWith('/relatorios/pecas');
    this.isInsumos = this.router.url.endsWith('/relatorios/insumos');
    this.isFabricantesPecas = this.router.url.endsWith('/relatorios/fabricantes');
    this.isRelatorioGruposPecas = this.router.url.endsWith('/relatorios/grupos');
    this.isRelatorioKits = this.router.url.endsWith('/relatorios/kits');
    this.isRelatorioContasPagar = this.router.url.endsWith('/relatorios/contas-pagar');
    this.isRelatorioContasReceber = this.router.url.endsWith('/relatorios/contas-receber');
    this.isRelatorioBalancete = this.router.url.endsWith('/relatorios/balancete');
    this.isRelatorioFluxoCaixa = this.router.url.endsWith('/relatorios/fluxo-caixa');
    this.isRelatorioMovimentoCaixa = this.router.url.endsWith('/relatorios/movimento-caixa');
    this.isRelatorioDre = this.router.url.endsWith('/relatorios/demonstrativo-resultado');
    this.isRelatorioDrePlanos = this.router.url.endsWith('/relatorios/dre-planos');
    this.isRelatorioBoletos = this.router.url.endsWith('/relatorios/boletos');
    this.isRelatorioPlanoContas = this.router.url.endsWith('/relatorios/plano-contas');
    this.isRelatorioTiposDocumento = this.router.url.endsWith('/relatorios/tipos-documento');
    this.isRelatorioNotaFiscal = this.router.url.endsWith('/relatorios/nota-fiscal');
    this.isRelatorioVendasCst = this.router.url.endsWith('/relatorios/vendas-cst');
    this.isRelatorioNcm = this.router.url.endsWith('/relatorios/ncm');
    if(this.isRelatorioVendasCst||this.isRelatorioNcm)this.categoriaExpandida='Fiscal';
    if(this.isComissaoMovimentacao)this.categoriaExpandida='Gestão de pessoas';
    if(this.isComissaoFinanceiro)this.categoriaExpandida='Gestão de pessoas';
    if(this.isComissaoFuncionario)this.categoriaExpandida='Gestão de pessoas';
    if(this.isHorasVendidas)this.categoriaExpandida='Gestão de pessoas';
    if(this.isCustoHora)this.categoriaExpandida='Gestão de pessoas';
    if(this.isAreas)this.categoriaExpandida='Gestão de recursos';
    if(this.isSeguradoras)this.categoriaExpandida='Gestão de recursos';
    if(this.isFornecedores)this.categoriaExpandida='Gestão de recursos';
    if(this.isServicos)this.categoriaExpandida='Gestão de recursos';
    if(this.isCompras)this.categoriaExpandida='Peças & Estoque';
    if(this.isComprasDevolvidas)this.categoriaExpandida='Peças & Estoque';
    if(this.isCotacoes)this.categoriaExpandida='Peças & Estoque';
    if(this.isCurvaAbcCompras)this.categoriaExpandida='Peças & Estoque';
    if(this.isCurvaAbcEstoque)this.categoriaExpandida='Peças & Estoque';
    if(this.isEntregaMateriais)this.categoriaExpandida='Peças & Estoque';
    if(this.isEstoqueConsolidado)this.categoriaExpandida='Peças & Estoque';
    if(this.isEstoqueMinimo)this.categoriaExpandida='Peças & Estoque';
    if(this.isPecas)this.categoriaExpandida='Peças & Estoque';
    if(this.isInsumos)this.categoriaExpandida='Peças & Estoque';
    if(this.isFabricantesPecas)this.categoriaExpandida='Peças & Estoque';
    if(this.isRelatorioGruposPecas)this.categoriaExpandida='Peças & Estoque';
    if(this.isRelatorioKits)this.categoriaExpandida='Peças & Estoque';
    if(this.isRelatorioContasPagar)this.categoriaExpandida='Financeiro';
    if(this.isRelatorioContasReceber)this.categoriaExpandida='Financeiro';
    if(this.isRelatorioBalancete)this.categoriaExpandida='Financeiro';
    if(this.isRelatorioFluxoCaixa)this.categoriaExpandida='Financeiro';
    if(this.isRelatorioMovimentoCaixa)this.categoriaExpandida='Financeiro';
    if(this.isRelatorioDre)this.categoriaExpandida='Financeiro';
    if(this.isRelatorioDrePlanos)this.categoriaExpandida='Financeiro';
    if(this.isRelatorioBoletos)this.categoriaExpandida='Financeiro';
    if(this.isRelatorioPlanoContas)this.categoriaExpandida='Financeiro';
    if(this.isRelatorioTiposDocumento)this.categoriaExpandida='Financeiro';
    if(this.isRelatorioNotaFiscal)this.categoriaExpandida='Fiscal';
    if(this.isRelatorioFuncionarios)this.categoriaExpandida='Gestão de pessoas';
    if(this.isClientesCadastro) this.categoriaExpandida='Clientes';
    if(this.isClientesSemMovimentacao || this.isRelatorioVeiculos || this.isHistoricoVeiculos || this.isVeiculosSemMovimentacao) this.categoriaExpandida='Clientes';
    if(this.isMovimentoDiario) this.categoriaExpandida='Orçamentos & Serv.';
    if (this.isPatio) this.categoriaExpandida = '';
    if (this.isServicosFuturos) this.categoriaExpandida = 'Agendamentos';
    if (this.isProximasRevisoes) this.categoriaExpandida = 'Agendamentos';
    if (this.isOrdensServico) this.categoriaExpandida = 'Orçamentos & Serv.';
    if (this.isOsFinanceiro) this.categoriaExpandida = 'Orçamentos & Serv.';
    if (this.isOsNota) this.categoriaExpandida = 'Orçamentos & Serv.';
    if (this.isVendaDireta) this.categoriaExpandida = 'Venda direta';
    if (this.isVdFinanceiro) this.categoriaExpandida = 'Venda direta';
    this.overlayRef = this.overlay.create({
      hasBackdrop: true,
      backdropClass: 'cdk-overlay-dark-backdrop',
      panelClass: 'report-workspace-pane',
      width: 'calc(100vw - 12px)', height: 'calc(100dvh - 12px)', maxWidth: 'calc(100vw - 12px)', maxHeight: 'calc(100dvh - 12px)',
      positionStrategy: this.overlay.position().global().top('6px').left('6px'),
      scrollStrategy: this.overlay.scrollStrategies.block(),
    });
    this.overlayRef.attach(new TemplatePortal(this.reportPortal, this.viewContainer));
    this.overlayRef.backdropClick().subscribe(() => this.fecharRelatorios());
    this.overlayRef.keydownEvents().subscribe(event => {
      if (event.key !== 'Escape' || this.temMultiselectAberto()) return;
      this.fecharRelatorios();
    });
  }
  ngOnDestroy(): void { this.fecharPreview(); this.overlayRef?.dispose(); }
  private temMultiselectAberto(): boolean {
    return Array.from(document.querySelectorAll<HTMLElement>('.p-multiselect-overlay')).some(painel => {
      const estilo = window.getComputedStyle(painel);
      return estilo.display !== 'none' && estilo.visibility !== 'hidden' && painel.getClientRects().length > 0;
    });
  }
  fecharRelatorios(): void { this.overlayRef?.dispose(); this.overlayRef=undefined; void this.router.navigateByUrl('/home'); }
  abrirRelatorio(item:string): void {
    this.navegacaoMobileAberta = false;
    this.isRelatorioCurvaAbc = false;
    this.isFornecedores=this.isServicos=this.isCompras=this.isComprasDevolvidas=this.isCotacoes=this.isCurvaAbcCompras=this.isCurvaAbcEstoque=this.isEntregaMateriais=this.isEstoqueConsolidado=this.isEstoqueMinimo=this.isPecas=this.isInsumos=this.isFabricantesPecas=this.isRelatorioGruposPecas=this.isRelatorioKits=this.isRelatorioContasPagar=this.isRelatorioContasReceber=this.isRelatorioBalancete=this.isRelatorioFluxoCaixa=this.isRelatorioMovimentoCaixa=this.isRelatorioDre=this.isRelatorioDrePlanos=this.isRelatorioBoletos=this.isRelatorioPlanoContas=this.isRelatorioTiposDocumento=this.isRelatorioNotaFiscal=this.isRelatorioVendasCst=this.isRelatorioNcm=false;
    if(item==='Seguradoras'){this.isSeguradoras=true;this.isAreas=this.isCustoHora=this.isHorasVendidas=this.isComissaoFuncionario=this.isComissaoFinanceiro=this.isComissaoMovimentacao=this.isRelatorioFuncionarios=this.isVeiculosSemMovimentacao=this.isHistoricoVeiculos=this.isRelatorioVeiculos=this.isClientesSemMovimentacao=this.isClientesCadastro=this.isOsNota=this.isOsFinanceiro=this.isOrdensServico=this.isMovimentoDiario=this.isFaturamento=this.isAuditoria=this.isCusto=this.isPatio=this.isServicosFuturos=this.isProximasRevisoes=this.isVendaDireta=this.isVdFinanceiro=false;this.categoriaExpandida='Gestão de recursos';void this.router.navigateByUrl('/relatorios/seguradoras');return;}
    if(item==='Fornecedores'){this.isFornecedores=true;this.isSeguradoras=this.isAreas=this.isCustoHora=this.isHorasVendidas=this.isComissaoFuncionario=this.isComissaoFinanceiro=this.isComissaoMovimentacao=this.isRelatorioFuncionarios=this.isVeiculosSemMovimentacao=this.isHistoricoVeiculos=this.isRelatorioVeiculos=this.isClientesSemMovimentacao=this.isClientesCadastro=this.isOsNota=this.isOsFinanceiro=this.isOrdensServico=this.isMovimentoDiario=this.isFaturamento=this.isAuditoria=this.isCusto=this.isPatio=this.isServicosFuturos=this.isProximasRevisoes=this.isVendaDireta=this.isVdFinanceiro=false;this.categoriaExpandida='Gestão de recursos';void this.router.navigateByUrl('/relatorios/fornecedores');return;}
    if(item==='Serviços'){this.isServicos=true;this.isFornecedores=this.isSeguradoras=this.isAreas=this.isCustoHora=this.isHorasVendidas=this.isComissaoFuncionario=this.isComissaoFinanceiro=this.isComissaoMovimentacao=this.isRelatorioFuncionarios=this.isVeiculosSemMovimentacao=this.isHistoricoVeiculos=this.isRelatorioVeiculos=this.isClientesSemMovimentacao=this.isClientesCadastro=this.isOsNota=this.isOsFinanceiro=this.isOrdensServico=this.isMovimentoDiario=this.isFaturamento=this.isAuditoria=this.isCusto=this.isPatio=this.isServicosFuturos=this.isProximasRevisoes=this.isVendaDireta=this.isVdFinanceiro=false;this.categoriaExpandida='Gestão de recursos';void this.router.navigateByUrl('/relatorios/servicos');return;}
    if(item==='Compras'){this.isCompras=true;this.isServicos=this.isFornecedores=this.isSeguradoras=this.isAreas=this.isCustoHora=this.isHorasVendidas=this.isComissaoFuncionario=this.isComissaoFinanceiro=this.isComissaoMovimentacao=this.isRelatorioFuncionarios=this.isVeiculosSemMovimentacao=this.isHistoricoVeiculos=this.isRelatorioVeiculos=this.isClientesSemMovimentacao=this.isClientesCadastro=this.isOsNota=this.isOsFinanceiro=this.isOrdensServico=this.isMovimentoDiario=this.isFaturamento=this.isAuditoria=this.isCusto=this.isPatio=this.isServicosFuturos=this.isProximasRevisoes=this.isVendaDireta=this.isVdFinanceiro=false;this.categoriaExpandida='Peças & Estoque';void this.router.navigateByUrl('/relatorios/compras');return;}
    if(item==='Compras devolvidas'){this.isComprasDevolvidas=true;this.isCompras=this.isServicos=this.isFornecedores=this.isSeguradoras=this.isAreas=this.isCustoHora=this.isHorasVendidas=this.isComissaoFuncionario=this.isComissaoFinanceiro=this.isComissaoMovimentacao=this.isRelatorioFuncionarios=this.isVeiculosSemMovimentacao=this.isHistoricoVeiculos=this.isRelatorioVeiculos=this.isClientesSemMovimentacao=this.isClientesCadastro=this.isOsNota=this.isOsFinanceiro=this.isOrdensServico=this.isMovimentoDiario=this.isFaturamento=this.isAuditoria=this.isCusto=this.isPatio=this.isServicosFuturos=this.isProximasRevisoes=this.isVendaDireta=this.isVdFinanceiro=false;this.categoriaExpandida='Peças & Estoque';void this.router.navigateByUrl('/relatorios/compras-devolvidas');return;}
    if(item==='Cotação'){this.isCotacoes=true;this.isComprasDevolvidas=this.isCompras=this.isServicos=this.isFornecedores=this.isSeguradoras=this.isAreas=this.isCustoHora=this.isHorasVendidas=this.isComissaoFuncionario=this.isComissaoFinanceiro=this.isComissaoMovimentacao=this.isRelatorioFuncionarios=this.isVeiculosSemMovimentacao=this.isHistoricoVeiculos=this.isRelatorioVeiculos=this.isClientesSemMovimentacao=this.isClientesCadastro=this.isOsNota=this.isOsFinanceiro=this.isOrdensServico=this.isMovimentoDiario=this.isFaturamento=this.isAuditoria=this.isCusto=this.isPatio=this.isServicosFuturos=this.isProximasRevisoes=this.isVendaDireta=this.isVdFinanceiro=false;this.categoriaExpandida='Peças & Estoque';void this.router.navigateByUrl('/relatorios/cotacoes');return;}
    if(item==='Curva ABC de compras'){this.isCurvaAbcCompras=true;this.isCotacoes=this.isComprasDevolvidas=this.isCompras=this.isServicos=this.isFornecedores=this.isSeguradoras=this.isAreas=this.isCustoHora=this.isHorasVendidas=this.isComissaoFuncionario=this.isComissaoFinanceiro=this.isComissaoMovimentacao=this.isRelatorioFuncionarios=this.isVeiculosSemMovimentacao=this.isHistoricoVeiculos=this.isRelatorioVeiculos=this.isClientesSemMovimentacao=this.isClientesCadastro=this.isOsNota=this.isOsFinanceiro=this.isOrdensServico=this.isMovimentoDiario=this.isFaturamento=this.isAuditoria=this.isCusto=this.isPatio=this.isServicosFuturos=this.isProximasRevisoes=this.isVendaDireta=this.isVdFinanceiro=false;this.categoriaExpandida='Peças & Estoque';void this.router.navigateByUrl('/relatorios/curva-abc-compras');return;}
    if(item==='Curva ABC de estoque'){this.isCurvaAbcEstoque=true;this.categoriaExpandida='Peças & Estoque';void this.router.navigateByUrl('/relatorios/curva-abc-estoque');return;}
    if(item==='Entrega de materiais'){this.isEntregaMateriais=true;this.categoriaExpandida='Peças & Estoque';void this.router.navigateByUrl('/relatorios/entrega-materiais');return;}
    if(item==='Estoque consolidado'){this.isEstoqueConsolidado=true;this.categoriaExpandida='Peças & Estoque';void this.router.navigateByUrl('/relatorios/estoque-consolidado');return;}
    if(item==='Estoque mínimo'){this.isEstoqueMinimo=true;this.categoriaExpandida='Peças & Estoque';void this.router.navigateByUrl('/relatorios/estoque-minimo');return;}
    if(item==='Peças'){this.isPecas=true;this.categoriaExpandida='Peças & Estoque';void this.router.navigateByUrl('/relatorios/pecas');return;}
    if(item==='Insumos'){this.isInsumos=true;this.categoriaExpandida='Peças & Estoque';void this.router.navigateByUrl('/relatorios/insumos');return;}
    if(item==='Fabricantes'){this.isFabricantesPecas=true;this.categoriaExpandida='Peças & Estoque';void this.router.navigateByUrl('/relatorios/fabricantes');return;}
    if(item==='Grupos'){this.isRelatorioGruposPecas=true;this.categoriaExpandida='Peças & Estoque';void this.router.navigateByUrl('/relatorios/grupos');return;}
    if(item==='Kits'){this.isRelatorioKits=true;this.categoriaExpandida='Peças & Estoque';void this.router.navigateByUrl('/relatorios/kits');return;}
    if(item==='Contas a pagar'){this.isRelatorioContasPagar=true;this.categoriaExpandida='Financeiro';void this.router.navigateByUrl('/relatorios/contas-pagar');return;}
    if(item==='Contas a receber'){this.isRelatorioContasReceber=true;this.categoriaExpandida='Financeiro';void this.router.navigateByUrl('/relatorios/contas-receber');return;}
    if(item==='Balancete'){this.isRelatorioBalancete=true;this.categoriaExpandida='Financeiro';void this.router.navigateByUrl('/relatorios/balancete');return;}
    if(item==='Fluxo de caixa'){this.isRelatorioFluxoCaixa=true;this.categoriaExpandida='Financeiro';void this.router.navigateByUrl('/relatorios/fluxo-caixa');return;}
    if(item==='Movimento de caixa'){this.isRelatorioMovimentoCaixa=true;this.categoriaExpandida='Financeiro';void this.router.navigateByUrl('/relatorios/movimento-caixa');return;}
    if(item==='Demonstrativo de resultado'){this.isRelatorioDre=true;this.categoriaExpandida='Financeiro';void this.router.navigateByUrl('/relatorios/demonstrativo-resultado');return;}
    if(item==='DRE por planos de contas'){this.isRelatorioDrePlanos=true;this.categoriaExpandida='Financeiro';void this.router.navigateByUrl('/relatorios/dre-planos');return;}
    if(item==='Boletos bancários'){this.isRelatorioBoletos=true;this.categoriaExpandida='Financeiro';void this.router.navigateByUrl('/relatorios/boletos');return;}
    if(item==='Plano de contas'){this.isRelatorioPlanoContas=true;this.categoriaExpandida='Financeiro';void this.router.navigateByUrl('/relatorios/plano-contas');return;}
    if(item==='Tipos de documento'){this.isRelatorioTiposDocumento=true;this.categoriaExpandida='Financeiro';void this.router.navigateByUrl('/relatorios/tipos-documento');return;}
    if(item==='Nota fiscal'){this.isRelatorioNotaFiscal=true;this.categoriaExpandida='Fiscal';void this.router.navigateByUrl('/relatorios/nota-fiscal');return;}
    if(item==='Vendas por CST'){this.isRelatorioVendasCst=true;this.categoriaExpandida='Fiscal';void this.router.navigateByUrl('/relatorios/vendas-cst');return;}
    if(item==='NCM'){this.isRelatorioNcm=true;this.categoriaExpandida='Fiscal';void this.router.navigateByUrl('/relatorios/ncm');return;}
    if(item==='Áreas'){this.isAreas=true;this.isCustoHora=this.isHorasVendidas=this.isComissaoFuncionario=this.isComissaoFinanceiro=this.isComissaoMovimentacao=this.isRelatorioFuncionarios=this.isVeiculosSemMovimentacao=this.isHistoricoVeiculos=this.isRelatorioVeiculos=this.isClientesSemMovimentacao=this.isClientesCadastro=this.isOsNota=this.isOsFinanceiro=this.isOrdensServico=this.isMovimentoDiario=this.isFaturamento=this.isAuditoria=this.isCusto=this.isPatio=this.isServicosFuturos=this.isProximasRevisoes=this.isVendaDireta=this.isVdFinanceiro=false;this.categoriaExpandida='Gestão de recursos';void this.router.navigateByUrl('/relatorios/areas');return;}
    if(item==='Custo da hora'){this.isCustoHora=true;this.isHorasVendidas=this.isComissaoFuncionario=this.isComissaoFinanceiro=this.isComissaoMovimentacao=this.isRelatorioFuncionarios=this.isVeiculosSemMovimentacao=this.isHistoricoVeiculos=this.isRelatorioVeiculos=this.isClientesSemMovimentacao=this.isClientesCadastro=this.isOsNota=this.isOsFinanceiro=this.isOrdensServico=this.isMovimentoDiario=this.isFaturamento=this.isAuditoria=this.isCusto=this.isPatio=this.isServicosFuturos=this.isProximasRevisoes=this.isVendaDireta=this.isVdFinanceiro=false;this.categoriaExpandida='Gestão de pessoas';void this.router.navigateByUrl('/relatorios/custo-hora');return;}
    if(item==='Horas vendidas'){this.isHorasVendidas=true;this.isComissaoFuncionario=this.isComissaoFinanceiro=this.isComissaoMovimentacao=this.isRelatorioFuncionarios=this.isVeiculosSemMovimentacao=this.isHistoricoVeiculos=this.isRelatorioVeiculos=this.isClientesSemMovimentacao=this.isClientesCadastro=this.isOsNota=this.isOsFinanceiro=this.isOrdensServico=this.isMovimentoDiario=this.isFaturamento=this.isAuditoria=this.isCusto=this.isPatio=this.isServicosFuturos=this.isProximasRevisoes=this.isVendaDireta=this.isVdFinanceiro=false;this.categoriaExpandida='Gestão de pessoas';void this.router.navigateByUrl('/relatorios/horas-vendidas');return;}
    if(item==='Comissão por funcionário'){this.isComissaoFuncionario=true;this.isComissaoFinanceiro=this.isComissaoMovimentacao=this.isRelatorioFuncionarios=this.isVeiculosSemMovimentacao=this.isHistoricoVeiculos=this.isRelatorioVeiculos=this.isClientesSemMovimentacao=this.isClientesCadastro=this.isOsNota=this.isOsFinanceiro=this.isOrdensServico=this.isMovimentoDiario=this.isFaturamento=this.isAuditoria=this.isCusto=this.isPatio=this.isServicosFuturos=this.isProximasRevisoes=this.isVendaDireta=this.isVdFinanceiro=false;this.categoriaExpandida='Gestão de pessoas';void this.router.navigateByUrl('/relatorios/comissao-funcionario');return;}
    if(item==='Comissão por financeiro'){this.isComissaoFinanceiro=true;this.isComissaoMovimentacao=this.isRelatorioFuncionarios=this.isVeiculosSemMovimentacao=this.isHistoricoVeiculos=this.isRelatorioVeiculos=this.isClientesSemMovimentacao=this.isClientesCadastro=this.isOsNota=this.isOsFinanceiro=this.isOrdensServico=this.isMovimentoDiario=this.isFaturamento=this.isAuditoria=this.isCusto=this.isPatio=this.isServicosFuturos=this.isProximasRevisoes=this.isVendaDireta=this.isVdFinanceiro=false;this.categoriaExpandida='Gestão de pessoas';void this.router.navigateByUrl('/relatorios/comissao-financeiro');return;}
    if(item==='Comissão por movimentação'){this.isComissaoMovimentacao=true;this.isRelatorioFuncionarios=this.isVeiculosSemMovimentacao=this.isHistoricoVeiculos=this.isRelatorioVeiculos=this.isClientesSemMovimentacao=this.isClientesCadastro=this.isOsNota=this.isOsFinanceiro=this.isOrdensServico=this.isMovimentoDiario=this.isFaturamento=this.isAuditoria=this.isCusto=this.isPatio=this.isServicosFuturos=this.isProximasRevisoes=this.isVendaDireta=this.isVdFinanceiro=false;this.categoriaExpandida='Gestão de pessoas';void this.router.navigateByUrl('/relatorios/comissao-movimentacao');return;}
    if(item==='Funcionários'){this.isRelatorioFuncionarios=true;this.isComissaoMovimentacao=this.isVeiculosSemMovimentacao=this.isHistoricoVeiculos=this.isRelatorioVeiculos=this.isClientesSemMovimentacao=this.isClientesCadastro=this.isOsNota=this.isOsFinanceiro=this.isOrdensServico=this.isMovimentoDiario=this.isFaturamento=this.isAuditoria=this.isCusto=this.isPatio=this.isServicosFuturos=this.isProximasRevisoes=this.isVendaDireta=this.isVdFinanceiro=false;this.categoriaExpandida='Gestão de pessoas';void this.router.navigateByUrl('/relatorios/funcionarios');return;}
    if(item==='Veículos sem movimentação'){this.isVeiculosSemMovimentacao=true;this.isHistoricoVeiculos=this.isRelatorioVeiculos=this.isClientesCadastro=this.isClientesSemMovimentacao=false;this.categoriaExpandida='Clientes';void this.router.navigateByUrl('/relatorios/veiculos-sem-movimentacao');return;}
    if(item==='Histórico de veículos'){this.isHistoricoVeiculos=true;this.isRelatorioVeiculos=this.isClientesSemMovimentacao=this.isClientesCadastro=false;this.categoriaExpandida='Clientes';void this.router.navigateByUrl('/relatorios/historico-veiculos-relatorio');return;}
    if(item==='Veículos'){this.isRelatorioVeiculos=true;this.isClientesSemMovimentacao=this.isClientesCadastro=false;this.categoriaExpandida='Clientes';void this.router.navigateByUrl('/relatorios/relatorio-veiculos');return;}
    if(item==='Clientes sem movimentação'){this.isClientesSemMovimentacao=true;this.isClientesCadastro=false;this.isOsNota=this.isOsFinanceiro=this.isOrdensServico=this.isMovimentoDiario=this.isFaturamento=this.isAuditoria=this.isCusto=this.isPatio=this.isServicosFuturos=this.isProximasRevisoes=this.isVendaDireta=this.isVdFinanceiro=false;this.categoriaExpandida='Clientes';void this.router.navigateByUrl('/relatorios/clientes-sem-movimentacao');return;}
    if(item==='Clientes'){this.isClientesCadastro=true;this.isOsNota=this.isOsFinanceiro=this.isOrdensServico=this.isMovimentoDiario=this.isFaturamento=this.isAuditoria=this.isCusto=this.isPatio=this.isServicosFuturos=this.isProximasRevisoes=this.isVendaDireta=this.isVdFinanceiro=false;this.categoriaExpandida='Clientes';void this.router.navigateByUrl('/relatorios/clientes');return;}
    if(item==='VD x Financeiro'){ this.isVdFinanceiro=true;this.isVendaDireta=false;this.isOsNota=false;this.isOsFinanceiro=false;this.isOrdensServico=false;this.isMovimentoDiario=false;this.isFaturamento=false;this.isAuditoria=false;this.isCusto=false;this.isPatio=false;this.isServicosFuturos=false;this.isProximasRevisoes=false;this.categoriaExpandida='Venda direta';void this.router.navigateByUrl('/relatorios/vd-financeiro');return; }
    if(item==='Venda direta'){ this.isVendaDireta=true;this.isOsNota=false;this.isOsFinanceiro=false;this.isOrdensServico=false;this.isMovimentoDiario=false;this.isFaturamento=false;this.isAuditoria=false;this.isCusto=false;this.isPatio=false;this.isServicosFuturos=false;this.isProximasRevisoes=false;this.categoriaExpandida='Venda direta';void this.router.navigateByUrl('/relatorios/venda-direta');return; }
    if(item==='OS x Nota fiscal'){ this.isOsNota=true;this.isOsFinanceiro=false;this.isOrdensServico=false;this.isMovimentoDiario=false;this.isFaturamento=false;this.isAuditoria=false;this.isCusto=false;this.isPatio=false;this.isServicosFuturos=false;this.isProximasRevisoes=false;this.categoriaExpandida='Orçamentos & Serv.';void this.router.navigateByUrl('/relatorios/os-nota');return; }
    if(item==='OS x Financeiro'){ this.isOsFinanceiro=true;this.isOrdensServico=false;this.isMovimentoDiario=false;this.isFaturamento=false;this.isAuditoria=false;this.isCusto=false;this.isPatio=false;this.isServicosFuturos=false;this.isProximasRevisoes=false;this.categoriaExpandida='Orçamentos & Serv.';void this.router.navigateByUrl('/relatorios/os-financeiro');return; }
    if(item==='Movimento diário'){ this.isMovimentoDiario=true;this.isOrdensServico=false;this.isFaturamento=false;this.isAuditoria=false;this.isCusto=false;this.isPatio=false;this.isServicosFuturos=false;this.isProximasRevisoes=false;void this.router.navigateByUrl('/relatorios/movimento-diario');return; }
    this.isMovimentoDiario=false;
    this.isClientesCadastro=false;
    this.isClientesSemMovimentacao=false;
    this.isRelatorioVeiculos=false;
    this.isHistoricoVeiculos=false;
    this.isVeiculosSemMovimentacao=false;
    this.isRelatorioFuncionarios=false;
    this.isComissaoMovimentacao=false;
    this.isFaturamento=false;this.isAuditoria=false;this.isCusto=false;this.isPatio=false;this.isServicosFuturos=false;this.isProximasRevisoes=false;this.isOrdensServico=false;this.isOsFinanceiro=false;this.isOsNota=false;this.isVendaDireta=false;this.isVdFinanceiro=false;
    if(item==='Curva ABC'){this.isRelatorioCurvaAbc=true;this.isFaturamento=false;this.isAuditoria=false;this.isCusto=false;this.isPatio=false;this.isServicosFuturos=false;void this.router.navigateByUrl('/relatorios/curva-abc');}
    else if(item==='Faturamento'){this.isFaturamento=true;this.isAuditoria=false;this.isCusto=false;this.isPatio=false;this.isServicosFuturos=false;void this.router.navigateByUrl('/relatorios/faturamento');}
    else if(item==='Auditoria'){this.isFaturamento=false;this.isAuditoria=true;this.isCusto=false;this.isPatio=false;this.isServicosFuturos=false;void this.router.navigateByUrl('/relatorios/auditoria');}
    else if(item==='Custo'){this.isFaturamento=false;this.isAuditoria=false;this.isCusto=true;this.isPatio=false;this.isServicosFuturos=false;void this.router.navigateByUrl('/relatorios/custo');}
    else if(item==='Gestão de pátio'){this.isFaturamento=false;this.isAuditoria=false;this.isCusto=false;this.isPatio=true;this.isServicosFuturos=false;this.categoriaExpandida='';void this.router.navigateByUrl('/relatorios/patio');}
      else if(item==='Serviços futuros'){this.isFaturamento=false;this.isAuditoria=false;this.isCusto=false;this.isPatio=false;this.isServicosFuturos=true;this.isProximasRevisoes=false;this.categoriaExpandida='Agendamentos';void this.router.navigateByUrl('/relatorios/servicos-futuros');}
      else if(item==='Próximas revisões'){this.isFaturamento=false;this.isAuditoria=false;this.isCusto=false;this.isPatio=false;this.isServicosFuturos=false;this.isProximasRevisoes=true;this.categoriaExpandida='Agendamentos';void this.router.navigateByUrl('/relatorios/proximas-revisoes');}
      else if(item==='Ordens de serviço'){this.isOrdensServico=true;this.categoriaExpandida='Orçamentos & Serv.';void this.router.navigateByUrl('/relatorios/ordens-servico');}
  }
  alternarTelaCheia(): void {
    this.telaCheia = !this.telaCheia;
    const tamanho = this.telaCheia ? '100vw' : 'calc(100vw - 12px)';
    const altura = this.telaCheia ? '100dvh' : 'calc(100dvh - 12px)';
    this.overlayRef?.updateSize({width:tamanho,height:altura,maxWidth:tamanho,maxHeight:altura});
    this.overlayRef?.overlayElement.classList.toggle('fullscreen',this.telaCheia);
    this.overlayRef?.updatePositionStrategy(this.overlay.position().global().top(this.telaCheia?'0':'6px').left(this.telaCheia?'0':'6px'));
  }
  alternarCategoria(nome: string): void { this.categoriaExpandida = this.categoriaExpandida===nome ? '' : nome; }
  alternarNavegacaoMobile(): void { this.navegacaoMobileAberta = !this.navegacaoMobileAberta; }
  itensVisiveis(itens: string[]): string[] {
    const busca=this.buscaRelatorio.trim().toLocaleLowerCase('pt-BR');
    return busca ? itens.filter(item=>item.toLocaleLowerCase('pt-BR').includes(busca)) : itens;
  }

  setPeriodo(preset: 'HOJE'|'ONTEM'|'7'|'30'|'MES'): void {
    const hoje = new Date();
    if (preset === 'HOJE') this.dataInicio = this.dataFim = this.iso(hoje);
    else if (preset === 'ONTEM') { hoje.setDate(hoje.getDate()-1); this.dataInicio = this.dataFim = this.iso(hoje); }
    else if (preset === '7' || preset === '30') { hoje.setDate(hoje.getDate()-(Number(preset)-1)); this.dataInicio = this.iso(hoje); this.dataFim = this.dataHoje(); }
    else { this.dataInicio = this.primeiroDiaMes(); this.dataFim = this.dataHoje(); }
  }

  alternar(lista: string[], value: string, checked: boolean): string[] { return checked ? [...new Set([...lista,value])] : lista.filter(x=>x!==value); }
  consultar(): void {
    this.erro=''; this.consultado=false; this.linhas=[];
    if (!this.dataInicio || !this.dataFim || this.dataInicio > this.dataFim) { this.erro='Informe um período válido.'; return; }
    if (!this.situacoesSelecionadas.length || !this.tiposSelecionados.length || !this.itensSelecionados.length) { this.erro='Selecione ao menos uma situação, tipo de ordem e item.'; return; }
    this.carregando=true;
    this.relatorios.curvaAbc(this.filtros()).pipe(finalize(()=>this.carregando=false)).subscribe({
      next: rows => { this.linhas=rows as LinhaCurvaAbc[]; this.consultado=true; },
      error: e => { this.erro=e.status===403?'Seu perfil não possui permissão para este relatório.':'Não foi possível consultar os dados. Revise os filtros e tente novamente.'; },
    });
  }
  baixarPdf(): void {
    if (!this.consultado) { this.consultar(); return; }
    this.carregando=true; this.erro='';
    this.relatorios.curvaAbcPdf(this.filtros()).pipe(finalize(()=>this.carregando=false)).subscribe({
      next: blob => { if(!blob.type.includes('pdf')) {this.erro='O servidor não retornou um PDF válido.';return;} this.previewUrl=URL.createObjectURL(blob); this.previewSafeUrl=this.sanitizer.bypassSecurityTrustResourceUrl(this.previewUrl); },
      error: e => { this.erro=e.status===403?'Seu perfil não possui permissão para emitir este relatório.':'Não foi possível gerar o PDF. Tente novamente.'; },
    });
  }
  fecharPreview(): void { if(this.previewUrl) URL.revokeObjectURL(this.previewUrl); this.previewUrl=null; this.previewSafeUrl=null; }
  baixarCsv(): void {
    if (!this.consultado) { this.consultar(); return; }
    const cols=['CPF/CNPJ','Cliente','Quantidade','Valor total','%','% acumulado','Classe'];
    const values=this.linhas.map(l=>[l.cpfCnpj??'',l.cliente,l.quantidade,l.valorTotal,l.percentual,l.percentualAcumulado,l.classe]);
    const csv=[cols,...values].map(row=>row.map(v=>`"${String(v??'').replaceAll('"','""')}"`).join(';')).join('\r\n');
    const blob=new Blob(['\ufeff',csv],{type:'text/csv;charset=utf-8'}); const url=URL.createObjectURL(blob);
    const a=document.createElement('a');a.href=url;a.download='curva-abc.csv';a.click();URL.revokeObjectURL(url);
  }
  resetar(): void {
    this.setPeriodo('MES'); this.referencia='AUTORIZACAO';this.fonte='AMBOS';this.classificacao='QUANTIDADE';
    this.situacoesSelecionadas=['ABERTOS'];this.tiposSelecionados=['ORCAMENTO'];this.itensSelecionados=['PECAS','SERVICOS'];this.consultado=false;this.linhas=[];this.erro='';
  }
  private filtros() { return {dataInicio:this.dataInicio,dataFim:this.dataFim,referencia:this.referencia,fonte:this.fonte,classificacao:this.classificacao,situacoes:this.situacoesSelecionadas,tipos:this.tiposSelecionados,itens:this.itensSelecionados}; }
  private idEmpresaSessao(): string { const n=localStorage.getItem('tenantId')||localStorage.getItem('empresaId')||''; try { const p=JSON.parse(n); return String(p?.id??p); } catch { return n.replaceAll('"',''); } }
  private primeiroDiaMes(): string { const d=new Date();d.setDate(1);return this.iso(d); }
  private dataHoje(): string { return this.iso(new Date()); }
  private iso(d: Date): string { return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; }
}

