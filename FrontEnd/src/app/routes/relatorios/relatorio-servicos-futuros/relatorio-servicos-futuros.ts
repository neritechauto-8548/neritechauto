import { CommonModule } from '@angular/common';
import { Component, Input, OnDestroy, OnInit, TemplateRef, ViewChild, ViewContainerRef, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Overlay, OverlayRef } from '@angular/cdk/overlay';
import { TemplatePortal } from '@angular/cdk/portal';
import { finalize } from 'rxjs/operators';
import { RelatoriosService } from '../relatorios.service';
import { IntegracoesService } from '../../configuracoes/integracoes/integracoes.service';

type ServicoFuturoLinha={id:number;numeroAgendamento:string;data:string;hora:string;cliente:string;placa:string;veiculo:string;servicos:string;status:string};

@Component({selector:'app-relatorio-servicos-futuros',standalone:true,imports:[CommonModule,FormsModule],templateUrl:'./relatorio-servicos-futuros.html',styleUrl:'./relatorio-servicos-futuros.scss'})
export class RelatorioServicosFuturos implements OnInit,OnDestroy {
  @Input() empresaId='';
  private readonly service=inject(RelatoriosService);private readonly empresaService=inject(IntegracoesService);private readonly overlay=inject(Overlay);private readonly view=inject(ViewContainerRef);
  @ViewChild('pdfPortal',{static:true}) pdfPortal!:TemplateRef<unknown>;private pdfOverlay?:OverlayRef;
  dataInicio=this.inicioMes(new Date());dataFim=this.fimMes(new Date());dataInicioTexto=this.formatarData(this.dataInicio);dataFimTexto=this.formatarData(this.dataFim);linhas:ServicoFuturoLinha[]=[];
  consultado=false;carregando=false;erro='';pdfUrl:string|null=null;emissao='';horaEmissao='';
  periodoSelecionado='Personalizado';empresaNome='';
  readonly atalhos=['Hoje','Ontem','Últimos 7 dias','Últimos 30 dias','Este mês','Personalizado'];
  readonly proximosMeses=Array.from({length:6},(_,i)=>this.rotuloMes(i));
  ngOnInit():void{this.empresaService.empresaAtual().subscribe({next:e=>this.empresaNome=(e as any)?.data?.nome??e?.nome??'',error:()=>this.empresaNome=''});}
  aplicarAtalho(atalho:string):void{this.periodoSelecionado=atalho;const hoje=new Date();hoje.setHours(0,0,0,0);let fim=new Date(hoje);let inicio=new Date(hoje);if(atalho==='Ontem'){inicio.setDate(inicio.getDate()-1);fim.setDate(fim.getDate()-1);}else if(atalho==='Últimos 7 dias')inicio.setDate(inicio.getDate()-6);else if(atalho==='Últimos 30 dias')inicio.setDate(inicio.getDate()-29);else if(atalho==='Este mês'){inicio=new Date(hoje.getFullYear(),hoje.getMonth(),1);fim=new Date(hoje.getFullYear(),hoje.getMonth()+1,0);}else if(atalho==='Personalizado')return;this.dataInicio=this.iso(inicio);this.dataFim=this.iso(fim);this.sincronizarTextoDatas();this.consultado=false;}
  definirMes(offset:number):void{const agora=new Date();const alvo=new Date(agora.getFullYear(),agora.getMonth()+offset,1);this.dataInicio=this.inicioMes(alvo);this.dataFim=this.fimMes(alvo);this.sincronizarTextoDatas();this.periodoSelecionado=`mes-${offset}`;this.consultado=false;}
  atualizarData(valor:string,campo:'inicio'|'fim'):void{const partes=valor.trim().split(/[/.]/).map(Number);if(partes.length!==3||partes.some(n=>!Number.isInteger(n)))return;const [dia,mes,ano]=partes;const data=new Date(ano,mes-1,dia);if(data.getFullYear()!==ano||data.getMonth()!==mes-1||data.getDate()!==dia)return;const iso=this.iso(data);if(campo==='inicio')this.dataInicio=iso;else this.dataFim=iso;this.periodoSelecionado='Personalizado';this.consultado=false;}
  consultar():void{this.erro='';if(!this.validarPeriodo())return;this.carregando=true;this.service.servicosFuturos(this.params()).pipe(finalize(()=>this.carregando=false)).subscribe({next:r=>{const b=(r as any)?.data??r;this.linhas=b?.linhas??[];this.consultado=true;},error:e=>this.erro=e.status===403?'Seu perfil não possui permissão para este relatório.':'Não foi possível consultar os serviços futuros.'});}
  baixarPdf():void{if(!this.consultado){this.consultar();return;}this.carregando=true;this.service.servicosFuturosPdf(this.params()).pipe(finalize(()=>this.carregando=false)).subscribe({next:b=>{this.fecharPdf();this.pdfUrl=URL.createObjectURL(b);const agora=new Date();this.emissao=this.formatarData(this.hoje());this.horaEmissao=agora.toLocaleTimeString('pt-BR',{hour12:false});this.pdfOverlay=this.overlay.create({hasBackdrop:true,backdropClass:'cdk-overlay-dark-backdrop',panelClass:'future-services-preview',width:'min(1200px, calc(100vw - 32px))',height:'min(805px, calc(100dvh - 32px))',positionStrategy:this.overlay.position().global().centerHorizontally().centerVertically(),scrollStrategy:this.overlay.scrollStrategies.block()});this.pdfOverlay.attach(new TemplatePortal(this.pdfPortal,this.view));this.pdfOverlay.backdropClick().subscribe(()=>this.fecharPdf());this.pdfOverlay.keydownEvents().subscribe(e=>{if(e.key==='Escape')this.fecharPdf();});},error:()=>this.erro='Não foi possível gerar o PDF de serviços futuros.'});}
  formatarData(valor:string):string{const [ano,mes,dia]=valor.split('-');return `${dia}/${mes}/${ano}`;}
  fecharPdf():void{this.pdfOverlay?.dispose();this.pdfOverlay=undefined;if(this.pdfUrl)URL.revokeObjectURL(this.pdfUrl);this.pdfUrl=null;}
  resetar():void{const agora=new Date();this.dataInicio=this.inicioMes(agora);this.dataFim=this.fimMes(agora);this.sincronizarTextoDatas();this.periodoSelecionado='Personalizado';this.linhas=[];this.consultado=false;this.erro='';}
  ngOnDestroy():void{this.fecharPdf();}
  private validarPeriodo():boolean{if(!this.dataInicio||!this.dataFim||this.dataInicio>this.dataFim||this.dataFim>this.addMonths(this.dataInicio,12)){this.erro='Informe um período válido de até 12 meses.';return false;}return true;}
  private params():{dataInicio:string;dataFim:string}{return{dataInicio:this.dataInicio,dataFim:this.dataFim};}
  private inicioMes(d:Date):string{return this.iso(new Date(d.getFullYear(),d.getMonth(),1));}
  private fimMes(d:Date):string{return this.iso(new Date(d.getFullYear(),d.getMonth()+1,0));}
  private addMonths(value:string,n:number):string{const [y,m,d]=value.split('-').map(Number);return this.iso(new Date(y,m-1+n,d));}
  private iso(d:Date):string{return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;}
  private hoje():string{return this.iso(new Date());}
  private sincronizarTextoDatas():void{this.dataInicioTexto=this.formatarData(this.dataInicio);this.dataFimTexto=this.formatarData(this.dataFim);}
  private rotuloMes(offset:number):string{const d=new Date();d.setMonth(d.getMonth()+offset);const meses=['JAN','FEV','MAR','ABR','MAI','JUN','JUL','AGO','SET','OUT','NOV','DEZ'];return `${meses[d.getMonth()]}/${d.getFullYear()}`;}
}
