import { CommonModule } from '@angular/common';
import { Component, Input, OnDestroy, OnInit, TemplateRef, ViewChild, ViewContainerRef, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Overlay, OverlayRef } from '@angular/cdk/overlay';
import { TemplatePortal } from '@angular/cdk/portal';
import { finalize } from 'rxjs/operators';
import { RelatoriosService } from '../relatorios.service';

type Opcao={id:number;nome:string};
type LinhaPatio={id:number;numeroOrcamento:string;placa:string;veiculo:string;cliente:string;orcamentista:string;situacao:string;status:string;funcionario:string;servicos:string;pecas:string;duracao:string};

@Component({selector:'app-relatorio-patio',standalone:true,imports:[CommonModule,FormsModule],templateUrl:'./relatorio-patio.html',styleUrl:'./relatorio-patio.scss'})
export class RelatorioPatio implements OnInit,OnDestroy {
  @Input() empresaId='';
  private readonly service=inject(RelatoriosService);private readonly overlay=inject(Overlay);private readonly view=inject(ViewContainerRef);
  @ViewChild('pdfPortal',{static:true}) pdfPortal!:TemplateRef<unknown>;private pdfOverlay?:OverlayRef;
  readonly ordenacoes=[{value:'PLACA',label:'Placa'},{value:'ENTRADA',label:'Data de entrada'},{value:'ENTREGA',label:'Data de entrega'},{value:'CLIENTE',label:'Cliente'}];
  dataInicio=this.primeiroDiaMes();dataFim=this.hoje();dataReferencia='ENTRADA';ordenarPor='PLACA';
  opcoes:{clientes:Opcao[];veiculos:Opcao[];situacoes:Opcao[];status:Opcao[];funcionarios:Opcao[]}={clientes:[],veiculos:[],situacoes:[],status:[],funcionarios:[]};
  clienteIds:number[]=[];veiculoIds:number[]=[];situacaoIds:number[]=[];statusIds:number[]=[];orcamentistaIds:number[]=[];funcionarioIds:number[]=[];
  linhas:LinhaPatio[]=[];consultado=false;mostrarLista=false;carregando=false;erro='';pdfUrl:string|null=null;emissao='';horaEmissao='';
  ngOnInit():void{this.service.patioOpcoes().subscribe({next:r=>{const d=(r as any)?.data??r;this.opcoes={clientes:d.clientes??[],veiculos:d.veiculos??[],situacoes:d.situacoes??[],status:d.status??[],funcionarios:d.funcionarios??[]};},error:()=>this.erro='Não foi possível carregar as opções do relatório.'});}
  get periodo():string{return `${this.dataInicio} a ${this.dataFim}`;}
  setPeriodo(p:'HOJE'|'ONTEM'|'7'|'30'|'MES'):void{const d=new Date();if(p==='HOJE')this.dataInicio=this.dataFim=this.iso(d);else if(p==='ONTEM'){d.setDate(d.getDate()-1);this.dataInicio=this.dataFim=this.iso(d);}else if(p==='7'||p==='30'){d.setDate(d.getDate()-(Number(p)-1));this.dataInicio=this.iso(d);this.dataFim=this.hoje();}else{this.dataInicio=this.primeiroDiaMes();this.dataFim=this.hoje();}}
  consultar():void{this.erro='';if(!this.dataInicio||!this.dataFim||this.dataInicio>this.dataFim){this.erro='Informe um período válido.';return;}this.carregando=true;this.service.patio(this.params()).pipe(finalize(()=>this.carregando=false)).subscribe({next:r=>{const b=(r as any)?.data??r;this.linhas=b?.linhas??[];this.consultado=true;this.mostrarLista=true;},error:e=>this.erro=e.status===403?'Seu perfil não possui permissão para este relatório.':'Não foi possível consultar os veículos do pátio.'});}
  exibirLista():void{if(!this.consultado){this.consultar();return;}this.mostrarLista=true;document.querySelector('.patio-results')?.scrollIntoView({behavior:'smooth',block:'start'});}
  exportarCsv():void{if(!this.consultado){this.consultar();return;}const cols=['Orçamento','Placa','Veículo','Cliente','Orçamentista','Situação','Status','Funcionário','Serviço','Peça','Duração'];const csv=[cols,...this.linhas.map(l=>[l.numeroOrcamento,l.placa,l.veiculo,l.cliente,l.orcamentista,l.situacao,l.status,l.funcionario,l.servicos,l.pecas,l.duracao])].map(row=>row.map(x=>`"${String(x??'').replaceAll('"','""')}"`).join(';')).join('\r\n');this.baixar(new Blob(['\ufeff',csv],{type:'text/csv;charset=utf-8'}),'relatorio-gestao-patio.csv');}
  baixarPdf():void{if(!this.consultado){this.consultar();return;}this.carregando=true;this.service.patioPdf(this.params()).pipe(finalize(()=>this.carregando=false)).subscribe({next:b=>{this.fecharPdf();this.pdfUrl=URL.createObjectURL(b);const agora=new Date();this.emissao=this.formatarData(this.iso(agora));this.horaEmissao=agora.toLocaleTimeString('pt-BR',{hour12:false});this.pdfOverlay=this.overlay.create({hasBackdrop:true,backdropClass:'cdk-overlay-dark-backdrop',panelClass:'patio-report-preview',width:'min(1200px, calc(100vw - 32px))',height:'min(805px, calc(100dvh - 32px))',positionStrategy:this.overlay.position().global().centerHorizontally().centerVertically(),scrollStrategy:this.overlay.scrollStrategies.block()});this.pdfOverlay.attach(new TemplatePortal(this.pdfPortal,this.view));this.pdfOverlay.backdropClick().subscribe(()=>this.fecharPdf());this.pdfOverlay.keydownEvents().subscribe(e=>{if(e.key==='Escape')this.fecharPdf();});},error:()=>this.erro='Não foi possível gerar o PDF do pátio.'});}
  alternar(ids:number[],id:number,checked:boolean):number[]{return checked?[...new Set([...ids,id])]:ids.filter(x=>x!==id);}
  selecionar(ids:number[],id:number,checked:boolean,event:Event):number[]{const atualizados=this.alternar(ids,id,checked);(event.target as HTMLElement).closest('details')?.removeAttribute('open');return atualizados;}
  rotulo(ids:number[],lista:Opcao[],padrao:string):string{const nomes=lista.filter(o=>ids.includes(o.id)).map(o=>o.nome);return nomes.length?nomes.join(', '):padrao;}
  formatarData(valor:string):string{const [ano,mes,dia]=valor.split('-');return `${dia}/${mes}/${ano}`;}
  fecharPdf():void{this.pdfOverlay?.dispose();this.pdfOverlay=undefined;if(this.pdfUrl)URL.revokeObjectURL(this.pdfUrl);this.pdfUrl=null;}
  resetar():void{this.setPeriodo('MES');this.dataReferencia='ENTRADA';this.ordenarPor='PLACA';this.clienteIds=[];this.veiculoIds=[];this.situacaoIds=[];this.statusIds=[];this.orcamentistaIds=[];this.funcionarioIds=[];this.linhas=[];this.consultado=false;this.mostrarLista=false;this.erro='';}
  ngOnDestroy():void{this.fecharPdf();}
  private params():Record<string,unknown>{return{dataInicio:this.dataInicio,dataFim:this.dataFim,dataReferencia:this.dataReferencia,ordenarPor:this.ordenarPor,clienteIds:this.clienteIds,veiculoIds:this.veiculoIds,situacaoIds:this.situacaoIds,statusIds:this.statusIds,orcamentistaIds:this.orcamentistaIds,funcionarioIds:this.funcionarioIds};}
  private baixar(b:Blob,n:string):void{const u=URL.createObjectURL(b);const a=document.createElement('a');a.href=u;a.download=n;a.click();URL.revokeObjectURL(u);}
  private primeiroDiaMes():string{const d=new Date();d.setDate(1);return this.iso(d);}private hoje():string{return this.iso(new Date());}private iso(d:Date):string{return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;}
}

