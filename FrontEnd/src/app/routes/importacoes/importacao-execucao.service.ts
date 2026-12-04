import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

export type TipoExecucaoImportacao = 'SERVICOS' | 'FORNECEDORES' | 'PLANO_CONTAS';
export interface ExecucaoImportacao {
  id: number;
  tipo: TipoExecucaoImportacao;
  nomeArquivo: string;
  status: 'EM_ANDAMENTO' | 'CONCLUIDA' | 'REJEITADA';
  quantidadeSolicitada: number;
  quantidadeImportada: number;
  mensagem: string | null;
  inicio: string;
  fim: string | null;
}
export interface HistoricoImportacao {
  registros: ExecucaoImportacao[];
  total: number;
}

@Injectable({ providedIn: 'root' })
export class ImportacaoExecucaoService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.baseUrl}/v1/importacoes/execucoes`;

  listar(filtros: { tipo?: TipoExecucaoImportacao | ''; desde?: string; ate?: string } = {}): Observable<HistoricoImportacao> {
    let params = new HttpParams();
    for (const [chave, valor] of Object.entries(filtros)) {
      if (valor) params = params.set(chave, valor);
    }
    return this.http.get<HistoricoImportacao>(this.base, { params });
  }

  obter(id: number): Observable<ExecucaoImportacao> {
    return this.http.get<ExecucaoImportacao>(`${this.base}/${id}`);
  }
}
