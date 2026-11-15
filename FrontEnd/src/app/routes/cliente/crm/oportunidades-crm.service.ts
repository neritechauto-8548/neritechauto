import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '@env/environment';

export type PublicoOportunidade = 'ANIVERSARIANTES' | 'VENDAS_SEM_MOVIMENTO' | 'OS_SEM_MOVIMENTO' | 'PROXIMAS_REVISOES' | 'SERVICOS_FUTUROS';

export interface OportunidadeCrm {
  id: PublicoOportunidade;
  nome: string;
  unidade: 'Clientes' | 'Veículos';
  acao: string;
  quantidade: number;
}

export interface OportunidadeCrmLinha {
  clienteId: number;
  nome: string;
  email: string;
  veiculo: string | null;
  detalhe: string;
}

@Injectable({ providedIn: 'root' })
export class OportunidadesCrmService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.baseUrl}/v1/comunicacao/oportunidades/crm`;

  resumo(): Observable<OportunidadeCrm[]> { return this.http.get<OportunidadeCrm[]>(this.url); }
  listar(publico: PublicoOportunidade): Observable<OportunidadeCrmLinha[]> {
    return this.http.get<OportunidadeCrmLinha[]>(`${this.url}/${publico}`);
  }
}
