import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';

export interface EstadoIntegracaoEmpresa {
  integracao: string;
  configurada: boolean;
  versao: number;
  atualizadaEm: string;
  areaFunilariaId: number | null; areaVidracariaId: number | null; areaTapecariaId: number | null;
  areaEletricaId: number | null; areaMecanicaId: number | null;
}
export interface EmpresaAtual { nome: string; cnpj: string; }

@Injectable({ providedIn: 'root' })
export class IntegracoesService {
  private readonly http = inject(HttpClient);
  private readonly endereco = `${environment.baseUrl}/v1/configuracoes-integracoes`;

  listar(): Observable<EstadoIntegracaoEmpresa[]> {
    return this.http.get<EstadoIntegracaoEmpresa[]>(this.endereco);
  }

  salvar(integracao: string, token: string, areas: { funilaria: number | null; vidracaria: number | null; tapecaria: number | null; eletrica: number | null; mecanica: number | null }): Observable<{ integracao: string; configurada: boolean; estado: string }> {
    return this.http.put<{ integracao: string; configurada: boolean; estado: string }>(
      `${this.endereco}/${integracao}`, { token, areaFunilariaId: areas.funilaria, areaVidracariaId: areas.vidracaria,
        areaTapecariaId: areas.tapecaria, areaEletricaId: areas.eletrica, areaMecanicaId: areas.mecanica });
  }

  listarAreas(): Observable<Array<{ id: number; descricao: string }>> {
    return this.http.get<Array<{ id: number; descricao: string }>>(`${environment.baseUrl}/v1/recursos/areas`, {
      params: { ativo: 'true' }
    });
  }

  empresaAtual(): Observable<EmpresaAtual> {
    return this.http.get<EmpresaAtual>(`${this.endereco}/empresa`);
  }
}
