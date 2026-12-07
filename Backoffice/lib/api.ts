export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = 'ApiError';
  }
}

const baseUrl = process.env.NEXT_PUBLIC_BACKOFFICE_API_URL || 'http://localhost:8080/api';

function apiBaseUrl() {
  if (process.env.NODE_ENV === 'development' && typeof window !== 'undefined') {
    const hostname = window.location.hostname;
    if (hostname === 'localhost' || hostname === '127.0.0.1') {
      return baseUrl.replace(/^(https?:\/\/)(?:localhost|127\.0\.0\.1)(?=[:/]|$)/, (_, protocol: string) => `${protocol}${hostname}`);
    }
  }
  return baseUrl;
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  let response: Response;
  try {
    const corpoFormData = typeof FormData !== 'undefined' && init.body instanceof FormData;
    response = await fetch(`${apiBaseUrl()}${path}`, {
      ...init,
      credentials: 'include',
      headers: { Accept: 'application/json', ...(init.body && !corpoFormData ? { 'Content-Type': 'application/json' } : {}), ...init.headers },
      cache: 'no-store',
    });
  } catch {
    throw new ApiError('Não foi possível conectar ao serviço administrativo.', 0);
  }

  if (!response.ok) {
    let message = response.status === 401 ? 'Sessão expirada. Entre novamente.' : 'Não foi possível concluir a solicitação.';
    try {
      const body = await response.json() as { detail?: string; message?: string; error?: string };
      message = body.detail || body.message || body.error || message;
    } catch { /* resposta sem JSON */ }
    throw new ApiError(message, response.status);
  }
  if (response.status === 204) return undefined as T;
  const body: unknown = await response.json();
  if (body && typeof body === 'object' && 'data' in body && 'timestamp' in body && 'message' in body && 'code' in body && 'errors' in body) {
    return body.data as T;
  }
  return body as T;
}

export type BackofficeIdentity = {
  id: number;
  nome: string;
  email: string;
  perfis: string[];
  permissoes: string[];
};

export type BackofficeFeatureFlag = {
  id: number;
  codigo: string;
  nome: string;
  descricao: string;
  habilitada: boolean;
  versao: number;
  atualizadoEm: string | null;
};

export type BackofficeSubscriptionSummary = {
  id: number;
  empresaId: number;
  empresa: string;
  documento: string | null;
  email: string | null;
  plano: string;
  statusInterno: string;
  statusStripe: string | null;
  situacao: string;
  periodicidade: string | null;
  moeda: string;
  valorMensal: number;
  proximaCobranca: string | null;
  stripeSubscriptionId: string | null;
  cancelamentoAgendado: boolean;
};

export type BackofficePlanSummary = {
  id: number;
  codigo: string;
  nome: string;
  descricao: string | null;
  ativo: boolean;
  precoMensal: number;
  precoAnual: number | null;
  moeda: string;
  stripePrecoMensalId: string | null;
  stripePrecoAnualId: string | null;
  limiteUnidades: number | null;
  maxUsuarios: number | null;
  maxClientes: number | null;
  maxVeiculos: number | null;
  maxOsMes: number | null;
  storageGb: number | null;
  oficinasAtivas: number;
};

export type BackofficeStripeFailedEvent = {
  eventId: string;
  tipoEvento: string;
  objetoId: string | null;
  tentativas: number;
  codigoErro: string | null;
  recebidoEm: string | null;
};

export type DashboardMetrics = {
  totalOficinas: number;
  oficinasOperacionalmenteAtivas: number;
  oficinasComAcessoLiberado: number;
  oficinasEmAvaliacao: number;
  oficinasPagantes: number;
  oficinasInadimplentes: number;
  oficinasSuspensas: number;
  oficinasCanceladas: number;
  novosCadastrosHoje: number;
  novosCadastrosNoMes: number;
  assinaturasProximasVencimento: number;
  mrrBrl: number;
  arrBrl: number;
  receitaRecebidaBrl: number;
  ticketMedioBrl: number;
  metricasComerciaisDisponiveis: boolean;
  agrupamento: 'DIA' | 'SEMANA' | 'MES' | 'ANO';
  comparacao: { novosCadastrosAtual: number; novosCadastrosAnterior: number; receitaAtualBrl: number; receitaAnteriorBrl: number };
  serieTemporal: { competencia: string; novosCadastros: number; receitaRecebidaBrl: number }[];
};

export type EmpresaResumo = {
  id: number;
  nomeFantasia: string | null;
  razaoSocial: string | null;
  documento: string | null;
  email: string | null;
  telefone: string | null;
  cidade: string;
  estado: string;
  plano: string | null;
  statusOperacional: string;
  statusAssinatura: string;
  bloqueioAdministrativo: boolean;
  acessoLiberado: boolean;
  inicioAvaliacao: string | null;
  fimAvaliacao: string | null;
  proximaCobranca: string | null;
  quantidadeUsuarios: number;
  ultimoAcessoEm: string | null;
  cadastradaEm: string | null;
};

export type BackofficeAssinatura = {
  id: number; plano: string; statusInterno: string | null; statusStripe: string | null; periodicidade: string | null;
  moeda: string; valorMensal: number; valorAnual: number | null; descontoPercentual: number | null;
  stripeCustomerId: string | null; stripeSubscriptionId: string | null; stripeProductId: string | null;
  stripePriceId: string | null; ultimaFaturaId: string | null; inicio: string; fim: string;
  cancelamentoEm: string | null; fimAvaliacao: string | null; cancelamentoAgendado: boolean;
};

export type BackofficeInvoice = {
  id: number; invoiceId: string; subscriptionId: string | null; status: string; valor: number;
  moeda: string; urlFatura: string | null; periodoInicio: string | null; periodoFim: string | null;
  pagoEm: string | null; atualizadoEm: string;
};

export type PageResponse<T> = {
  itens: T[];
  pagina: number;
  tamanho: number;
  totalItens: number;
  totalPaginas: number;
};

export type BackofficeAuditEvent = {
  id: number;
  administradorId: number | null;
  administrador: string | null;
  acao: string;
  recurso: string;
  recursoId: string | null;
  resultado: 'SUCESSO' | 'NEGADO' | 'FALHA';
  justificativa: string | null;
  ipProtegido: boolean;
  userAgent: string | null;
  criadoEm: string;
};

export type BackofficeFinanceSummary = {
  quantidade: number;
  porMoeda: { moeda: string; pagos: number; recebido: number; pendentes: number; pendente: number; recusados: number; recusado: number }[];
};

export type BackofficeFinancePayment = {
  id: number;
  empresaId: number;
  empresa: string;
  invoiceId: string;
  subscriptionId: string | null;
  status: string;
  valor: number;
  moeda: string;
  urlFatura: string | null;
  pagoEm: string | null;
  atualizadoEm: string;
};

export type BackofficeAdministrator = {
  id: number;
  nome: string;
  email: string;
  perfis: string | null;
  ativo: boolean;
  bloqueadoTemporariamente: boolean;
  falhasLogin: number;
  bloqueadoAte: string | null;
  ultimoAcesso: string | null;
  sessoesAtivas: number;
};

export type BackofficeAccessProfile = {
  codigo: string;
  nome: string;
  permissoes: { codigo: string; descricao: string }[];
};

export type BackofficeAdministratorSession = {
  id: string;
  criadaEm: string;
  ultimoUsoEm: string;
  expiraEm: string;
  ativa: boolean;
};
export type BackofficeWorkshopUser = {
  id: number; empresaId: number; empresa: string; nome: string; email: string; login: string;
  grupo: string | null; situacao: 'ATIVO' | 'INATIVO' | 'BLOQUEADO' | 'CONVITE_PENDENTE';
  sessoesAtivas: number; ultimoAcesso: string | null; cadastradoEm: string | null;
};

export type SupportTicket = {
  id: number; empresaId: number; empresa: string; solicitanteNome: string; solicitanteEmail: string | null;
  assunto: string; categoria: 'ACESSO' | 'COBRANCA' | 'CADASTRO' | 'VEICULO' | 'TECNICO' | 'OUTRO';
  prioridade: 'BAIXA' | 'NORMAL' | 'ALTA' | 'URGENTE';
  status: 'ABERTO' | 'EM_ANDAMENTO' | 'AGUARDANDO_CLIENTE' | 'RESOLVIDO' | 'FECHADO';
  responsavelId: number | null; responsavel: string | null; slaVenceEm: string; criadoEm: string; atualizadoEm: string;
};

export type SupportTicketDetail = {
  chamado: SupportTicket;
  interacoes: { id: number; administradorId: number | null; administrador: string | null; tipo: string;
    statusAnterior: string | null; statusNovo: string | null; conteudo: string; criadoEm: string }[];
};

export type SupportResponsible = { id: number; nome: string };

export type SupportKnowledgeArticle = {
  id: number; titulo: string; categoria: string; conteudo: string; ativo: boolean; versao: number;
  criadoEm: string; atualizadoEm: string;
};

export type BackofficeIntegration = { codigo: string; nome: string; categoria: string; estado: string; evidencias: string; validadoEm: string | null };
export type BackofficeMonitoring = {
  componentes: { codigo: string; nome: string; estado: string; verificacao: string; detalhe: string }[];
  webhooksStripe: { recebidos: number; processando: number; falhas: number; ultimoRecebidoEm: string | null; estado: string; disponivel: boolean };
  filaSuporte: { emAberto: number; slaVencido: number; disponivel: boolean };
};

export type BackofficeReports = {
  empresas: { situacao: string; quantidade: number }[];
  assinaturas: { plano: string; situacao: string; quantidade: number }[];
  receitaMensal: { competencia: string; moeda: string; pagamentos: number; recebido: number }[];
  catalogo: { tipoVeiculo: string; marcas: number; modelos: number; versoes: number; anosModelo: number; imagensAprovadas: number }[];
  telemetriaUtilizacaoDisponivel: boolean;
};

export type BackofficeCommunicationOptions = { planos: { id: number; nome: string }[]; empresas: { id: number; nome: string }[] };
export type BackofficeAnnouncement = {
  id: number; titulo: string; conteudo: string; audiencia: 'TODAS_EMPRESAS' | 'PLANO' | 'EMPRESA';
  planoId: number | null; plano: string | null; empresaId: number | null; empresa: string | null;
  status: 'RASCUNHO' | 'ARQUIVADO'; versao: number; criadoEm: string; atualizadoEm: string;
};
export type BackofficeEmailTemplate = {
  id: number; codigo: string; nome: string; assunto: string; corpoTexto: string; ativo: boolean;
  versao: number; criadoEm: string; atualizadoEm: string;
};

export type CatalogSummary = {
  tiposVeiculo: number;
  marcas: number;
  modelos: number;
  versoes: number;
  referenciasFipe: number;
  imagensAprovadas: number;
  importacoesComFalha: number;
  fontes: CatalogSource[];
};

export type CatalogSource = {
  codigo: string;
  nome: string;
  situacaoLicenca: 'PENDENTE' | 'VALIDADA' | 'RECUSADA';
  ativo: boolean;
  termosUrl: string | null;
  avaliadaEm: string | null;
  avaliador: string | null;
  observacaoLicenca: string | null;
  versaoLicenca: number;
};

export type CatalogType = { id: number; codigoFonte: string; nome: string; ativo: boolean };

export type CatalogLine = {
  id: number;
  nome: string;
  codigoFonte: string;
  situacao: string;
  revisao: string;
  agrupador: string;
  relacionados: number;
};

export type CatalogImport = {
  id: string;
  fornecedor: string;
  tipoVeiculo: string | null;
  competencia: string | null;
  status: 'AGUARDANDO' | 'EXECUTANDO' | 'PAUSADA' | 'CANCELANDO' | 'CANCELADA' | 'CONCLUIDA' | 'FALHA';
  etapa: string;
  descobertos: number;
  processados: number;
  inseridos: number;
  atualizados: number;
  ignorados: number;
  comErro: number;
  iniciadaEm: string;
  concluidaEm: string | null;
  duracaoSegundos: number;
  checkpoint: string | null;
  ultimoErro: string | null;
  criadaPor: string | null;
  arquivoNome: string | null;
  arquivoSha256: string | null;
  arquivoTamanhoBytes: number | null;
  publicarNoCadastro: boolean;
};

export type CatalogImportItem = {
  numeroLinha: number;
  codigoExterno: string | null;
  status: 'INSERIDO' | 'ATUALIZADO' | 'IGNORADO' | 'ERRO';
  mensagem: string | null;
};

export type CatalogImportUpload = {
  id: string;
  arquivoNome: string;
  arquivoSha256: string;
  descobertos: number;
  publicarNoCadastro: boolean;
  status: string;
};
