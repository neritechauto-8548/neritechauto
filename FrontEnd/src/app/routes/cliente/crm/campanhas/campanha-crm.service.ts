import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '@env/environment';
import { PublicoCrmTemplate } from '../templates-email/template-email-crm.service';

export type StatusCampanhaCrm = 'RASCUNHO' | 'AGENDADA' | 'EM_ANDAMENTO' | 'PAUSADA' | 'CONCLUIDA' | 'CANCELADA';

export interface CampanhaCrm {
  id: number;
  templateEmailId: number;
  assunto: string;
  publico: PublicoCrmTemplate;
  canalEnvio: 'EMAIL';
  status: StatusCampanhaCrm;
  destinatarios: number;
  criadaEm?: string;
  criadaPor: string;
  conteudoEmail: string;
}

export interface CampanhaCrmRequest {
  publico: PublicoCrmTemplate;
  templateEmailId: number;
}

export interface PaginaCampanhas {
  content: CampanhaCrm[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
}

@Injectable({ providedIn: 'root' })
export class CampanhaCrmService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.baseUrl}/v1/comunicacao/campanhas/crm`;

  listar(page = 0, size = 20, publico?: PublicoCrmTemplate, templateEmailId?: number): Observable<PaginaCampanhas> {
    let params = new HttpParams().set('page', page).set('size', size).set('sort', 'dataCadastro,desc');
    if (publico) params = params.set('publico', publico);
    if (templateEmailId) params = params.set('templateEmailId', templateEmailId);
    return this.http.get<PaginaCampanhas>(this.url, { params });
  }

  buscar(id: number): Observable<CampanhaCrm> { return this.http.get<CampanhaCrm>(`${this.url}/${id}`); }
  contarDestinatarios(publico: PublicoCrmTemplate): Observable<number> {
    return this.http.get<number>(`${this.url}/destinatarios`, { params: { publico } });
  }
  criar(request: CampanhaCrmRequest): Observable<CampanhaCrm> { return this.http.post<CampanhaCrm>(this.url, request); }
  atualizar(id: number, request: CampanhaCrmRequest): Observable<CampanhaCrm> {
    return this.http.put<CampanhaCrm>(`${this.url}/${id}`, request);
  }
  publicar(id: number): Observable<CampanhaCrm> { return this.http.post<CampanhaCrm>(`${this.url}/${id}/publicar`, {}); }
  excluir(id: number): Observable<void> { return this.http.delete<void>(`${this.url}/${id}`); }
}
