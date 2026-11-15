import { CommonModule } from '@angular/common';
import { Component, Input, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs/operators';
import { RelatoriosService } from '../relatorios.service';
type AreaServico={id:number;descricao:string};
type LinhaServico={id:number;codigo:string;nome:string;area:string;unidade:string;tempoPrevisto:number;precoBase:number;custo:number;ativo:boolean};
@Component({selector:'app-relatorio-servicos',standalone:true,imports:[CommonModule,FormsModule],templateUrl:'./relatorio-servicos.html',styleUrl:'./relatorio-servicos.scss'})
export class RelatorioServicos implements OnInit {
 @Input() empresaId='';private readonly service=inject(RelatoriosService);opcoes:{empresaId:number;empresaNome:string;areas:AreaServico[]}={empresaId:0,empresaNome:'',areas:[]};descricao='';areaId='';tempoDe='';tempoAte='';linhas:LinhaServico[]=[];consultado=false;carregando=false;erro='';
 ngOnInit():void{this.service.servicosOpcoes().subscribe({next:r=>this.opcoes=r?.data??r,error:()=>this.erro='Não foi possível carregar as áreas e empresa da sessão.'});}
 parametros():Record<string,unknown>{return{descricao:this.descricao.trim()||undefined,areaId:this.areaId||undefined,empresaIds:[this.opcoes.empresaId],tempoDe:this.tempoDe===''?undefined:this.tempoDe,tempoAte:this.tempoAte===''?undefined:this.tempoAte};}
 visualizar():void{this.erro='';this.consultado=false;this.carregando=true;this.service.servicos(this.parametros()).pipe(finalize(()=>this.carregando=false)).subscribe({next:r=>{const d=r?.data??r;this.linhas=d.linhas??[];this.consultado=true;},error:e=>this.erro=e.error?.message??'Não foi possível consultar serviços.'});}
 baixarPdf():void{if(!this.consultado){this.erro='Visualize antes de gerar o PDF.';return;}this.carregando=true;this.service.servicosPdf(this.parametros()).pipe(finalize(()=>this.carregando=false)).subscribe({next:b=>this.baixar(b,'servicos.pdf'),error:e=>this.erro=e.error?.message??'Não foi possível gerar o PDF.'});}
 exportarCsv():void{if(!this.consultado)return;const h=['Código','Serviço','Área','Unidade','Tempo previsto (h)','Preço base','Custo','Situação'],rows=this.linhas.map(x=>[x.codigo,x.nome,x.area,x.unidade,x.tempoPrevisto,x.precoBase,x.custo,x.ativo?'Ativo':'Inativo']);const csv=[h,...rows].map(r=>r.map(v=>`"${String(v??'').replaceAll('"','""')}"`).join(';')).join('\r\n');this.baixar(new Blob(['\ufeff',csv],{type:'text/csv;charset=utf-8'}),'servicos.csv');}
 resetar():void{this.descricao=this.areaId=this.tempoDe=this.tempoAte='';this.linhas=[];this.consultado=false;this.erro='';}
 private baixar(blob:Blob,nome:string):void{const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=nome;a.click();URL.revokeObjectURL(url);}
}
