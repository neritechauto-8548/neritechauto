import { CommonModule } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs/operators';
import { RelatoriosService } from '../relatorios.service';

type Opcao = { id: number; nome: string };
type Linha = { id:number; numeroTitulo:string; descricao:string; favorecido:string; tipoDocumento:string; dataEmissao:string; dataVencimento:string; dataPagamento:string; valorNominal:number; valorPago:number; valorPendente:number; planoContas:string; contaBancaria:string; status:string; grupo:string };
type Opcoes = { empresaId:number; empresa:string; planos:Opcao[]; documentos:Opcao[]; centros:Opcao[]; contas:Opcao[]; fornecedores:Opcao[]; funcionarios:Opcao[] };

@Component({selector:'app-relatorio-contas-pagar',standalone:true,imports:[CommonModule,FormsModule],templateUrl:'./relatorio-contas-pagar.html',styleUrl:'./relatorio-contas-pagar.scss'})
export class RelatorioContasPagar implements OnInit {
  private readonly service=inject(RelatoriosService);
  opcoes:Opcoes={empresaId:0,empresa:'',planos:[],documentos:[],centros:[],contas:[],fornecedores:[],funcionarios:[]};
  dataInicio=this.dataMesInicio();dataFim=this.dataHoje();dataReferencia='EMISSAO';situacoes=['ABERTO'];modelo='EMISSAO';paisagem=false;
  planoIds:number[]=[];tipoDocumentoIds:number[]=[];centroCustoIds:number[]=[];contaBancariaIds:number[]=[];fornecedorIds:number[]=[];funcionarioIds:number[]=[];
  linhas:Linha[]=[];consultado=false;carregando=false;erro='';filtrosAvancados=true;
  ngOnInit():void{this.service.contasPagarOpcoes().subscribe({next:r=>this.opcoes=r?.data??r,error:e=>this.erro=e.error?.message??'Não foi possível carregar os filtros financeiros.'});}

  definirPeriodo(periodo:'HOJE'|'ONTEM'|'7'|'30'|'MES'):void{const hoje=new Date();if(periodo==='HOJE'){this.dataInicio=this.dataFim=this.iso(hoje);return;}if(periodo==='ONTEM'){hoje.setDate(hoje.getDate()-1);this.dataInicio=this.dataFim=this.iso(hoje);return;}if(periodo==='MES'){this.dataInicio=this.iso(new Date(hoje.getFullYear(),hoje.getMonth(),1));this.dataFim=this.iso(hoje);return;}const dias=Number(periodo);const inicio=new Date(hoje);inicio.setDate(hoje.getDate()-dias+1);this.dataInicio=this.iso(inicio);this.dataFim=this.iso(hoje);}
  parametros():Record<string,unknown>{return{dataInicio:this.dataInicio,dataFim:this.dataFim,dataReferencia:this.dataReferencia,situacoes:this.situacoes,modelo:this.modelo,paisagem:this.paisagem,planoIds:this.planoIds,tipoDocumentoIds:this.tipoDocumentoIds,centroCustoIds:this.centroCustoIds,contaBancariaIds:this.contaBancariaIds,fornecedorIds:this.fornecedorIds,funcionarioIds:this.funcionarioIds};}
  alternarSituacao(situacao:string,marcada:boolean):void{this.situacoes=marcada?[...new Set([...this.situacoes,situacao])]:this.situacoes.filter(atual=>atual!==situacao);}
  visualizar():void{this.erro='';this.consultado=false;this.carregando=true;this.service.contasPagar(this.parametros()).pipe(finalize(()=>this.carregando=false)).subscribe({next:r=>{const d=r?.data??r;this.linhas=d.linhas??[];this.consultado=true;},error:e=>this.erro=e.error?.message??'Não foi possível consultar as contas a pagar.'});}
  baixarPdf():void{if(!this.consultado){this.erro='Visualize o relatório antes de baixar o PDF.';return;}this.carregando=true;this.service.contasPagarPdf(this.parametros()).pipe(finalize(()=>this.carregando=false)).subscribe({next:b=>this.baixar(b,'contas-a-pagar.pdf'),error:e=>this.erro=e.error?.message??'Não foi possível gerar o PDF.'});}
  exportarCsv():void{if(!this.consultado)return;const cab=['Grupo','Título','Descrição','Favorecido','Tipo de documento','Emissão','Vencimento','Pagamento','Valor nominal','Valor pago','Valor pendente','Plano de contas','Conta bancária','Situação'];const linhas=this.linhas.map(l=>[l.grupo,l.numeroTitulo,l.descricao,l.favorecido,l.tipoDocumento,l.dataEmissao,l.dataVencimento,l.dataPagamento,l.valorNominal,l.valorPago,l.valorPendente,l.planoContas,l.contaBancaria,l.status]);const csv=[cab,...linhas].map(row=>row.map(v=>`"${String(v??'').replaceAll('"','""')}"`).join(';')).join('\r\n');this.baixar(new Blob(['\ufeff',csv],{type:'text/csv;charset=utf-8'}),'contas-a-pagar.csv');}
  resetar():void{this.definirPeriodo('MES');this.dataReferencia='EMISSAO';this.situacoes=['ABERTO'];this.modelo='EMISSAO';this.paisagem=false;this.planoIds=[];this.tipoDocumentoIds=[];this.centroCustoIds=[];this.contaBancariaIds=[];this.fornecedorIds=[];this.funcionarioIds=[];this.linhas=[];this.consultado=false;this.erro='';}
  total(campo:'valorNominal'|'valorPago'|'valorPendente'):number{return this.linhas.reduce((s,l)=>s+(Number(l[campo])||0),0);}
  private dataHoje():string{return this.iso(new Date());}private dataMesInicio():string{const h=new Date();return this.iso(new Date(h.getFullYear(),h.getMonth(),1));}
  private iso(d:Date):string{return`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;}
  private baixar(blob:Blob,nome:string):void{const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=nome;a.click();URL.revokeObjectURL(u);}
}
