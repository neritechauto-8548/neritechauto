import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';

export interface RegraParcela { id: number; numeroParcelas: number; percentual: number; }
export interface TipoDocumento {
  id: number; empresaId: number; sigla: string; descricao: string; geraFinanceiro: boolean; credenciamento?: string | null;
  condicaoPagamentoFiscalId?: number | null; condicaoPagamentoFiscalNome?: string | null; documentoFiscal: boolean;
  liquidarAVista: boolean; aplicarTaxaFixa: boolean; incluirContaBancaria: boolean; incluirPlanoContas: boolean;
  bloquearExclusaoCompra: boolean; ativo: boolean; parcelas: RegraParcela[];
}
export type TipoDocumentoRequest = Omit<TipoDocumento, 'id' | 'empresaId' | 'condicaoPagamentoFiscalNome' | 'parcelas'>;
export interface CondicaoFiscal { id: number; nome: string; ativo: boolean; }

@Injectable({ providedIn: 'root' })
export class TipoDocumentoService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.baseUrl}/v1/financeiro/tipos-documentos`;
  listar(): Observable<TipoDocumento[]> { return this.http.get<TipoDocumento[]>(this.base); }
  buscar(id: number): Observable<TipoDocumento> { return this.http.get<TipoDocumento>(`${this.base}/${id}`); }
  criar(request: TipoDocumentoRequest): Observable<TipoDocumento> { return this.http.post<TipoDocumento>(this.base, request); }
  atualizar(id: number, request: TipoDocumentoRequest): Observable<TipoDocumento> { return this.http.put<TipoDocumento>(`${this.base}/${id}`, request); }
  excluir(id: number): Observable<void> { return this.http.delete<void>(`${this.base}/${id}`); }
  listarCondicoes(): Observable<CondicaoFiscal[]> { return this.http.get<CondicaoFiscal[]>(`${this.base}/condicoes-pagamento-fiscal`); }
  criarParcela(id: number, numeroParcelas: number, percentual: number): Observable<RegraParcela> { return this.http.post<RegraParcela>(`${this.base}/${id}/parcelas`, { numeroParcelas, percentual }); }
  excluirParcela(id: number, parcelaId: number): Observable<void> { return this.http.delete<void>(`${this.base}/${id}/parcelas/${parcelaId}`); }
}
