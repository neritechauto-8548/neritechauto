import { CommonModule } from '@angular/common';
import { Component, Input, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs/operators';
import { RelatoriosService } from '../relatorios.service';

type LinhaNota={id:number;numeroOS:string;cliente:string;dataReferencia:string;situacaoOS:string;quantidade:number;notas:string;situacoesNota:string;tiposNota:string;valorNotas:number;temFinanceiro:boolean};
@Component({selector:'app-relatorio-os-nota',standalone:true,imports:[CommonModule,FormsModule],templateUrl:'./relatorio-os-nota.html',styleUrl:'./relatorio-os-nota.scss'})
export class RelatorioOsNota implements OnInit{
  @Input() empresaId='';private readonly service=inject(RelatoriosService);
  readonly atalhos=['Hoje','Ontem','Últimos 7 dias','Últimos 30 dias','Este mês','Personalizado'];
  readonly referencias=[{value:'ENTRADA',label:'Entrada'},{value:'AUTORIZACAO',label:'Autorização'},{value:'FECHAMENTO',label:'Fechamento'}];
  readonly situacoesOS=[{value:'ABERTAS',label:'Abertas'},{value:'AUTORIZADAS',label:'Autorizadas'},{value:'FECHADAS',label:'Fechadas'},{value:'CANCELADAS',label:'Canceladas'}];
  readonly situacoesNF=[{value:'EM_DIGITACAO',label:'Em digitação'},{value:'AUTORIZADA',label:'Autorizada'},{value:'EM_PROCESSAMENTO',label:'Em processamento'},{value:'EM_CANCELAMENTO',label:'Em cancelamento'},{value:'SUBSTITUIDA',label:'Substituída'},{value:'NEGADA',label:'Negada'},{value:'CANCELADA',label:'Cancelada'}];
  readonly tiposNF=[{value:'NFE',label:'NF-e'},{value:'NFCE',label:'NFC-e'},{value:'NFSE',label:'NFS-e'}];
  dataInicio=this.primeiroDiaMes();dataFim=this.hoje();atalhoSelecionado='Personalizado';dataReferencia='AUTORIZACAO';situacoesOSSelecionadas=['FECHADAS'];situacoesNFSelecionadas=['AUTORIZADA'];tiposNFSelecionados=['NFE'];somenteSemNota=false;comFinanceiro=false;empresaNome='';linhas:LinhaNota[]=[];consultado=false;carregando=false;erro='';
  ngOnInit():void{this.service.osNotaOpcoes().subscribe({next:r=>{const b=r?.data??r;this.empresaNome=b.empresaNome??'';},error:e=>this.erro=e.status===403?'Seu perfil não possui permissão para este relatório.':'Não foi possível carregar a empresa da sessão.'});}
  aplicarAtalho(nome:string):void{this.atalhoSelecionado=nome;if(nome==='Personalizado')return;const fim=new Date();fim.setHours(0,0,0,0);const inicio=new Date(fim);if(nome==='Ontem'){inicio.setDate(inicio.getDate()-1);fim.setDate(fim.getDate()-1);}else if(nome==='Últimos 7 dias')inicio.setDate(inicio.getDate()-6);else if(nome==='Últimos 30 dias')inicio.setDate(inicio.getDate()-29);else if(nome==='Este mês'){inicio.setDate(1);fim.setMonth(fim.getMonth()+1,0);}this.dataInicio=this.iso(inicio);this.dataFim=this.iso(fim);this.consultado=false;}
  alternar(lista:string[],valor:string,marcado:boolean):string[]{return marcado?[...new Set([...lista,valor])]:lista.filter(x=>x!==valor);}
  consultar():void{this.erro='';this.consultado=false;if(!this.dataInicio||!this.dataFim||this.dataInicio>this.dataFim){this.erro='Informe um período válido.';return;}if(!this.situacoesOSSelecionadas.length){this.erro='Selecione ao menos uma situação da O.S.';return;}this.carregando=true;this.service.osNota(this.parametros()).pipe(finalize(()=>this.carregando=false)).subscribe({next:r=>{const b=r?.data??r;this.linhas=b.linhas??[];this.consultado=true;},error:e=>this.erro=e.status===403?'Seu perfil não possui permissão para este relatório.':(e.error?.message??'Não foi possível consultar as notas fiscais.')});}
  baixarPdf():void{if(!this.consultado){this.erro='Visualize o relatório antes de baixar o PDF.';return;}this.carregando=true;this.service.osNotaPdf(this.parametros()).pipe(finalize(()=>this.carregando=false)).subscribe({next:b=>{const u=URL.createObjectURL(b);const a=document.createElement('a');a.href=u;a.download='relatorio-os-nota-fiscal.pdf';a.click();URL.revokeObjectURL(u);},error:()=>this.erro='Não foi possível gerar o PDF.'});}
  resetar():void{this.dataInicio=this.primeiroDiaMes();this.dataFim=this.hoje();this.atalhoSelecionado='Personalizado';this.dataReferencia='AUTORIZACAO';this.situacoesOSSelecionadas=['FECHADAS'];this.situacoesNFSelecionadas=['AUTORIZADA'];this.tiposNFSelecionados=['NFE'];this.somenteSemNota=false;this.comFinanceiro=false;this.linhas=[];this.consultado=false;this.erro='';}
  private parametros():Record<string,unknown>{return{dataInicio:this.dataInicio,dataFim:this.dataFim,dataReferencia:this.dataReferencia,situacoesOS:this.situacoesOSSelecionadas,situacoesNota:this.situacoesNFSelecionadas,tiposNota:this.tiposNFSelecionados,somenteSemNota:this.somenteSemNota,comFinanceiro:this.comFinanceiro};}
  private hoje():string{return this.iso(new Date());}private primeiroDiaMes():string{const d=new Date();return this.iso(new Date(d.getFullYear(),d.getMonth(),1));}private iso(d:Date):string{return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;}
}
