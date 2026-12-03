import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '@env/environment';
import { LocalStorageService } from '@shared/services/storage.service';

export interface ProdutoAjusteEstoque {
  id: number;
  nome: string;
  codigoInterno?: string | null;
  tipoProduto: 'PECA' | 'INSUMO';
  quantidadeAtual: number;
}

export interface AjusteEstoque {
  id: number;
  produtoId: number;
  produtoNome: string;
  tipoMovimentacao: string;
  subtipoMovimentacao?: string | null;
  quantidade: number;
  quantidadeAnterior: number;
  quantidadeAtual: number;
  motivo: string;
  observacoes?: string | null;
  usuarioResponsavel: number;
  dataMovimentacao: string;
}

export interface Pagina<T> {
  content: T[];
  number: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

@Injectable({ providedIn: 'root' })
export class CorrecoesEstoqueService {
  private readonly http = inject(HttpClient);
  private readonly storage = inject(LocalStorageService);
  private readonly base = `${environment.baseUrl}/v1/movimentacoes-estoque/ajustes`;

  private empresaId(): number {
    const raw = this.storage.has('tenantId') ? this.storage.get('tenantId') : null;
    const value = typeof raw === 'object' && raw !== null
      ? (raw as Record<string, unknown>)['id'] ?? (raw as Record<string, unknown>)['empresaId']
      : raw;
    const id = Number(value);
    if (!Number.isSafeInteger(id) || id <= 0) throw new Error('Empresa da sessão não encontrada.');
    return id;
  }

  private headers(): HttpHeaders {
    return new HttpHeaders({ 'X-Tenant-Id': String(this.empresaId()), Accept: 'application/json' });
  }

  buscarProdutos(tipoProduto: 'PECA' | 'INSUMO', busca: string, page: number): Observable<unknown> {
    const params = new HttpParams()
      .set('empresaId', String(this.empresaId()))
      .set('tipoProduto', tipoProduto)
      .set('page', String(page))
      .set('size', '20')
      .set('sort', 'nome,asc');
    const filtrados = busca.trim();
    return this.http.get(`${this.base}/produtos`, {
      headers: this.headers(), params: filtrados ? params.set('busca', filtrados) : params,
    });
  }

  buscarHistorico(page: number): Observable<unknown> {
    const params = new HttpParams().set('page', String(page)).set('size', '10')
      .append('sort', 'dataMovimentacao,desc').append('sort', 'id,desc');
    return this.http.get(`${this.base}/empresa/${this.empresaId()}`, { headers: this.headers(), params });
  }

  registrar(payload: { produtoId: number; quantidadeAtual: number; motivo: string; observacoes?: string }): Observable<unknown> {
    return this.http.post(this.base, { empresaId: this.empresaId(), ...payload }, { headers: this.headers() });
  }
}
