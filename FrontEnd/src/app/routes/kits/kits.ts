import { AfterViewInit, Component, OnDestroy, TemplateRef, ViewChild, ViewContainerRef, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { Overlay, OverlayModule, OverlayRef } from '@angular/cdk/overlay';
import { TemplatePortal } from '@angular/cdk/portal';
import { CdkTrapFocus } from '@angular/cdk/a11y';
import { MessageService } from 'primeng/api';
import { ProdutoService } from '../produtos-servicos/produto.service';
import { ProdutoResponse } from '../produtos-servicos/models/produto.models';
import { ServicoService } from '../produtos-servicos/servicos/servico.service';
import { ServicoResponse } from '../produtos-servicos/models/servico.models';
import { NgxPermissionsService } from 'ngx-permissions';
import { environment } from '@env/environment';
import { Kit, KitService, ItemKit } from './kit.service';
import { ConfirmationService } from '@shared/services/confirmation.service';
import { catchError, forkJoin, of, Subscription } from 'rxjs';

type ItemCatalogo = { id: number; nome: string; tipoItem: 'PECA'|'SERVICO'; codigoInterno: string; codigoBarras: string; codigoFabricante: string; fabricante: string; };
type ItemEditavel = ItemKit & { nome: string; codigoInterno: string; fabricante: string; expandido?: boolean; };

@Component({ selector:'app-kits', standalone:true, imports:[CommonModule, FormsModule, RouterModule, OverlayModule, CdkTrapFocus], templateUrl:'./kits.html', styleUrl:'./kits.scss' })
export class Kits implements AfterViewInit, OnDestroy {
  private readonly api = inject(KitService); private readonly produtosApi = inject(ProdutoService); private readonly servicosApi = inject(ServicoService);
  private readonly overlay = inject(Overlay); private readonly view = inject(ViewContainerRef); private readonly mensagens = inject(MessageService);
  private readonly permissoes = inject(NgxPermissionsService);
  private readonly confirmacao = inject(ConfirmationService);
  @ViewChild('painelCriacao') private portalCriacao?: TemplateRef<unknown>;
  @ViewChild('painelSelecao') private portalSelecao?: TemplateRef<unknown>;
  private painelCriacao?: OverlayRef; private painelSelecao?: OverlayRef; private timer?: ReturnType<typeof setTimeout>; private consultaLista?: Subscription; private consultaCatalogo?: Subscription;
  kits: Kit[]=[]; carregando=false; erro=''; busca=''; descricao=''; acrescimo=0; itens:ItemEditavel[]=[];
  pagina=0; readonly tamanhoPagina=10; totalElementos=0; totalPaginas=0;
  catalogo:ItemCatalogo[]=[]; catalogoCarregando=false; erroCatalogo=''; selecionados=new Set<string>(); buscaCatalogo=''; tipoSelecao:'PECA'|'SERVICO'='PECA'; menuAdicionar=false; colunasAberto=false; mostrarDescricao=true; salvando=false;
  kitEditandoId:number|null=null; carregandoKitId:number|null=null; excluindoKitId:number|null=null;
  get podeCriar():boolean{return environment.uxPreview||!!this.permissoes.getPermission('ADMIN')||!!this.permissoes.getPermission('PS_INC_PROD');}
  get podeEditar():boolean{return environment.uxPreview||!!this.permissoes.getPermission('ADMIN')||!!this.permissoes.getPermission('PS_EDIT_PROD');}
  get podeExcluir():boolean{return environment.uxPreview||!!this.permissoes.getPermission('ADMIN')||!!this.permissoes.getPermission('PS_EXC_PROD');}
  get quantidadeColunas():number{return Math.max(1,(this.mostrarDescricao?1:0)+((this.podeEditar||this.podeExcluir)?1:0));}
  codigoFiltro=''; filtrosAbertos=false;
  get catalogoVisivel():ItemCatalogo[]{const q=this.codigoFiltro.trim().toLowerCase();return q?this.catalogo.filter(i=>[i.codigoInterno,i.codigoBarras,i.codigoFabricante].some(v=>v.toLowerCase().includes(q))):this.catalogo;}
  ngAfterViewInit():void { this.carregar(); }
  ngOnDestroy():void { this.painelSelecao?.dispose(); this.painelCriacao?.dispose(); this.consultaLista?.unsubscribe(); this.consultaCatalogo?.unsubscribe(); if(this.timer) clearTimeout(this.timer); }
  carregar():void { this.carregando=true; this.erro=''; this.consultaLista?.unsubscribe(); const paginaSolicitada=this.pagina; this.consultaLista=this.api.listar(this.busca,paginaSolicitada,this.tamanhoPagina).subscribe({next:p=>{const paginas=Number(p.totalPages)||0;if(paginaSolicitada>0&&paginaSolicitada>=paginas){this.pagina=Math.max(0,paginas-1);this.carregar();return;}this.kits=p.content||[];this.totalElementos=Number(p.totalElements)||0;this.totalPaginas=paginas;this.carregando=false;},error:e=>{this.erro=this.mensagemErro(e);this.carregando=false;}}); }
  aoBuscar():void { if(this.timer)clearTimeout(this.timer);this.timer=setTimeout(()=>{this.pagina=0;this.carregar();},250); }
  mudarPagina(delta:number):void {const destino=this.pagina+delta;if(destino<0||destino>=this.totalPaginas||this.carregando)return;this.pagina=destino;this.carregar();}
  get primeiroResultado():number{return this.totalElementos?this.pagina*this.tamanhoPagina+1:0;}
  get ultimoResultado():number{return Math.min(this.totalElementos,(this.pagina+1)*this.tamanhoPagina);}
  novo():void { this.kitEditandoId=null;this.descricao='';this.acrescimo=0;this.itens=[];this.erro='';this.salvando=false;this.abrirCriacao(); }
  editar(kitResumo:Kit):void {
    if(!this.podeEditar||this.carregandoKitId!==null)return;
    this.carregandoKitId=kitResumo.id;this.erro='';
    this.api.buscar(kitResumo.id).subscribe({
      next:kit=>{
        const consultas=kit.itens.map(item=>item.tipoItem==='PECA'
          ?this.produtosApi.get(item.itemId).pipe(catchError(()=>of(null)))
          :this.servicosApi.get(item.itemId).pipe(catchError(()=>of(null))));
        if(!consultas.length){this.prepararEdicao(kit,[]);return;}
        forkJoin(consultas).subscribe({next:detalhes=>this.prepararEdicao(kit,detalhes),error:e=>{this.carregandoKitId=null;this.mensagens.add({severity:'error',summary:'Não foi possível abrir o kit',detail:this.mensagemErro(e)});}});
      },
      error:e=>{this.carregandoKitId=null;this.mensagens.add({severity:'error',summary:'Não foi possível abrir o kit',detail:this.mensagemErro(e)});}
    });
  }
  private prepararEdicao(kit:Kit,detalhes:(ProdutoResponse|ServicoResponse|null)[]):void {
    this.kitEditandoId=kit.id;this.descricao=kit.descricao;this.acrescimo=Number(kit.acrescimoPercentual)||0;
    this.itens=kit.itens.map((item,indice)=>{
      const detalhe=detalhes[indice];
      const produto=item.tipoItem==='PECA'?detalhe as ProdutoResponse|null:null;
      const servico=item.tipoItem==='SERVICO'?detalhe as ServicoResponse|null:null;
      return {tipoItem:item.tipoItem,itemId:item.itemId,quantidade:Number(item.quantidade),acrescimoPercentual:Number(item.acrescimoPercentual)||0,nome:produto?.nome||produto?.descricao||servico?.nome||`${item.tipoItem==='PECA'?'Peça':'Serviço'} #${item.itemId}`,codigoInterno:produto?.codigoInterno||servico?.codigo||'',fabricante:produto?.marca||'Serviço'};
    });
    this.erro='';this.salvando=false;this.carregandoKitId=null;this.abrirCriacao();
  }
  private abrirCriacao():void { if(!this.portalCriacao)return;this.painelCriacao=this.overlay.create({hasBackdrop:true,backdropClass:'nt-kits-backdrop',panelClass:'nt-kits-criacao',scrollStrategy:this.overlay.scrollStrategies.block(),positionStrategy:this.overlay.position().global().right('0').top('0'),width:'min(1200px, 94vw)',height:'100dvh'});this.painelCriacao.backdropClick().subscribe(()=>this.fecharCriacao());this.painelCriacao.keydownEvents().subscribe(e=>{if(e.key==='Escape')this.fecharCriacao();});this.painelCriacao.attach(new TemplatePortal(this.portalCriacao,this.view)); }
  abrirSelecao(tipo:'PECA'|'SERVICO'):void { this.tipoSelecao=tipo;this.buscaCatalogo='';this.codigoFiltro='';this.selecionados.clear();this.catalogo=[];this.menuAdicionar=false;this.carregarCatalogo(tipo);if(!this.portalSelecao)return;this.painelSelecao=this.overlay.create({hasBackdrop:true,backdropClass:'nt-kits-backdrop',panelClass:'nt-kits-selecao',scrollStrategy:this.overlay.scrollStrategies.block(),positionStrategy:this.overlay.position().global().right('0').top('0'),width:'min(1200px, 94vw)',height:'100dvh'});this.painelSelecao.backdropClick().subscribe(()=>this.fecharSelecao());this.painelSelecao.keydownEvents().subscribe(e=>{if(e.key==='Escape')this.fecharSelecao();});this.painelSelecao.attach(new TemplatePortal(this.portalSelecao,this.view)); }
  private carregarCatalogo(tipo:'PECA'|'SERVICO'):void {
    this.consultaCatalogo?.unsubscribe();this.catalogoCarregando=true;this.erroCatalogo='';
    if(tipo==='PECA'){
      this.consultaCatalogo=this.produtosApi.list({tipoProduto:'PECA',page:0,size:500,search:this.buscaCatalogo,sort:'nome,asc'}).subscribe({next:r=>{this.catalogo=(r.content||[]).map(p=>this.produtoItem(p));this.catalogoCarregando=false;},error:e=>this.falhaCatalogo(e)});
      return;
    }
    this.consultaCatalogo=this.servicosApi.list({page:0,size:500,search:this.buscaCatalogo,sort:'nome,asc',ativo:true}).subscribe({next:r=>{this.catalogo=(r.content||[]).map(s=>this.servicoItem(s));this.catalogoCarregando=false;},error:e=>this.falhaCatalogo(e)});
  }
  private falhaCatalogo(e:unknown):void{this.catalogo=[];this.erroCatalogo=this.mensagemErro(e);this.catalogoCarregando=false;}
  pesquisarCatalogo():void {this.selecionados.clear();this.carregarCatalogo(this.tipoSelecao);}
  private produtoItem(p:ProdutoResponse):ItemCatalogo{return{id:p.id,nome:p.nome||p.descricao||'',tipoItem:'PECA',codigoInterno:p.codigoInterno||'',codigoBarras:p.codigoBarras||'SEM GTIN',codigoFabricante:p.codigoFabricante||'',fabricante:p.marca||''};}
  private servicoItem(s:ServicoResponse):ItemCatalogo{return{id:s.id,nome:s.nome,tipoItem:'SERVICO',codigoInterno:s.codigo||'',codigoBarras:'—',codigoFabricante:'—',fabricante:'Serviço'};}
  chave(i:ItemCatalogo):string{return `${i.tipoItem}:${i.id}`;}
  alternarItem(i:ItemCatalogo):void{const k=this.chave(i);this.selecionados.has(k)?this.selecionados.delete(k):this.selecionados.add(k);}
  todosSelecionados():boolean{return this.catalogo.length>0&&this.catalogo.every(i=>this.selecionados.has(this.chave(i)));}
  alternarTodos():void {if(this.todosSelecionados())this.catalogo.forEach(i=>this.selecionados.delete(this.chave(i)));else this.catalogo.forEach(i=>this.selecionados.add(this.chave(i)));}
  incluirSelecionados():void{for(const item of this.catalogo.filter(i=>this.selecionados.has(this.chave(i)))){if(this.itens.some(atual=>atual.tipoItem===item.tipoItem&&atual.itemId===item.id))continue;this.itens.push({tipoItem:item.tipoItem,itemId:item.id,quantidade:1,acrescimoPercentual:0,nome:item.nome,codigoInterno:item.codigoInterno,fabricante:item.fabricante});}this.itens=[...this.itens];this.fecharSelecao();}
  removerItem(indice:number):void{this.itens=this.itens.filter((_,i)=>i!==indice);}
  alternarDetalhe(item:ItemEditavel):void{item.expandido=!item.expandido;}
  fecharSelecao():void{this.painelSelecao?.dispose();this.painelSelecao=undefined;}
  fecharCriacao():void{this.painelSelecao?.dispose();this.painelSelecao=undefined;this.painelCriacao?.dispose();this.painelCriacao=undefined;this.kitEditandoId=null;}
  salvar():void{const nome=this.descricao.trim();if(nome.length<2){this.erro='Informe uma descrição com pelo menos 2 caracteres.';return;}if(this.acrescimo < -100||this.acrescimo>100){this.erro='O acréscimo ou decréscimo deve estar entre -100 e 100%.';return;}if(!this.itens.length){this.erro='Adicione pelo menos uma peça ou serviço ao kit.';return;}if(this.itens.some(i=>!Number.isFinite(i.quantidade)||i.quantidade<=0)){this.erro='A quantidade ou tempo de cada item deve ser maior que zero.';return;}if(this.itens.some(i=>i.acrescimoPercentual < -100||i.acrescimoPercentual>100)){this.erro='O acréscimo ou decréscimo de cada item deve estar entre -100 e 100%.';return;}this.salvando=true;this.erro='';const entrada={descricao:nome,acrescimoPercentual:Number(this.acrescimo)||0,itens:this.itens.map(({tipoItem,itemId,quantidade,acrescimoPercentual})=>({tipoItem,itemId,quantidade:Number(quantidade),acrescimoPercentual:Number(acrescimoPercentual)||0}))};const requisicao=this.kitEditandoId===null?this.api.criar(entrada):this.api.atualizar(this.kitEditandoId,entrada);requisicao.subscribe({next:()=>{const editando=this.kitEditandoId!==null;this.salvando=false;this.fecharCriacao();this.pagina=0;this.carregar();this.mensagens.add({severity:'success',summary:editando?'Kit atualizado':'Kit salvo',detail:editando?'As alterações do kit foram salvas.':'O kit foi cadastrado.'});},error:e=>{this.salvando=false;this.erro=this.mensagemErro(e);}});}
  excluir(kit:Kit):void{if(!this.podeExcluir||this.excluindoKitId!==null)return;this.confirmacao.confirm({title:'Excluir kit',message:`Deseja excluir o kit “${kit.descricao}”? Esta ação também remove seus itens.`,confirmText:'Excluir kit',cancelText:'Cancelar',type:'danger',icon:'delete'}).subscribe(confirmado=>{if(!confirmado)return;this.excluindoKitId=kit.id;this.api.excluir(kit.id).subscribe({next:()=>{this.excluindoKitId=null;this.mensagens.add({severity:'success',summary:'Kit excluído',detail:'O kit e seus itens foram removidos.'});this.carregar();},error:e=>{this.excluindoKitId=null;this.mensagens.add({severity:'error',summary:'Não foi possível excluir o kit',detail:this.mensagemErro(e)});}});});}
  private mensagemErro(e:any):string {return e?.error?.detail||e?.error?.message||(e?.status===403?'Seu perfil não tem permissão para acessar Kits.':e?.status===0?'Sem resposta do servidor. Verifique a conexão.':`Não foi possível concluir a operação (HTTP ${e?.status||'indisponível'}).`);}
}
