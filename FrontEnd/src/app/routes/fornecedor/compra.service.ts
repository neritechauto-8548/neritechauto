import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { environment } from '@env/environment';
import { LocalStorageService } from '@shared/services/storage.service';
import { Observable, map } from 'rxjs';

export interface LancamentoCompra {
  id: number; codigo: string; situacao: 'ABERTA'|'AUTORIZADA'|'CANCELADA';
  numeroDocumento: string|null; serieDocumento: string|null; chaveNfe: string|null;
  dataEmissao: string|null; dataLancamento: string|null; dataSaida: string|null;
  valorTotal: number; fornecedor: string; empresa: string; agrupamento: string;
  xmlNomeArquivo: string|null;
}
export type NovoLancamentoCompra = {
  fornecedorId:number|null; numeroDocumento:string; serieDocumento:string; modeloDocumento:string;
  chaveNfe:string; dataEmissao:string; dataLancamento:string; dataSaida:string; valorTotal:number;
  dadosAdicionais:string; destinoOperacao:string; tipoDocumento:string; tipoFrete:string; notaFiscalFrete:boolean;
  freteDespesasBaseIcmsSt:boolean; freteDespesasBaseIpi:boolean; deduzirIcmsDesonerado:boolean;
  despesasIndividualizadas:boolean; valorFrete:number; valorDespesas:number; valorDesconto:number;
  tipoEnteGovernamental:string; tipoOperacaoGovernamental:string;
};
export type FiltrosLancamentoCompra = { codigo?:string; numeroDocumento?:string; dataLancamento?:string; fornecedor?:string; numeroOs?:string; valorTotal?:number|null; situacao?:string; agrupamento?:string };
export type DadosReformaTributariaCompra = {
  cstIbsCbs:string; classificacaoTributaria:string; codigoCreditoPresumido:string;
  zfmPeriodoApuracao:string; zfmClassificacaoApropriacao:string; cstRegular:string;
  classificacaoRegular:string; ajustePeriodoApuracao:string; valores:Record<string,number|null>;
};
export type DadosFiscaisItemCompra = {
  regimeTributario:string; cstIcms:string; origemIcms:string; modalidadeBcIcms:string; reducaoBcIcms:number|null;
  baseCalculoIcms:number|null; aliquotaIcms:number|null; valorIcms:number|null; baseCalculoFcp:number|null;
  aliquotaFcp:number|null; valorFcp:number|null; valorIcmsDesonerado:number|null; motivoDesoneracaoIcms:string;
  modalidadeBcIcmsSt:string; mvaIcmsSt:number|null; reducaoBcIcmsSt:number|null; baseCalculoFcpSt:number|null;
  aliquotaFcpSt:number|null; valorFcpSt:number|null; baseIcmsStRetido:number|null; valorIcmsStRetido:number|null;
  cstIpi:string; aliquotaIpi:number|null; baseCalculoIpi:number|null; valorIpi:number|null;
  cstPis:string; tipoCalculoPis:string; aliquotaPis:number|null; baseCalculoPis:number|null; valorUnidadePis:number|null; valorTotalPis:number|null;
  tipoCalculoPisSt:string; aliquotaPisSt:number|null; baseCalculoPisSt:number|null; valorUnidadePisSt:number|null; valorTotalPisSt:number|null;
  cstCofins:string; tipoCalculoCofins:string; aliquotaCofins:number|null; baseCalculoCofins:number|null; valorUnidadeCofins:number|null; valorTotalCofins:number|null;
  tipoCalculoCofinsSt:string; aliquotaCofinsSt:number|null; baseCalculoCofinsSt:number|null; valorUnidadeCofinsSt:number|null; valorTotalCofinsSt:number|null;
  aliquotaIcmsFcpInterestadual:number|null; baseIcmsInterestadual:number|null; aliquotaIcmsUfDestino:number|null;
  aliquotaIcmsInterestadual:number|null; percentualPartilhaIcms:number|null; valorIcmsDestinatario:number|null;
  valorIcmsRemetente:number|null; valorIcmsFcpInterestadual:number|null;
  reformaTributaria:DadosReformaTributariaCompra;
};
export type ItemCompraDetalhe = {id:number;produtoId:number|null;descricao:string;codigoBarras:string|null;codigoFornecedor:string|null;codigoInterno:string|null;fabricante:string|null;numeroOs:string|null;ncm:string|null;cfop:string|null;unidade:string|null;quantidade:number;valorUnitario:number;desconto:number;valorTotal:number;fiscais:Partial<DadosFiscaisItemCompra>};
export type DetalheLancamentoCompra = LancamentoCompra & { empresaId:number; fornecedorId:number|null; nomeFornecedor:string|null; modeloDocumento:string|null; destinoOperacao:string|null; tipoDocumento:string|null; tipoFrete:string|null; notaFiscalFrete:boolean; dadosAdicionais:string|null; valorFrete:number; valorDespesas:number; valorDesconto:number; itens:ItemCompraDetalhe[] };
export type ItemCompraNovo = { produtoId:number; quantidade:number; valorUnitario:number; desconto:number; numeroOs?:string; fabricante?:string; ncm?:string; cfop?:string; fiscais?:DadosFiscaisItemCompra };

@Injectable({providedIn:'root'})
export class CompraService {
  private readonly http=inject(HttpClient);
  private readonly armazenamento=inject(LocalStorageService);
  private readonly base=`${environment.baseUrl}/v1/compras`;
  private empresaId():number {
    const valor=this.armazenamento.get('tenantId') as any;
    const candidato=typeof valor==='object'&&valor!==null?(valor.id??valor.empresaId??valor.tenantId):valor;
    const id=Number(candidato||0);
    if(!Number.isSafeInteger(id)||id<1) throw new Error('Empresa autenticada não identificada. Entre novamente.');
    return id;
  }
  private cabecalhos(empresaId:number):HttpHeaders { return new HttpHeaders({ 'X-Tenant-Id':String(empresaId), Accept:'application/json' }); }
  listar(search='',situacao='',filtros:FiltrosLancamentoCompra={}):Observable<LancamentoCompra[]> {
    const empresa=this.empresaId();let params=new HttpParams().set('empresaId',empresa);
    if(search.trim())params=params.set('search',search.trim());
    if(situacao)params=params.set('situacao',situacao);
    for(const [chave,valor] of Object.entries(filtros)) if(valor!==undefined&&valor!==null&&String(valor).trim()!=='') params=params.set(chave,String(valor).trim());
    return this.http.get<LancamentoCompra[]>(this.base,{params,headers:this.cabecalhos(empresa)});
  }
  obter(id:number):Observable<DetalheLancamentoCompra> { const empresa=this.empresaId();return this.http.get<DetalheLancamentoCompra>(`${this.base}/${id}`,{params:new HttpParams().set('empresaId',empresa),headers:this.cabecalhos(empresa)}); }
  listarInsumos(search=''):Observable<any[]> {const empresa=this.empresaId();let params=new HttpParams().set('empresaId',empresa);if(search.trim())params=params.set('search',search.trim());return this.http.get<any[]>(`${this.base}/insumos`,{params,headers:this.cabecalhos(empresa)});}
  importarXml(arquivo:File):Observable<LancamentoCompra> {
    const dados=new FormData(); dados.append('arquivo',arquivo,arquivo.name);
    const empresa=this.empresaId();
    return this.http.post<LancamentoCompra>(`${this.base}/importacao-xml`,dados,{params:new HttpParams().set('empresaId',empresa),headers:this.cabecalhos(empresa)});
  }
  criar(dados:NovoLancamentoCompra):Observable<LancamentoCompra> {
    const empresa=this.empresaId();
    return this.http.post<LancamentoCompra>(this.base,{...dados,empresaId:empresa},{headers:this.cabecalhos(empresa)});
  }
  remover(id:number):Observable<void> {
    const empresa=this.empresaId();
    return this.http.delete<void>(`${this.base}/${id}`,{params:new HttpParams().set('empresaId',empresa),headers:this.cabecalhos(empresa)});
  }
  adicionarItem(id:number,item:ItemCompraNovo):Observable<any> { const empresa=this.empresaId();return this.http.post(`${this.base}/${id}/itens?empresaId=${empresa}`,item,{headers:this.cabecalhos(empresa)}); }
  removerItem(id:number,itemId:number):Observable<void> { const empresa=this.empresaId();return this.http.delete<void>(`${this.base}/${id}/itens/${itemId}`,{params:new HttpParams().set('empresaId',empresa),headers:this.cabecalhos(empresa)}); }
  autorizar(id:number,atualizarPrecosItens:boolean):Observable<void> {const empresa=this.empresaId();return this.http.post<void>(`${this.base}/${id}/autorizar?empresaId=${empresa}`,{atualizarPrecosItens},{headers:this.cabecalhos(empresa)});}
  obterFinanceiro(id:number):Observable<any> {const empresa=this.empresaId();return this.http.get<any>(`${this.base}/${id}/financeiro`,{params:new HttpParams().set('empresaId',empresa),headers:this.cabecalhos(empresa)});}
  gerarFinanceiro(id:number,dados:any):Observable<any> {const empresa=this.empresaId();return this.http.post<any>(`${this.base}/${id}/financeiro?empresaId=${empresa}`,dados,{headers:this.cabecalhos(empresa)});}
  listarPlanosContas(empresaId:number):Observable<any[]> {return this.http.get<any>(`${environment.baseUrl}/v1/financeiro/plano-contas`,{params:new HttpParams().set('empresaId',empresaId).set('size',500).set('sort','codigo,asc'),headers:this.cabecalhos(empresaId)}).pipe(map((r:any)=>Array.isArray(r)?r:(r?.content||[])));}
  listarCentrosCusto(empresaId:number):Observable<any[]> {return this.http.get<any>(`${environment.baseUrl}/v1/financeiro/centros-custo`,{params:new HttpParams().set('empresaId',empresaId).set('size',500).set('sort','codigo,asc'),headers:this.cabecalhos(empresaId)}).pipe(map((r:any)=>Array.isArray(r)?r:(r?.content||[])));}
  listarContasBancarias(empresaId:number):Observable<any[]> {return this.http.get<any>(`${environment.baseUrl}/v1/financeiro/contas-bancarias`,{params:new HttpParams().set('empresaId',empresaId).set('size',500).set('sort','bancoNome,asc'),headers:this.cabecalhos(empresaId)}).pipe(map((r:any)=>Array.isArray(r)?r:(r?.content||[])));}
}
