import { CommonModule } from '@angular/common';
import { Component, Input, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs/operators';
import { RelatoriosService } from '../relatorios.service';

type Linha={id:number;descricao:string;codigo:string;tipo:string;saldo:number;minimo:number;diferenca:number;ativo:boolean};
@Component({selector:'app-relatorio-estoque-minimo',standalone:true,imports:[CommonModule,FormsModule],templateUrl:'./relatorio-estoque-minimo.html',styleUrl:'./relatorio-estoque-minimo.scss'})
export class RelatorioEstoqueMinimo implements OnInit{
  @Input() empresaId='';private readonly service=inject(RelatoriosService);opcoes:{empresaId:number;empresaNome:string}={empresaId:0,empresaNome:''};opcoesCarregando=true;
  incluirPecas=true;incluirInsumos=false;exibirNoMinimo=false;exibirAbaixo=false;itensAtivos=true;itensInativos=false;minimoMaiorZero=true;minimoIgualZero=false;filtrarPor='';valorFiltro='';linhas:Linha[]=[];consultado=false;carregando=false;erro='';
  ngOnInit():void{this.service.estoqueMinimoOpcoes().subscribe({next:r=>{this.opcoes=r?.data??r;this.opcoesCarregando=false;},error:()=>{this.opcoesCarregando=false;this.erro='Não foi possível carregar a empresa da sessão.';}});}
  parametros():Record<string,unknown>{return{incluirPecas:this.incluirPecas,incluirInsumos:this.incluirInsumos,exibirNoMinimo:this.exibirNoMinimo,exibirAbaixo:this.exibirAbaixo,itensAtivos:this.itensAtivos,itensInativos:this.itensInativos,minimoMaiorZero:this.minimoMaiorZero,minimoIgualZero:this.minimoIgualZero,filtrarPor:this.filtrarPor,valorFiltro:this.valorFiltro,empresaIds:[this.opcoes.empresaId]};}
  visualizar():void{this.erro='';this.consultado=false;this.carregando=true;this.service.estoqueMinimo(this.parametros()).pipe(finalize(()=>this.carregando=false)).subscribe({next:r=>{const d=r?.data??r;this.linhas=d.linhas??[];this.consultado=true;},error:e=>this.erro=e.error?.message??'Não foi possível consultar o estoque mínimo.'});}
  exportarCsv():void{if(!this.consultado)return;const h=['Tipo','Código','Descrição','Saldo atual','Estoque mínimo','Diferença','Situação'],rows=this.linhas.map(x=>[x.tipo,x.codigo,x.descricao,x.saldo,x.minimo,x.diferenca,x.ativo?'Ativo':'Inativo']);const csv=[h,...rows].map(r=>r.map(v=>this.csvCell(v)).join(';')).join('\r\n');this.baixar(new Blob(['\ufeff',csv],{type:'text/csv;charset=utf-8'}),'estoque-minimo.csv');}
  baixarPdf():void{if(!this.consultado){this.erro='Visualize antes de gerar o PDF.';return;}this.carregando=true;this.service.estoqueMinimoPdf(this.parametros()).pipe(finalize(()=>this.carregando=false)).subscribe({next:b=>this.baixar(b,'estoque-minimo.pdf'),error:e=>this.erro=e.error?.message??'Não foi possível gerar o PDF.'});}
  resetar():void{this.incluirPecas=true;this.incluirInsumos=false;this.exibirNoMinimo=false;this.exibirAbaixo=false;this.itensAtivos=true;this.itensInativos=false;this.minimoMaiorZero=true;this.minimoIgualZero=false;this.filtrarPor='';this.valorFiltro='';this.linhas=[];this.consultado=false;this.erro='';}
  private csvCell(value:unknown):string{const text=String(value??'');const formula=typeof value==='string'&&/^[\s\u0000-\u001f]*[=+\-@]/.test(text);const safe=formula?`'${text}`:text;return`"${safe.replaceAll('"','""')}"`;}
  private baixar(b:Blob,n:string):void{const u=URL.createObjectURL(b),a=document.createElement('a');a.href=u;a.download=n;a.click();URL.revokeObjectURL(u);}
}
