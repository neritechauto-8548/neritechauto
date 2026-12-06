import { CommonModule } from '@angular/common';
import { Component, Input, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs/operators';
import { RelatoriosService } from '../relatorios.service';

type Linha = { id:number; data:string; movimento:string; produtoId:number; descricao:string; codigo:string; tipoProduto:string; quantidadeAtual:number; precoCusto:number; precoVenda:number; quantidadeMovimento:number; valorMovimento:number; ativo:boolean };

@Component({
  selector:'app-relatorio-estoque-consolidado', standalone:true, imports:[CommonModule,FormsModule],
  templateUrl:'./relatorio-estoque-consolidado.html', styleUrl:'./relatorio-estoque-consolidado.scss',
})
export class RelatorioEstoqueConsolidado implements OnInit {
  @Input() empresaId='';
  private readonly service=inject(RelatoriosService);
  opcoes:{empresaId:number;empresaNome:string}={empresaId:0,empresaNome:''};
  dataInicio=this.inicioMes(); dataFim=this.hoje(); nivel:'ANALITICO'|'SINTETICO'='ANALITICO';
  incluirPecas=true; incluirInsumos=false; ocultarEstoqueZero=false; ocultarInventarioCorrecao=true; ocultarInativos=false;
  filtrarPor:'DESCRICAO'|'CODIGO'='DESCRICAO'; valorInicial=''; valorFinal='';
  linhas:Linha[]=[]; consultado=false; carregando=false; erro='';
  ngOnInit():void{this.service.estoqueConsolidadoOpcoes().subscribe({next:r=>this.opcoes=r?.data??r,error:()=>this.erro='Não foi possível carregar a empresa da sessão.'});}
  parametros():Record<string,unknown>{const p:Record<string,unknown>={dataInicio:this.dataInicio,dataFim:this.dataFim,nivel:this.nivel,incluirPecas:this.incluirPecas,incluirInsumos:this.incluirInsumos,ocultarEstoqueZero:this.ocultarEstoqueZero,ocultarInventarioCorrecao:this.ocultarInventarioCorrecao,ocultarInativos:this.ocultarInativos,filtrarPor:this.filtrarPor,empresaIds:[this.opcoes.empresaId]};const inicial=this.valorInicial.trim(),final=this.valorFinal.trim();if(inicial)p['valorInicial']=inicial;if(final)p['valorFinal']=final;return p;}
  visualizar():void{if(!this.dataInicio||!this.dataFim||this.dataFim<this.dataInicio){this.erro='Informe um período válido.';return;}this.erro='';this.consultado=false;this.carregando=true;this.service.estoqueConsolidado(this.parametros()).pipe(finalize(()=>this.carregando=false)).subscribe({next:r=>{const d=r?.data??r;this.linhas=d.linhas??[];this.consultado=true;},error:e=>this.erro=e.error?.message??'Não foi possível consultar o estoque consolidado.'});}
  exportarCsv():void{if(!this.consultado)return;const h=['Data','Movimento','Tipo','Código','Produto','Saldo atual','Quantidade movimentada','Custo unitário','Preço de venda','Valor movimentado','Ativo'],rows=this.linhas.map(x=>[x.data,x.movimento,x.tipoProduto,x.codigo,x.descricao,x.quantidadeAtual,x.quantidadeMovimento,x.precoCusto,x.precoVenda,x.valorMovimento,x.ativo?'Sim':'Não']);const csv=[h,...rows].map(r=>r.map(v=>this.csvCell(v)).join(';')).join('\r\n');this.baixar(new Blob(['\ufeff',csv],{type:'text/csv;charset=utf-8'}),'estoque-consolidado.csv');}
  baixarPdf():void{if(!this.consultado){this.erro='Visualize antes de gerar o PDF.';return;}this.carregando=true;this.service.estoqueConsolidadoPdf(this.parametros()).pipe(finalize(()=>this.carregando=false)).subscribe({next:b=>this.baixar(b,'estoque-consolidado.pdf'),error:e=>this.erro=e.error?.message??'Não foi possível gerar o PDF.'});}
  periodoRapido(dias:number):void{const fim=new Date(),inicio=new Date();inicio.setDate(inicio.getDate()-dias+1);this.dataInicio=this.formatar(inicio);this.dataFim=this.formatar(fim);}
  ontem():void{const d=new Date();d.setDate(d.getDate()-1);this.dataInicio=this.dataFim=this.formatar(d);}
  esteMes():void{this.dataInicio=this.inicioMes();this.dataFim=this.hoje();}
  resetar():void{this.dataInicio=this.inicioMes();this.dataFim=this.hoje();this.nivel='ANALITICO';this.incluirPecas=true;this.incluirInsumos=false;this.ocultarEstoqueZero=false;this.ocultarInventarioCorrecao=true;this.ocultarInativos=false;this.filtrarPor='DESCRICAO';this.valorInicial=this.valorFinal='';this.linhas=[];this.consultado=false;this.erro='';}
  hoje():string{return this.formatar(new Date());}
  private inicioMes():string{const d=new Date();return this.formatar(new Date(d.getFullYear(),d.getMonth(),1));}
  private formatar(d:Date):string{return`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;}
  private csvCell(value:unknown):string{const text=String(value??'');const formula=typeof value==='string'&&/^[\s\u0000-\u001f]*[=+\-@]/.test(text);const safe=formula?`'${text}`:text;return`"${safe.replaceAll('"','""')}"`;}
  private baixar(b:Blob,n:string):void{const u=URL.createObjectURL(b),a=document.createElement('a');a.href=u;a.download=n;a.click();URL.revokeObjectURL(u);}
}
