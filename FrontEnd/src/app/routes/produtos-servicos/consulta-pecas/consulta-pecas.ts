import { CommonModule } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { ProdutoResponse } from '../models/produto.models';
import { ProdutoService } from '../produto.service';

@Component({ selector: 'app-consulta-pecas', standalone: true, imports: [CommonModule, FormsModule, MatIconModule], templateUrl: './consulta-pecas.html', styleUrl: './consulta-pecas.scss' })
export class ConsultaPecas implements OnInit {
  private readonly produtos = inject(ProdutoService);
  private readonly router = inject(Router);
  private readonly rota = inject(ActivatedRoute);
  itens: ProdutoResponse[] = [];
  produto?: ProdutoResponse;
  termo = '';
  carregando = false;
  aba: 'Estoque'|'Aplicações'|'Peças substitutas'|'Últimas compras' = 'Estoque';
  filtroAberto = false;
  filtro = { barra:'', interno:'', fabricanteCodigo:'', empresaCodigo:'', descricao:'', fabricante:'', localizacao:'', substitutas:true, estoque:false, ordem:'ASC', situacao:'Ativado' };
  ngOnInit(): void { const id = Number(this.rota.snapshot.paramMap.get('id')); if (id) this.carregarDetalhe(id); else this.buscar(); }
  buscar(): void { this.carregando=true; this.produtos.list({tipoProduto:'PECA',page:0,size:500,descricao:this.termo||this.filtro.descricao,codigoBarras:this.filtro.barra,codigoInterno:this.filtro.interno,codigoFabricante:this.filtro.fabricanteCodigo,codigoEmpresa:this.filtro.empresaCodigo,fabricante:this.filtro.fabricante,localizacao:this.filtro.localizacao,ativo:this.filtro.situacao==='Ativado',somenteSubstitutas:this.filtro.substitutas,estoqueDisponivel:this.filtro.estoque,sort:this.filtro.ordem==='ASC'?'descricao,asc':'descricao,desc'}).subscribe({next:r=>{this.itens=r.content||[];this.carregando=false;},error:()=>this.carregando=false}); }
  carregarDetalhe(id:number):void { this.produtos.get(id).subscribe({next:p=>this.produto=p,error:()=>this.router.navigate(['/produtos-servicos/consulta-pecas'])}); }
  abrir(p:ProdutoResponse):void { this.router.navigate(['/produtos-servicos/consulta-pecas',p.id]); }
  voltar():void { this.router.navigate(['/produtos-servicos/consulta-pecas']); }
  filtrar():void { this.filtroAberto=false;this.buscar(); }
  resetar():void { this.filtro={barra:'',interno:'',fabricanteCodigo:'',empresaCodigo:'',descricao:'',fabricante:'',localizacao:'',substitutas:true,estoque:false,ordem:'ASC',situacao:'Ativado'};this.buscar(); }
  titulo(p:ProdutoResponse):string{return p.nome||p.descricao||'';}
}
