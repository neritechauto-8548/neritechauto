import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';

export interface Informativo {
  id: number;
  data: string;
  criadorId: number;
  criadorNome: string;
  responsavelId: number;
  responsavelNome: string;
  mensagem: string;
  destinatarios: { usuarioId: number; usuarioNome: string; grupoId: number | null; grupoNome: string | null }[];
}
export interface InformativoOpcoes {
  usuarios: { id: number; nome: string; grupoId: number; grupoNome: string }[];
  grupos: { id: number; nome: string }[];
}
export interface InformativoRequest {
  data: string;
  responsavelId: number;
  mensagem: string;
  grupoIds: number[];
  usuarioIds: number[];
}

@Injectable({ providedIn: 'root' })
export class InformativosService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.baseUrl}/v1/informativos`;

  listar(filtros: { mensagem?: string; criadorId?: number; data?: string }): Observable<Informativo[]> {
    let params = new HttpParams();
    if (filtros.mensagem?.trim()) params = params.set('mensagem', filtros.mensagem.trim());
    if (filtros.criadorId) params = params.set('criadorId', filtros.criadorId);
    if (filtros.data) params = params.set('data', filtros.data);
    return this.http.get<Informativo[]>(this.base, { params });
  }
  opcoes(): Observable<InformativoOpcoes> { return this.http.get<InformativoOpcoes>(`${this.base}/opcoes`); }
  criar(request: InformativoRequest): Observable<Informativo> { return this.http.post<Informativo>(this.base, request); }
  excluir(id: number): Observable<void> { return this.http.delete<void>(`${this.base}/${id}`); }
}
