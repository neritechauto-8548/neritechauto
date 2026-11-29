import { CommonModule } from '@angular/common';
import { Component, Input, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs/operators';
import { RelatoriosService } from '../relatorios.service';
type LinhaSeguradora={id:number;nome:string;razaoSocial:string;cnpj:string;ativo:boolean;estado:string;cidade:string};
@Component({selector:'app-relatorio-seguradoras',standalone:true,imports:[CommonModule,FormsModule],templateUrl:'./relatorio-seguradoras.html',styleUrl:'./relatorio-seguradoras.scss'})
export class RelatorioSeguradoras implements OnInit {
  @Input() empresaId='';private readonly service=inject(RelatoriosService);opcoes:{empresaNome:string;estados:string[]}={empresaNome:'',estados:[]};cidades:string[]=[];nome='';situacao='';estado='';cidade='';linhas:LinhaSeguradora[]=[];consultado=false;carregando=false;erro='';
  ngOnInit():void{this.service.seguradorasOpcoes().subscribe({next:r=>this.opcoes=r?.data??r,error:()=>this.erro='Não foi possível carregar os estados das seguradoras.'});}
  alterarEstado():void{this.cidade='';this.cidades=[];if(!this.estado)return;this.service.seguradorasCidades(this.estado).subscribe({next:r=>this.cidades=r?.data??r,error:e=>this.erro=e.error?.message??'Não foi possível carregar as cidades.'});}
  parametros():Record<string,unknown>{return{nome:this.nome||undefined,ativo:this.situacao===''?undefined:this.situacao==='ATIVA',estado:this.estado||undefined,cidade:this.cidade||undefined};}
  visualizar():void{this.erro='';this.consultado=false;this.carregando=true;this.service.seguradoras(this.parametros()).pipe(finalize(()=>this.carregando=false)).subscribe({next:r=>{const d=r?.data??r;this.linhas=d.linhas??[];this.consultado=true;},error:e=>this.erro=e.error?.message??'Não foi possível consultar seguradoras.'});}
  baixarPdf():void{if(!this.consultado){this.erro='Visualize antes de gerar o PDF.';return;}this.carregando=true;this.service.seguradorasPdf(this.parametros()).pipe(finalize(()=>this.carregando=false)).subscribe({next:b=>this.baixar(b,'seguradoras.pdf'),error:e=>this.erro=e.error?.message??'Não foi possível gerar o PDF.'});}
  exportarCsv():void{if(!this.consultado)return;const h=['Nome','Razão social','CNPJ','Situação','Estado','Cidade'],rows=this.linhas.map(x=>[x.nome,x.razaoSocial,x.cnpj,x.ativo?'Ativa':'Inativa',x.estado,x.cidade]);const csv=[h,...rows].map(r=>r.map(v=>{const valor=String(v??'');const seguro=/^[\s]*[=+\-@\t\r]/.test(valor)?"'"+valor:valor;return `"${seguro.replaceAll('"','""')}"`;}).join(';')).join('\r\n');this.baixar(new Blob(['\ufeff',csv],{type:'text/csv;charset=utf-8'}),'seguradoras.csv');}
  resetar():void{this.nome='';this.situacao=this.estado=this.cidade='';this.cidades=[];this.linhas=[];this.consultado=false;this.erro='';}
  private baixar(b:Blob,n:string):void{const u=URL.createObjectURL(b),a=document.createElement('a');a.href=u;a.download=n;a.click();URL.revokeObjectURL(u);}
}
