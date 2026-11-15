/** Catalogo da Visao geral: ids sao um contrato entre frontend e backend. */
export type WidgetType = 'grafico' | 'indicador' | 'listagem';
export type WidgetChartType = 'linha' | 'barras' | 'pizza';
export type WidgetPeriodPreset = 'hoje' | 'ontem' | '7dias' | '30dias' | 'mes' | 'personalizado';
export interface WidgetLayout {
  id: string; tipo: WidgetType; colunas: number;
  /** V2 uses four fractional grid columns; missing means the original two-column layout. */
  gradeVersao?: number;
  titulo?: string; campos?: string[]; tipoGrafico?: WidgetChartType; tipoCurva?: 'linear' | 'suave';
  ocultarZeros?: boolean; periodo?: WidgetPeriodPreset; dataInicio?: string; dataFim?: string;
  tiposOS?: string[]; situacoes?: string[]; seguradoras?: number[]; contasBancarias?: number[]; empresas?: number[];
  tipoFluxo?: 'ENTRADA' | 'SAIDA' | ''; tipoData?: 'VENCIMENTO' | 'PAGAMENTO' | '';
  granularidade?: 'DIA' | 'SEMANA' | 'MES' | 'ANO' | '';
  exibirDespesasVencidas?: boolean; exibirRecebimentosVencidos?: boolean;
}
export interface WidgetCatalogItem {
  id: string; nome: string; descricao: string; icone: string;
  /** Nao indica integracao operacional com o concorrente, mas fonte de dados confiavel no DTO local. */
  dadosDisponiveis: boolean;
}
export interface WidgetGroup {
  id: string; nome: string; descricao: string; itens: WidgetCatalogItem[];
}
export const WIDGET_GROUPS: WidgetGroup[] = [
  {id:'os',nome:'Indicadores de OS',descricao:'Componentes relacionados aos dados de ordens de serviço e indicadores operacionais.',itens:[
    {id:'ordens',nome:'Ordens de serviço',descricao:'Acompanhe indicadores e gráficos relacionados às ordens de serviço.',icone:'clipboard-list',dadosDisponiveis:true},
    {id:'financeiro-os',nome:'Financeiro',descricao:'Visualize dados financeiros relacionados às ordens de serviço.',icone:'wallet',dadosDisponiveis:true},
    {id:'gerencial',nome:'Gerencial',descricao:'Monitore informações gerenciais para tomada de decisão.',icone:'chart-no-axes-combined',dadosDisponiveis:true},
    {id:'padrao',nome:'Padrão',descricao:'Use uma configuração padrão para acompanhar a visão geral.',icone:'layout-grid',dadosDisponiveis:true},
  ]},
  {id:'faturamento',nome:'Faturamento',descricao:'Acompanhamento de faturamento, ticket médio e passagem.',itens:[
    {id:'faturamento-geral',nome:'Visão geral de faturamento',descricao:'Acompanhe o faturamento consolidado no período selecionado.',icone:'chart-area',dadosDisponiveis:true},
    {id:'ticket-medio',nome:'Ticket médio',descricao:'Visualize a evolução do ticket médio por tipo de OS.',icone:'circle-dollar-sign',dadosDisponiveis:true},
    {id:'faturamento-passagem',nome:'Faturamento x passagem x ticket médio',descricao:'Relação entre faturamento, passagem de veículos e ticket médio.',icone:'chart-column',dadosDisponiveis:true},
  ]},
  {id:'financeiro',nome:'Financeiro',descricao:'Gráficos gerenciais do financeiro.',itens:[
    {id:'fluxo-caixa',nome:'Fluxo de caixa',descricao:'Acompanhe o fluxo de caixa por período, situação e contas.',icone:'wallet',dadosDisponiveis:false},
    {id:'custo-vendas',nome:'Custo x vendas',descricao:'Comparativo entre vendas e custo no período selecionado.',icone:'badge-dollar-sign',dadosDisponiveis:false},
    {id:'despesas-receitas',nome:'Despesas x receitas',descricao:'Compare despesas e receitas no período selecionado.',icone:'scale',dadosDisponiveis:true},
    {id:'faturamento-despesas',nome:'Faturamento, despesas e receitas',descricao:'Visão consolidada de faturamento, despesas e receitas no período.',icone:'calculator',dadosDisponiveis:true},
  ]},
  {id:'operacional',nome:'Operacional',descricao:'Comparativos operacionais por período.',itens:[
    {id:'comparativo-seguradoras',nome:'Comparativo de seguradoras',descricao:'Compare seguradoras por valor ou quantidade de vendas.',icone:'shield-check',dadosDisponiveis:false},
    {id:'custo-fixo-variavel',nome:'Custo fixo x variável',descricao:'Acompanhe a relação entre custos fixos e variáveis no período.',icone:'landmark',dadosDisponiveis:false},
  ]},
  {id:'produtivo',nome:'Produtivo',descricao:'Indicadores de produção e movimentação de veículos.',itens:[
    {id:'pecas-servicos',nome:'Peças x serviços',descricao:'Comparativo de compras de peças e serviços por período.',icone:'wrench',dadosDisponiveis:false},
    {id:'passagem-veiculos',nome:'Passagem de veículos',descricao:'Acompanhe a passagem de veículos pela granularidade selecionada.',icone:'car-front',dadosDisponiveis:true},
    {id:'desempenho-equipe',nome:'Desempenho da equipe',descricao:'Compare a produção de orçamentistas e técnicos no período.',icone:'users-round',dadosDisponiveis:false},
  ]},
  {id:'clientes',nome:'Clientes',descricao:'Indicadores de relacionamento e retenção de clientes.',itens:[
    {id:'clientes-sem-movimentacao',nome:'Clientes sem movimentação',descricao:'Clientes sem ordem de serviço no período, para contato e retenção.',icone:'user-round-x',dadosDisponiveis:false},
  ]},
];
export const WIDGET_ITEMS=WIDGET_GROUPS.flatMap(group=>group.itens);
export interface WidgetField { id:string; nome:string; available:boolean; }
export const WIDGET_FIELDS:Record<string,WidgetField[]>={
  'financeiro-os':[
    {id:'recebiveisDoDia',nome:'Recebíveis do dia',available:true},{id:'contasPagarVencidas',nome:'A pagar vencidos',available:true},
    {id:'contasPagarMes',nome:'A pagar do mês',available:true},{id:'recebiveisMes',nome:'Recebíveis do mês',available:true},
    {id:'valoresVencidos',nome:'Recebíveis vencidos',available:true}],
  ordens:[
    {id:'ticketMedio',nome:'Ticket médio total',available:true},{id:'ticketMedioMes',nome:'Ticket médio do mês',available:true},
    {id:'entregasMes',nome:'Entregas do mês',available:true},{id:'veiculosEmAtraso',nome:'Entregas atrasadas',available:true},
    {id:'osAbertas',nome:'Ordens de serviço abertas no mês',available:true},{id:'osAbertasTotal',nome:'Ordens de serviço abertas (total)',available:true},
    {id:'osAutorizadasMes',nome:'Ordens de serviço autorizadas no mês',available:true},{id:'osAutorizadasTotal',nome:'Ordens de serviço autorizadas (total)',available:true},
    {id:'osCanceladasMes',nome:'Ordens de serviço canceladas no mês',available:true},{id:'osCanceladasTotal',nome:'Ordens de serviço canceladas (total)',available:true},
    {id:'osFechadasMes',nome:'Ordens de serviço fechadas no mês',available:true},{id:'osFechadasTotal',nome:'Ordens de serviço fechadas (total)',available:true},
    {id:'entradasVeiculosMes',nome:'Entradas de veículos no mês',available:true},{id:'saidasVeiculosMes',nome:'Retornos de veículos no mês',available:true}],
  gerencial:[
    {id:'ticketMedio',nome:'Ticket médio total',available:true},{id:'ticketMedioMes',nome:'Ticket médio do mês',available:true},
    {id:'ticketMedioRealMes',nome:'Ticket médio real do mês',available:true},{id:'entregasMes',nome:'Entregas do mês',available:true},
    {id:'veiculosEmAtraso',nome:'Entregas atrasadas',available:true},{id:'faturamentoMes',nome:'Faturamento do período',available:true},
    {id:'lucroMes',nome:'Resultado do período',available:true},{id:'osEmAndamento',nome:'OS em andamento',available:true}],
  padrao:[
    {id:'osAbertas',nome:'Ordens de serviço abertas no mês',available:true},{id:'osAbertasTotal',nome:'Ordens de serviço abertas (total)',available:true},
    {id:'osAutorizadasMes',nome:'Ordens de serviço autorizadas no mês',available:true},{id:'osAutorizadasTotal',nome:'Ordens de serviço autorizadas (total)',available:true},
    {id:'osCanceladasMes',nome:'Ordens de serviço canceladas no mês',available:true},{id:'osCanceladasTotal',nome:'Ordens de serviço canceladas (total)',available:true},
    {id:'osFechadasMes',nome:'Ordens de serviço fechadas no mês',available:true},{id:'osFechadasTotal',nome:'Ordens de serviço fechadas (total)',available:true}],
  'faturamento-geral':[
    {id:'faturamentoMes',nome:'Faturamento',available:true},{id:'faturamentoAnterior',nome:'Faturamento do período anterior',available:true},
    {id:'ticketMedio',nome:'Ticket médio',available:true}],
  'ticket-medio':[{id:'ticketMedio',nome:'Ticket médio total',available:true},{id:'ticketMedioMes',nome:'Ticket médio do mês',available:true}],
  'faturamento-passagem':[
    {id:'faturamentoMes',nome:'Faturamento',available:true},{id:'entradasVeiculosMes',nome:'Passagem de veículos',available:true},{id:'ticketMedio',nome:'Ticket médio',available:true}],
  'fluxo-caixa':[{id:'fluxoCaixa',nome:'Fluxo de caixa por período',available:false}],
  'custo-vendas':[{id:'custoVendas',nome:'Custo x vendas',available:false}],
  'despesas-receitas':[{id:'receitas',nome:'Receitas',available:true},{id:'despesas',nome:'Despesas',available:true}],
  'faturamento-despesas':[{id:'faturamentoMes',nome:'Faturamento',available:true},{id:'despesasMes',nome:'Despesas',available:true},{id:'lucroMes',nome:'Resultado',available:true}],
  'comparativo-seguradoras':[{id:'comparativoSeguradoras',nome:'Valor ou quantidade por seguradora',available:false}],
  'custo-fixo-variavel':[{id:'custoFixoVariavel',nome:'Custos fixos x variáveis',available:false}],
  'pecas-servicos':[{id:'pecasServicos',nome:'Peças x serviços',available:false}],
  'passagem-veiculos':[{id:'entradasVeiculosMes',nome:'Entradas de veículos',available:true},{id:'saidasVeiculosMes',nome:'Saídas de veículos',available:true}],
  'desempenho-equipe':[{id:'desempenhoEquipe',nome:'Faturamento por funcionário',available:false}],
  'clientes-sem-movimentacao':[{id:'clientesSemMovimentacao',nome:'Clientes sem movimentação',available:false}],
};
export const DEFAULT_LAYOUT:WidgetLayout[]=[
  {id:'financeiro-os',tipo:'listagem',colunas:2,gradeVersao:2,titulo:'Financeiro',campos:['recebiveisDoDia','contasPagarVencidas','contasPagarMes','recebiveisMes','valoresVencidos']},
  {id:'ordens',tipo:'indicador',colunas:2,gradeVersao:2,titulo:'Ordens de serviço',campos:['ticketMedio','ticketMedioMes','veiculosEmAtraso']},
];
export const WIDGET_PRESETS = [
  {id:'operacional',nome:'Visão Operacional',icone:'settings',descricao:'KPIs de ordens de serviço, passagem de veículos, peças x serviços e ticket médio.',ids:['ordens','passagem-veiculos','ticket-medio']},
  {id:'financeira',nome:'Visão Financeira',icone:'wallet',descricao:'Recebíveis e pagáveis do mês, fluxo de caixa, despesas x receitas e faturamento.',ids:['financeiro-os','despesas-receitas','faturamento-geral']},
  {id:'gerencial',nome:'Visão Gerencial',icone:'chart-no-axes-combined',descricao:'Indicadores estratégicos, custo x vendas, custo fixo x variável e visão consolidada.',ids:['gerencial','faturamento-geral','ordens']},
  {id:'comercial',nome:'Visão Comercial',icone:'briefcase-business',descricao:'Foco em ticket médio, comparativo de seguradoras e relação faturamento x passagem.',ids:['ticket-medio','faturamento-passagem','ordens']},
] as const;
