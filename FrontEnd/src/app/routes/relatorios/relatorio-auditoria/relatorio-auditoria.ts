import { CommonModule } from '@angular/common';
import { Component, Input, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs/operators';
import { RelatoriosService } from '../relatorios.service';

type LinhaAuditoria={id:number;numeroOs:string;tipoOs:string;dataReferencia:string;regra:string;valorOrdem:number|null;valorFinanceiro:number|null;valorVenda:number|null;valorCusto:number|null;valorComissao:number|null;diferenca:number|null;detalhe:string};

@Component({selector:'app-relatorio-auditoria',standalone:true,imports:[CommonModule,FormsModule],templateUrl:'./relatorio-auditoria.html',styleUrl:'./relatorio-auditoria.scss'})
export class RelatorioAuditoria {
  @Input() empresaId='';
  private readonly relatorios=inject(RelatoriosService);
  readonly regras=[
    {value:'OS_SEM_FINANCEIRO',label:'O.S. fechada sem financeiro'},
    {value:'OS_VALOR_DIVERGENTE',label:'O.S. fechada com valor líquido diferente do financeiro'},
    {value:'OS_SEM_COMISSAO',label:'O.S. fechada sem comissão'},
    {value:'OS_COMISSAO_ACIMA_SERVICO',label:'O.S. fechada com comissão maior que o valor do serviço'},
    {value:'ITEM_VENDA_ABAIXO_CUSTO',label:'Item de O.S./venda direta com valor de venda menor que o custo'},
    {value:'ITEM_VALOR_ZERADO',label:'Item de O.S./venda direta com valor de venda ou custo zerado'},
  ];
  regra=this.regras[0].value;
  dataInicio=this.primeiroDiaMes();dataFim=this.hoje();
  linhas:LinhaAuditoria[]=[];consultado=false;carregando=false;erro='';
  get osFechada(){return this.regra.startsWith('OS_');}

  validar():void{
    this.erro='';
    if(!this.dataInicio||!this.dataFim||this.dataInicio>this.dataFim){this.erro='Informe um período válido.';return;}
    const inicio=new Date(`${this.dataInicio}T00:00:00`),fim=new Date(`${this.dataFim}T00:00:00`);
    if(fim.getTime()-inicio.getTime()>366*24*60*60*1000){this.erro='O período deve ter no máximo 12 meses.';return;}
    this.carregando=true;this.consultado=false;this.linhas=[];
    this.relatorios.auditoria({regra:this.regra,dataInicio:this.dataInicio,dataFim:this.dataFim}).pipe(finalize(()=>this.carregando=false)).subscribe({
      next:rows=>{this.linhas=(rows as LinhaAuditoria[])??[];this.consultado=true;},
      error:e=>{this.erro=e.status===403?'Seu perfil não possui permissão para esta auditoria.':'Não foi possível validar os dados. Revise o período e tente novamente.';},
    });
  }
  resetar():void{this.regra=this.regras[0].value;this.dataInicio=this.primeiroDiaMes();this.dataFim=this.hoje();this.linhas=[];this.consultado=false;this.erro='';}
  setPeriodo(p:'HOJE'|'ONTEM'|'7'|'30'|'MES'):void{const d=new Date();if(p==='HOJE')this.dataInicio=this.dataFim=this.iso(d);else if(p==='ONTEM'){d.setDate(d.getDate()-1);this.dataInicio=this.dataFim=this.iso(d);}else if(p==='7'||p==='30'){d.setDate(d.getDate()-(Number(p)-1));this.dataInicio=this.iso(d);this.dataFim=this.hoje();}else{this.dataInicio=this.primeiroDiaMes();this.dataFim=this.hoje();}}
  moeda(v:number|null|undefined):string{return v==null?'—':new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(v);}
  private primeiroDiaMes():string{const d=new Date();d.setDate(1);return this.iso(d);}
  private hoje():string{return this.iso(new Date());}
  private iso(d:Date):string{return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;}
}
