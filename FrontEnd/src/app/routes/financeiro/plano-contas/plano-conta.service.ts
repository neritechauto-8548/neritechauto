import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { Page } from '../../configuracoes/categoria/categoria-produto.service';

export type NaturezaPlanoConta = 'ATIVO' | 'PASSIVO' | 'RECEITA' | 'DESPESA' | 'PATRIMONIO_LIQUIDO';
export type HierarquiaPlanoConta = 'SINTETICA' | 'ANALITICA';
export type TipoDespesaPlanoConta = 'SEM_CLASSIFICACAO' | 'FIXA' | 'VARIAVEL';

export interface PlanoConta {
  id: number;
  empresaId: number;
  codigo: string;
  nome: string;
  contaPaiId?: number | null;
  contaPaiNome?: string | null;
  nivel: number;
  tipoConta?: NaturezaPlanoConta | null;
  naturezaSaldo?: string | null;
  hierarquia: HierarquiaPlanoConta;
  tipo: string;
  tipoDespesa?: TipoDespesaPlanoConta | null;
  aceitaLancamento?: boolean;
  ativo: boolean;
}

export type PlanoContaRequest = Omit<PlanoConta, 'id' | 'empresaId' | 'contaPaiNome' | 'hierarquia'>;
export interface LinhaImportacaoPlanoConta { codigo: string; descricao: string; receitaDespesa: 'R' | 'D'; }

@Injectable({ providedIn: 'root' })
export class PlanoContaService {
  private readonly http = inject(HttpClient);
  private readonly base = environment.baseUrl + '/v1/financeiro/plano-contas';

  listar(params: { page?: number; size?: number; sort?: string } = {}): Observable<Page<PlanoConta>> {
    let httpParams = new HttpParams();
    Object.entries(params).forEach(([key, value]) => { if (value !== undefined) httpParams = httpParams.set(key, String(value)); });
    return this.http.get<Page<PlanoConta>>(this.base, { params: httpParams });
  }

  criar(request: PlanoContaRequest): Observable<PlanoConta> { return this.http.post<PlanoConta>(this.base, request); }
  importar(linhas: LinhaImportacaoPlanoConta[], nomeArquivo?: string): Observable<{ importados: number; execucaoId: number }> {
    const headers = nomeArquivo ? new HttpHeaders({ 'X-Importacao-Arquivo': nomeArquivo }) : undefined;
    return this.http.post<{ importados: number; execucaoId: number }>(`${this.base}/importar`, linhas, { headers });
  }
  atualizar(id: number, request: PlanoContaRequest): Observable<PlanoConta> { return this.http.put<PlanoConta>(`${this.base}/${id}`, request); }
  excluir(id: number): Observable<void> { return this.http.delete<void>(`${this.base}/${id}`); }
}
