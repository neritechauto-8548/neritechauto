import { CommonModule } from '@angular/common';
import { Component, Input, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs/operators';
import { RelatoriosService } from '../relatorios.service';

type Linha={produtoId:number;descricao:string;codigo:string;codigoFabricante:string;fabricante:string;localizacao:string;saldo:number;precoCusto:number;custoReal:number;precoVenda:number;aplicacao:string;cfop:string;ativo:boolean};
type Grupo={id:number;nome:string};
@Component({selector:'app-relatorio-pecas',standalone:true,imports:[CommonModule,FormsModule],templateUrl:'./relatorio-pecas.html',styleUrl:'./relatorio-pecas.scss'})
export class RelatorioPecas implements OnInit{
  @Input()empresaId='';private readonly service=inject(RelatoriosService);opcoes:{empresaId:number;empresaNome:string;fabricantes:string[];subgrupos:Grupo[]}={empresaId:0,empresaNome:'',fabricantes:[],subgrupos:[]};
  descricao='';subgrupoIds:number[]=[];fabricantesSelecionados:string[]=[];ordenarPor:'DESCRICAO'|'CODIGO'|'LOCALIZACAO'='DESCRICAO';ocultarEstoqueZerado=false;detalharPecas=false;exibirAplicacao=false;exibirCustoReal=false;exibirCfop=false;localizacaoDe='';localizacaoAte='';linhas:Linha[]=[];consultado=false;carregando=false;erro='';
  ngOnInit():void{this.service.pecasOpcoes().subscribe({next:r=>this.opcoes=r?.data??r,error:()=>this.erro='Não foi possível carregar os filtros de peças.'});}
  parametros():Record<string,unknown>{return{descricao:this.descricao,subgrupoIds:this.subgrupoIds.length?this.subgrupoIds:undefined,fabricantes:this.fabricantesSelecionados.length?this.fabricantesSelecionados:undefined,ordenarPor:this.ordenarPor,ocultarEstoqueZerado:this.ocultarEstoqueZerado,detalharPecas:this.detalharPecas,exibirAplicacao:this.exibirAplicacao,exibirCustoReal:this.exibirCustoReal,exibirCfop:this.exibirCfop,localizacaoDe:this.localizacaoDe||undefined,localizacaoAte:this.localizacaoAte||undefined,empresaIds:[this.opcoes.empresaId]};}
  visualizar():void{this.erro='';this.consultado=false;this.carregando=true;this.service.pecas(this.parametros()).pipe(finalize(()=>this.carregando=false)).subscribe({next:r=>{const d=r?.data??r;this.linhas=d.linhas??[];this.consultado=true;},error:e=>this.erro=e.error?.message??'Não foi possível consultar as peças.'});}
  exportarCsv():void{if(!this.consultado)return;const h=['Descrição','Código interno','Código fabricante','Fabricante','Localização','Saldo','Preço de custo',...(this.exibirCustoReal?['Custo real']:[]),'Preço de venda',...(this.exibirAplicacao?['Aplicação']:[]),...(this.exibirCfop?['CFOP']:[])],rows=this.linhas.map(x=>[x.descricao,x.codigo,x.codigoFabricante,x.fabricante,x.localizacao,x.saldo,x.precoCusto,...(this.exibirCustoReal?[x.custoReal]:[]),x.precoVenda,...(this.exibirAplicacao?[x.aplicacao]:[]),...(this.exibirCfop?[x.cfop]:[])]);const csv=[h,...rows].map(r=>r.map(v=>`"${String(v??'').replaceAll('"','""')}"`).join(';')).join('\r\n');this.baixar(new Blob(['\ufeff',csv],{type:'text/csv;charset=utf-8'}),'pecas.csv');}
  baixarPdf():void{if(!this.consultado){this.erro='Visualize antes de gerar o PDF.';return;}this.carregando=true;this.service.pecasPdf(this.parametros()).pipe(finalize(()=>this.carregando=false)).subscribe({next:b=>this.baixar(b,'pecas.pdf'),error:e=>this.erro=e.error?.message??'Não foi possível gerar o PDF.'});}
  resetar():void{this.descricao='';this.subgrupoIds=[];this.fabricantesSelecionados=[];this.ordenarPor='DESCRICAO';this.ocultarEstoqueZerado=false;this.detalharPecas=false;this.exibirAplicacao=false;this.exibirCustoReal=false;this.exibirCfop=false;this.localizacaoDe=this.localizacaoAte='';this.linhas=[];this.consultado=false;this.erro='';}
  private baixar(b:Blob,n:string):void{const u=URL.createObjectURL(b),a=document.createElement('a');a.href=u;a.download=n;a.click();URL.revokeObjectURL(u);}
}
