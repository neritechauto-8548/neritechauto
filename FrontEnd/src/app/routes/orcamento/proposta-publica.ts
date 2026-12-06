import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { ToastModule } from 'primeng/toast';
import { MessageService } from 'primeng/api';
import { OrcamentoService } from './orcamento.service';
import { PropostaOrcamento } from './models/orcamento.models';
import { isValidCnpj, isValidCpf } from '../../shared/utils/validators';

@Component({selector:'app-proposta-publica',standalone:true,imports:[CommonModule,FormsModule,MatIconModule,ToastModule],templateUrl:'./proposta-publica.html'})
export class PropostaPublicaComponent implements OnInit {
  private readonly route=inject(ActivatedRoute);private readonly api=inject(OrcamentoService);private readonly messages=inject(MessageService);
  proposta?:PropostaOrcamento; token=''; nome='';documento=''; carregando=true;enviando=false; erro=''; documentoInvalido=false;
  ngOnInit():void{this.token=this.route.snapshot.paramMap.get('token')||'';this.api.obterPropostaPublica(this.token).subscribe({next:p=>{this.proposta=p;this.carregando=false;},error:e=>{this.erro=e?.error?.message||'Não foi possível localizar esta proposta.';this.carregando=false;}});}
  responder(itemId:number, aprovado:boolean):void{const item=this.proposta?.itens.find(i=>i.id===itemId);if(item){item.respostaCliente=aprovado?'APROVADO':'REJEITADO';}}
  enviar():void{if(!this.proposta||!this.nome.trim()||!this.documento.trim()){this.messages.add({severity:'warn',summary:'Preencha seus dados',detail:'Informe nome e documento para registrar a resposta.'});return;}if(!isValidCpf(this.documento)&&!isValidCnpj(this.documento)){this.documentoInvalido=true;this.messages.add({severity:'warn',summary:'Documento inválido',detail:'Informe um CPF ou CNPJ válido.'});return;}if(this.proposta.itens.some(i=>i.respostaCliente==='PENDENTE')){this.messages.add({severity:'warn',summary:'Responda todos os itens',detail:'Aprove ou rejeite cada serviço e peça.'});return;}this.documentoInvalido=false;this.enviando=true;this.api.responderProposta(this.token,{nome:this.nome.trim(),documento:this.documento.trim(),itens:this.proposta.itens.map(i=>({itemId:i.id,aprovado:i.respostaCliente==='APROVADO',motivo:i.motivoRejeicao}))}).subscribe({next:p=>{this.proposta=p;this.enviando=false;},error:e=>{this.messages.add({severity:'error',summary:'Erro',detail:e?.error?.message||'Não foi possível registrar sua resposta.'});this.enviando=false;}});}
  moeda(n:number):string{return Number(n||0).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});}
}
