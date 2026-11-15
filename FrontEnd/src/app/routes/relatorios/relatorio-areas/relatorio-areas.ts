import { CommonModule } from '@angular/common';
import { Component, Input, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs/operators';
import { RelatoriosService } from '../relatorios.service';
type LinhaArea={areaId:number;area:string;areaAtiva:boolean;subareaId:number|null;subarea:string|null;subareaAtiva:boolean|null};
@Component({selector:'app-relatorio-areas',standalone:true,imports:[CommonModule,FormsModule],templateUrl:'./relatorio-areas.html',styleUrl:'./relatorio-areas.scss'})
export class RelatorioAreas {
  @Input() empresaId='';private readonly service=inject(RelatoriosService);descricao='';situacaoAreas='TODAS';situacaoSubareas='TODAS';linhas:LinhaArea[]=[];empresa='';totalAreas=0;totalSubareas=0;consultado=false;carregando=false;erro='';
  readonly situacoes=[{valor:'TODAS',nome:'Todas'},{valor:'ATIVAS',nome:'Ativas'},{valor:'INATIVAS',nome:'Inativas'}];
  visualizar():void{this.erro='';this.consultado=false;this.carregando=true;this.service.areas({descricao:this.descricao,situacaoAreas:this.situacaoAreas,situacaoSubareas:this.situacaoSubareas}).pipe(finalize(()=>this.carregando=false)).subscribe({next:r=>{const d=r?.data??r;this.linhas=d.linhas??[];this.empresa=d.empresa??'';this.totalAreas=d.totalAreas??0;this.totalSubareas=d.totalSubareas??0;this.consultado=true;},error:e=>this.erro=e.error?.message??'Não foi possível consultar áreas e subáreas.'});}
  baixarPdf():void{if(!this.consultado){this.erro='Visualize antes de gerar o PDF.';return;}this.carregando=true;this.service.areasPdf({descricao:this.descricao,situacaoAreas:this.situacaoAreas,situacaoSubareas:this.situacaoSubareas}).pipe(finalize(()=>this.carregando=false)).subscribe({next:b=>this.baixar(b,'areas.pdf'),error:e=>this.erro=e.error?.message??'Não foi possível gerar o PDF.'});}
  exportarCsv():void{if(!this.consultado)return;const h=['Área','Situação da área','Subárea','Situação da subárea'],rows=this.linhas.map(x=>[x.area,x.areaAtiva?'Ativa':'Inativa',x.subarea??'',x.subareaAtiva===null?'':x.subareaAtiva?'Ativa':'Inativa']);const csv=[h,...rows].map(r=>r.map(v=>`"${String(v??'').replaceAll('"','""')}"`).join(';')).join('\r\n');this.baixar(new Blob(['\ufeff',csv],{type:'text/csv;charset=utf-8'}),'areas.csv');}
  resetar():void{this.descricao='';this.situacaoAreas=this.situacaoSubareas='TODAS';this.linhas=[];this.consultado=false;this.erro='';}
  private baixar(b:Blob,n:string):void{const u=URL.createObjectURL(b),a=document.createElement('a');a.href=u;a.download=n;a.click();URL.revokeObjectURL(u);}
}
