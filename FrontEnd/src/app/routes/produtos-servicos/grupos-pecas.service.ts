import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '@env/environment';

export interface SubgrupoPeca { id?: number; descricao: string; }
export interface GrupoPeca { id: number; descricao: string; areaId: number; area: string; ativo: boolean; subgrupos: SubgrupoPeca[]; versao: number; }
export interface AreaPeca { id: number; descricao: string; }
export interface EntradaGrupoPeca { descricao: string; areaId: number | null; ativo: boolean; versao?: number; subgrupos: SubgrupoPeca[]; }

@Injectable({ providedIn: 'root' })
export class GruposPecasService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.baseUrl}/v1/grupos-pecas`;
  listar(busca: string, ativo: boolean) { return this.http.get<GrupoPeca[]>(this.url, { params: { busca, ativo } }); }
  areas() { return this.http.get<AreaPeca[]>(`${this.url}/areas`); }
  criar(entrada: EntradaGrupoPeca) { return this.http.post<GrupoPeca>(this.url, entrada); }
  atualizar(id: number, entrada: EntradaGrupoPeca) { return this.http.put<GrupoPeca>(`${this.url}/${id}`, entrada); }
  excluir(id: number) { return this.http.delete<void>(`${this.url}/${id}`); }
}
