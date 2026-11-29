import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';

export interface AssinaturaStatus {
  assinaturaId?:number; planoId?:number; codigoPlano?:string; plano:string; status:string; precoFormatado:string;
  valorMensal?:number|null; valorAnual?:number|null; moeda?:string; periodicidade?:'MENSAL'|'ANUAL'|null;
  proximaCobranca:string; trial:boolean; inicioTrial:string; fimTrial:string; diasRestantesTrial:number;
  dataCancelamento?:string|null; cancelamentoAgendado:boolean; portalDisponivel:boolean;
}
export interface PlanoAssinatura {
  id:number; nome:string; descricao?:string; precoMensal:number|null; precoAnual:number|null; moeda:string;
  codigo:string; limiteUnidades:number; maxUsuarios:number|null; maxClientes:number|null; maxVeiculos:number|null;
  maxOsMes:number|null; storageGb:number|null; possuiAppMobile:boolean; possuiApi:boolean;
  possuiIntegracaoNfe:boolean; possuiBackupAutomatico:boolean;
}
export interface PagamentoAssinatura {
  referencia:string; status:string; valor:number; moeda:string; url_fatura?:string|null;
  pago_em?:string|null; atualizado_em?:string|null;
}
export interface PortalResponse { url:string; }

@Injectable({providedIn:'root'})
export class AssinaturaService {
  private http=inject(HttpClient);
  private readonly apiUrl=`${environment.baseUrl}/v1/assinatura`;
  getStatus():Observable<AssinaturaStatus>{return this.http.get<AssinaturaStatus>(`${this.apiUrl}/status`)}
  getPlans():Observable<PlanoAssinatura[]>{return this.http.get<PlanoAssinatura[]>(`${this.apiUrl}/planos`)}
  getPayments():Observable<PagamentoAssinatura[]>{return this.http.get<PagamentoAssinatura[]>(`${this.apiUrl}/pagamentos`)}
  openPortal():Observable<PortalResponse>{return this.http.post<PortalResponse>(`${this.apiUrl}/portal`,{})}
  checkout(planoId:number,periodicidade:'MENSAL'|'ANUAL'):Observable<PortalResponse>{return this.http.post<PortalResponse>(`${this.apiUrl}/checkout`,{planoId,periodicidade})}
  cancel():Observable<void>{return this.http.post<void>(`${this.apiUrl}/cancelar`,{})}
  reactivate():Observable<void>{return this.http.post<void>(`${this.apiUrl}/reativar`,{})}
}
