import { CommonModule } from '@angular/common';
import { Component, Input, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs/operators';
import { RelatoriosService } from '../relatorios.service';
type LinhaSeguradora={id:number;nome:string;razaoSocial:string;cnpj:string;ativo:boolean;estado:string;cidade:string};
@Component({selector:'app-relatorio-seguradoras',standalone:true,imports:[CommonModule,FormsModule],templateUrl:'./relatorio-seguradoras.html',styleUrl:'./relatorio-seguradoras.scss'})
export class RelatorioSeguradoras implements OnInit {
  @Input() empresaId='';private readonly service=inject(RelatoriosService);private versaoConsulta=0;private versaoCidades=0;opcoes:{empresaNome:string;estados:string[]}={empresaNome:'',estados:[]};cidades:string[]=[];nome='';situacao='';estado='';cidade='';linhas:LinhaSeguradora[]=[];consultado=false;carregando=false;erro='';
  ngOnInit():void{this.service.seguradorasOpcoes().subscribe({next:r=>this.opcoes=r?.data??r,error:()=>this.erro='Não foi possível carregar os estados das seguradoras.'});}
  invalidarResultado():void{this.versaoConsulta++;this.consultado=false;this.linhas=[];this.erro='';this.carregando=false;}
  alterarEstado():void{this.invalidarResultado();const versao=++this.versaoCidades;const estado=this.estado;this.cidade='';this.cidades=[];if(!estado)return;this.service.seguradorasCidades(estado).subscribe({next:r=>{if(versao===this.versaoCidades&&estado===this.estado)this.cidades=r?.data??r;},error:e=>{if(versao===this.versaoCidades&&estado===this.estado)this.erro=e.error?.message??'Não foi possível carregar as cidades.';}});}
  parametros():Record<string,unknown>{const parametros:Record<string,unknown>={};if(this.nome.trim())parametros['nome']=this.nome.trim();if(this.situacao==='ATIVA')parametros['ativo']=true;if(this.situacao==='INATIVA')parametros['ativo']=false;if(this.estado)parametros['estado']=this.estado;if(this.cidade)parametros['cidade']=this.cidade;return parametros;}
  visualizar():void{this.invalidarResultado();const versao=this.versaoConsulta;this.carregando=true;this.service.seguradoras(this.parametros()).pipe(finalize(()=>{if(versao===this.versaoConsulta)this.carregando=false;})).subscribe({next:r=>{if(versao!==this.versaoConsulta)return;const d=r?.data??r;this.linhas=d.linhas??[];this.consultado=true;},error:e=>{if(versao===this.versaoConsulta)this.erro=e.error?.message??'Não foi possível consultar seguradoras.';}});}
  baixarPdf():void{if(!this.consultado){this.erro='Visualize antes de gerar o PDF.';return;}this.carregando=true;this.service.seguradorasPdf(this.parametros()).pipe(finalize(()=>this.carregando=false)).subscribe({next:b=>this.baixar(b,'seguradoras.pdf'),error:e=>this.erro=e.error?.message??'Não foi possível gerar o PDF.'});}
  exportarCsv():void{if(!this.consultado)return;const h=['Nome','Razão social','CNPJ','Situação','Estado','Cidade'],rows=this.linhas.map(x=>[x.nome,x.razaoSocial,x.cnpj,x.ativo?'Ativa':'Inativa',x.estado,x.cidade]);const csv=[h,...rows].map(r=>r.map(v=>{const valor=String(v??'');const seguro=/^[\s]*[=+\-@\t\r]/.test(valor)?"'"+valor:valor;return `"${seguro.replaceAll('"','""')}"`;}).join(';')).join('\r\n');this.baixar(new Blob(['\ufeff',csv],{type:'text/csv;charset=utf-8'}),'seguradoras.csv');}
  resetar():void{this.invalidarResultado();this.versaoCidades++;this.nome='';this.situacao=this.estado=this.cidade='';this.cidades=[];}
  private baixar(b:Blob,n:string):void{const u=URL.createObjectURL(b),a=document.createElement('a');a.href=u;a.download=n;a.click();URL.revokeObjectURL(u);}
}
