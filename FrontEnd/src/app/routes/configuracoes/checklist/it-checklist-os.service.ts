import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { LocalStorageService } from '@shared/services/storage.service';
import { environment } from '../../../../environments/environment';
import { Page } from '../categoria/categoria-produto.service';

export interface ItChecklistOsRequest {
  checkListId: number;
  dsItChecklist: string;
  prioridade?: 'ALTA' | 'MEDIA' | 'BAIXA';
  produtoId?: number;
  servicoId?: number;
}

export interface ItChecklistOsResponse {
  id: number;
  checkListId: number;
  dsItChecklist: string;
  prioridade?: 'ALTA' | 'MEDIA' | 'BAIXA';
  produtoId?: number;
  servicoId?: number;
  dataCadastro?: string;
  dataAtualizacao?: string;
}

@Injectable({ providedIn: 'root' })
export class ItChecklistOsService {
  private readonly http = inject(HttpClient);
  private readonly storage = inject(LocalStorageService);
  private readonly base = environment.baseUrl + '/v1/ordens-servico/it-checklist';

  private getTenantId(): string {
    const value = this.storage.has('tenantId') ? this.storage.get('tenantId') : null;
    if (!value || typeof value === 'object' || !/^\d+$/.test(String(value))) throw new Error('Contexto da empresa não encontrado.');
    return String(value);
  }

  private getHeaders(): HttpHeaders {
    return new HttpHeaders({
      'X-Tenant-Id': this.getTenantId(),
      'Accept': 'application/json',
      'Content-Type': 'application/json',
      'X-Skip-Toast': 'true',
    });
  }

  list(params?: { page?: number; size?: number; sort?: string }): Observable<Page<ItChecklistOsResponse>> {
    const httpParams = new HttpParams({
      fromObject: {
        ...(params || {}),
      } as any
    });
    return this.http.get<Page<ItChecklistOsResponse>>(this.base, { params: httpParams, headers: this.getHeaders() });
  }

  get(id: number): Observable<ItChecklistOsResponse> {
    return this.http.get<ItChecklistOsResponse>(`${this.base}/${id}`, { headers: this.getHeaders() });
  }

  listPorChecklist(checklistId: number): Observable<ItChecklistOsResponse[]> {
    return this.http.get<ItChecklistOsResponse[]>(`${this.base}/checklist/${checklistId}`, { headers: this.getHeaders() });
  }

  create(dto: ItChecklistOsRequest): Observable<ItChecklistOsResponse> {
    return this.http.post<ItChecklistOsResponse>(this.base, dto, { headers: this.getHeaders() });
  }

  update(id: number, dto: ItChecklistOsRequest): Observable<ItChecklistOsResponse> {
    return this.http.put<ItChecklistOsResponse>(`${this.base}/${id}`, dto, { headers: this.getHeaders() });
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/${id}`, { headers: this.getHeaders() });
  }
}
