import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit, TemplateRef, ViewChild, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NivelCombustivel, getNivelCombustivelOptions } from '../os/models/os.models';
import { RouterLink } from '@angular/router';
import { Dialog, DialogRef } from '@angular/cdk/dialog';
import { Overlay } from '@angular/cdk/overlay';
import { CdkDragDrop, DragDropModule } from '@angular/cdk/drag-drop';
import { MessageService } from 'primeng/api';
import { NgxPermissionsService } from 'ngx-permissions';
import { forkJoin, of } from 'rxjs';
import { ConfirmationService } from '@shared/services/confirmation.service';
import { PatioActivity, PatioActivityEvent, PatioActivityMedia, PatioActivityNote, PatioActivityService, PatioBoard, PatioDiary, PatioService, PatioSituation, PatioWorkspaceOptions } from './patio.service';

type WorkspaceView = 'kanban' | 'lista' | 'calendario' | 'diario';
type ActivityTab = 'servicos' | 'observacoes' | 'midias';
type CalendarScale = 'dia' | 'semana' | 'mes' | 'ano';

@Component({
  standalone: true,
  selector: 'app-patio-workspace',
  imports: [CommonModule, FormsModule, RouterLink, DragDropModule],
  templateUrl: './patio-workspace.html',
  styleUrl: './patio-workspace.scss',
})
export class PatioWorkspaceComponent implements OnInit, OnDestroy {
  @ViewChild('editorDialog') editorDialog?: TemplateRef<unknown>;
  @ViewChild('situationDialog') situationDialog?: TemplateRef<unknown>;
  @ViewChild('detailDrawer') detailDrawer?: TemplateRef<unknown>;
  private readonly api=inject(PatioService); private readonly dialog=inject(Dialog); private readonly overlay=inject(Overlay); private readonly messages=inject(MessageService);
  private readonly confirmations=inject(ConfirmationService);
  private readonly permissions=inject(NgxPermissionsService);
  private dialogRef:DialogRef<unknown>|null=null;
  view:WorkspaceView='kanban'; scale:CalendarScale='mes'; cursor=new Date(); eventKind:'entrada'|'entrega'='entrada';
  options:PatioWorkspaceOptions|null=null; activities:PatioActivity[]=[]; board:PatioBoard|null=null;
  situations:PatioSituation[]=[]; diaries:PatioDiary[]=[]; selectedDiaryId:number|null=null;
  search=''; statusId:number|null=null; orcamentistaId:number|null=null; overdue:boolean|null=null;
  loading=true; saving=false; calendarStart=''; calendarEnd='';
  selectedClientId:number|null=null; selectedVehicleId:number|null=null; selectedOrcamentistaId:number|null=null;
  selectedStatusId:number|null=null; selectedSituationId:number|null=null; selectedDiaryForNew:number|null=null;
  dateEntry=''; dateExit=''; initialNote=''; generateOrder=true; formStep:1|2=1;
  quilometragemEntrada: number | null = null;
  nivelCombustivelEntrada: NivelCombustivel | null = null;
  niveisCombustivel = getNivelCombustivelOptions();
  editingActivityId:number|null=null;
  situationName=''; situationColor='#4F46E5';
  detail:PatioActivity|null=null; detailTab:ActivityTab='servicos'; detailServices:PatioActivityService[]=[];
  detailNotes:PatioActivityNote[]=[]; detailMedia:PatioActivityMedia[]=[]; detailEvents:PatioActivityEvent[]=[];
  private readonly mediaObjectUrls=new Map<number,string>(); private readonly mediaLoadingIds=new Set<number>(); private mediaGeneration=0;
  newNote=''; serviceId:number|null=null; serviceEmployeeId:number|null=null; mediaVisibility:'TODOS'|'INTERNO'='TODOS';
  busy=false; saveError='';

  ngOnInit():void { this.load(); }
  ngOnDestroy():void { this.dialogRef?.close(); this.clearMediaPreviews(); }

  load():void {
    this.loading=true;
    const range=this.view==='calendario'?this.calendarRange():null;
    forkJoin({options:this.api.activityOptions(),activities:this.api.activities({busca:this.search,statusId:this.statusId,
      orcamentistaId:this.orcamentistaId,atrasado:this.overdue,diarioId:this.view==='diario'?this.selectedDiaryId:null,
      inicio:range?.inicio,fim:range?.fim,tipoData:this.eventKind.toUpperCase()}),
      board:this.view==='kanban'?this.api.board({search:'',statusId:null,responsavelId:null,prioridade:'',atrasado:null},0,100):of(null),
      situations:this.api.situations(),diaries:this.api.diaries()}).subscribe({
      next:r=>{this.loading=false;this.options=r.options??null;this.activities=Array.isArray(r.activities)?r.activities:[];this.board=r.board??null;
        this.situations=Array.isArray(r.situations)?r.situations:[];this.diaries=Array.isArray(r.diaries)?r.diaries:[];
        if(this.selectedDiaryId==null)this.selectedDiaryId=this.diaries.find(d=>d.estado==='ABERTO')?.id??null;},error:e=>{this.loading=false;this.messages.add({severity:'warn',summary:'Pátio indisponível',detail:e.status===403?'Acesso negado ao Pátio.':'Não foi possível carregar atividades do Pátio.'});}
    });
  }
  setView(view:WorkspaceView):void {this.view=view;this.load();}
  get columns(){return this.options?.status??[];}
  get filteredVehicles(){return (this.options?.veiculos??[]).filter(v=>v.clienteId===this.selectedClientId);}
  get selectedDiary(){return this.diaries.find(d=>d.id===this.selectedDiaryId)??null;}
  get podeRegistrarRecepcao():boolean{return !!(this.permissions.getPermission('ADMIN')||this.permissions.getPermission('OS_EDITAR'));}
  get podeRegistrarEntrega():boolean {const activity=this.detail;return this.podeRegistrarRecepcao&&!!activity&&activity.estado==='ATIVA'&&!!activity.recepcaoRealEm&&!activity.saidaReal&&(activity.ordemServicoId==null||activity.ordemStatusCodigo==='PRONTO_RETIRADA');}
  get podeCancelarAtividade():boolean {return !!this.detail&&this.detail.estado==='ATIVA'&&!this.detail.recepcaoRealEm;}
  get currentTitle():string {return this.view==='calendario'?'Calendário':this.view==='diario'?'Diário':'Gestão de Pátio';}
  private localStamp(date:Date):string {const pad=(n:number)=>String(n).padStart(2,'0');return `${date.getFullYear()}-${pad(date.getMonth()+1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;}
  private serverStamp(value:string):string {return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)?`${value}:00`:value;}
  private openEditor():void {this.dialogRef=this.dialog.open(this.editorDialog!,{ariaLabel:this.editingActivityId?'Editar atividade':'Cadastrar atividade',width:'min(94vw,600px)',maxWidth:'94vw',height:'100dvh',maxHeight:'100dvh',positionStrategy:this.overlay.position().global().top('0').right('0'),panelClass:'patio-workspace-drawer',backdropClass:'patio-workspace-backdrop',autoFocus:'first-tabbable',restoreFocus:true});}
  openCreate():void {const now=new Date();const later=new Date(now);later.setHours(later.getHours()+1);this.editingActivityId=null;this.selectedClientId=null;this.selectedVehicleId=null;this.selectedOrcamentistaId=null;this.selectedStatusId=this.columns[0]?.id??null;this.selectedSituationId=this.situations.find(s=>s.padrao)?.id??null;this.selectedDiaryForNew=this.selectedDiary?.estado==='ABERTO'?this.selectedDiary.id:null;this.dateEntry=this.localStamp(now);this.dateExit=this.localStamp(later);this.initialNote='';this.quilometragemEntrada=null;this.nivelCombustivelEntrada=null;this.generateOrder=true;this.formStep=1;this.saveError='';this.openEditor();}
  openEdit():void {if(!this.detail)return;const a=this.detail;this.dialogRef?.close();this.editingActivityId=a.id;this.selectedClientId=a.clienteId;this.selectedVehicleId=a.veiculoId;this.selectedOrcamentistaId=a.orcamentistaId;this.selectedStatusId=a.statusOSId;this.selectedSituationId=a.situacaoId;this.selectedDiaryForNew=a.diarioId;this.dateEntry=this.localStamp(new Date(a.dataEntrada));this.dateExit=this.localStamp(new Date(a.saidaPrevista));this.initialNote=a.observacaoInicial??'';this.generateOrder=false;this.formStep=1;this.saveError='';this.openEditor();}
  continueForm():void {if(!this.selectedClientId||!this.selectedVehicleId||!this.selectedOrcamentistaId||!this.selectedStatusId||!this.dateEntry||!this.dateExit||this.dateExit<this.dateEntry){this.saveError='Preencha cliente, veículo, orçamentista, status e datas válidas.';return;}this.saveError='';this.formStep=2;}
  saveActivity():void {if(!this.selectedClientId||!this.selectedVehicleId||!this.selectedOrcamentistaId||!this.selectedStatusId)return;this.saving=true;this.saveError='';const body={clienteId:this.selectedClientId,veiculoId:this.selectedVehicleId,orcamentistaId:this.selectedOrcamentistaId,statusOSId:this.selectedStatusId,situacaoId:this.selectedSituationId,diarioId:this.selectedDiaryForNew,dataEntrada:this.serverStamp(this.dateEntry),saidaPrevista:this.serverStamp(this.dateExit),observacaoInicial:this.initialNote};const editing=!!this.editingActivityId;const request=editing&&this.detail?this.api.updateActivity(this.editingActivityId!,{...body,versao:this.detail.versao}):this.api.createActivity({
      ...body,
      gerarOrdemServico: this.generateOrder,
      ...(this.generateOrder ? {
        quilometragemEntrada: this.quilometragemEntrada,
        nivelCombustivelEntrada: this.nivelCombustivelEntrada
      } : {})
    });request.subscribe({next:a=>{this.saving=false;this.editingActivityId=null;this.dialogRef?.close();this.dialogRef=null;this.load();this.messages.add({severity:'success',summary:editing?'Atividade atualizada':'Atividade cadastrada',detail:a.numeroOS?`OS ${a.numeroOS} vinculada.`:'Atividade salva no Pátio.'});this.openActivity(a);},error:e=>{this.saving=false;this.saveError=e.status===403?'Sua permissão não permite salvar atividade.':(e.error?.message || 'Não foi possível salvar. Confira os dados e tente novamente.');}});}
  openSituationManager():void {this.situationName='';this.situationColor='#4F46E5';this.dialogRef=this.dialog.open(this.situationDialog!,{ariaLabel:'Situações do pátio',width:'min(94vw,560px)',maxWidth:'94vw',panelClass:'patio-workspace-modal',backdropClass:'patio-workspace-backdrop',autoFocus:'first-tabbable',restoreFocus:true});}
  createSituation():void {if(!this.situationName.trim())return;this.busy=true;this.api.createSituation(this.situationName,this.situationColor).subscribe({next:s=>{this.busy=false;this.situations=[...this.situations,s].sort((a,b)=>a.ordemExibicao-b.ordemExibicao);this.situationName='';this.messages.add({severity:'success',summary:'Situação criada'});},error:()=>{this.busy=false;this.messages.add({severity:'warn',summary:'Não foi possível criar a situação'});}});}
  setDefaultSituation(s:PatioSituation):void {this.api.setDefaultSituation(s.id).subscribe({next:updated=>{this.situations=this.situations.map(x=>({...x,padrao:x.id===updated.id}));this.messages.add({severity:'success',summary:'Situação padrão atualizada'});},error:()=>this.messages.add({severity:'warn',summary:'Não foi possível definir a situação padrão'})});}
  createDiary():void {const d=this.selectedDiary?.data??this.dateKey(new Date());this.api.createDiary(d).subscribe({next:diary=>{this.diaries=[diary,...this.diaries];this.selectedDiaryId=diary.id;this.view='diario';this.messages.add({severity:'success',summary:'Diário criado'});this.load();},error:e=>this.messages.add({severity:'error',summary:'Erro ao criar diário',detail:e.error?.message||'Não foi possível criar o diário.'})});}
  closeDiary():void {if(!this.selectedDiary||this.selectedDiary.estado!=='ABERTO')return;this.api.closeDiary(this.selectedDiary.id,this.selectedDiary.versao).subscribe({next:()=>{this.messages.add({severity:'success',summary:'Diário fechado'});this.selectedDiaryId=null;this.load();},error:()=>this.messages.add({severity:'warn',summary:'Não foi possível fechar o diário'})});}
  moveActivity(event:CdkDragDrop<PatioSituation>):void {const a=event.item.data as PatioActivity;const to=event.container.data;if(!a||!this.selectedDiary)return;this.api.moveActivityToSituation(this.selectedDiary.id,a.id,to.id,a.versao).subscribe({next:()=>{this.messages.add({severity:'success',summary:'Atividade movida',detail:`Situação atualizada para ${to.nome}.`});this.load();},error:e=>this.messages.add({severity:'error',summary:'Movimento recusado',detail:e.status===409?'A atividade mudou; atualize o diário.':(e.error?.message||'Confira a permissão e a situação.')})});}
  activitiesForStatus(id:number):PatioActivity[]{return this.activities.filter(a=>a.statusOSId===id);}
  diariesForSituation(id:number):PatioActivity[]{return this.activities.filter(a=>a.diarioId===this.selectedDiaryId&&a.situacaoId===id);}
  linkedOrderId(id:number):number|null{return this.activities.find(a=>a.ordemServicoId===id)?.id??null;}
  legacyOrdersForStatus(id:number){return (this.board?.cards??[]).filter(c=>c.statusId===id&&!this.linkedOrderId(c.osId));}
  showActivity(a:PatioActivity):void {this.clearMediaPreviews();this.detail=a;this.detailTab='servicos';this.loadDetailData();this.dialogRef=this.dialog.open(this.detailDrawer!,{ariaLabel:`Detalhe da atividade ${a.numeroOS??a.placa}`,width:'min(94vw,980px)',maxWidth:'94vw',height:'100dvh',maxHeight:'100dvh',positionStrategy:this.overlay.position().global().top('0').right('0'),panelClass:['patio-workspace-drawer','patio-workspace-detail'],backdropClass:'patio-workspace-backdrop',autoFocus:'first-tabbable',restoreFocus:true});}
  openActivity(a:PatioActivity):void {this.showActivity(a);}
  registrarRecepcao():void {if(!this.detail||this.detail.recepcaoRealEm||this.busy)return;this.busy=true;this.api.registerReception(this.detail.id).subscribe({next:activity=>{this.busy=false;this.detail=activity;this.loadDetailData();this.messages.add({severity:'success',summary:'Recepção registrada',detail:'A chegada física foi salva no histórico.'});},error:e=>{this.busy=false;this.messages.add({severity:'error',summary:'Não foi possível registrar a recepção',detail:e.status===403?'Seu perfil não pode registrar chegadas.':e.status===409?'A atividade não está ativa. Atualize os dados antes de tentar novamente.':(e.error?.message||'Tente novamente.')});}});}
  registrarEntrega():void {const activity=this.detail;if(!activity||!this.podeRegistrarEntrega||this.busy)return;this.confirmations.confirm({title:'Registrar entrega do veículo',message:`Confirme que o veículo ${activity.placa} foi entregue ao cliente. O horário real da saída será registrado e a atividade será concluída.`,confirmText:'Registrar entrega',cancelText:'Voltar',type:'warning',icon:'warning'}).subscribe(confirmado=>{if(!confirmado||this.detail?.id!==activity.id)return;this.busy=true;this.api.registerDelivery(activity.id).subscribe({next:updated=>{this.busy=false;this.detail=updated;this.loadDetailData();this.load();this.messages.add({severity:'success',summary:'Entrega registrada',detail:'A saída real do veículo foi salva no histórico.'});},error:e=>{this.busy=false;this.messages.add({severity:'error',summary:'Não foi possível registrar a entrega',detail:e.status===403?'Seu perfil não pode registrar entregas.':(e.error?.message||'Atualize os dados e tente novamente.')});}});});}
  private loadDetailData():void {if(!this.detail)return;const id=this.detail.id;forkJoin({services:this.api.activityServices(id),notes:this.api.activityNotes(id),media:this.api.activityMedia(id),events:this.api.activityEvents(id)}).subscribe({next:r=>{this.detailServices=r.services;this.detailNotes=r.notes;this.detailMedia=r.media;this.detailEvents=r.events;if(this.detailTab==='midias')this.loadMediaPreviews(r.media);},error:()=>this.messages.add({severity:'warn',summary:'Não foi possível carregar o detalhe'})});}
  selectDetailTab(tab:ActivityTab):void {this.detailTab=tab;if(tab==='midias')this.loadMediaPreviews(this.detailMedia);}
  addNote():void {if(!this.detail||!this.newNote.trim())return;this.api.addActivityNote(this.detail.id,this.newNote).subscribe({next:notes=>{this.detailNotes=notes;this.newNote='';this.loadDetailData();this.messages.add({severity:'success',summary:'Observação salva'});},error:e=>this.messages.add({severity:'error',summary:'Erro ao salvar observação',detail:e.error?.message||'Não foi possível salvar a observação.'})});}
  addService():void {if(!this.detail||!this.serviceId)return;const service=this.options?.servicos.find(s=>s.id===this.serviceId);this.api.addActivityService(this.detail.id,this.serviceId,this.serviceEmployeeId,service?.minutosPrevistos??0).subscribe({next:rows=>{this.detailServices=rows;this.serviceId=null;this.serviceEmployeeId=null;this.loadDetailData();this.load();this.messages.add({severity:'success',summary:'Serviço adicionado'});},error:e=>this.messages.add({severity:'error',summary:'Erro ao adicionar serviço',detail:e.error?.message||'Não foi possível adicionar o serviço.'})});}
  uploadMedia(event:Event):void {const input=event.target as HTMLInputElement;const file=input.files?.[0];if(!this.detail||!file)return;this.api.uploadActivityMedia(this.detail.id,file,this.mediaVisibility).subscribe({next:m=>{this.detailMedia=[...this.detailMedia,m];input.value='';this.loadMediaPreview(m);this.messages.add({severity:'success',summary:'Mídia enviada'});},error:e=>{input.value='';this.messages.add({severity:'error',summary:'Envio recusado',detail:e.status===413?'O arquivo excede o limite.':(e.error?.message||'Use imagem PNG/JPG/WEBP até 5 MB ou vídeo MP4 até 30 MB.')});}});}
  deleteMedia(media:PatioActivityMedia):void {this.confirmations.confirm({title:'Remover mídia do pátio',message:`O arquivo ${media.nomeArquivo} será removido permanentemente desta atividade.`,confirmText:'Remover mídia',cancelText:'Manter arquivo',type:'danger',icon:'delete'}).subscribe(confirmado=>{if(!confirmado)return;this.api.deleteActivityMedia(media.id).subscribe({next:()=>{this.revokeMediaPreview(media.id);this.detailMedia=this.detailMedia.filter(m=>m.id!==media.id);this.messages.add({severity:'success',summary:'Mídia removida'});},error:e=>this.messages.add({severity:'error',summary:'Erro ao remover mídia',detail:e.error?.message||'Não foi possível remover a mídia.'})});});}
  isVideoMedia(media:PatioActivityMedia):boolean{return media.tipoMime.toLowerCase().startsWith('video/');}
  mediaUrl(id:number):string{return this.mediaObjectUrls.get(id)??'';}
  private loadMediaPreviews(media:PatioActivityMedia[]):void {media.forEach(item=>this.loadMediaPreview(item));}
  private loadMediaPreview(media:PatioActivityMedia):void {if(this.mediaObjectUrls.has(media.id)||this.mediaLoadingIds.has(media.id))return;this.mediaLoadingIds.add(media.id);const generation=this.mediaGeneration;this.api.downloadActivityMedia(media.id).subscribe({next:file=>{this.mediaLoadingIds.delete(media.id);const url=URL.createObjectURL(file);if(generation!==this.mediaGeneration){URL.revokeObjectURL(url);return;}this.mediaObjectUrls.set(media.id,url);},error:()=>{this.mediaLoadingIds.delete(media.id);this.messages.add({severity:'error',summary:'Erro ao carregar mídia',detail:`Não foi possível abrir ${media.nomeArquivo}.`});}});}
  private revokeMediaPreview(id:number):void {const url=this.mediaObjectUrls.get(id);if(url)URL.revokeObjectURL(url);this.mediaObjectUrls.delete(id);this.mediaLoadingIds.delete(id);}
  private clearMediaPreviews():void {this.mediaGeneration++;for(const url of this.mediaObjectUrls.values())URL.revokeObjectURL(url);this.mediaObjectUrls.clear();this.mediaLoadingIds.clear();}
  cancelActivity():void {const activity=this.detail;if(!activity)return;this.confirmations.confirm({title:'Cancelar atividade do pátio',message:`A atividade ${activity.numeroOS||activity.placa} será marcada como cancelada. O registro e seu histórico serão preservados.`,confirmText:'Cancelar atividade',cancelText:'Manter ativa',type:'warning',icon:'warning'}).subscribe(confirmado=>{if(!confirmado||this.detail?.id!==activity.id)return;this.busy=true;this.api.cancelActivity(activity.id,activity.versao).subscribe({next:()=>{this.busy=false;this.dialogRef?.close();this.dialogRef=null;this.detail=null;this.load();this.messages.add({severity:'success',summary:'Atividade cancelada'});},error:e=>{this.busy=false;this.messages.add({severity:'error',summary:'Erro ao cancelar atividade',detail:e.status===409?'A atividade mudou ou já foi cancelada. Atualize os dados e tente novamente.':(e.error?.message||'Não foi possível cancelar a atividade.')});}});});}
  get calendarDays():Date[]{const year=this.cursor.getFullYear(),month=this.cursor.getMonth();const first=new Date(year,month,1);const start=new Date(year,month,1-first.getDay());return Array.from({length:42},(_,i)=>new Date(start.getFullYear(),start.getMonth(),start.getDate()+i));}
  get weekDays():Date[]{const start=new Date(this.cursor);start.setDate(start.getDate()-start.getDay());return Array.from({length:7},(_,i)=>new Date(start.getFullYear(),start.getMonth(),start.getDate()+i));}
  get calendarEvents():PatioActivity[]{if(this.scale==='ano')return this.activities;return this.activities;}
  eventsOn(date:Date):PatioActivity[]{const key=this.dateKey(date);return this.calendarEvents.filter(a=>this.dateKey(new Date(this.eventKind==='entrada'?a.dataEntrada:a.saidaPrevista))===key);}
  dateKey(d:Date):string{return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;}
  monthLabel(d:Date):string{return d.toLocaleDateString('pt-BR',{month:'long',year:'numeric'});}
  monthName(month:number):string{return new Date(this.cursor.getFullYear(),month,1).toLocaleDateString('pt-BR',{month:'long'});}
  selectMonth(month:number):void {this.cursor=new Date(this.cursor.getFullYear(),month,1);this.scale='mes';this.load();}
  moveCalendar(delta:number):void {const d=new Date(this.cursor);if(this.scale==='dia')d.setDate(d.getDate()+delta);else if(this.scale==='semana')d.setDate(d.getDate()+delta*7);else if(this.scale==='ano')d.setFullYear(d.getFullYear()+delta);else d.setMonth(d.getMonth()+delta);this.cursor=d;this.load();}
  today():void {this.cursor=new Date();this.load();}
  calendarCellTime(a:PatioActivity):string{return new Date(this.eventKind==='entrada'?a.dataEntrada:a.saidaPrevista).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'});}
  shortDate(value:string):string{return new Date(value).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'});}
  get hasDefaultSituation():boolean{return (this.situations??[]).some(s=>s.padrao);}
  monthEventCount(month:number):number {const key=`${this.cursor.getFullYear()}-${String(month+1).padStart(2,'0')}`;return this.activities.filter(a=>this.dateKey(new Date(this.eventKind==='entrada'?a.dataEntrada:a.saidaPrevista)).startsWith(key)).length;}
  private calendarRange():{inicio:string;fim:string}{let start:Date,end:Date;if(this.scale==='dia'){start=new Date(this.cursor);end=new Date(this.cursor);}else if(this.scale==='semana'){start=new Date(this.cursor);start.setDate(start.getDate()-start.getDay());end=new Date(start);end.setDate(end.getDate()+6);}else if(this.scale==='ano'){start=new Date(this.cursor.getFullYear(),0,1);end=new Date(this.cursor.getFullYear(),11,31);}else{start=new Date(this.cursor.getFullYear(),this.cursor.getMonth(),1);end=new Date(this.cursor.getFullYear(),this.cursor.getMonth()+1,0);}return{inicio:this.dateKey(start),fim:this.dateKey(end)};}
  closeDialog():void {this.dialogRef?.close();this.dialogRef=null;this.clearMediaPreviews();}
}
