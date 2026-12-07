import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface Diagnostico {
  id: number;
  ordemServicoId?: number | null;
  veiculoId: number;
  clienteId: number;
  dataEntrada: string;
  dataDiagnostico?: string;
  dataCadastro?: string;
  relatoCliente?: string;
  problemaIdentificado?: string;
  causaProvavel?: string;
  solucaoRecomendada?: string;
  urgencia?: string;
  aprovadoCliente?: boolean;
  portalPublicado?: boolean;
  portalPublicadoEm?: string | null;
  pecasNecessarias?: string;
  observacoes?: string;
}

export interface Pagina<T> { content: T[]; totalElements: number; totalPages: number; number: number; size: number; }
export interface DiagnosticoRequest {
  ordemServicoId?: number | null;
  veiculoId: number;
  dataEntrada: string;
  relatoCliente?: string;
  sistemaVeiculo?: string;
  componenteEspecifico?: string;
  problemaIdentificado?: string;
  causaProvavel?: string;
  solucaoRecomendada?: string;
  urgencia?: string;
  impactoSeguranca?: boolean;
  impactoDirigibilidade?: boolean;
  custoEstimado?: number;
  tempoEstimadoReparo?: number;
  ferramentasNecessarias?: string;
  pecasNecessarias?: string;
  evidenciasEncontradas?: string;
  testesRealizados?: string;
  codigoErro?: string;
  mecanicoDiagnosticoId?: number;
  fotosDiagnostico?: string;
  videosDiagnostico?: string;
  aprovadoCliente?: boolean;
  observacoes?: string;
}

@Injectable({ providedIn: 'root' })
export class DiagnosticoApi {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.baseUrl}/v1/diagnosticos`;

  listar(page = 0, size = 100): Observable<Pagina<Diagnostico>> {
    const params = new HttpParams().set('page', page).set('size', size).set('sort', 'dataDiagnostico,desc');
    return this.http.get<Pagina<Diagnostico>>(this.base, { params });
  }
  obter(id: number): Observable<Diagnostico> { return this.http.get<Diagnostico>(`${this.base}/${id}`); }
  criar(request: DiagnosticoRequest): Observable<Diagnostico> { return this.http.post<Diagnostico>(this.base, request); }
  atualizar(id: number, request: DiagnosticoRequest): Observable<Diagnostico> { return this.http.put<Diagnostico>(`${this.base}/${id}`, request); }
  atualizarPublicacaoPortal(id: number, publicado: boolean): Observable<Diagnostico> {
    return this.http.put<Diagnostico>(`${this.base}/${id}/portal-publicacao`, { publicado });
  }
  excluir(id: number): Observable<void> { return this.http.delete<void>(`${this.base}/${id}`); }
  relatorioPdf(id: number): Observable<Blob> {
    return this.http.get(`${environment.baseUrl}/v1/relatorios/diagnostico/${id}`, { responseType: 'blob' });
  }
}
