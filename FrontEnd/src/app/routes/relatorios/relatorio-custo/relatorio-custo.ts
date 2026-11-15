import { CommonModule } from '@angular/common';
import { Component, Input, OnDestroy, TemplateRef, ViewChild, ViewContainerRef, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { A11yModule } from '@angular/cdk/a11y';
import { Overlay, OverlayRef } from '@angular/cdk/overlay';
import { TemplatePortal } from '@angular/cdk/portal';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { finalize } from 'rxjs/operators';
import { RelatoriosService } from '../relatorios.service';

type LinhaCusto = { id:number; codigo:string; descricao:string; numeroOs:string; tipoOs:string; dataReferencia:string; quantidade:number; custoTotal:number; vendaTotal:number; resultado:number; valor:number; planoContas:string; numeroTitulo:string };

@Component({
  selector: 'app-relatorio-custo',
  standalone: true,
  imports: [CommonModule, FormsModule, A11yModule],
  templateUrl: './relatorio-custo.html',
  styleUrl: './relatorio-custo.scss',
})
export class RelatorioCusto implements OnDestroy {
  @Input() empresaId = '';
  private readonly relatorios=inject(RelatoriosService);
  private readonly overlay=inject(Overlay);
  private readonly view=inject(ViewContainerRef);
  private readonly sanitizer=inject(DomSanitizer);
  private previewOverlay?:OverlayRef;
  @ViewChild('pdfPortal',{static:true}) pdfPortal!:TemplateRef<unknown>;

  readonly modelos=[
    {value:'CUSTO_VENDA_PECAS',label:'Custo x venda de peças',description:'Compare o custo das peças aplicadas com o valor vendido.'},
    {value:'CUSTO_FIXO',label:'Custo fixo',description:'Consulte despesas classificadas como fixas no plano de contas.'},
    {value:'CUSTO_VARIAVEL',label:'Custo variável',description:'Consulte despesas classificadas como variáveis no plano de contas.'},
    {value:'CUSTO_GERAL',label:'Custo geral',description:'Consulte as despesas do período independentemente da classificação.'},
  ];
  readonly tiposOS=[
    {value:'ORCAMENTO',label:'Orçamento'},{value:'GARANTIA',label:'Garantia'},{value:'REPARO',label:'Retorno'},
    {value:'CORTESIA',label:'Cortesia'},{value:'PERDA_TOTAL',label:'Perda total'},{value:'REVISAO',label:'Revisão'},
  ];
  readonly datas=[{value:'EMISSAO',label:'Emissão'},{value:'VENCIMENTO',label:'Vencimento'},{value:'PAGAMENTO',label:'Pagamento'}];
  readonly situacoes=[{value:'ABERTO',label:'Em aberto'},{value:'LIQUIDADO',label:'Liquidado'}];
  modelo='CUSTO_VENDA_PECAS';
  dataInicio=this.primeiroDiaMes();dataFim=this.hoje();dataReferencia='EMISSAO';
  tiposSelecionados=this.tiposOS.map(x=>x.value);
  situacoesSelecionadas=['ABERTO'];
  linhas:LinhaCusto[]=[];total=0;periodo='';erro='';carregando=false;consultado=false;
  pdfUrl:string|null=null;pdfSeguro:SafeResourceUrl|null=null;
  get ehVenda():boolean{return this.modelo==='CUSTO_VENDA_PECAS';}
  get titulo():string{return this.modelos.find(x=>x.value===this.modelo)?.label??'Custo';}

  setPeriodo(preset:'HOJE'|'ONTEM'|'7'|'30'|'MES'):void{const d=new Date();if(preset==='HOJE')this.dataInicio=this.dataFim=this.iso(d);else if(preset==='ONTEM'){d.setDate(d.getDate()-1);this.dataInicio=this.dataFim=this.iso(d);}else if(preset==='7'||preset==='30'){d.setDate(d.getDate()-(Number(preset)-1));this.dataInicio=this.iso(d);this.dataFim=this.hoje();}else{this.dataInicio=this.primeiroDiaMes();this.dataFim=this.hoje();}}
  alternarTipo(value:string,checked:boolean):void{this.tiposSelecionados=checked?[...new Set([...this.tiposSelecionados,value])]:this.tiposSelecionados.filter(x=>x!==value);}
  alternarSituacao(value:string):void{this.situacoesSelecionadas=this.situacoesSelecionadas.includes(value)?this.situacoesSelecionadas.filter(x=>x!==value):[...this.situacoesSelecionadas,value];}
  visualizar():void{this.erro='';if(!this.dataInicio||!this.dataFim||this.dataInicio>this.dataFim){this.erro='Informe um período válido.';return;}if(this.ehVenda&&!this.tiposSelecionados.length){this.erro='Selecione ao menos um tipo de O.S.';return;}if(!this.ehVenda&&!this.situacoesSelecionadas.length){this.erro='Selecione ao menos uma situação.';return;}this.carregando=true;this.consultado=false;this.linhas=[];this.relatorios.custo({modelo:this.modelo,dataInicio:this.dataInicio,dataFim:this.dataFim,dataReferencia:this.dataReferencia,tiposOS:this.ehVenda?this.tiposSelecionados:undefined,situacoes:this.ehVenda?undefined:this.situacoesSelecionadas}).pipe(finalize(()=>this.carregando=false)).subscribe({next:r=>{const body=(r as any)?.data??r;this.linhas=body?.linhas??[];this.total=Number(body?.total??0);this.periodo=body?.periodo??`${this.dataInicio} a ${this.dataFim}`;this.consultado=true;},error:e=>{this.erro=e.status===403?'Seu perfil não possui permissão para este relatório.':'Não foi possível consultar os custos. Revise os filtros e tente novamente.';}});}
  exportarCsv():void{if(!this.consultado){this.visualizar();return;}const cols=this.ehVenda?['Código','Peça','O.S.','Tipo O.S.','Quantidade','Custo','Venda','Resultado']:['Código','Descrição','Plano de contas','Título','Data','Valor'];const rows=this.linhas.map(l=>this.ehVenda?[l.codigo,l.descricao,l.numeroOs,l.tipoOs,l.quantidade,l.custoTotal,l.vendaTotal,l.resultado]:[l.codigo,l.descricao,l.planoContas,l.numeroTitulo,l.dataReferencia,l.valor]);const csv=[cols,...rows].map(r=>r.map(v=>`"${String(v??'').replaceAll('"','""')}"`).join(';')).join('\r\n');this.baixar(new Blob(['\ufeff',csv],{type:'text/csv;charset=utf-8'}),'relatorio-custo.csv');}
  baixarPdf():void{if(!this.consultado){this.visualizar();return;}this.erro='';this.carregando=true;this.relatorios.custoPdf({modelo:this.modelo,dataInicio:this.dataInicio,dataFim:this.dataFim,dataReferencia:this.dataReferencia,tiposOS:this.ehVenda?this.tiposSelecionados:undefined,situacoes:this.ehVenda?undefined:this.situacoesSelecionadas}).pipe(finalize(()=>this.carregando=false)).subscribe({next:blob=>{if(!blob.type.includes('pdf')){this.erro='O servidor não retornou um PDF válido.';return;}this.fecharPdf();this.pdfUrl=URL.createObjectURL(blob);this.pdfSeguro=this.sanitizer.bypassSecurityTrustResourceUrl(this.pdfUrl);this.previewOverlay=this.overlay.create({hasBackdrop:true,backdropClass:'cdk-overlay-dark-backdrop',panelClass:'custo-preview-pane',width:'min(1200px, calc(100vw - 32px))',height:'min(805px, calc(100dvh - 32px))',positionStrategy:this.overlay.position().global().centerHorizontally().centerVertically(),scrollStrategy:this.overlay.scrollStrategies.block()});this.previewOverlay.attach(new TemplatePortal(this.pdfPortal,this.view));this.previewOverlay.backdropClick().subscribe(()=>this.fecharPdf());this.previewOverlay.keydownEvents().subscribe(e=>{if(e.key==='Escape')this.fecharPdf();});},error:e=>{this.erro=e.status===403?'Seu perfil não possui permissão para emitir este relatório.':'Não foi possível gerar o PDF. Tente novamente.';}});}
  fecharPdf():void{this.previewOverlay?.dispose();this.previewOverlay=undefined;if(this.pdfUrl)URL.revokeObjectURL(this.pdfUrl);this.pdfUrl=null;this.pdfSeguro=null;}
  resetar():void{this.setPeriodo('MES');this.modelo='CUSTO_VENDA_PECAS';this.dataReferencia='EMISSAO';this.tiposSelecionados=this.tiposOS.map(x=>x.value);this.situacoesSelecionadas=['ABERTO'];this.linhas=[];this.consultado=false;this.erro='';}
  moeda(n:number|null|undefined):string{return new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(Number(n??0));}
  ngOnDestroy():void{this.fecharPdf();}
  private baixar(blob:Blob,nome:string):void{const u=URL.createObjectURL(blob);const a=document.createElement('a');a.href=u;a.download=nome;a.click();URL.revokeObjectURL(u);}
  private primeiroDiaMes():string{const d=new Date();d.setDate(1);return this.iso(d);}
  private hoje():string{return this.iso(new Date());}
  private iso(d:Date):string{return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;}
}
