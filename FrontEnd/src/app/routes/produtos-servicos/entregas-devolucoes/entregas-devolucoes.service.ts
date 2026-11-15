import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';

@Injectable({ providedIn: 'root' })
export class EntregasDevolucoesService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.baseUrl}/v1/entregas-materiais`;
  opcoes(): Observable<any> { return this.http.get<any>(`${this.base}/opcoes`); }
  listar(busca = ''): Observable<any[]> { return this.http.get<any[]>(this.base, { params: new HttpParams().set('busca', busca) }); }
  empresa(): Observable<{id:number;nome:string}> { return this.http.get<{id:number;nome:string}>(`${this.base}/empresa`); }
  ordens(busca = ''): Observable<any[]> { return this.http.get<any[]>(`${this.base}/ordens`, { params: new HttpParams().set('busca', busca) }); }
  catalogo(tipo: string, busca = '', ordemId?: number): Observable<any[]> {
    let params = new HttpParams().set('tipo', tipo).set('busca', busca);
    if (ordemId) params = params.set('ordemId', ordemId);
    return this.http.get<any[]>(`${this.base}/catalogo`, { params });
  }
  pendentes(busca = ''): Observable<any[]> { return this.http.get<any[]>(`${this.base}/devolucoes-pendentes`, { params: new HttpParams().set('busca', busca) }); }
  obter(id: number): Observable<any> { return this.http.get<any>(`${this.base}/${id}`); }
  criar(body: any): Observable<any> { return this.http.post<any>(this.base, body); }
  relatorio(id: number): Observable<Blob> { return this.http.get(`${this.base}/${id}/relatorio`, { responseType: 'blob' }); }
}
