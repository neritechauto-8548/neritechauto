import { inject, Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '@env/environment';

export type PublicoCrmTemplate = 'ANIVERSARIANTES' | 'OS_SEM_MOVIMENTO' | 'VENDAS_SEM_MOVIMENTO' | 'PROXIMAS_REVISOES' | 'SERVICOS_FUTUROS' | 'PESQUISA_SATISFACAO';
export interface TemplateEmailCrm {
  id: number;
  publico: PublicoCrmTemplate;
  assunto: string;
  conteudo: string;
  ativo: boolean;
  dataCadastro?: string;
  dataAtualizacao?: string;
}
export interface Pagina<T> { content: T[]; totalElements: number; totalPages: number; number: number; size: number; }
export type TemplateEmailCrmRequest = Pick<TemplateEmailCrm, 'publico' | 'assunto' | 'conteudo'>;

@Injectable({ providedIn: 'root' })
export class TemplateEmailCrmService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.baseUrl}/v1/comunicacao/templates/crm`;

  listar(page = 0, size = 50): Observable<Pagina<TemplateEmailCrm>> {
    const params = new HttpParams().set('page', page).set('size', size).set('sort', 'assunto,asc');
    return this.http.get<Pagina<TemplateEmailCrm>>(this.url, { params });
  }
  buscar(id: number): Observable<TemplateEmailCrm> { return this.http.get<TemplateEmailCrm>(`${this.url}/${id}`); }
  criar(request: TemplateEmailCrmRequest): Observable<TemplateEmailCrm> { return this.http.post<TemplateEmailCrm>(this.url, request); }
  atualizar(id: number, request: TemplateEmailCrmRequest): Observable<TemplateEmailCrm> { return this.http.put<TemplateEmailCrm>(`${this.url}/${id}`, request); }
  excluir(id: number): Observable<void> { return this.http.delete<void>(`${this.url}/${id}`); }
}
