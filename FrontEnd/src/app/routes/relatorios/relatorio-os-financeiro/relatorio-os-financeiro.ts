import { CommonModule } from '@angular/common';
import { Component, Input, OnDestroy, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MultiSelectModule } from 'primeng/multiselect';
import { finalize } from 'rxjs/operators';
import { RelatoriosService } from '../relatorios.service';

type Opcao = { id:number; nome:string };
type Linha = { id:number; numeroOS:string; cliente:string; placa:string; funcionario:string; dataReferencia:string; situacao:string; quantidadeFinanceiros:number; valorOrdem:number; valorBruto:number; valorLiquido:number; documentos:string; situacaoFinanceira:string };

@Component({selector:'app-relatorio-os-financeiro',standalone:true,imports:[CommonModule,FormsModule,MultiSelectModule],templateUrl:'./relatorio-os-financeiro.html',styleUrl:'./relatorio-os-financeiro.scss'})
export class RelatorioOsFinanceiro implements OnInit,OnDestroy {
  @Input() empresaId='';
  private readonly service=inject(RelatoriosService);
  readonly atalhos=['Hoje','Ontem','Últimos 7 dias','Últimos 30 dias','Este mês','Personalizado'];
  readonly modelos=[{value:'SEM_FINANCEIRO_DIVERGENTE',label:'Sem financeiro ou valor divergente',descricao:'Identifica ordens sem lançamento financeiro ou com valores diferentes.'},{value:'VISAO_GERAL',label:'Visão geral',descricao:'Compara ordens de serviço e seus registros financeiros no período.'}];
  readonly referencias=[{value:'ENTREGA',label:'Entrega'},{value:'AUTORIZACAO',label:'Autorização'},{value:'FECHAMENTO',label:'Fechamento'}];
  readonly valores=[{value:'BRUTO',label:'Valor bruto'},{value:'LIQUIDO',label:'Valor líquido'}];
  dataInicio=this.primeiroDiaMes();dataFim=this.hoje();atalhoSelecionado='Personalizado';modelo='SEM_FINANCEIRO_DIVERGENTE';dataReferencia='ENTREGA';valorComparado='BRUTO';somenteSemFinanceiro=false;filtrosAvancados=true;
  opcoes:{empresaNome:string;funcionarios:Opcao[];tiposDocumento:Opcao[]}={empresaNome:'',funcionarios:[],tiposDocumento:[]};funcionarioIds:number[]=[];tipoDocumentoIds:number[]=[];
  linhas:Linha[]=[];consultado=false;carregando=false;erro='';
  ngOnInit():void{this.service.osFinanceiroOpcoes().subscribe({next:r=>this.opcoes=r?.data??r,error:e=>this.erro=e.status===403?'Seu perfil não possui permissão para este relatório.':'Não foi possível carregar as opções do relatório.'});}
  ngOnDestroy():void{}
  aplicarAtalho(nome:string):void{this.atalhoSelecionado=nome;if(nome==='Personalizado')return;const fim=new Date();fim.setHours(0,0,0,0);const inicio=new Date(fim);if(nome==='Ontem'){inicio.setDate(inicio.getDate()-1);fim.setDate(fim.getDate()-1);}else if(nome==='Últimos 7 dias')inicio.setDate(inicio.getDate()-6);else if(nome==='Últimos 30 dias')inicio.setDate(inicio.getDate()-29);else if(nome==='Este mês'){inicio.setDate(1);fim.setMonth(fim.getMonth()+1,0);}this.dataInicio=this.iso(inicio);this.dataFim=this.iso(fim);this.consultado=false;}
  consultar():void{this.erro='';this.consultado=false;if(!this.dataInicio||!this.dataFim||this.dataInicio>this.dataFim){this.erro='Informe um período válido.';return;}this.carregando=true;this.service.osFinanceiro(this.parametros()).pipe(finalize(()=>this.carregando=false)).subscribe({next:r=>{const b=r?.data??r;this.linhas=b.linhas??[];this.consultado=true;},error:e=>this.erro=e.status===403?'Seu perfil não possui permissão para este relatório.':(e.error?.message??'Não foi possível consultar o comparativo financeiro.')});}
  baixarPdf():void{if(!this.consultado){this.erro='Visualize o relatório antes de baixar o PDF.';return;}this.carregando=true;this.service.osFinanceiroPdf(this.parametros()).pipe(finalize(()=>this.carregando=false)).subscribe({next:b=>{const u=URL.createObjectURL(b);const a=document.createElement('a');a.href=u;a.download='relatorio-os-financeiro.pdf';a.click();URL.revokeObjectURL(u);},error:()=>this.erro='Não foi possível gerar o PDF.'});}
  exportarCsv():void{if(!this.consultado){this.erro='Visualize o relatório antes de exportar.';return;}const cab=['O.S.','Cliente','Placa','Funcionário','Data de referência','Situação da O.S.','Lançamentos financeiros','Valor da O.S.','Valor bruto','Valor líquido','Tipos de documento','Conciliação'];const dados=this.linhas.map(l=>[l.numeroOS,l.cliente,l.placa,l.funcionario,l.dataReferencia,l.situacao,l.quantidadeFinanceiros,l.valorOrdem,l.valorBruto,l.valorLiquido,l.documentos,l.situacaoFinanceira]);const csv=[cab,...dados].map(row=>row.map(v=>`"${String(v??'').replaceAll('"','""')}"`).join(';')).join('\r\n');const u=URL.createObjectURL(new Blob(['\ufeff',csv],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=u;a.download='relatorio-os-financeiro.csv';a.click();URL.revokeObjectURL(u);}
  resetar():void{this.dataInicio=this.primeiroDiaMes();this.dataFim=this.hoje();this.atalhoSelecionado='Personalizado';this.modelo='SEM_FINANCEIRO_DIVERGENTE';this.dataReferencia='ENTREGA';this.valorComparado='BRUTO';this.somenteSemFinanceiro=false;this.funcionarioIds=[];this.tipoDocumentoIds=[];this.linhas=[];this.consultado=false;this.erro='';}
  private parametros():Record<string,unknown>{return{dataInicio:this.dataInicio,dataFim:this.dataFim,modelo:this.modelo,dataReferencia:this.dataReferencia,valorComparado:this.valorComparado,somenteSemFinanceiro:this.somenteSemFinanceiro,funcionarioIds:this.funcionarioIds,tipoDocumentoIds:this.tipoDocumentoIds};}
  private hoje():string{return this.iso(new Date());}private primeiroDiaMes():string{const d=new Date();return this.iso(new Date(d.getFullYear(),d.getMonth(),1));}private iso(d:Date):string{return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;}
}
