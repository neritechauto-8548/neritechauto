import { CommonModule } from '@angular/common';
import { Component, Input, OnDestroy, OnInit, TemplateRef, ViewChild, ViewContainerRef, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Overlay, OverlayRef } from '@angular/cdk/overlay';
import { TemplatePortal } from '@angular/cdk/portal';
import { MultiSelectModule } from 'primeng/multiselect';
import { finalize } from 'rxjs/operators';
import { RelatoriosService } from '../relatorios.service';

type OpcaoRevisao = { id: number; nome: string };
type LinhaRevisao = { id: number; dataRevisao: string; cliente: string; telefone?: string; placa: string; montadora: string; modelo: string; quilometragemAtual?: number; tipoItem: string; item: string; quilometragemProxima?: number };

@Component({selector:'app-relatorio-proximas-revisoes',standalone:true,imports:[CommonModule,FormsModule,MultiSelectModule],templateUrl:'./relatorio-proximas-revisoes.html',styleUrl:'./relatorio-proximas-revisoes.scss'})
export class RelatorioProximasRevisoes implements OnInit,OnDestroy {
  @Input() empresaId='';
  private readonly service=inject(RelatoriosService);private readonly overlay=inject(Overlay);private readonly view=inject(ViewContainerRef);
  @ViewChild('pdfPortal',{static:true}) pdfPortal!:TemplateRef<unknown>;private pdfOverlay?:OverlayRef;
  dataInicio=this.inicioMes(new Date());dataFim=this.fimMes(new Date());dataInicioTexto=this.formatarData(this.dataInicio);dataFimTexto=this.formatarData(this.dataFim);
  periodoSelecionado='Personalizado';clientes:OpcaoRevisao[]=[];montadoras:OpcaoRevisao[]=[];modelos:OpcaoRevisao[]=[];
  clienteIds:number[]=[];montadoraIds:number[]=[];modeloIds:number[]=[];placa='';tipoItem='AMBOS';exibirContatos=false;empresaNome='';
  linhas:LinhaRevisao[]=[];consultado=false;carregando=false;erro='';pdfUrl:string|null=null;pdfNome='relatorio-proximas-revisoes.pdf';
  readonly atalhos=['Hoje','Ontem','Últimos 7 dias','Últimos 30 dias','Este mês','Personalizado'];
  ngOnInit():void{this.carregarOpcoes();}
  ngOnDestroy():void{this.fecharPdf();}
  private carregarOpcoes():void{this.service.proximasRevisoesOpcoes().subscribe({next:r=>{const b=r?.data??r;this.clientes=b?.clientes??[];this.montadoras=b?.montadoras??[];this.modelos=b?.modelos??[];this.empresaNome=b?.empresaNome??'';},error:()=>this.erro='Não foi possível carregar os filtros de revisão.'});}
  aplicarAtalho(atalho:string):void{this.periodoSelecionado=atalho;if(atalho==='Personalizado')return;const hoje=new Date();hoje.setHours(0,0,0,0);let inicio=new Date(hoje),fim=new Date(hoje);if(atalho==='Ontem'){inicio.setDate(inicio.getDate()-1);fim.setDate(fim.getDate()-1);}else if(atalho==='Últimos 7 dias')inicio.setDate(inicio.getDate()-6);else if(atalho==='Últimos 30 dias')inicio.setDate(inicio.getDate()-29);else if(atalho==='Este mês'){inicio=new Date(hoje.getFullYear(),hoje.getMonth(),1);fim=new Date(hoje.getFullYear(),hoje.getMonth()+1,0);}this.dataInicio=this.iso(inicio);this.dataFim=this.iso(fim);this.sincronizarDatas();this.consultado=false;}
  atualizarData(valor:string,campo:'inicio'|'fim'):void{const p=valor.trim().split(/[/.]/).map(Number);if(p.length!==3||p.some(n=>!Number.isInteger(n)))return;const[d,m,y]=p;const dt=new Date(y,m-1,d);if(dt.getFullYear()!==y||dt.getMonth()!==m-1||dt.getDate()!==d)return;if(campo==='inicio')this.dataInicio=this.iso(dt);else this.dataFim=this.iso(dt);this.periodoSelecionado='Personalizado';this.consultado=false;}
  consultar():void{this.erro='';if(!this.dataInicio||!this.dataFim||this.dataInicio>this.dataFim||this.dataFim>this.addMonths(this.dataInicio,12)){this.erro='Informe um período válido de até 12 meses.';return;}this.carregando=true;this.service.proximasRevisoes(this.parametros()).pipe(finalize(()=>this.carregando=false)).subscribe({next:r=>{const b=r?.data??r;this.linhas=b?.linhas??[];this.consultado=true;},error:e=>this.erro=e.status===403?'Seu perfil não possui permissão para este relatório.':'Não foi possível consultar as próximas revisões.'});}
  baixarPdf():void{if(!this.consultado){this.consultar();return;}this.carregando=true;this.service.proximasRevisoesPdf(this.parametros()).pipe(finalize(()=>this.carregando=false)).subscribe({next:b=>{this.fecharPdf();this.pdfUrl=URL.createObjectURL(b);this.pdfOverlay=this.overlay.create({hasBackdrop:true,backdropClass:'cdk-overlay-dark-backdrop',panelClass:'future-services-preview',width:'min(1200px, calc(100vw - 32px))',height:'min(805px, calc(100dvh - 32px))',positionStrategy:this.overlay.position().global().centerHorizontally().centerVertically(),scrollStrategy:this.overlay.scrollStrategies.block()});this.pdfOverlay.attach(new TemplatePortal(this.pdfPortal,this.view));this.pdfOverlay.backdropClick().subscribe(()=>this.fecharPdf());this.pdfOverlay.keydownEvents().subscribe(e=>{if(e.key==='Escape')this.fecharPdf();});},error:()=>this.erro='Não foi possível gerar o PDF de próximas revisões.'});}
  resetar():void{this.dataInicio=this.inicioMes(new Date());this.dataFim=this.fimMes(new Date());this.sincronizarDatas();this.periodoSelecionado='Personalizado';this.clienteIds=[];this.montadoraIds=[];this.modeloIds=[];this.placa='';this.tipoItem='AMBOS';this.exibirContatos=false;this.linhas=[];this.consultado=false;this.erro='';}
  fecharPdf():void{this.pdfOverlay?.dispose();this.pdfOverlay=undefined;if(this.pdfUrl)URL.revokeObjectURL(this.pdfUrl);this.pdfUrl=null;}
  formatarData(v:string):string{if(!v)return '';const[y,m,d]=v.split('-');return `${d}/${m}/${y}`;}
  private parametros():Record<string,unknown>{return{dataInicio:this.dataInicio,dataFim:this.dataFim,clienteIds:this.clienteIds,montadoraIds:this.montadoraIds,modeloIds:this.modeloIds,placa:this.placa.trim(),tipoItem:this.tipoItem,exibirContatos:this.exibirContatos};}
  private inicioMes(d:Date):string{return this.iso(new Date(d.getFullYear(),d.getMonth(),1));}
  private fimMes(d:Date):string{return this.iso(new Date(d.getFullYear(),d.getMonth()+1,0));}
  private addMonths(v:string,n:number):string{const[y,m,d]=v.split('-').map(Number);return this.iso(new Date(y,m-1+n,d));}
  private iso(d:Date):string{return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;}
  private sincronizarDatas():void{this.dataInicioTexto=this.formatarData(this.dataInicio);this.dataFimTexto=this.formatarData(this.dataFim);}
}
