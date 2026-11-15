export interface UsuarioRequest {
  nomeCompleto: string;
  login?: string;
  email: string;
  senha?: string;
  ativo: boolean;
  bloqueado: boolean;
  grupoId?: number | null;
  funcoesIds?: number[];
  cargo?: string;
  departamento?: string;
  telefone?: string;
  preferencias?: Record<string, any>;
  versao?: number;
  funcionarioId?: number;
}

export interface UsuarioResponse {
  id: number;
  empresaId: number;
  nomeCompleto: string;
  login?: string;
  email: string;
  ativo: boolean;
  bloqueado: boolean;
  ultimoAcesso?: string;
  conviteTokenExpira?: string;
  versao?: number;
  funcoes: string[];
  funcoesIds: number[];
  grupoId?: number | null;
  grupoNome?: string | null;
  cargo?: string;
  departamento?: string;
  telefone?: string;
  avatarUrl?: string;
  preferencias?: Record<string, any>;
  funcionarioId?: number;
}

export interface Permissao {
    id: number;
    nome: string;
    descricao: string;
}
