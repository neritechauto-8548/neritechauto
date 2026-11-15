import { CommonModule } from '@angular/common';
import { Component, Input, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs/operators';
import { RelatoriosService } from '../relatorios.service';

type LinhaFornecedor = { id:number; tipoPessoa:string; nome:string; razaoSocial:string; documento:string; ativo:boolean; estado:string; cidade:string; produtos:string };

@Component({selector:'app-relatorio-fornecedores',standalone:true,imports:[CommonModule,FormsModule],templateUrl:'./relatorio-fornecedores.html',styleUrl:'./relatorio-fornecedores.scss'})
export class RelatorioFornecedores implements OnInit {
  @Input() empresaId=''; private readonly service=inject(RelatoriosService);
  opcoes:{empresaNome:string;estados:string[]}={empresaNome:'',estados:[]}; cidades:string[]=[];
  tiposPessoa=['FISICA','JURIDICA']; situacoes=['ATIVOS']; produto=''; estado=''; cidade=''; linhas:LinhaFornecedor[]=[];
  consultado=false; carregando=false; erro='';
  ngOnInit():void { this.service.fornecedoresOpcoes().subscribe({next:r=>this.opcoes=r?.data??r,error:()=>this.erro='Não foi possível carregar as opções de fornecedores.'}); }
  alterarEstado():void { this.cidade='';this.cidades=[];if(!this.estado)return;this.service.fornecedoresCidades(this.estado).subscribe({next:r=>this.cidades=r?.data??r,error:e=>this.erro=e.error?.message??'Não foi possível carregar as cidades.'}); }
  alternar(lista:string[],valor:string):void { const i=lista.indexOf(valor);if(i>=0)lista.splice(i,1);else lista.push(valor); }
  parametros():Record<string,unknown>{return{tiposPessoa:this.tiposPessoa,situacoes:this.situacoes,produto:this.produto.trim()||undefined,estado:this.estado||undefined,cidade:this.cidade||undefined};}
  visualizar():void {this.erro='';this.consultado=false;this.carregando=true;this.service.fornecedores(this.parametros()).pipe(finalize(()=>this.carregando=false)).subscribe({next:r=>{const d=r?.data??r;this.linhas=d.linhas??[];this.consultado=true;},error:e=>this.erro=e.error?.message??'Não foi possível consultar fornecedores.'});}
  baixarPdf():void {if(!this.consultado){this.erro='Visualize antes de gerar o PDF.';return;}this.carregando=true;this.service.fornecedoresPdf(this.parametros()).pipe(finalize(()=>this.carregando=false)).subscribe({next:b=>this.baixar(b,'fornecedores.pdf'),error:e=>this.erro=e.error?.message??'Não foi possível gerar o PDF.'});}
  exportarCsv():void {if(!this.consultado)return;const h=['Tipo de pessoa','Nome','Razão social','CPF/CNPJ','Situação','Estado','Cidade','Produtos/peças'],rows=this.linhas.map(x=>[x.tipoPessoa==='FISICA'?'Pessoa física':'Pessoa jurídica',x.nome,x.razaoSocial,x.documento,x.ativo?'Ativo':'Inativo',x.estado,x.cidade,x.produtos]);const csv=[h,...rows].map(r=>r.map(v=>`"${String(v??'').replaceAll('"','""')}"`).join(';')).join('\r\n');this.baixar(new Blob(['\ufeff',csv],{type:'text/csv;charset=utf-8'}),'fornecedores.csv');}
  resetar():void {this.tiposPessoa=['FISICA','JURIDICA'];this.situacoes=['ATIVOS'];this.produto=this.estado=this.cidade='';this.cidades=[];this.linhas=[];this.consultado=false;this.erro='';}
  private baixar(blob:Blob,nome:string):void {const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=nome;a.click();URL.revokeObjectURL(url);}
}
