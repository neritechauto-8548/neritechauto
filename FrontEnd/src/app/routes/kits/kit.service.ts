import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { LocalStorageService } from '@shared/services/storage.service';
import { environment } from '../../../environments/environment';

export interface ItemKit { tipoItem: 'PECA'|'SERVICO'; itemId: number; quantidade: number; acrescimoPercentual: number; }
export interface Kit { id: number; descricao: string; acrescimoPercentual: number; ativo: boolean; itens: {id:number;tipoItem:'PECA'|'SERVICO';itemId:number;quantidade:number;acrescimoPercentual:number}[]; }
export interface PaginaKits { content: Kit[]; totalElements: number; totalPages: number; }

@Injectable({ providedIn: 'root' })
export class KitService {
  private readonly http = inject(HttpClient);
  private readonly armazenamento = inject(LocalStorageService);
  private readonly base = `${environment.baseUrl}/v1/kits`;
  private empresa(): string {
    const id = this.armazenamento.has('tenantId') ? this.armazenamento.get('tenantId') : null;
    if (!id || typeof id === 'object' || !/^\d+$/.test(String(id))) throw new Error('Empresa ativa não encontrada.');
    return String(id);
  }
  private cabecalhos(): HttpHeaders { return new HttpHeaders({ 'X-Tenant-Id': this.empresa(), Accept: 'application/json' }); }
  private parametros(busca = '', page = 0, size = 10): HttpParams { let p = new HttpParams().set('empresaId', this.empresa()).set('page', String(page)).set('size', String(size)); if (busca.trim()) p = p.set('busca', busca.trim()); return p; }
  listar(busca = '', page = 0, size = 10): Observable<PaginaKits> { return this.http.get<PaginaKits>(this.base, { headers: this.cabecalhos(), params: this.parametros(busca, page, size) }); }
  buscar(id: number): Observable<Kit> { return this.http.get<Kit>(`${this.base}/${id}`, { headers: this.cabecalhos() }); }
  criar(entrada: { descricao: string; acrescimoPercentual: number; itens: ItemKit[] }): Observable<Kit> { return this.http.post<Kit>(this.base, entrada, { headers: this.cabecalhos() }); }
  atualizar(id: number, entrada: { descricao: string; acrescimoPercentual: number; itens: ItemKit[] }): Observable<Kit> { return this.http.put<Kit>(`${this.base}/${id}`, entrada, { headers: this.cabecalhos() }); }
  excluir(id: number): Observable<void> { return this.http.delete<void>(`${this.base}/${id}`, { headers: this.cabecalhos() }); }
}
