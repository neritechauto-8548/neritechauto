import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '@env/environment';
export interface FabricantePeca { id:number; descricao:string; ativo:boolean; bloqueado:boolean; versao:number; }
@Injectable({providedIn:'root'}) export class FabricantesPecasService {
  private readonly http=inject(HttpClient); private readonly url=`${environment.baseUrl}/v1/fabricantes-pecas`;
  listar(busca:string,ativo:boolean){return this.http.get<FabricantePeca[]>(this.url,{params:{busca,ativo}});}
  status(fabricante:FabricantePeca,ativo:boolean,bloqueado:boolean){return this.http.put<FabricantePeca>(`${this.url}/${fabricante.id}/status`,{ativo,bloqueado,versao:fabricante.versao});}
}
