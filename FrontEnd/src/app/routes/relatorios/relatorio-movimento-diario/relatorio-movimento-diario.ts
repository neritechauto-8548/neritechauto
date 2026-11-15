import { CommonModule } from '@angular/common';
import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { finalize } from 'rxjs/operators';

@Component({selector:'app-relatorio-movimento-diario',standalone:true,imports:[CommonModule,FormsModule],templateUrl:'./relatorio-movimento-diario.html',styleUrl:'./relatorio-movimento-diario.scss'})
export class RelatorioMovimentoDiario {
  private readonly http=inject(HttpClient);
  private iso(data:Date):string{return [data.getFullYear(),String(data.getMonth()+1).padStart(2,'0'),String(data.getDate()).padStart(2,'0')].join('-');}
  private paraBrasileiro(valor:string):string{return /^\d{4}-\d{2}-\d{2}$/.test(valor)?valor.split('-').reverse().join('/'):'';}
  private paraIso(valor:string):string{const partes=/^(\d{2})\/(\d{2})\/(\d{4})$/.exec(valor);if(!partes)return '';const data=new Date(Number(partes[3]),Number(partes[2])-1,Number(partes[1]));return data.getDate()===Number(partes[1])&&data.getMonth()===Number(partes[2])-1?this.iso(data):'';}
  get inicioBr():string{return this.paraBrasileiro(this.dataInicio);}set inicioBr(valor:string){this.dataInicio=this.paraIso(valor);}
  get fimBr():string{return this.paraBrasileiro(this.dataFim);}set fimBr(valor:string){this.dataFim=this.paraIso(valor);}
  dataInicio=this.iso(new Date(new Date().getFullYear(),new Date().getMonth(),1));
  dataFim=this.iso(new Date());
  readonly atalhos=['Hoje','Ontem','Últimos 7 dias','Últimos 30 dias','Este mês','Personalizado'];
  atalho='Personalizado';
  aplicarAtalho(nome:string):void {
    this.atalho=nome;if(nome==='Personalizado')return;
    const fim=new Date();const inicio=new Date(fim);
    if(nome==='Ontem'){inicio.setDate(inicio.getDate()-1);fim.setDate(fim.getDate()-1);}
    if(nome==='Últimos 7 dias')inicio.setDate(inicio.getDate()-6);
    if(nome==='Últimos 30 dias')inicio.setDate(inicio.getDate()-29);
    if(nome==='Este mês'){inicio.setDate(1);fim.setMonth(fim.getMonth()+1,0);}
    this.dataInicio=this.iso(inicio);this.dataFim=this.iso(fim);this.consultado=false;
  }
  resetar():void {this.aplicarAtalho('Este mês');this.atalho='Personalizado';this.referencia='ENTRADA';this.agrupamento='DATA';this.sintetico=false;this.incluirVendaDireta=true;this.situacoesSelecionadas=['AUTORIZADOS'];
this.clienteId='';this.ncm='';this.funcionarioId='';this.linhas=[];this.totalVenda=0;this.erro='';}

  incluirVendaDireta=true;
  sintetico=false;
  agrupamento='DATA';
  readonly agrupamentos=[{valor:'DATA',nome:'Data'},{valor:'ORCAMENTISTA',nome:'Orçamentista/Vendedor'},{valor:'CLIENTE',nome:'Cliente'},{valor:'VEICULO',nome:'Veículo'}];
  referencia='ENTRADA'; situacoesSelecionadas=['AUTORIZADOS'];clienteId='';ncm='';funcionarioId='';
  readonly situacoes=[{valor:'ABERTOS',nome:'Abertos'},{valor:'AUTORIZADOS',nome:'Autorizados'},{valor:'FECHADOS',nome:'Fechados'},{valor:'CANCELADOS',nome:'Cancelados'}];
  empresaNome='';
  clientes:Array<{id:number;nome:string}>=[];ncms:string[]=[];funcionarios:Array<{id:number;nome:string}>=[];
  constructor(){this.http.get<any>('/v1/relatorios/movimento-diario/opcoes').subscribe({next:r=>{const dados=r?.data??r;this.empresaNome=dados.empresaNome;this.clientes=dados.clientes;this.ncms=dados.ncms;this.funcionarios=dados.funcionarios;},error:()=>this.erro='Não foi possível carregar os filtros.'});}
 carregando=false; consultado=false; erro='';
  linhas: Array<{numeroOS:string;data:string;descricao:string;quantidade:number;custo:number|null;venda:number;tipo:string;codigo?:string;ncm?:string;area?:string;grupo?:string;chaveGrupo?:string}>=[];
  get grupos(){
    const grupos=new Map<string,{chave:string;nome:string;indices:number[];total:number}>();
    this.linhas.forEach((linha,indice)=>{const chave=linha.chaveGrupo??linha.data;let grupo=grupos.get(chave);if(!grupo){grupo={chave,nome:linha.grupo??linha.data,indices:[],total:0};grupos.set(chave,grupo);}grupo.indices.push(indice);grupo.total+=Number(linha.venda);});return [...grupos.values()];
  }
  totalVenda=0;
  exportarCsv():void {
    if(!this.consultado){this.erro='Consulte o relatório antes de exportar.';return;}
    const dados=[['Orç./Venda','Data','Código','Descrição','NCM','Área','Tipo','Quantidade','Custo','Venda','Diferença'],...this.linhas.map(l=>[l.numeroOS,l.data.split('-').reverse().join('/'),l.codigo??'',l.descricao,l.ncm??'',l.area??'',l.tipo,l.quantidade.toLocaleString('pt-BR'),l.custo===null?'':l.custo.toLocaleString('pt-BR',{minimumFractionDigits:2}),l.venda.toLocaleString('pt-BR',{minimumFractionDigits:2}),l.custo===null?'':(l.venda-l.custo).toLocaleString('pt-BR',{minimumFractionDigits:2})])];
    const csv=dados.map(l=>l.map(v=>'"'+String(v??'').replaceAll('"','""')+'"').join(';')).join('\r\n');
    const url=URL.createObjectURL(new Blob(['\ufeff',csv],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='movimento-diario.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  baixarPdf():void {
    if(!this.dataInicio||!this.dataFim||this.dataInicio>this.dataFim||!this.situacoesSelecionadas.length){this.erro='Informe um período válido.';return;}
    this.carregando=true;this.erro='';
    this.http.get('/v1/relatorios/movimento-diario/pdf',{responseType:'blob',params:{dataInicio:this.dataInicio,dataFim:this.dataFim,referencia:this.referencia,agrupamento:this.agrupamento,sintetico:this.sintetico,incluirVendaDireta:this.incluirVendaDireta,situacoes:this.situacoesSelecionadas,...(this.clienteId?{clienteIds:this.clienteId}:{}),...(this.ncm?{ncms:this.ncm}:{}),...(this.funcionarioId?{funcionarioIds:this.funcionarioId}:{})}}).pipe(finalize(()=>this.carregando=false)).subscribe({next:pdf=>{const url=URL.createObjectURL(pdf);const a=document.createElement('a');a.href=url;a.download='movimento-diario.pdf';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);},error:()=>this.erro='Não foi possível gerar o PDF.'});
  }
  alterarSituacao(valor:string,marcado:boolean):void{this.situacoesSelecionadas=marcado?[...new Set([...this.situacoesSelecionadas,valor])]:this.situacoesSelecionadas.filter(s=>s!==valor);}
  consultar():void {
    this.erro='';this.consultado=false;
    if(!this.dataInicio||!this.dataFim||this.dataInicio>this.dataFim){this.erro='Informe um período válido.';return;}
    this.carregando=true;
    this.http.get<any>('/v1/relatorios/movimento-diario',{params:{dataInicio:this.dataInicio,dataFim:this.dataFim,referencia:this.referencia,agrupamento:this.agrupamento,sintetico:this.sintetico,incluirVendaDireta:this.incluirVendaDireta,situacoes:this.situacoesSelecionadas,...(this.clienteId?{clienteIds:this.clienteId}:{}),...(this.ncm?{ncms:this.ncm}:{}),...(this.funcionarioId?{funcionarioIds:this.funcionarioId}:{})}}).pipe(finalize(()=>this.carregando=false)).subscribe({
      next: resposta=>{const dados=resposta?.data??resposta;this.linhas=dados.linhas;this.totalVenda=dados.totalVenda;this.consultado=true;},
      error:erro=>this.erro=erro.error?.message??'Não foi possível consultar o movimento diário.'
    });
  }
}
