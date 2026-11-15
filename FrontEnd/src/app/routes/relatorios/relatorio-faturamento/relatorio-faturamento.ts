import { CommonModule } from '@angular/common';
import { Component, Input, OnDestroy, TemplateRef, ViewChild, ViewContainerRef, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { A11yModule } from '@angular/cdk/a11y';
import { Overlay, OverlayRef } from '@angular/cdk/overlay';
import { TemplatePortal } from '@angular/cdk/portal';
import { finalize } from 'rxjs/operators';
import { RelatoriosService } from '../relatorios.service';

type LinhaFaturamento = { mes:string; real:number; fiscal:number; passagens:number; ticketMedio:number; pecas:number; servicos:number; ticketMedioPecas:number; ticketMedioServicos:number; pagamentos:number; recebimentos:number };
type Coluna = {campo:keyof LinhaFaturamento; titulo:string; moeda?:boolean};

@Component({
  selector: 'app-relatorio-faturamento',
  standalone: true,
  imports: [CommonModule, FormsModule, A11yModule],
  templateUrl: './relatorio-faturamento.html',
  styleUrl: './relatorio-faturamento.scss',
})
export class RelatorioFaturamento implements OnDestroy {
  @Input() empresaId = '';
  private readonly relatorios=inject(RelatoriosService);
  private readonly overlay=inject(Overlay);
  private readonly viewContainer=inject(ViewContainerRef);
  private readonly sanitizer=inject(DomSanitizer);
  private previewOverlay?:OverlayRef;
  @ViewChild('pdfPortal',{static:true}) pdfPortal!:TemplateRef<unknown>;

  readonly tipos=[
    {value:'REAL_FISCAL',label:'Real x Fiscal',descricao:'Compare o faturamento real com o faturamento fiscal.'},
    {value:'REAL_PASSAGEM_TICKET',label:'Real x Passagem x Ticket Médio',descricao:'Analise faturamento, passagem de veículos e ticket médio.'},
    {value:'TICKET_PECAS_SERVICOS',label:'Ticket Médio Peças x Serviços',descricao:'Compare o ticket médio de peças e serviços.'},
    {value:'REAL_PAGAMENTOS_RECEBIMENTOS',label:'Real x Pagamentos x Recebimentos',descricao:'Compare faturamento, pagamentos efetuados e recebimentos confirmados.'},
  ];
  tipoRelatorio='REAL_FISCAL';
  dataInicio=this.primeiroDiaMes();
  dataFim=this.hoje();
  linhas:LinhaFaturamento[]=[];
  periodo='';
  erro='';
  carregando=false;
  consultado=false;
  pdfUrl:string|null=null;
  pdfSeguro:SafeResourceUrl|null=null;

  get colunas():Coluna[]{
    switch(this.tipoRelatorio){
      case 'REAL_PASSAGEM_TICKET': return [{campo:'real',titulo:'Faturamento real',moeda:true},{campo:'passagens',titulo:'Passagens'},{campo:'ticketMedio',titulo:'Ticket médio',moeda:true}];
      case 'TICKET_PECAS_SERVICOS': return [{campo:'ticketMedioPecas',titulo:'Ticket médio peças',moeda:true},{campo:'ticketMedioServicos',titulo:'Ticket médio serviços',moeda:true}];
      case 'REAL_PAGAMENTOS_RECEBIMENTOS': return [{campo:'real',titulo:'Faturamento real',moeda:true},{campo:'pagamentos',titulo:'Pagamentos',moeda:true},{campo:'recebimentos',titulo:'Recebimentos',moeda:true}];
      default: return [{campo:'fiscal',titulo:'Fat. Fiscal',moeda:true},{campo:'real',titulo:'Fat. Real',moeda:true}];
    }
  }

  setPeriodo(preset:'HOJE'|'ONTEM'|'7'|'30'|'MES'):void{
    const hoje=new Date();
    if(preset==='HOJE')this.dataInicio=this.dataFim=this.iso(hoje);
    else if(preset==='ONTEM'){hoje.setDate(hoje.getDate()-1);this.dataInicio=this.dataFim=this.iso(hoje);}
    else if(preset==='7'||preset==='30'){hoje.setDate(hoje.getDate()-(Number(preset)-1));this.dataInicio=this.iso(hoje);this.dataFim=this.hoje();}
    else{this.dataInicio=this.primeiroDiaMes();this.dataFim=this.hoje();}
  }

  visualizar():void{
    this.erro='';
    if(!this.dataInicio||!this.dataFim||this.dataInicio>this.dataFim){this.erro='Informe um período válido.';return;}
    const inicio=new Date(`${this.dataInicio}T00:00:00`), fim=new Date(`${this.dataFim}T00:00:00`);
    if(fim.getTime()-inicio.getTime()>366*24*60*60*1000){this.erro='O período deve ter no máximo 12 meses.';return;}
    this.carregando=true;this.consultado=false;this.linhas=[];
    this.relatorios.faturamento({dataInicio:this.dataInicio,dataFim:this.dataFim,tipoRelatorio:this.tipoRelatorio}).pipe(finalize(()=>this.carregando=false)).subscribe({
      next:res=>{const body=(res as any)?.data??res;this.linhas=body?.linhas??[];this.periodo=body?.periodo??`${this.dataInicio} a ${this.dataFim}`;this.consultado=true;},
      error:e=>{this.erro=e.status===403?'Seu perfil não possui permissão para este relatório.':'Não foi possível consultar o faturamento. Revise o período e tente novamente.';},
    });
  }

  exportarCsv():void{
    if(!this.consultado){this.visualizar();return;}
    const cols=[{k:'mes',t:'Mês'},...this.colunas.map(c=>({k:c.campo,t:c.titulo}))];
    const csv=[cols.map(c=>c.t),...this.linhas.map(l=>cols.map(c=>String(l[c.k as keyof LinhaFaturamento]??0)))].map(r=>r.map(v=>`"${v.replaceAll('"','""')}"`).join(';')).join('\r\n');
    this.baixar(new Blob(['\ufeff',csv],{type:'text/csv;charset=utf-8'}),'faturamento.csv');
  }

  baixarPdf():void{
    if(!this.consultado){this.visualizar();return;}
    this.erro='';this.carregando=true;
    this.relatorios.faturamentoPdf({dataInicio:this.dataInicio,dataFim:this.dataFim,tipoRelatorio:this.tipoRelatorio}).pipe(finalize(()=>this.carregando=false)).subscribe({
      next:blob=>{if(!blob.type.includes('pdf')){this.erro='O servidor não retornou um PDF válido.';return;}this.fecharPdf();this.pdfUrl=URL.createObjectURL(blob);this.pdfSeguro=this.sanitizer.bypassSecurityTrustResourceUrl(this.pdfUrl);this.previewOverlay=this.overlay.create({hasBackdrop:true,backdropClass:'cdk-overlay-dark-backdrop',panelClass:'faturamento-preview-pane',width:'min(1200px, calc(100vw - 32px))',height:'min(805px, calc(100dvh - 32px))',positionStrategy:this.overlay.position().global().centerHorizontally().centerVertically(),scrollStrategy:this.overlay.scrollStrategies.block()});this.previewOverlay.attach(new TemplatePortal(this.pdfPortal,this.viewContainer));this.previewOverlay.backdropClick().subscribe(()=>this.fecharPdf());this.previewOverlay.keydownEvents().subscribe(e=>{if(e.key==='Escape')this.fecharPdf();});},
      error:e=>{this.erro=e.status===403?'Seu perfil não possui permissão para emitir este relatório.':'Não foi possível gerar o PDF. Tente novamente.';},
    });
  }

  fecharPdf():void{this.previewOverlay?.dispose();this.previewOverlay=undefined;if(this.pdfUrl)URL.revokeObjectURL(this.pdfUrl);this.pdfUrl=null;this.pdfSeguro=null;}
  resetar():void{this.setPeriodo('MES');this.tipoRelatorio='REAL_FISCAL';this.linhas=[];this.consultado=false;this.erro='';}
  valor(l:LinhaFaturamento,c:Coluna):number{return Number(l[c.campo]??0);}
  private baixar(blob:Blob,nome:string):void{const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=nome;a.click();URL.revokeObjectURL(url);}
  private primeiroDiaMes():string{const d=new Date();d.setDate(1);return this.iso(d);}
  private hoje():string{return this.iso(new Date());}
  private iso(d:Date):string{return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;}
  ngOnDestroy():void{this.fecharPdf();}
}
