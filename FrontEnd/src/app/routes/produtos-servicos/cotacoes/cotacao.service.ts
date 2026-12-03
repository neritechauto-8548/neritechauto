import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { environment } from '@env/environment';
import { LocalStorageService } from '@shared/services/storage.service';
import { empresaIdAtual } from '@shared/utils/empresa-context';
import { Observable } from 'rxjs';

export type ItemCotacao = { id?: number; produtoId?: number; ordemServicoId?: number; numeroOs?: string; tipo: 'PECA'|'INSUMO'|'SERVICO'; descricao: string; codigoInterno?: string; fabricante?: string; marcaModelo?: string; quantidade: number; fornecedores?: {id:number;nome:string}[] };
export type Cotacao = { id:number; codigo:string; empresaId:number; empresa:string; funcionarioId:number; funcionario:string; dataCriacao:string; situacao:string; totalItens:number; vincularMarcaModelo?:boolean; itens?:ItemCotacao[] };
export type FuncionarioCotacao = {id:number;nome:string};
export type OpcaoOrdemServicoCotacao = {id:number;produtoId:number|null;ordemServicoId:number;numeroOs:string;nome:string;codigoInterno:string|null;codigoBarras:string;codigoFabricante:string|null;fabricante:string|null;marcaModelo:string|null};
type DadosCotacao = Omit<Cotacao,'id'|'codigo'|'funcionario'|'empresa'|'situacao'|'totalItens'>;

@Injectable({providedIn:'root'})
export class CotacaoService {
  private readonly http=inject(HttpClient); private readonly armazenamento=inject(LocalStorageService); private readonly base=`${environment.baseUrl}/v1/cotacoes`;
  empresaId():number { return empresaIdAtual(this.armazenamento) ?? 0; }
  private parametros(extra:Record<string,string|number>={}):HttpParams {let p=new HttpParams().set('empresaId',this.empresaId());for(const [k,v] of Object.entries(extra))p=p.set(k,String(v));return p;}
  listar(search=''):Observable<Cotacao[]>{return this.http.get<Cotacao[]>(this.base,{params:this.parametros(search?{search}:{})});}
  obter(id:number):Observable<Cotacao>{return this.http.get<Cotacao>(`${this.base}/${id}`,{params:this.parametros()});}
  funcionarios():Observable<FuncionarioCotacao[]>{return this.http.get<FuncionarioCotacao[]>(`${this.base}/opcoes/funcionarios`,{params:this.parametros()});}
  empresa():Observable<{id:number;nome:string}>{return this.http.get<{id:number;nome:string}>(`${this.base}/opcoes/empresa`,{params:this.parametros()});}
  fornecedores(search=''):Observable<{id:number;nome:string}[]>{return this.http.get<{id:number;nome:string}[]>(`${this.base}/opcoes/fornecedores`,{params:this.parametros(search?{search}:{})});}
  opcoesOrdemServico(search=''):Observable<OpcaoOrdemServicoCotacao[]>{return this.http.get<OpcaoOrdemServicoCotacao[]>(`${this.base}/opcoes-os`,{params:this.parametros(search?{search}:{})});}
  criar(dados:DadosCotacao):Observable<Cotacao>{return this.http.post<Cotacao>(this.base,this.payload(dados));}
  atualizar(id:number,dados:DadosCotacao):Observable<Cotacao>{return this.http.put<Cotacao>(`${this.base}/${id}`,this.payload(dados));}
  remover(id:number):Observable<void>{return this.http.delete<void>(`${this.base}/${id}`,{params:this.parametros()});}
  vincular(id:number,itemId:number,fornecedorIds:number[]):Observable<Cotacao>{return this.http.post<Cotacao>(`${this.base}/${id}/itens/${itemId}/fornecedores`,{fornecedorIds},{params:this.parametros()});}
  desvincular(id:number,itemId:number,fornecedorId:number):Observable<void>{return this.http.delete<void>(`${this.base}/${id}/itens/${itemId}/fornecedores/${fornecedorId}`,{params:this.parametros()});}
  private payload(dados:DadosCotacao) {
    return {
      empresaId: this.empresaId(),
      funcionarioId: Number(dados.funcionarioId),
      dataCriacao: dados.dataCriacao,
      vincularMarcaModelo: Boolean(dados.vincularMarcaModelo),
      itens: (dados.itens || []).map(item => ({
        ...(item.id ? { id: Number(item.id) } : {}),
        ...(item.produtoId ? { produtoId: Number(item.produtoId) } : {}),
        ...(item.ordemServicoId ? { ordemServicoId: Number(item.ordemServicoId) } : {}),
        ...(item.numeroOs ? { numeroOs: item.numeroOs } : {}),
        tipo: item.tipo,
        descricao: item.descricao.trim(),
        ...(item.codigoInterno ? { codigoInterno: item.codigoInterno } : {}),
        ...(item.fabricante ? { fabricante: item.fabricante } : {}),
        ...(item.marcaModelo ? { marcaModelo: item.marcaModelo } : {}),
        quantidade: Number(item.quantidade),
      })),
    };
  }
}
