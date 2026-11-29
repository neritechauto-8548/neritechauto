import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, inject } from '@angular/core';
import { MessageService } from 'primeng/api';
import { ConfirmationService } from '@shared/services/confirmation.service';
import { environment } from '@env/environment';

type EmpresaAssinatura = Record<string, any>;
type EventoStripe = Record<string, any>;

@Component({
  selector:'app-assinaturas-admin', standalone:true, imports:[CommonModule],
  templateUrl:'./assinaturas-admin.html'
})
export class AssinaturasAdminComponent {
  private http=inject(HttpClient);
  private toast=inject(MessageService);
  private confirmacao=inject(ConfirmationService);
  private base=`${environment.baseUrl}/v1/admin/assinaturas`;
  empresas:EmpresaAssinatura[]=[];
  eventos:EventoStripe[]=[];
  indicadores:Record<string,any>={};
  loading=true;

  constructor(){this.carregar()}
  carregar(){
    this.loading=true;
    this.http.get<EmpresaAssinatura[]>(`${this.base}/empresas`).subscribe({next:v=>{this.empresas=v;this.loading=false},error:()=>{this.toast.add({severity:'error',summary:'Assinaturas indisponíveis',detail:'Acesso negado ou dados temporariamente indisponíveis.'});this.loading=false}});
    this.http.get<EventoStripe[]>(`${this.base}/eventos/falhas`).subscribe({next:v=>this.eventos=v,error:()=>this.eventos=[]});
    this.http.get<Record<string,any>>(`${this.base}/indicadores`).subscribe({next:v=>this.indicadores=v,error:()=>this.indicadores={}});
  }
  acao(path:string, sucesso:string){
    const justificativa=window.prompt('Justificativa administrativa (mínimo de 10 caracteres):');
    if(!justificativa||justificativa.trim().length<10){this.toast.add({severity:'warn',summary:'Justificativa obrigatória',detail:'Informe pelo menos 10 caracteres.'});return;}
    this.confirmacao.confirm({title:'Confirmar ação administrativa',message:`${sucesso} Empresa ${path.match(/empresas\/(\d+)/)?.[1]||''}. Justificativa: ${justificativa.trim()}`,confirmText:'Confirmar ação',cancelText:'Voltar',type:'danger',icon:'warning'})
      .subscribe(confirmado=>{if(!confirmado)return;this.http.post(`${this.base}/${path}`,{justificativa:justificativa.trim()}).subscribe({next:()=>{this.toast.add({severity:'success',summary:'Ação concluída',detail:sucesso});this.carregar()},error:err=>this.toast.add({severity:'error',summary:'Ação não concluída',detail:err?.error?.message||'Tente novamente.'})})});
  }
  isencao(empresa:EmpresaAssinatura){
    const justificativa=window.prompt('Justificativa administrativa (mínimo de 10 caracteres):');
    if(!justificativa||justificativa.trim().length<10){this.toast.add({severity:'warn',summary:'Justificativa obrigatória',detail:'Informe pelo menos 10 caracteres.'});return;}
    const conceder=!empresa.isencao_cobranca_interna;
    this.confirmacao.confirm({title:conceder?'Conceder isenção interna':'Remover isenção interna',message:`${conceder?'Conceder':'Remover'} a isenção de cobrança da empresa ${empresa.nome_fantasia}? Justificativa: ${justificativa.trim()}`,confirmText:conceder?'Conceder isenção':'Remover isenção',cancelText:'Voltar',type:'warning',icon:'warning'})
      .subscribe(confirmado=>{if(!confirmado)return;this.http.put(`${this.base}/empresas/${empresa.empresa_id}/isencao`,{isenta:conceder,justificativa:justificativa.trim()}).subscribe({next:()=>{this.toast.add({severity:'success',summary:'Isenção atualizada',detail:'A alteração foi registrada na auditoria.'});this.carregar()},error:err=>this.toast.add({severity:'error',summary:'Ação não concluída',detail:err?.error?.message||'Tente novamente.'})})});
  }
  reprocessar(evento:EventoStripe){
    this.confirmacao.confirm({title:'Reconciliar evento Stripe',message:`Consultar e reaplicar o estado atual do objeto Stripe para ${evento.stripe_event_id}?`,confirmText:'Reconciliar',cancelText:'Cancelar',type:'warning',icon:'sync'})
      .subscribe(confirmado=>{if(!confirmado)return;this.http.post(`${this.base}/eventos/${evento.stripe_event_id}/reprocessar`,{}).subscribe({next:()=>{this.toast.add({severity:'success',summary:'Evento reconciliado',detail:'O estado atual do Stripe foi aplicado.'});this.carregar()},error:err=>this.toast.add({severity:'error',summary:'Reconciliação pendente',detail:err?.error?.message||'O evento continua pendente.'})})});
  }
}
