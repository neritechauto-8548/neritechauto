import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';

export interface CondicaoParcela { id?: number; intervaloDias: number; percentual: number; ordem?: number; }
export interface CondicaoPagamento {
  id: number; empresaId: number; nome: string; descricao?: string; tipo?: string; numeroParcelas: number; intervaloDias: number;
  valorEntradaPercentual: number; descontoAVistaPercentual: number; jurosParcelamentoPercentual: number;
  vencimentoPrimeiraParcelaDias: number; formasPagamentoAceitas?: string; padrao: boolean; ativo: boolean; observacoes?: string;
  parcelas: CondicaoParcela[];
}
export type CondicaoPagamentoRequest = Omit<CondicaoPagamento, 'id' | 'empresaId' | 'createdAt' | 'updatedAt'>;
export interface CondicaoPage { content: CondicaoPagamento[]; totalElements: number; totalPages: number; }

@Injectable({ providedIn: 'root' })
export class CondicaoPagamentoService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.baseUrl}/v1/financeiro/condicoes-pagamento`;
  listar(): Observable<CondicaoPage> { return this.http.get<CondicaoPage>(this.base, { params: new HttpParams().set('page', '0').set('size', '500').set('sort', 'nome,asc') }); }
  criar(body: CondicaoPagamentoRequest): Observable<CondicaoPagamento> { return this.http.post<CondicaoPagamento>(this.base, body); }
  atualizar(id: number, body: CondicaoPagamentoRequest): Observable<CondicaoPagamento> { return this.http.put<CondicaoPagamento>(`${this.base}/${id}`, body); }
  excluir(id: number): Observable<void> { return this.http.delete<void>(`${this.base}/${id}`); }
}
