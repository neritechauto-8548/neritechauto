import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { MessageService } from 'primeng/api';
import { environment } from '@env/environment';
import { NgxPermissionsService } from 'ngx-permissions';
import { FabricantePeca, FabricantesPecasService } from './fabricantes-pecas.service';
@Component({selector:'app-fabricantes-pecas',standalone:true,imports:[CommonModule,FormsModule,RouterModule,MatIconModule],templateUrl:'./fabricantes-pecas.html',styleUrl:'./fabricantes-pecas.scss'})
export class FabricantesPecasComponent implements OnInit {
  private readonly api=inject(FabricantesPecasService); private readonly permissoes=inject(NgxPermissionsService); private readonly mensagens=inject(MessageService);
  fabricantes:FabricantePeca[]=[]; busca=''; ativos=true; carregando=false; erro=''; solicitacaoAberta=false;
  readonly suporte=environment.supportUrl;
  get podeStatus(){return environment.uxPreview||!!this.permissoes.getPermission('ADMIN')||!!this.permissoes.getPermission('perm_fabricante_ativar_desativar_fabricantes');}
  ngOnInit(){this.carregar();}
  carregar(){this.carregando=true;this.erro='';this.api.listar(this.busca,this.ativos).subscribe({next:r=>{this.fabricantes=r;this.carregando=false;},error:e=>{this.erro=e?.error?.detail||e?.error?.message||`Falha ao consultar fabricantes (HTTP ${e?.status||'sem resposta'}).`;this.carregando=false;}});}
  alternar(ativo:boolean){if(this.ativos!==ativo){this.ativos=ativo;this.carregar();}}
  atualizar(f:FabricantePeca,ativo:boolean,bloqueado:boolean){this.api.status(f,ativo,bloqueado).subscribe({next:()=>{this.carregar();this.mensagens.add({severity:'success',summary:'Fabricante atualizado',detail:`Status de “${f.descricao}” atualizado.`});},error:e=>this.mensagens.add({severity:'error',summary:'Não foi possível atualizar',detail:e?.error?.detail||e?.error?.message||`Erro HTTP ${e?.status||'sem resposta'}.`})});}
  exportar(){const csv=['Descrição do fabricante;Status;Bloqueio',...this.fabricantes.map(f=>`"${f.descricao.replaceAll('"','""')}";${f.ativo?'Ativo':'Desativado'};${f.bloqueado?'Bloqueado':'Liberado'}`)].join('\r\n');const url=URL.createObjectURL(new Blob(['\ufeff',csv],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='fabricantes-pecas.csv';a.click();URL.revokeObjectURL(url);}
}
