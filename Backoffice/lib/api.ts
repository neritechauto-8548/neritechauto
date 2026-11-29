export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = 'ApiError';
  }
}

const baseUrl = process.env.NEXT_PUBLIC_BACKOFFICE_API_URL || 'http://localhost:8080';

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${baseUrl}${path}`, {
      ...init,
      credentials: 'include',
      headers: { Accept: 'application/json', ...(init.body ? { 'Content-Type': 'application/json' } : {}), ...init.headers },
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
  return response.json() as Promise<T>;
}

export type BackofficeIdentity = {
  id: number;
  nome: string;
  email: string;
  perfis: string[];
  permissoes: string[];
};

export type DashboardMetrics = {
  totalOficinas: number;
  oficinasHabilitadas: number;
  novosCadastrosHoje: number;
  novosCadastrosNoMes: number;
  metricasComerciaisDisponiveis: boolean;
};

export type EmpresaResumo = {
  id: number;
  nomeFantasia: string | null;
  razaoSocial: string | null;
  documento: string | null;
  email: string | null;
  telefone: string | null;
  habilitada: boolean;
  cadastradaEm: string | null;
};

export type PageResponse<T> = {
  itens: T[];
  pagina: number;
  tamanho: number;
  totalItens: number;
  totalPaginas: number;
};

export type CatalogSummary = {
  tiposVeiculo: number;
  marcas: number;
  modelos: number;
  versoes: number;
  referenciasFipe: number;
  imagensAprovadas: number;
  importacoesComFalha: number;
  fontes: { codigo: string; nome: string; situacaoLicenca: 'PENDENTE' | 'VALIDADA' | 'RECUSADA'; ativo: boolean }[];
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
