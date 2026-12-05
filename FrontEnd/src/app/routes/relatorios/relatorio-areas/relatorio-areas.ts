import { CommonModule } from '@angular/common';
import { Component, Input, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs/operators';
import { RelatoriosService } from '../relatorios.service';
type LinhaArea={areaId:number;area:string;areaAtiva:boolean;subareaId:number|null;subarea:string|null;subareaAtiva:boolean|null};
@Component({selector:'app-relatorio-areas',standalone:true,imports:[CommonModule,FormsModule],templateUrl:'./relatorio-areas.html',styleUrl:'./relatorio-areas.scss'})
export class RelatorioAreas {
  @Input() empresaId='';private readonly service=inject(RelatoriosService);private versaoConsulta=0;descricao='';situacaoAreas='TODAS';situacaoSubareas='TODAS';linhas:LinhaArea[]=[];empresa='';totalAreas=0;totalSubareas=0;consultado=false;carregando=false;erro='';
  readonly situacoes=[{valor:'TODAS',nome:'Todas'},{valor:'ATIVAS',nome:'Ativas'},{valor:'INATIVAS',nome:'Inativas'}];
  invalidarResultado():void{this.versaoConsulta++;this.consultado=false;this.linhas=[];this.totalAreas=0;this.totalSubareas=0;this.empresa='';this.erro='';this.carregando=false;}
  visualizar():void{this.invalidarResultado();const versao=this.versaoConsulta;this.carregando=true;this.service.areas({descricao:this.descricao,situacaoAreas:this.situacaoAreas,situacaoSubareas:this.situacaoSubareas}).pipe(finalize(()=>{if(versao===this.versaoConsulta)this.carregando=false;})).subscribe({next:r=>{if(versao!==this.versaoConsulta)return;const d=r?.data??r;this.linhas=d.linhas??[];this.empresa=d.empresa??'';this.totalAreas=d.totalAreas??0;this.totalSubareas=d.totalSubareas??0;this.consultado=true;},error:e=>{if(versao===this.versaoConsulta)this.erro=e.error?.message??'Não foi possível consultar áreas e subáreas.';}});}
  baixarPdf():void{if(!this.consultado){this.erro='Visualize antes de gerar o PDF.';return;}this.carregando=true;this.service.areasPdf({descricao:this.descricao,situacaoAreas:this.situacaoAreas,situacaoSubareas:this.situacaoSubareas}).pipe(finalize(()=>this.carregando=false)).subscribe({next:b=>this.baixar(b,'areas.pdf'),error:e=>this.erro=e.error?.message??'Não foi possível gerar o PDF.'});}
  exportarCsv():void{if(!this.consultado)return;const h=['Área','Situação da área','Subárea','Situação da subárea'],rows=this.linhas.map(x=>[x.area,x.areaAtiva?'Ativa':'Inativa',x.subarea??'',x.subareaAtiva===null?'':x.subareaAtiva?'Ativa':'Inativa']);const csv=[h,...rows].map(r=>r.map(v=>this.csvCell(v)).join(';')).join('\r\n');this.baixar(new Blob(['\ufeff',csv],{type:'text/csv;charset=utf-8'}),'areas.csv');}
  resetar():void{this.invalidarResultado();this.descricao='';this.situacaoAreas=this.situacaoSubareas='TODAS';}
  private csvCell(value:unknown):string{const text=String(value??'');const safe=/^[\u0000-\u0020\uFEFF]*[=+\-@]/.test(text)?`'${text}`:text;return`"${safe.replaceAll('"','""')}"`;}
  private baixar(b:Blob,n:string):void{const u=URL.createObjectURL(b),a=document.createElement('a');a.href=u;a.download=n;a.click();URL.revokeObjectURL(u);}
}
