import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { finalize } from 'rxjs/operators';
import { RelatoriosService } from '../relatorios.service';

type OpcaoCaixa={id:number;nome:string};type PlanoCaixa={id:number;codigo:string;nome:string};
type LinhaCaixa={id:number;grupo:string;contaBancaria:string;data:string;tipo:string;descricao:string;documento:string;tipoDocumento:string;codigoPlano:string;plano:string;entrada:number;saida:number;saldoAnterior:number|null;saldoAtual:number|null;estornada:boolean;contabiliza:boolean};

@Component({selector:'app-relatorio-movimento-caixa-grupo',standalone:true,imports:[CommonModule,FormsModule],templateUrl:'./relatorio-movimento-caixa-grupo.html',styleUrl:'./relatorio-movimento-caixa-grupo.scss'})
export class RelatorioMovimentoCaixaGrupo implements OnInit,OnDestroy{
  private readonly service=inject(RelatoriosService);private readonly sanitizer=inject(DomSanitizer);
  opcoes:{empresaId:number;empresa:string;contasBancarias:OpcaoCaixa[];tiposDocumento:OpcaoCaixa[];planos:PlanoCaixa[]}={empresaId:0,empresa:'',contasBancarias:[],tiposDocumento:[],planos:[]};
  dataInicio=this.inicioMes();dataFim=this.hoje();dataReferencia='LANCAMENTO';modelo='GERAL';tipoMovimento='GERAL';naoExibirSaldoAnterior=false;naoContabilizarEstorno=false;contaBancariaIds:number[]=[];tipoDocumentoIds:number[]=[];planoIds:number[]=[];filtrosAvancados=true;
  linhas:LinhaCaixa[]=[];resultado:any;consultado=false;carregando=false;erro='';previewUrl='';previewSeguro?:SafeResourceUrl;
  ngOnInit():void{this.service.movimentoCaixaOpcoes().subscribe({next:(r:any)=>this.opcoes=r?.data??r,error:(e:any)=>this.erro=e.error?.message??'Não foi possível carregar as contas bancárias.'});}
  ngOnDestroy():void{this.fecharPreview();}
  definirPeriodo(p:'HOJE'|'ONTEM'|'7'|'30'|'MES'):void{const d=new Date();if(p==='HOJE'){this.dataInicio=this.dataFim=this.iso(d);return;}if(p==='ONTEM'){d.setDate(d.getDate()-1);this.dataInicio=this.dataFim=this.iso(d);return;}if(p==='MES'){this.dataInicio=this.iso(new Date(d.getFullYear(),d.getMonth(),1));this.dataFim=this.iso(d);return;}const i=new Date(d);i.setDate(d.getDate()-Number(p)+1);this.dataInicio=this.iso(i);this.dataFim=this.iso(d);}
  parametros():Record<string,unknown>{return{dataInicio:this.dataInicio,dataFim:this.dataFim,dataReferencia:this.dataReferencia,modelo:this.modelo,tipoMovimento:this.tipoMovimento,naoExibirSaldoAnterior:this.naoExibirSaldoAnterior,naoContabilizarEstorno:this.naoContabilizarEstorno,contaBancariaIds:this.contaBancariaIds,tipoDocumentoIds:this.tipoDocumentoIds,planoIds:this.planoIds};}
  consultar():void{this.erro='';if(!this.contaBancariaIds.length){this.erro='Selecione ao menos uma conta bancária.';return;}this.consultado=false;this.carregando=true;this.service.movimentoCaixa(this.parametros()).pipe(finalize(()=>this.carregando=false)).subscribe({next:(r:any)=>{const d=r?.data??r;this.linhas=d.linhas??[];this.resultado=d;this.consultado=true;},error:(e:any)=>this.erro=e.error?.message??'Não foi possível consultar os movimentos.'});}
  exportarCsv():void{this.erro='';if(!this.contaBancariaIds.length){this.erro='Selecione ao menos uma conta bancária.';return;}this.carregando=true;this.service.movimentoCaixaCsv(this.parametros()).pipe(finalize(()=>this.carregando=false)).subscribe({next:b=>this.baixar(b,'movimento-de-caixa.csv'),error:(e:any)=>this.erro=e.error?.message??'Não foi possível exportar o CSV.'});}
  visualizarPdf():void{this.erro='';if(!this.contaBancariaIds.length){this.erro='Selecione ao menos uma conta bancária.';return;}this.carregando=true;this.service.movimentoCaixaPdf(this.parametros()).pipe(finalize(()=>this.carregando=false)).subscribe({next:b=>{this.fecharPreview();this.previewUrl=URL.createObjectURL(b);this.previewSeguro=this.sanitizer.bypassSecurityTrustResourceUrl(this.previewUrl);},error:(e:any)=>this.erro=e.error?.message??'Não foi possível gerar a pré-visualização PDF.'});}
  baixarPdf():void{if(!this.consultado){this.erro='Visualize os movimentos antes de baixar o PDF.';return;}this.carregando=true;this.service.movimentoCaixaPdf(this.parametros()).pipe(finalize(()=>this.carregando=false)).subscribe({next:b=>this.baixar(b,'movimento-de-caixa.pdf'),error:(e:any)=>this.erro=e.error?.message??'Não foi possível gerar o PDF.'});}
  resetar():void{this.dataInicio=this.inicioMes();this.dataFim=this.hoje();this.dataReferencia='LANCAMENTO';this.modelo='GERAL';this.tipoMovimento='GERAL';this.naoExibirSaldoAnterior=false;this.naoContabilizarEstorno=false;this.contaBancariaIds=[];this.tipoDocumentoIds=[];this.planoIds=[];this.linhas=[];this.resultado=undefined;this.consultado=false;this.erro='';}
  fecharPreview():void{if(this.previewUrl)URL.revokeObjectURL(this.previewUrl);this.previewUrl='';this.previewSeguro=undefined;}
  private hoje():string{return this.iso(new Date());}private inicioMes():string{const d=new Date();return this.iso(new Date(d.getFullYear(),d.getMonth(),1));}private iso(d:Date):string{return`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;}private baixar(blob:Blob,nome:string):void{const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=nome;a.click();URL.revokeObjectURL(u);}
}
