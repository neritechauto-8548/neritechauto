import { AfterViewInit, Component, OnDestroy, OnInit, TemplateRef, ViewChild, ViewContainerRef, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { Overlay, OverlayModule, OverlayRef } from '@angular/cdk/overlay';
import { TemplatePortal } from '@angular/cdk/portal';
import { CdkTrapFocus } from '@angular/cdk/a11y';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { Subscription } from 'rxjs';
import { MessageService } from 'primeng/api';
import { NgxPermissionsService } from 'ngx-permissions';
import { EntregasDevolucoesService } from './entregas-devolucoes.service';

type TipoOperacao = 'ENTREGA' | 'DEVOLUCAO';
type ChaveColuna = 'empresa' | 'tipo' | 'geradoPor' | 'recebidoPor' | 'data' | 'itens';
type ItemMaterial = { produtoId:number; itemOsId?:number; ordemServicoId?:number; itemOrigemId?:number; tipoProduto:string; numeroOs?:string; descricao:string; codigoInterno?:string; placa?:string; quantidade:number; quantidadeDisponivel?:number; quantidadeSolicitada?:number; quantidadeEntregue?:number; quantidadePendente?:number; valorUnitario?:number };

@Component({
  selector: 'app-entregas-devolucoes', standalone: true,
  imports: [CommonModule, FormsModule, RouterModule, OverlayModule, CdkTrapFocus],
  templateUrl: './entregas-devolucoes.html', styleUrl: './entregas-devolucoes.scss'
})
export class EntregasDevolucoes implements OnInit, AfterViewInit, OnDestroy {
  private readonly api = inject(EntregasDevolucoesService);
  private readonly overlay = inject(Overlay);
  private readonly view = inject(ViewContainerRef);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly sanitizer = inject(DomSanitizer);
  private readonly messages = inject(MessageService);
  private readonly permissions = inject(NgxPermissionsService);
  @ViewChild('drawer') private drawerPortal?: TemplateRef<unknown>;
  @ViewChild('report') private reportPortal?: TemplateRef<unknown>;
  private drawerRef?: OverlayRef;
  private reportRef?: OverlayRef;
  private routeSub?: Subscription;
  private searchTimer?: ReturnType<typeof setTimeout>;
  rows:any[]=[]; current:any; detail:any; empresaNome=''; colaboradores:any[]=[]; loading=false; saving=false; error=''; search=''; showColumns=false;
  columns:Record<ChaveColuna,boolean>={empresa:true,tipo:true,geradoPor:true,recebidoPor:true,data:true,itens:false};
  columnOptions:{key:ChaveColuna;name:string}[]=[{key:'empresa',name:'Empresa'},{key:'tipo',name:'Tipo'},{key:'geradoPor',name:'Gerado por'},{key:'recebidoPor',name:'Recebido por'},{key:'data',name:'Data'},{key:'itens',name:'Itens'}];
  mode:'LIST'|'CREATE'|'DETAIL'='LIST'; tipo:TipoOperacao='ENTREGA'; date=this.today(); entreguePor=''; recebidoPor=''; items:ItemMaterial[]=[];
  addMenu=false; drawerStep:'OS'|'CATALOGO'|'AVULSO'|'DEVOLUCAO'='OS'; drawerSearch=''; drawerRows:any[]=[]; selected=new Set<number>(); selectedOs?:any; selectedType:'PECA'|'INSUMO'='INSUMO'; pending:any[]=[]; returnType:'PECA'|'INSUMO'='PECA'; returnSearch='';
  reportUrl=''; safeReportUrl?:SafeResourceUrl; reportLoading=false;

  get canCreateDelivery():boolean {return this.hasAnyPermission('ADMIN','GERAL_USUARIO','OS_EDITAR','perm_material_entrega_materiais','perm_material_entregar_material');}
  get canCreateReturn():boolean {return this.hasAnyPermission('ADMIN','GERAL_USUARIO','OS_EDITAR','perm_material_entrega_materiais','perm_material_devolver_material');}
  private hasAnyPermission(...names:string[]):boolean {return names.some(name=>!!this.permissions.getPermission(name));}

  ngOnInit():void { this.routeSub=this.route.paramMap.subscribe(params=>{const id=Number(params.get('id'));if(id){this.mode='DETAIL';this.loadDetail(id);}else{this.mode='LIST';this.loadList();}});this.api.opcoes().subscribe({next:r=>{this.empresaNome=r.empresa?.nome||'';this.colaboradores=r.colaboradores||[];},error:e=>this.error=this.errorText(e)}); }
  ngAfterViewInit():void{}
  ngOnDestroy():void {this.routeSub?.unsubscribe();if(this.searchTimer)clearTimeout(this.searchTimer);this.closeOverlay();if(this.reportUrl)URL.revokeObjectURL(this.reportUrl);}
  private today():string {const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;}
  loadList():void {this.loading=true;this.api.listar(this.search).subscribe({next:r=>{this.rows=r||[];this.loading=false;},error:e=>{this.loading=false;this.notifyError(e);}});}
  searchList():void {if(this.searchTimer)clearTimeout(this.searchTimer);this.searchTimer=setTimeout(()=>this.loadList(),250);}
  create(tipo:TipoOperacao):void {this.tipo=tipo;this.mode='CREATE';this.current=undefined;this.date=this.today();this.entreguePor='';this.recebidoPor='';this.items=[];this.error='';this.addMenu=false;}
  cancel():void {this.mode='LIST';this.router.navigate(['/produtos-servicos/entregas-devolucoes']);this.loadList();}
  openDetail(id:number):void {this.router.navigate(['/produtos-servicos/entregas-devolucoes',id]);}
  private loadDetail(id:number):void {this.loading=true;this.api.obter(id).subscribe({next:r=>{this.detail=r;this.loading=false;},error:e=>{this.loading=false;this.notifyError(e);this.router.navigate(['/produtos-servicos/entregas-devolucoes']);}});}
  toggleAddMenu():void {this.addMenu=!this.addMenu;}
  openLinked(type:'PECA'|'INSUMO'):void {this.selectedType=type;this.drawerStep='OS';this.drawerSearch='';this.selectedOs=undefined;this.selected.clear();this.addMenu=false;this.api.ordens().subscribe({next:r=>this.drawerRows=r||[],error:e=>this.error=this.errorText(e)});this.openDrawer();}
  openUnlinked():void {this.selectedType='INSUMO';this.drawerStep='AVULSO';this.drawerSearch='';this.selected.clear();this.addMenu=false;this.loadCatalog();this.openDrawer();}
  openReturns():void {if(this.mode!=='CREATE'||this.tipo!=='DEVOLUCAO')this.create('DEVOLUCAO');this.drawerStep='DEVOLUCAO';this.returnType='PECA';this.returnSearch='';this.selected.clear();this.loadPending();}
  private loadPending():void {this.api.pendentes(this.returnSearch).subscribe({next:r=>{this.pending=(r||[]).map((row:any)=>({...row,quantidadeSelecionada:Number(row.quantidadeSelecionada??row.quantidadePendente)}));},error:e=>this.error=this.errorText(e)});}
  searchPending():void {if(this.searchTimer)clearTimeout(this.searchTimer);this.searchTimer=setTimeout(()=>this.loadPending(),250);}
  pendingFiltered():any[] {return this.pending.filter(row=>row.tipoProduto===this.returnType);}
  togglePending(row:any):void {const id=Number(row.itemOrigemId);if(this.selected.has(id)){this.selected.delete(id);this.items=this.items.filter(item=>item.itemOrigemId!==id);return;}this.selected.add(id);this.items.push({...row,produtoId:Number(row.produtoId),quantidade:Number(row.quantidadeSelecionada),itemOrigemId:id});}
  isPendingSelected(row:any):boolean {return this.selected.has(Number(row.itemOrigemId));}
  updatePendingQuantity(row:any):void {const item=this.items.find(value=>value.itemOrigemId===Number(row.itemOrigemId));if(item)item.quantidade=Number(row.quantidadeSelecionada);}
  alternarColuna(chave:ChaveColuna):void {this.columns[chave]=!this.columns[chave];}
  visibleColumnCount():number {return Object.values(this.columns).filter(Boolean).length;}
  itemsByType(type:'PECA'|'INSUMO'):ItemMaterial[] {return this.items.filter(item=>item.tipoProduto===type);}
  itemHasInsumo():boolean {return this.items.some(item=>item.tipoProduto==='INSUMO');}
  maximoEntrega(item:ItemMaterial):number|null {const limites=[item.quantidadeDisponivel,item.quantidadePendente].filter((valor):valor is number=>valor!=null&&Number.isFinite(valor));return limites.length?Math.min(...limites):null;}
  private quantidadeDentroDoLimite(item:ItemMaterial):boolean {const limite=this.tipo==='DEVOLUCAO'?item.quantidadePendente:this.maximoEntrega(item);return item.quantidade>0&&(limite==null||item.quantidade<=limite);}
  chooseOs(os:any):void {this.selectedOs=os;this.drawerStep='CATALOGO';this.drawerSearch='';this.selected.clear();this.loadCatalog();}
  backToOs():void {this.drawerStep='OS';this.drawerSearch='';this.selected.clear();this.api.ordens().subscribe({next:r=>this.drawerRows=r||[],error:e=>this.error=this.errorText(e)});}
  private loadCatalog():void {if(this.drawerStep==='DEVOLUCAO'){this.api.pendentes(this.drawerSearch).subscribe({next:r=>this.pending=r||[],error:e=>this.error=this.errorText(e)});return;}
    this.api.catalogo(this.selectedType,this.drawerSearch,this.drawerStep==='CATALOGO'?this.selectedOs?.id:undefined).subscribe({next:r=>this.drawerRows=r||[],error:e=>this.error=this.errorText(e)});}
  searchDrawer():void {if(this.searchTimer)clearTimeout(this.searchTimer);this.searchTimer=setTimeout(()=>{if(this.drawerStep==='OS')this.api.ordens(this.drawerSearch).subscribe({next:r=>this.drawerRows=r||[],error:e=>this.error=this.errorText(e)});else this.loadCatalog();},250);}
  toggleSelected(row:any):void {const id=Number(row.itemOrigemId??row.itemOsId??row.produtoId);this.selected.has(id)?this.selected.delete(id):this.selected.add(id);}
  isSelected(row:any):boolean {return this.selected.has(Number(row.itemOrigemId??row.itemOsId??row.produtoId));}
  addSelected():void {
    if(this.drawerStep==='DEVOLUCAO'){
      for(const p of this.pending.filter(row=>this.selected.has(Number(row.itemOrigemId)))){if(this.items.some(i=>i.itemOrigemId===p.itemOrigemId))continue;this.items.push({...p,produtoId:Number(p.produtoId),tipoProduto:p.tipoProduto,quantidade:Number(p.quantidadePendente),itemOrigemId:Number(p.itemOrigemId)});}
    } else {
      for(const p of this.drawerRows.filter(row=>this.selected.has(Number(row.itemOsId??row.produtoId)))){if(this.items.some(i=>i.produtoId===p.produtoId&&i.itemOsId===p.itemOsId&&i.ordemServicoId===p.ordemServicoId))continue;this.items.push({produtoId:Number(p.produtoId),itemOsId:p.itemOsId?Number(p.itemOsId):undefined,ordemServicoId:p.ordemServicoId?Number(p.ordemServicoId):undefined,tipoProduto:p.tipoProduto||this.selectedType,numeroOs:p.numeroOs,descricao:p.descricao,codigoInterno:p.codigoInterno,placa:p.placa,quantidade:1,quantidadeDisponivel:Number(p.quantidadeDisponivel),quantidadeSolicitada:Number(p.quantidadeSolicitada),quantidadeEntregue:p.quantidadeEntregue==null?undefined:Number(p.quantidadeEntregue),quantidadePendente:p.quantidadePendente==null?undefined:Number(p.quantidadePendente),valorUnitario:Number(p.valorUnitario)});}
    }
    this.items=[...this.items];this.closeOverlay();
  }
  removeItem(index:number):void {this.items=this.items.filter((_,i)=>i!==index);}
  canSave():boolean {return !this.saving&&!!this.entreguePor.trim()&&!!this.recebidoPor.trim()&&!!this.date&&this.items.length>0&&this.items.every(i=>this.quantidadeDentroDoLimite(i));}
  save():void {this.error='';if(!this.canSave()){this.messages.add({severity:'warn',summary:'Dados incompletos',detail:'Informe data e responsáveis, adicione materiais e confira as quantidades.'});return;}this.saving=true;this.api.criar({tipo:this.tipo,data:this.date,entreguePor:this.entreguePor,recebidoPor:this.recebidoPor,itens:this.items.map(i=>({produtoId:i.produtoId,itemOsId:i.itemOsId,ordemServicoId:i.ordemServicoId,itemOrigemId:i.itemOrigemId,quantidade:Number(i.quantidade)}))}).subscribe({next:r=>{this.saving=false;this.mode='DETAIL';this.detail=r;this.messages.add({severity:'success',summary:'Operação registrada',detail:`${this.tipo==='DEVOLUCAO'?'Devolução':'Entrega'} salva com sucesso.`});this.router.navigate(['/produtos-servicos/entregas-devolucoes',r.id]);},error:e=>{this.saving=false;this.notifyError(e);}});}
  showReport():void {if(!this.detail?.id||!this.reportPortal)return;this.reportLoading=true;this.api.relatorio(this.detail.id).subscribe({next:blob=>{if(this.reportUrl)URL.revokeObjectURL(this.reportUrl);this.reportUrl=URL.createObjectURL(blob);this.safeReportUrl=this.sanitizer.bypassSecurityTrustResourceUrl(this.reportUrl);this.reportLoading=false;this.reportRef=this.createOverlay('nt-entrega-report','min(980px, 96vw)');this.reportRef.attach(new TemplatePortal(this.reportPortal!,this.view));},error:e=>{this.reportLoading=false;this.notifyError(e);}});}
  printReport():void {const frame=document.querySelector<HTMLIFrameElement>('.report-frame');frame?.contentWindow?.print();}
  personalizarLayout():void {if(this.reportUrl)window.open(this.reportUrl,'_blank','noopener');}
  downloadReport():void {if(!this.reportUrl)return;const a=document.createElement('a');a.href=this.reportUrl;a.download=`entrega-material-${this.detail?.id||''}.pdf`;a.click();}
  private openDrawer():void {if(!this.drawerPortal)return;this.drawerRef=this.createOverlay('nt-entrega-drawer','min(1050px, 96vw)');this.drawerRef.attach(new TemplatePortal(this.drawerPortal,this.view));}
  private createOverlay(panelClass:string,width:string):OverlayRef {const ref=this.overlay.create({hasBackdrop:true,backdropClass:'nt-entrega-backdrop',panelClass,scrollStrategy:this.overlay.scrollStrategies.block(),positionStrategy:this.overlay.position().global().right('0').top('0'),width,height:'100dvh'});ref.backdropClick().subscribe(()=>this.closeOverlay());ref.keydownEvents().subscribe(e=>{if(e.key==='Escape')this.closeOverlay();});return ref;}
  closeOverlay():void {this.drawerRef?.dispose();this.drawerRef=undefined;this.reportRef?.dispose();this.reportRef=undefined;}
  private errorText(e:any):string {return e?.error?.message||e?.error?.detail||e?.message||'Não foi possível concluir a operação.';}
  private notifyError(e:any):void {this.messages.add({severity:'error',summary:'Falha na operação',detail:this.errorText(e)});}
}
