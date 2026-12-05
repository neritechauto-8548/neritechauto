import { CommonModule } from '@angular/common';
import { Component, Input, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs/operators';
import { RelatoriosService } from '../relatorios.service';
type OpcaoCusto = { id:number; nome:string };
type LinhaCusto = { funcionario:string; area:string; horasReais:number; horasPrevistas:number; ordens:number; itens:number };
@Component({selector:'app-relatorio-custo-hora',standalone:true,imports:[CommonModule,FormsModule],templateUrl:'./relatorio-custo-hora.html',styleUrl:'./relatorio-custo-hora.scss'})
export class RelatorioCustoHora implements OnInit {
  @Input() empresaId=''; private readonly service=inject(RelatoriosService);
  opcoes:{empresaNome:string;funcionarios:OpcaoCusto[];subareas:OpcaoCusto[]}={empresaNome:'',funcionarios:[],subareas:[]};
  dataInicio=this.primeiroDia();dataFim=this.hoje();atalho='Personalizado';dataReferencia='AUTORIZACAO';custoPorFuncionario:number|null=null;situacoes=['AUTORIZADOS'];tiposOS=['ORCAMENTO','GARANTIA','REPARO','REVISAO','CORTESIA','PERDA_TOTAL'];funcionarioIds:number[]=[];subareaIds:number[]=[];filtrosAvancados=true;
  linhas:LinhaCusto[]=[];periodo='';consultado=false;carregando=false;erro='';private versaoConsulta=0;
  readonly referencias=[{v:'ENTRADA',n:'Entrada'},{v:'AUTORIZACAO',n:'Autorização'},{v:'FECHAMENTO',n:'Fechamento'},{v:'SAIDA',n:'Saída'}];
  readonly estados=[{v:'ABERTOS',n:'Abertos'},{v:'AUTORIZADOS',n:'Autorizados'},{v:'FECHADOS',n:'Fechados'},{v:'CANCELADOS',n:'Cancelados'}];
  readonly tipos=[{v:'ORCAMENTO',n:'Orçamento'},{v:'GARANTIA',n:'Garantia'},{v:'REPARO',n:'Retorno'},{v:'CORTESIA',n:'Cortesia'},{v:'PERDA_TOTAL',n:'Perda total'},{v:'REVISAO',n:'Revisão'}];
  ngOnInit():void{this.service.custoHoraOpcoes().subscribe({next:r=>this.opcoes=r?.data??r,error:()=>this.erro='Não foi possível carregar funcionários e subáreas.'});}
  aplicarAtalho(p:string):void{this.invalidarResultado();this.atalho=p;if(p==='Personalizado')return;const f=new Date();f.setHours(0,0,0,0);const i=new Date(f);if(p==='Ontem'){i.setDate(i.getDate()-1);f.setDate(f.getDate()-1)}else if(p==='Últimos 7 dias')i.setDate(i.getDate()-6);else if(p==='Últimos 30 dias')i.setDate(i.getDate()-29);else if(p==='Este mês'){i.setDate(1);f.setMonth(f.getMonth()+1,0)}this.dataInicio=this.iso(i);this.dataFim=this.iso(f);}
  alternar(lista:string[],v:string):string[]{return lista.includes(v)?lista.filter(x=>x!==v):[...lista,v];}
  alternarSituacao(valor:string):void{this.situacoes=this.alternar(this.situacoes,valor);this.invalidarResultado();}
  alternarTipo(valor:string):void{this.tiposOS=this.alternar(this.tiposOS,valor);this.invalidarResultado();}
  invalidarResultado():void{this.versaoConsulta++;this.consultado=false;this.linhas=[];this.periodo='';this.erro='';}
  consultar():void{this.invalidarResultado();if(!this.dataInicio||!this.dataFim||this.dataInicio>this.dataFim||this.custoPorFuncionario===null||this.custoPorFuncionario<0||!this.situacoes.length){this.erro='Informe período, custo por funcionário válido e ao menos uma situação.';return;}this.carregando=true;const versao=this.versaoConsulta;this.service.custoHora(this.params()).pipe(finalize(()=>this.carregando=false)).subscribe({next:r=>{if(versao!==this.versaoConsulta)return;const d=r?.data??r;this.linhas=d.linhas??[];this.periodo=d.periodo??'';this.consultado=true;},error:e=>{if(versao===this.versaoConsulta)this.erro=e.error?.message??'Não foi possível consultar o custo da hora.';}});}
  baixarPdf():void{if(!this.consultado){this.erro='Visualize o relatório antes de gerar o PDF.';return;}this.carregando=true;this.service.custoHoraPdf(this.params()).pipe(finalize(()=>this.carregando=false)).subscribe({next:b=>this.baixar(b,'custo-hora.pdf'),error:e=>this.erro=e.error?.message??'Não foi possível gerar o PDF.'});}
  exportarCsv():void{if(!this.consultado)return;const h=['Funcionário','Área','Horas previstas','Horas reais registradas','Ordens','Serviços','Custo informado por funcionário'],rows=this.linhas.map(l=>[l.funcionario,l.area,l.horasPrevistas,l.horasReais,l.ordens,l.itens,this.custoPorFuncionario]);const csv=[h,...rows].map(l=>l.map(v=>this.csvCell(v)).join(';')).join('\r\n');this.baixar(new Blob(['\ufeff',csv],{type:'text/csv;charset=utf-8'}),'custo-hora.csv');}
  resetar():void{this.invalidarResultado();this.dataInicio=this.primeiroDia();this.dataFim=this.hoje();this.atalho='Personalizado';this.dataReferencia='AUTORIZACAO';this.custoPorFuncionario=null;this.situacoes=['AUTORIZADOS'];this.tiposOS=['ORCAMENTO','GARANTIA','REPARO','REVISAO','CORTESIA','PERDA_TOTAL'];this.funcionarioIds=[];this.subareaIds=[];}
  private params():Record<string,unknown>{return{dataInicio:this.dataInicio,dataFim:this.dataFim,dataReferencia:this.dataReferencia,custoPorFuncionario:this.custoPorFuncionario,situacoes:this.situacoes,tiposOS:this.tiposOS,funcionarioIds:this.funcionarioIds,subareaIds:this.subareaIds};}
  private csvCell(value:unknown):string{const text=String(value??'');const safe=/^[\u0000-\u0020\uFEFF]*[=+\-@]/.test(text)?`'${text}`:text;return`"${safe.replaceAll('"','""')}"`;}
  private baixar(b:Blob,n:string):void{const u=URL.createObjectURL(b),a=document.createElement('a');a.href=u;a.download=n;a.click();URL.revokeObjectURL(u);}private hoje():string{return this.iso(new Date());}private primeiroDia():string{const d=new Date();return this.iso(new Date(d.getFullYear(),d.getMonth(),1));}private iso(d:Date):string{return`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;}
}
