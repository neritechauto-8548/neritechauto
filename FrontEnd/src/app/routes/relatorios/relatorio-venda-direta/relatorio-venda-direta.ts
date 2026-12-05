import { CommonModule } from '@angular/common';
import { Component, Input, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MultiSelectModule } from 'primeng/multiselect';
import { finalize } from 'rxjs/operators';
import { RelatoriosService } from '../relatorios.service';

type OpcaoVD = { id: number; nome: string };
type LinhaVD = { id: number|null; numeroOS: string; cliente: string; vendedor: string; dataReferencia: string; situacao: string; valorTotal: number; quantidadeItens: number; produtos: string; quantidadeVendas: number };

@Component({ selector:'app-relatorio-venda-direta', standalone:true, imports:[CommonModule,FormsModule,MultiSelectModule], templateUrl:'./relatorio-venda-direta.html', styleUrl:'./relatorio-venda-direta.scss' })
export class RelatorioVendaDireta implements OnInit {
  @Input() empresaId='';
  private readonly service=inject(RelatoriosService);
  readonly atalhos=['Hoje','Ontem','Últimos 7 dias','Últimos 30 dias','Este mês','Personalizado'];
  readonly referencias=[
    {value:'VENDA',label:'Venda',disponivel:false,motivo:'O sistema ainda não registra uma data própria de venda.'},
    {value:'AUTORIZACAO',label:'Autorização',disponivel:true,motivo:''},
    {value:'CANCELAMENTO',label:'Cancelamento',disponivel:false,motivo:'O sistema ainda não registra uma data própria de cancelamento.'},
    {value:'CRIACAO',label:'Criação',disponivel:true,motivo:''},
  ];
  readonly etiquetasDisponiveis=false;
  readonly modelos=[{value:'RESUMO',label:'Resumo de vendas'},{value:'TOTAL_VENDA',label:'Total por venda'},{value:'VENDEDOR',label:'Vendedor'}];
  readonly situacoes=[{value:'ABERTA',label:'Abertas'},{value:'AUTORIZADA',label:'Autorizadas'},{value:'CANCELADA',label:'Canceladas'}];
  dataInicio=this.primeiroDiaMes(); dataFim=this.hoje(); atalhoSelecionado='Personalizado'; dataReferencia='AUTORIZACAO'; modelo='TOTAL_VENDA'; situacoesSelecionadas=['AUTORIZADA']; filtrosAvancados=true;
  opcoes:{empresaNome:string;vendedores:OpcaoVD[];clientes:OpcaoVD[];etiquetas:OpcaoVD[]}={empresaNome:'',vendedores:[],clientes:[],etiquetas:[]};
  vendedorIds:number[]=[];clienteIds:number[]=[];etiquetaIds:number[]=[];linhas:LinhaVD[]=[];total=0;consultado=false;carregando=false;erro='';
  ngOnInit():void{this.service.vendaDiretaOpcoes().subscribe({next:r=>this.opcoes=r?.data??r,error:e=>this.erro=e.status===403?'Seu perfil não possui permissão para este relatório.':'Não foi possível carregar as opções da venda direta.'});}
  aplicarAtalho(nome:string):void{this.atalhoSelecionado=nome;if(nome==='Personalizado')return;const fim=new Date();fim.setHours(0,0,0,0);const inicio=new Date(fim);if(nome==='Ontem'){inicio.setDate(inicio.getDate()-1);fim.setDate(fim.getDate()-1);}else if(nome==='Últimos 7 dias')inicio.setDate(inicio.getDate()-6);else if(nome==='Últimos 30 dias')inicio.setDate(inicio.getDate()-29);else if(nome==='Este mês'){inicio.setDate(1);fim.setMonth(fim.getMonth()+1,0);}this.dataInicio=this.iso(inicio);this.dataFim=this.iso(fim);this.consultado=false;}
  alternar(lista:string[],valor:string,marcado:boolean):string[]{return marcado?[...new Set([...lista,valor])]:lista.filter(x=>x!==valor);}
  consultar():void{this.erro='';this.consultado=false;if(!this.dataInicio||!this.dataFim||this.dataInicio>this.dataFim){this.erro='Informe um período válido.';return;}if(!this.periodoNoMaximoDozeMeses()){this.erro='O período deve ser de até 12 meses.';return;}if(!this.situacoesSelecionadas.length){this.erro='Selecione ao menos uma situação.';return;}this.carregando=true;this.service.vendaDireta(this.parametros()).pipe(finalize(()=>this.carregando=false)).subscribe({next:r=>{const b=r?.data??r;this.linhas=b.linhas??[];this.total=Number(b.total??0);this.consultado=true;},error:e=>this.erro=e.status===403?'Seu perfil não possui permissão para este relatório.':(e.error?.message??'Não foi possível consultar as vendas diretas.')});}
  baixarPdf():void{if(!this.consultado){this.erro='Visualize o relatório antes de baixar o PDF.';return;}this.carregando=true;this.service.vendaDiretaPdf(this.parametros()).pipe(finalize(()=>this.carregando=false)).subscribe({next:b=>{const u=URL.createObjectURL(b);const a=document.createElement('a');a.href=u;a.download='relatorio-venda-direta.pdf';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);},error:e=>this.erro=e.error?.message??'Não foi possível gerar o PDF.'});}
  exportarCsv():void{if(!this.consultado){this.erro='Visualize o relatório antes de exportar.';return;}const head=['O.S.','Cliente','Vendedor','Data','Situação','Quantidade de itens','Produtos','Total da venda'];const rows=this.linhas.map(l=>[l.numeroOS,l.cliente,l.vendedor,l.dataReferencia,l.situacao,l.quantidadeItens,l.produtos,l.valorTotal]);const csv=[head,...rows].map(r=>r.map(v=>this.celulaCsv(v)).join(';')).join('\r\n');const u=URL.createObjectURL(new Blob(['\ufeff',csv],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=u;a.download='relatorio-venda-direta.csv';a.click();URL.revokeObjectURL(u);}
  resetar():void{this.dataInicio=this.primeiroDiaMes();this.dataFim=this.hoje();this.atalhoSelecionado='Personalizado';this.dataReferencia='AUTORIZACAO';this.modelo='TOTAL_VENDA';this.situacoesSelecionadas=['AUTORIZADA'];this.vendedorIds=[];this.clienteIds=[];this.etiquetaIds=[];this.linhas=[];this.total=0;this.consultado=false;this.erro='';}
  private parametros():Record<string,unknown>{return{dataInicio:this.dataInicio,dataFim:this.dataFim,dataReferencia:this.dataReferencia,modelo:this.modelo,situacoes:this.situacoesSelecionadas,vendedorIds:this.vendedorIds,clienteIds:this.clienteIds,etiquetaIds:this.etiquetaIds};}
  private periodoNoMaximoDozeMeses():boolean{const inicio=new Date(`${this.dataInicio}T00:00:00`);const fim=new Date(`${this.dataFim}T00:00:00`);if(Number.isNaN(inicio.getTime())||Number.isNaN(fim.getTime()))return false;const limite=new Date(inicio);limite.setFullYear(limite.getFullYear()+1);limite.setDate(limite.getDate()-1);return fim<=limite;}
  private celulaCsv(valor:unknown):string{let texto=String(valor??'');if(typeof valor==='string'&&/^[=+\-@\t\r]/.test(texto))texto=`'${texto}`;return`"${texto.replaceAll('"','""')}"`;}
  private hoje():string{return this.iso(new Date());} private primeiroDiaMes():string{const d=new Date();return this.iso(new Date(d.getFullYear(),d.getMonth(),1));} private iso(d:Date):string{return`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;}
}
