import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { LocalStorageService } from '@shared/services/storage.service';

@Injectable({ providedIn: 'root' })
export class RelatoriosService {
  private http = inject(HttpClient);
  private storage = inject(LocalStorageService);

  /**
   * Gera relatório PDF.
   * @param tipo 'vendas', 'estoque', 'financeiro', 'clientes', 'produtos', 'aniversariantes', 'os/{id}'
   * @param params Filtros adicionais
   */
  gerarRelatorio(tipo: string, params: any = {}) {
    let empresaId = this.storage.get('tenantId');
    
    // Se empresaId for um objeto vazio ou inválido, tenta um fallback
    if (!empresaId || (typeof empresaId === 'object' && Object.keys(empresaId).length === 0)) {
        empresaId = this.storage.get('empresaId');
    }
    
    // Se ainda for um objeto, tenta extrair o ID
    if (empresaId && typeof empresaId === 'object' && empresaId.id) {
        empresaId = empresaId.id;
    }

    // Tratamento especial para OS que tem ID na URL
    const url = tipo.startsWith('os/') ? `/v1/relatorios/${tipo}` : `/v1/relatorios/${tipo}`;

    // Constrói os parâmetros limpando valores inválidos
    const queryParams: any = { ...params };
    if (empresaId && `${empresaId}` !== '[object Object]') {
        queryParams.empresaId = empresaId;
    }

    return this.http.get(url, {
      params: queryParams,
      responseType: 'blob',
    });
  }

  getClientesDados(params: any = {}) {
    return this.http.get<any[]>('/v1/relatorios/clientes-dados', {
      params
    });
  }

  curvaAbc(params: {
    dataInicio: string; dataFim: string; referencia: string; fonte: string; classificacao: string;
    situacoes: string[]; tipos: string[]; itens: string[];
  }) {
    return this.http.get<any[]>('/v1/relatorios/curva-abc', { params: params as any });
  }

  curvaAbcPdf(params: {
    dataInicio: string; dataFim: string; referencia: string; fonte: string; classificacao: string;
    situacoes: string[]; tipos: string[]; itens: string[];
  }) {
    return this.http.get('/v1/relatorios/curva-abc/pdf', { params: params as any, responseType: 'blob' });
  }

  faturamento(params: { dataInicio: string; dataFim: string; tipoRelatorio: string }) {
    return this.http.get<any>('/v1/relatorios/faturamento', { params });
  }

  faturamentoPdf(params: { dataInicio: string; dataFim: string; tipoRelatorio: string }) {
    return this.http.get('/v1/relatorios/faturamento/pdf', { params, responseType: 'blob' });
  }

  auditoria(params: { regra: string; dataInicio: string; dataFim: string }) {
    return this.http.get<any[]>('/v1/relatorios/auditoria', { params });
  }

  custo(params: { modelo: string; dataInicio: string; dataFim: string; dataReferencia: string; tiposOS?: string[]; situacoes?: string[] }) {
    return this.http.get<any>('/v1/relatorios/custo', { params: params as any });
  }

  custoPdf(params: { modelo: string; dataInicio: string; dataFim: string; dataReferencia: string; tiposOS?: string[]; situacoes?: string[] }) {
    return this.http.get('/v1/relatorios/custo/pdf', { params: params as any, responseType: 'blob' });
  }

  patioOpcoes() { return this.http.get<any>('/v1/relatorios/patio/opcoes'); }
  patio(params: Record<string, unknown>) { return this.http.get<any>('/v1/relatorios/patio', { params: params as any }); }
  patioPdf(params: Record<string, unknown>) { return this.http.get('/v1/relatorios/patio/pdf', { params: params as any, responseType: 'blob' }); }

  servicosFuturos(params: {dataInicio:string;dataFim:string}) { return this.http.get<any>('/v1/relatorios/servicos-futuros',{params}); }
  servicosFuturosPdf(params: {dataInicio:string;dataFim:string}) { return this.http.get('/v1/relatorios/servicos-futuros/pdf',{params,responseType:'blob'}); }

  proximasRevisoesOpcoes() { return this.http.get<any>('/v1/relatorios/proximas-revisoes/opcoes'); }
  proximasRevisoes(params: Record<string, unknown>) { return this.http.get<any>('/v1/relatorios/proximas-revisoes',{params:params as any}); }
  proximasRevisoesPdf(params: Record<string, unknown>) { return this.http.get('/v1/relatorios/proximas-revisoes/pdf',{params:params as any,responseType:'blob'}); }

  ordensServicoOpcoes() { return this.http.get<any>('/v1/relatorios/ordens-servico/opcoes'); }
  ordensServico(params: Record<string, unknown>) { return this.http.get<any>('/v1/relatorios/ordens-servico',{params:params as any}); }
  ordensServicoPdf(params: Record<string, unknown>) { return this.http.get('/v1/relatorios/ordens-servico/pdf',{params:params as any,responseType:'blob'}); }

  osFinanceiroOpcoes() { return this.http.get<any>('/v1/relatorios/os-financeiro/opcoes'); }
  osFinanceiro(params: Record<string, unknown>) { return this.http.get<any>('/v1/relatorios/os-financeiro',{params:params as any}); }
  osFinanceiroPdf(params: Record<string, unknown>) { return this.http.get('/v1/relatorios/os-financeiro/pdf',{params:params as any,responseType:'blob'}); }
  osNotaOpcoes() { return this.http.get<any>('/v1/relatorios/os-nota/opcoes'); }
  osNota(params: Record<string, unknown>) { return this.http.get<any>('/v1/relatorios/os-nota',{params:params as any}); }
  osNotaPdf(params: Record<string, unknown>) { return this.http.get('/v1/relatorios/os-nota/pdf',{params:params as any,responseType:'blob'}); }
  vendaDiretaOpcoes() { return this.http.get<any>('/v1/relatorios/venda-direta/opcoes'); }
  vendaDireta(params: Record<string, unknown>) { return this.http.get<any>('/v1/relatorios/venda-direta',{params:params as any}); }
  vendaDiretaPdf(params: Record<string, unknown>) { return this.http.get('/v1/relatorios/venda-direta/pdf',{params:params as any,responseType:'blob'}); }
  vdFinanceiroOpcoes() { return this.http.get<any>('/v1/relatorios/vd-financeiro/opcoes'); }
  vdFinanceiro(params: Record<string, unknown>) { return this.http.get<any>('/v1/relatorios/vd-financeiro',{params:params as any}); }
  vdFinanceiroPdf(params: Record<string, unknown>) { return this.http.get('/v1/relatorios/vd-financeiro/pdf',{params:params as any,responseType:'blob'}); }
  clientesCadastroOpcoes() { return this.http.get<any>('/v1/relatorios/clientes/opcoes'); }
  clientesCidades(estado:string) { return this.http.get<any>('/v1/relatorios/clientes/cidades',{params:{estado}}); }
  clientesModelos(marcaId:number) { return this.http.get<any>('/v1/relatorios/clientes/modelos',{params:{marcaId}}); }
  clientesCadastro(params:Record<string,unknown>) { return this.http.get<any>('/v1/relatorios/clientes',{params:params as any}); }
  clientesCadastroPdf(params:Record<string,unknown>) { return this.http.get('/v1/relatorios/clientes/pdf',{params:params as any,responseType:'blob'}); }
  clientesSemMovimentacao(params:Record<string,unknown>) { return this.http.get<any>('/v1/relatorios/clientes-sem-movimentacao',{params:params as any}); }
  clientesSemMovimentacaoOpcoes() { return this.http.get<any>('/v1/relatorios/clientes-sem-movimentacao/opcoes'); }
  clientesSemMovimentacaoPdf(params:Record<string,unknown>) { return this.http.get('/v1/relatorios/clientes-sem-movimentacao/pdf',{params:params as any,responseType:'blob'}); }
  relatorioVeiculos() { return this.http.get<any>('/v1/relatorios/veiculos'); }
  relatorioVeiculosPdf() { return this.http.get('/v1/relatorios/veiculos/pdf',{responseType:'blob'}); }
  historicoVeiculos(params:Record<string,unknown>) { return this.http.get<any>('/v1/relatorios/historico-veiculos',{params:params as any}); }
  historicoVeiculosPdf(params:Record<string,unknown>) { return this.http.get('/v1/relatorios/historico-veiculos/pdf',{params:params as any,responseType:'blob'}); }
  veiculosSemMovimentacao(params:Record<string,unknown>) { return this.http.get<any>('/v1/relatorios/veiculos-sem-movimentacao',{params:params as any}); }
  veiculosSemMovimentacaoPdf(params:Record<string,unknown>) { return this.http.get('/v1/relatorios/veiculos-sem-movimentacao/pdf',{params:params as any,responseType:'blob'}); }
  funcionariosOpcoes() { return this.http.get<any>('/v1/relatorios/funcionarios/opcoes'); }
  funcionariosCidades(estado:string) { return this.http.get<any>('/v1/relatorios/funcionarios/cidades',{params:{estado}}); }
  funcionarios(params:Record<string,unknown>) { return this.http.get<any>('/v1/relatorios/funcionarios',{params:params as any}); }
  funcionariosPdf(params:Record<string,unknown>) { return this.http.get('/v1/relatorios/funcionarios/pdf',{params:params as any,responseType:'blob'}); }
  comissaoMovimentacaoOpcoes() { return this.http.get<any>('/v1/relatorios/comissao-movimentacao/opcoes'); }
  comissaoMovimentacao(params:Record<string,unknown>) { return this.http.get<any>('/v1/relatorios/comissao-movimentacao',{params:params as any}); }
  comissaoMovimentacaoPdf(params:Record<string,unknown>) { return this.http.get('/v1/relatorios/comissao-movimentacao/pdf',{params:params as any,responseType:'blob'}); }
  comissaoFinanceiroOpcoes() { return this.http.get<any>('/v1/relatorios/comissao-financeiro/opcoes'); }
  comissaoFinanceiro(params:Record<string,unknown>) { return this.http.get<any>('/v1/relatorios/comissao-financeiro',{params:params as any}); }
  comissaoFinanceiroPdf(params:Record<string,unknown>) { return this.http.get('/v1/relatorios/comissao-financeiro/pdf',{params:params as any,responseType:'blob'}); }
  comissaoFuncionarioOpcoes() { return this.http.get<any>('/v1/relatorios/comissao-funcionario/opcoes'); }
  comissaoFuncionario(params:Record<string,unknown>) { return this.http.get<any>('/v1/relatorios/comissao-funcionario',{params:params as any}); }
  comissaoFuncionarioPdf(params:Record<string,unknown>) { return this.http.get('/v1/relatorios/comissao-funcionario/pdf',{params:params as any,responseType:'blob'}); }
  horasVendidasOpcoes() { return this.http.get<any>('/v1/relatorios/horas-vendidas/opcoes'); }
  horasVendidas(params:Record<string,unknown>) { return this.http.get<any>('/v1/relatorios/horas-vendidas',{params:params as any}); }
  horasVendidasPdf(params:Record<string,unknown>) { return this.http.get('/v1/relatorios/horas-vendidas/pdf',{params:params as any,responseType:'blob'}); }
  custoHoraOpcoes() { return this.http.get<any>('/v1/relatorios/custo-hora/opcoes'); }
  custoHora(params:Record<string,unknown>) { return this.http.get<any>('/v1/relatorios/custo-hora',{params:params as any}); }
  custoHoraPdf(params:Record<string,unknown>) { return this.http.get('/v1/relatorios/custo-hora/pdf',{params:params as any,responseType:'blob'}); }
  areas(params:Record<string,unknown>) { return this.http.get<any>('/v1/relatorios/areas',{params:params as any}); }
  areasPdf(params:Record<string,unknown>) { return this.http.get('/v1/relatorios/areas/pdf',{params:params as any,responseType:'blob'}); }
  seguradorasOpcoes() { return this.http.get<any>('/v1/relatorios/seguradoras/opcoes'); }
  seguradorasCidades(estado:string) { return this.http.get<any>('/v1/relatorios/seguradoras/cidades',{params:{estado}}); }
  seguradoras(params:Record<string,unknown>) { return this.http.get<any>('/v1/relatorios/seguradoras',{params:params as any}); }
  seguradorasPdf(params:Record<string,unknown>) { return this.http.get('/v1/relatorios/seguradoras/pdf',{params:params as any,responseType:'blob'}); }
  fornecedoresOpcoes() { return this.http.get<any>('/v1/relatorios/fornecedores/opcoes'); }
  fornecedoresCidades(estado:string) { return this.http.get<any>('/v1/relatorios/fornecedores/cidades',{params:{estado}}); }
  fornecedores(params:Record<string,unknown>) { return this.http.get<any>('/v1/relatorios/fornecedores',{params:params as any}); }
  fornecedoresPdf(params:Record<string,unknown>) { return this.http.get('/v1/relatorios/fornecedores/pdf',{params:params as any,responseType:'blob'}); }
  servicosOpcoes() { return this.http.get<any>('/v1/relatorios/servicos/opcoes'); }
  servicos(params:Record<string,unknown>) { return this.http.get<any>('/v1/relatorios/servicos',{params:params as any}); }
  servicosPdf(params:Record<string,unknown>) { return this.http.get('/v1/relatorios/servicos/pdf',{params:params as any,responseType:'blob'}); }
  comprasOpcoes() { return this.http.get<any>('/v1/relatorios/compras/opcoes'); }
  compras(params:Record<string,unknown>) { return this.http.get<any>('/v1/relatorios/compras',{params:params as any}); }
  comprasPdf(params:Record<string,unknown>) { return this.http.get('/v1/relatorios/compras/pdf',{params:params as any,responseType:'blob'}); }
  comprasDevolvidasOpcoes() { return this.http.get<any>('/v1/relatorios/compras-devolvidas/opcoes'); }
  comprasDevolvidas(params:Record<string,unknown>) { return this.http.get<any>('/v1/relatorios/compras-devolvidas',{params:params as any}); }
  comprasDevolvidasPdf(params:Record<string,unknown>) { return this.http.get('/v1/relatorios/compras-devolvidas/pdf',{params:params as any,responseType:'blob'}); }
  cotacoesOpcoes() { return this.http.get<any>('/v1/relatorios/cotacoes/opcoes'); }
  cotacoes(params:Record<string,unknown>) { return this.http.get<any>('/v1/relatorios/cotacoes',{params:params as any}); }
  cotacoesPdf(params:Record<string,unknown>) { return this.http.get('/v1/relatorios/cotacoes/pdf',{params:params as any,responseType:'blob'}); }
  curvaAbcComprasOpcoes() { return this.http.get<any>('/v1/relatorios/curva-abc-compras/opcoes'); }
  curvaAbcCompras(params:Record<string,unknown>) { return this.http.get<any>('/v1/relatorios/curva-abc-compras',{params:params as any}); }
  curvaAbcComprasPdf(params:Record<string,unknown>) { return this.http.get('/v1/relatorios/curva-abc-compras/pdf',{params:params as any,responseType:'blob'}); }
  curvaAbcEstoqueOpcoes() { return this.http.get<any>('/v1/relatorios/curva-abc-estoque/opcoes'); }
  curvaAbcEstoque(params:Record<string,unknown>) { return this.http.get<any>('/v1/relatorios/curva-abc-estoque',{params:params as any}); }
  curvaAbcEstoquePdf(params:Record<string,unknown>) { return this.http.get('/v1/relatorios/curva-abc-estoque/pdf',{params:params as any,responseType:'blob'}); }
  entregaMateriaisOpcoes() { return this.http.get<any>('/v1/relatorios/entrega-materiais/opcoes'); }
  entregaMateriais(params:Record<string,unknown>) { return this.http.get<any>('/v1/relatorios/entrega-materiais',{params:params as any}); }
  entregaMateriaisPdf(params:Record<string,unknown>) { return this.http.get('/v1/relatorios/entrega-materiais/pdf',{params:params as any,responseType:'blob'}); }
  estoqueConsolidadoOpcoes() { return this.http.get<any>('/v1/relatorios/estoque-consolidado/opcoes'); }
  estoqueConsolidado(params:Record<string,unknown>) { return this.http.get<any>('/v1/relatorios/estoque-consolidado',{params:params as any}); }
  estoqueConsolidadoPdf(params:Record<string,unknown>) { return this.http.get('/v1/relatorios/estoque-consolidado/pdf',{params:params as any,responseType:'blob'}); }
  estoqueMinimoOpcoes() { return this.http.get<any>('/v1/relatorios/estoque-minimo/opcoes'); }
  estoqueMinimo(params:Record<string,unknown>) { return this.http.get<any>('/v1/relatorios/estoque-minimo',{params:params as any}); }
  estoqueMinimoPdf(params:Record<string,unknown>) { return this.http.get('/v1/relatorios/estoque-minimo/pdf',{params:params as any,responseType:'blob'}); }
  pecasOpcoes() { return this.http.get<any>('/v1/relatorios/pecas/opcoes'); }
  pecas(params:Record<string,unknown>) { return this.http.get<any>('/v1/relatorios/pecas',{params:params as any}); }
  pecasPdf(params:Record<string,unknown>) { return this.http.get('/v1/relatorios/pecas/pdf',{params:params as any,responseType:'blob'}); }
  insumosOpcoes() { return this.http.get<any>('/v1/relatorios/insumos/opcoes'); }
  insumos(params:Record<string,unknown>) { return this.http.get<any>('/v1/relatorios/insumos',{params:params as any}); }
  insumosPdf(params:Record<string,unknown>) { return this.http.get('/v1/relatorios/insumos/pdf',{params:params as any,responseType:'blob'}); }
  fabricantesPecas(params:Record<string,unknown>) { return this.http.get<any>('/v1/relatorios/fabricantes-pecas',{params:params as any}); }
  fabricantesPecasPdf(params:Record<string,unknown>) { return this.http.get('/v1/relatorios/fabricantes-pecas/pdf',{params:params as any,responseType:'blob'}); }
  gruposPecasOpcoes() { return this.http.get<any>('/v1/relatorios/grupos-pecas/opcoes'); }
  gruposPecas(params:Record<string,unknown>) { return this.http.get<any>('/v1/relatorios/grupos-pecas',{params:params as any}); }
  gruposPecasPdf(params:Record<string,unknown>) { return this.http.get('/v1/relatorios/grupos-pecas/pdf',{params:params as any,responseType:'blob'}); }
  kits() { return this.http.get<any>('/v1/relatorios/kits'); }
  kitsPdf() { return this.http.get('/v1/relatorios/kits/pdf',{responseType:'blob'}); }
  contasPagarOpcoes() { return this.http.get<any>('/v1/relatorios/contas-pagar/opcoes'); }
  contasPagar(params:Record<string,unknown>) { return this.http.get<any>('/v1/relatorios/contas-pagar',{params:params as any}); }
  contasPagarPdf(params:Record<string,unknown>) { return this.http.get('/v1/relatorios/contas-pagar/pdf',{params:params as any,responseType:'blob'}); }
  contasReceberOpcoes() { return this.http.get<any>('/v1/relatorios/contas-receber/opcoes'); }
  contasReceber(params:Record<string,unknown>) { return this.http.get<any>('/v1/relatorios/contas-receber',{params:params as any}); }
  contasReceberPdf(params:Record<string,unknown>) { return this.http.get('/v1/relatorios/contas-receber/pdf',{params:params as any,responseType:'blob'}); }
  balanceteOpcoes() { return this.http.get<any>('/v1/relatorios/balancete/opcoes'); }
  balancete(params:Record<string,unknown>) { return this.http.get<any>('/v1/relatorios/balancete',{params:params as any}); }
  balancetePdf(params:Record<string,unknown>) { return this.http.get('/v1/relatorios/balancete/pdf',{params:params as any,responseType:'blob'}); }
  fluxoCaixaOpcoes() { return this.http.get<any>('/v1/relatorios/fluxo-caixa/opcoes'); }
  fluxoCaixa(params:Record<string,unknown>) { return this.http.get<any>('/v1/relatorios/fluxo-caixa',{params:params as any}); }
  fluxoCaixaPdf(params:Record<string,unknown>) { return this.http.get('/v1/relatorios/fluxo-caixa/pdf',{params:params as any,responseType:'blob'}); }
  fluxoCaixaCsv(params:Record<string,unknown>) { return this.http.get('/v1/relatorios/fluxo-caixa/csv',{params:params as any,responseType:'blob'}); }
  movimentoCaixaOpcoes() { return this.http.get<any>('/v1/relatorios/movimento-caixa/opcoes'); }
  movimentoCaixa(params:Record<string,unknown>) { return this.http.get<any>('/v1/relatorios/movimento-caixa',{params:params as any}); }
  movimentoCaixaPdf(params:Record<string,unknown>) { return this.http.get('/v1/relatorios/movimento-caixa/pdf',{params:params as any,responseType:'blob'}); }
  movimentoCaixaCsv(params:Record<string,unknown>) { return this.http.get('/v1/relatorios/movimento-caixa/csv',{params:params as any,responseType:'blob'}); }
  demonstrativoResultadoOpcoes() { return this.http.get<any>('/v1/relatorios/demonstrativo-resultado/opcoes'); }
  demonstrativoResultado(params:Record<string,unknown>) { return this.http.get<any>('/v1/relatorios/demonstrativo-resultado',{params:params as any}); }
  demonstrativoResultadoPdf(params:Record<string,unknown>) { return this.http.get('/v1/relatorios/demonstrativo-resultado/pdf',{params:params as any,responseType:'blob'}); }
  demonstrativoResultadoCsv(params:Record<string,unknown>) { return this.http.get('/v1/relatorios/demonstrativo-resultado/csv',{params:params as any,responseType:'blob'}); }
  salvarConfiguracaoDre(planoIds:number[]) { return this.http.put<any>('/v1/relatorios/demonstrativo-resultado/configuracao',{planoIds}); }
  drePlanosOpcoes() { return this.http.get<any>('/v1/relatorios/dre-planos/opcoes'); }
  drePlanos(params:Record<string,unknown>) { return this.http.get<any>('/v1/relatorios/dre-planos',{params:params as any}); }
  drePlanosPdf(params:Record<string,unknown>) { return this.http.get('/v1/relatorios/dre-planos/pdf',{params:params as any,responseType:'blob'}); }
  drePlanosCsv(params:Record<string,unknown>) { return this.http.get('/v1/relatorios/dre-planos/csv',{params:params as any,responseType:'blob'}); }
  boletosOpcoes() { return this.http.get<any>('/v1/relatorios/boletos/opcoes'); }
  boletos(params:Record<string,unknown>) { return this.http.get<any>('/v1/relatorios/boletos',{params:params as any}); }
  boletosPdf(params:Record<string,unknown>) { return this.http.get('/v1/relatorios/boletos/pdf',{params:params as any,responseType:'blob'}); }
  planoContasOpcoes() { return this.http.get<any>('/v1/relatorios/plano-contas/opcoes'); }
  planoContas(params:Record<string,unknown>) { return this.http.get<any>('/v1/relatorios/plano-contas',{params:params as any}); }
  planoContasPdf(params:Record<string,unknown>) { return this.http.get('/v1/relatorios/plano-contas/pdf',{params:params as any,responseType:'blob'}); }
  planoContasCsv(params:Record<string,unknown>) { return this.http.get('/v1/relatorios/plano-contas/csv',{params:params as any,responseType:'blob'}); }
  tiposDocumentoOpcoes() { return this.http.get<any>('/v1/relatorios/tipos-documento/opcoes'); }
  tiposDocumento(params:Record<string,unknown>) { return this.http.get<any>('/v1/relatorios/tipos-documento',{params:params as any}); }
  tiposDocumentoPdf(params:Record<string,unknown>) { return this.http.get('/v1/relatorios/tipos-documento/pdf',{params:params as any,responseType:'blob'}); }
  tiposDocumentoCsv(params:Record<string,unknown>) { return this.http.get('/v1/relatorios/tipos-documento/csv',{params:params as any,responseType:'blob'}); }
  notaFiscalOpcoes() { return this.http.get<any>('/v1/relatorios/nota-fiscal/opcoes'); }
  notaFiscal(params:Record<string,unknown>) { return this.http.get<any>('/v1/relatorios/nota-fiscal',{params:params as any}); }
  notaFiscalPdf(params:Record<string,unknown>) { return this.http.get('/v1/relatorios/nota-fiscal/pdf',{params:params as any,responseType:'blob'}); }
  notaFiscalCsv(params:Record<string,unknown>) { return this.http.get('/v1/relatorios/nota-fiscal/csv',{params:params as any,responseType:'blob'}); }
  vendasCstOpcoes() { return this.http.get<any>('/v1/relatorios/vendas-cst/opcoes'); }
  vendasCst(params:Record<string,unknown>) { return this.http.get<any>('/v1/relatorios/vendas-cst',{params:params as any}); }
  vendasCstPdf(params:Record<string,unknown>) { return this.http.get('/v1/relatorios/vendas-cst/pdf',{params:params as any,responseType:'blob'}); }
  vendasCstCsv(params:Record<string,unknown>) { return this.http.get('/v1/relatorios/vendas-cst/csv',{params:params as any,responseType:'blob'}); }
  ncm(params:Record<string,unknown>) { return this.http.get<any>('/v1/relatorios/ncm',{params:params as any}); }
  ncmPdf(params:Record<string,unknown>) { return this.http.get('/v1/relatorios/ncm/pdf',{params:params as any,responseType:'blob'}); }
  ncmCsv(params:Record<string,unknown>) { return this.http.get('/v1/relatorios/ncm/csv',{params:params as any,responseType:'blob'}); }

  getLogsAlteracoes() {
    return this.http.get<any[]>('/v1/logs-alteracoes');
  }

  downloadBlob(blob: Blob, filename: string) {
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    window.URL.revokeObjectURL(url);
  }

  abrirBlobEmNovaAba(blob: Blob) {
    const url = window.URL.createObjectURL(blob);
    const aba = window.open(url, '_blank');
    // Libera memória após a aba carregar
    if (aba) {
      aba.addEventListener('load', () => window.URL.revokeObjectURL(url));
    }
  }
}
