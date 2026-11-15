import { CommonModule } from '@angular/common';
import { Component, EventEmitter, HostListener, Input, OnChanges, OnInit, Output, SimpleChanges } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { A11yModule } from '@angular/cdk/a11y';
import { DEFAULT_LAYOUT, WIDGET_FIELDS, WIDGET_GROUPS, WIDGET_ITEMS, WIDGET_PRESETS, WidgetLayout, WidgetPeriodPreset, WidgetType } from './dashboard-widgets';
import { NeriTechIcon } from '@shared/components/neritech-icon/neritech-icon';
import { DashboardUiIcon } from './dashboard-ui-icon';

@Component({
  selector:'nt-dashboard-component-picker',
  standalone:true,
  imports:[CommonModule,FormsModule,A11yModule,NeriTechIcon, DashboardUiIcon],
  templateUrl:'./dashboard-component-picker.html',
  styleUrl:'./dashboard-component-picker.scss'
})
export class DashboardComponentPicker implements OnInit, OnChanges {
  @Input({required:true}) componentes:WidgetLayout[]=[];
  @Input() editarId:string|null=null;
  @Input() saving=false;
  @Input() error='';
  @Output() closePicker=new EventEmitter<void>();
  @Output() saveLayout=new EventEmitter<WidgetLayout[]>();

  readonly groups=WIDGET_GROUPS;
  readonly presets=WIDGET_PRESETS;
  readonly items=WIDGET_ITEMS;
  readonly fields=WIDGET_FIELDS;
  readonly periods:{value:WidgetPeriodPreset,label:string}[]=[
    {value:'hoje',label:'Hoje'},{value:'ontem',label:'Ontem'},{value:'7dias',label:'Últimos 7 dias'},
    {value:'30dias',label:'Últimos 30 dias'},{value:'mes',label:'Este mês'},{value:'personalizado',label:'Personalizado'}];
  readonly osTypes=['MANUTENCAO','REPARO','REVISAO','DIAGNOSTICO','ORCAMENTO','GARANTIA','RECALL','VENDA_PRODUTO','CORTESIA','PERDA_TOTAL'];
  readonly osTypeLabels:Record<string,string>={MANUTENCAO:'Manutenção',REPARO:'Reparo',REVISAO:'Revisão',DIAGNOSTICO:'Diagnóstico',ORCAMENTO:'Orçamento',GARANTIA:'Garantia',RECALL:'Recall',VENDA_PRODUTO:'Venda de produto',CORTESIA:'Cortesia',PERDA_TOTAL:'Perda total'};
  readonly situations=[{value:'ABERTO',label:'Aberto'},{value:'AUTORIZADO',label:'Autorizado'},{value:'FECHADO',label:'Fechado'},{value:'CANCELADO',label:'Cancelado'}];
  expanded=new Set<string>(['os']);
  modal:'nenhum'|'modelos'|'confirmacao'='nenhum';
  selectedPreset: (typeof WIDGET_PRESETS)[number] | null = null;
  configuring:string | null=null;
  draft:WidgetLayout|null=null;

  ngOnInit():void {if(this.editarId)this.configure(this.editarId);}
  ngOnChanges(changes:SimpleChanges):void {
    if(changes['editarId'] && this.editarId)this.configure(this.editarId);
    else if(changes['editarId'] && !this.editarId){this.configuring=null;this.draft=null;}
  }

  @HostListener('document:keydown.escape',['$event'])
  escape(e:KeyboardEvent):void {
    e.preventDefault();
    if(this.modal!=='nenhum')this.modal='nenhum';
    else if(this.configuring){this.configuring=null;this.draft=null;}
    else this.closePicker.emit();
  }
  item(id:string){return this.items.find(x=>x.id===id);}
  isSelected(id:string){return this.componentes.some(x=>x.id===id);}
  toggle(group:string):void {
    if(this.expanded.has(group))this.expanded.delete(group);
    else this.expanded.add(group);
  }
  configure(id:string):void{
    const found=this.componentes.find(x=>x.id===id);
    this.configuring=id;
    const options=this.fields[id]??[];
    this.draft=found?{...found,campos:[...(found.campos??options.map(x=>x.id))]}:{
      id,tipo:id==='financeiro-os'?'listagem':id==='ordens'||id==='gerencial'||id==='padrao'?'indicador':'grafico',
      colunas:2,gradeVersao:2,titulo:this.item(id)?.nome??id,campos:options.map(x=>x.id),
      tipoGrafico:'linha',tipoCurva:'suave',ocultarZeros:false,periodo:'mes',tiposOS:[...this.osTypes],situacoes:this.situations.map(x=>x.value),
      tipoFluxo:'',tipoData:'',granularidade:'MES',exibirDespesasVencidas:false,exibirRecebimentosVencidos:false};
    this.draft.gradeVersao=2;
  }
  saveSelected():void {
    if(!this.configuring || this.saving)return;
    const isExisting=this.isSelected(this.configuring);
    const next=this.componentes.map(x=>({...x}));
    const candidate:WidgetLayout={...(this.draft??{id:this.configuring,tipo:'indicador' as WidgetType,colunas:2}),id:this.configuring,gradeVersao:2};
    if(isExisting){const index=next.findIndex(x=>x.id===candidate.id);next[index]=candidate;}
    else next.push(candidate);
    this.saveLayout.emit(next);
    this.configuring=null;
  }
  openPresets():void{this.configuring=null;this.modal='modelos';}
  choosePreset(id:string):void{
    const preset=this.presets.find(x=>x.id===id);
    if(!preset)return;
    this.selectedPreset=preset;
    this.modal=this.componentes.length?'confirmacao':'modelos';
    if(!this.componentes.length)this.confirmPreset();
  }
  confirmPreset():void {
    if(!this.selectedPreset || this.saving)return;
    const next:WidgetLayout[]=this.selectedPreset.ids.map(id=>({
      id,tipo:id==='financeiro-os'?'listagem':id==='ordens'?'indicador':'grafico',colunas:2,gradeVersao:2,
      titulo:this.item(id)?.nome,campos:(this.fields[id]??[]).map(x=>x.id),tipoGrafico:'linha',tipoCurva:'suave',periodo:'mes'
    }));
    this.saveLayout.emit(next);
    this.modal='nenhum';
    this.selectedPreset=null;
  }
  restoreDefault():void{this.saveLayout.emit(DEFAULT_LAYOUT.map(w=>({...w})));}
  toggleField(id:string):void {if(!this.draft)return;const next=new Set(this.draft.campos??[]);next.has(id)?next.delete(id):next.add(id);this.draft={...this.draft,campos:[...next]};}
  fieldSelected(id:string):boolean{return this.draft?.campos?.includes(id)??false;}
  setPeriod(value:WidgetPeriodPreset):void {if(this.draft)this.draft={...this.draft,periodo:value};}
  get previewNeedsFilters():boolean {return this.draft?.periodo==='personalizado'&&(!this.draft.dataInicio||!this.draft.dataFim);}
  get previewFields(){return (this.fields[this.configuring??'']??[]).filter(f=>this.fieldSelected(f.id));}
  get hasUnavailableMetrics():boolean{return !this.item(this.configuring??'')?.dadosDisponiveis||this.previewFields.some(field=>!field.available);}
  toggleFilterList(key:'tiposOS'|'situacoes',value:string,event:Event):void{
    if(!this.draft)return;
    const input=event.target as HTMLInputElement;
    const current=this.draft[key]??[];
    const values=new Set(current);
    if(input.checked)values.add(value);else values.delete(value);
    this.draft={...this.draft,[key]:[...values]};
  }
}
