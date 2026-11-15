import { CommonModule } from '@angular/common';
import { Component, Input, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs/operators';
import { RelatoriosService } from '../relatorios.service';

type Opcao={id:number;nome:string};
type Linha={id:number;tipoPessoa:string;nome:string;documento:string;situacao:string;genero:string;aniversario:string;cadastro:string;estado:string;cidade:string;marca:string;modelo:string};
@Component({selector:'app-relatorio-clientes-cadastro',standalone:true,imports:[CommonModule,FormsModule],templateUrl:'./relatorio-clientes-cadastro.html',styleUrl:'./relatorio-clientes-cadastro.scss'})
export class RelatorioClientesCadastro implements OnInit {
  @Input() empresaId=''; private readonly service=inject(RelatoriosService);
  opcoes:{empresaNome:string;estados:string[];marcas:Opcao[];recomendacoes:Opcao[]}={empresaNome:'',estados:[],marcas:[],recomendacoes:[]};
  cidades:string[]=[];modelos:Opcao[]=[];tipoPessoa='';situacao='';genero='';estado='';cidade='';marcaId:number|null=null;modeloId:number|null=null;
  cadastroInicio='';cadastroFim='';aniversarioInicio='';aniversarioFim='';considerarAno=false;recomendacaoIds:number[]=[];filtrosAvancados=true;
  linhas:Linha[]=[];consultado=false;carregando=false;erro='';
  readonly tipos=[{v:'PESSOA_FISICA',t:'Pessoa física'},{v:'PESSOA_JURIDICA',t:'Pessoa jurídica'}];readonly situacoes=['ATIVO','INATIVO','BLOQUEADO','PROSPECTO'];readonly generos=[{v:'M',t:'Masculino'},{v:'F',t:'Feminino'},{v:'O',t:'Outro'}];
  ngOnInit():void{this.service.clientesCadastroOpcoes().subscribe({next:r=>this.opcoes=r?.data??r,error:()=>this.erro='Não foi possível carregar as opções do relatório.'});}
  alterarEstado():void{this.cidade='';this.cidades=[];if(this.estado)this.service.clientesCidades(this.estado).subscribe({next:r=>this.cidades=r?.data??r,error:()=>this.erro='Não foi possível carregar as cidades.'});}
  alterarMarca():void{this.modeloId=null;this.modelos=[];if(this.marcaId)this.service.clientesModelos(this.marcaId).subscribe({next:r=>this.modelos=r?.data??r,error:()=>this.erro='Não foi possível carregar os modelos.'});}
  consultar():void{this.erro='';this.consultado=false;const aniversarioInicio=this.converterMesDia(this.aniversarioInicio),aniversarioFim=this.converterMesDia(this.aniversarioFim);if((this.cadastroInicio&&!this.cadastroFim)||(this.cadastroFim&&!this.cadastroInicio)||this.cadastroInicio>this.cadastroFim){this.erro='Informe as duas datas de cadastro em uma ordem válida.';return;}if((this.aniversarioInicio&&!aniversarioInicio)||(this.aniversarioFim&&!aniversarioFim)||(!!aniversarioInicio!==!!aniversarioFim)){this.erro='Informe o intervalo de aniversário no formato MM/DD.';return;}this.carregando=true;this.service.clientesCadastro(this.parametros()).pipe(finalize(()=>this.carregando=false)).subscribe({next:r=>{const b=r?.data??r;this.linhas=b.linhas??[];this.consultado=true;},error:e=>this.erro=e.error?.message??'Não foi possível consultar os clientes.'});}
  baixarPdf():void{if(!this.consultado){this.erro='Visualize o relatório antes de baixar o PDF.';return;}this.carregando=true;this.service.clientesCadastroPdf(this.parametros()).pipe(finalize(()=>this.carregando=false)).subscribe({next:b=>this.baixar(b,'relatorio-clientes.pdf'),error:e=>this.erro=e.error?.message??'Não foi possível gerar o PDF.'});}
  exportarCsv():void{if(!this.consultado){this.erro='Visualize o relatório antes de exportar.';return;}const cab=['Tipo','Cliente','CPF/CNPJ','Situação','Gênero','Aniversário','Cadastro','Estado','Cidade','Marca','Modelo'];const rows=this.linhas.map(l=>[l.tipoPessoa,l.nome,l.documento,l.situacao,l.genero,l.aniversario,l.cadastro,l.estado,l.cidade,l.marca,l.modelo]);const csv=[cab,...rows].map(r=>r.map(v=>`"${String(v??'').replaceAll('"','""')}"`).join(';')).join('\r\n');this.baixar(new Blob(['\ufeff',csv],{type:'text/csv;charset=utf-8'}),'relatorio-clientes.csv');}
  resetar():void{this.tipoPessoa=this.situacao=this.genero=this.estado=this.cidade='';this.marcaId=this.modeloId=null;this.cadastroInicio=this.cadastroFim=this.aniversarioInicio=this.aniversarioFim='';this.considerarAno=false;this.recomendacaoIds=[];this.cidades=[];this.modelos=[];this.linhas=[];this.consultado=false;this.erro='';}
  private parametros():Record<string,unknown>{return{tipoPessoa:this.tipoPessoa||undefined,situacao:this.situacao||undefined,genero:this.genero||undefined,estado:this.estado||undefined,cidade:this.cidade||undefined,marcaId:this.marcaId||undefined,modeloId:this.modeloId||undefined,cadastroInicio:this.cadastroInicio||undefined,cadastroFim:this.cadastroFim||undefined,aniversarioInicio:this.converterMesDia(this.aniversarioInicio)||undefined,aniversarioFim:this.converterMesDia(this.aniversarioFim)||undefined,considerarAno:this.considerarAno,recomendacaoIds:this.recomendacaoIds.length?this.recomendacaoIds:undefined};}
  private converterMesDia(v:string):number|null{const m=/^(\d{2})\/(\d{2})$/.exec(v);if(!m)return null;const dia=Number(m[1]),mes=Number(m[2]);const d=new Date(2000,mes-1,dia);return d.getFullYear()===2000&&d.getMonth()===mes-1&&d.getDate()===dia?dia*100+mes:null;}
  private baixar(blob:Blob,nome:string):void{const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=nome;a.click();URL.revokeObjectURL(url);}
}
