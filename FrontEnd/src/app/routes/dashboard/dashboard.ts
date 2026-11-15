import { Component, ComponentRef, OnDestroy, OnInit, ViewContainerRef, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ComponentPortal } from '@angular/cdk/portal';
import { Overlay, OverlayRef } from '@angular/cdk/overlay';
import { MessageService } from 'primeng/api';
import { ConfirmationService } from '@shared/services/confirmation.service';
import { AuthService } from '@core/authentication';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { NgApexchartsModule } from 'ng-apexcharts';
import { DashboardService, DashboardDTO } from './dashboard.service';
import { environment } from '@env/environment';
import { NeriTechIcon } from '@shared/components/neritech-icon/neritech-icon';
import { DashboardComponentPicker } from './dashboard-component-picker';
import { DashboardDynamicWidget } from './dashboard-dynamic-widget';
import { DashboardPreferencesService } from './dashboard-preferences.service';
import { DEFAULT_LAYOUT, WIDGET_ITEMS, WidgetLayout } from './dashboard-widgets';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';

type DashboardView = 'padrao' | 'gerencial' | 'financeiro' | 'orcamento';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.scss',
  imports: [CommonModule, FormsModule, RouterModule, NgApexchartsModule, NeriTechIcon, DashboardDynamicWidget],
})
export class Dashboard implements OnInit, OnDestroy {
  private dashboardService = inject(DashboardService);
  private router = inject(Router);
  private auth = inject(AuthService);
  private preferences = inject(DashboardPreferencesService);
  private overlay = inject(Overlay);
  private viewContainerRef = inject(ViewContainerRef);
  private messages=inject(MessageService);
  private confirmations=inject(ConfirmationService);
  private pickerOverlay?:OverlayRef;
  private pickerComponent?:ComponentRef<DashboardComponentPicker>;
  readonly usuario = toSignal(this.auth.user(), { initialValue: {} });
  get nomeSaudacao(): string {
    const profile = this.usuario() as { name?: string; nomeCompleto?: string };
    return (profile.name || profile.nomeCompleto || 'equipe').trim().split(/\s+/)[0];
  }
  showAddComponent = false;
  componentToEdit:string|null=null;
  showViewOptions = false;
  widgets: WidgetLayout[] = DEFAULT_LAYOUT.map(x => ({...x}));
  layoutSaving = false;
  layoutError = '';
  layoutNotice = '';
  activeInfo = '';
  activeWidgetMenu = '';

  get widgetFinanceiro(): boolean { return this.widgets.some(w=>w.id==='financeiro-os'); }
  set widgetFinanceiro(value:boolean) { this.toggleWidget('financeiro-os',value,'listagem'); }
  get widgetOrdens(): boolean { return this.widgets.some(w=>w.id==='ordens'); }
  set widgetOrdens(value:boolean) { this.toggleWidget('ordens',value,'indicador'); }
  get widgetClientes(): boolean { return this.widgets.some(w=>w.id==='clientes-sem-movimentacao'); }
  set widgetClientes(value:boolean) { this.toggleWidget('clientes-sem-movimentacao',value,'indicador'); }
  lastUpdatedAt: Date | null = null;

  readonly isUxPreview = environment.uxPreview;
  loading = true;
  error = false;
  errorMessage = 'Os dados da oficina não puderam ser carregados agora.';
  data: DashboardDTO | null = null;
  private dataByWidget: Record<string,DashboardDTO> = {};
  private widgetDataLoadId=0;
  private chartOptionsCache=new Map<string,{key:string,value:any}>();
  selectedView: DashboardView = 'padrao';
  selectedPeriod = 'mes';
  chartOptions: any = null;

  readonly viewOptions: { value: DashboardView; label: string }[] = [
    { value: 'padrao', label: 'Padrão' },
    { value: 'gerencial', label: 'Gerencial' },
    { value: 'financeiro', label: 'Financeiro' },
    { value: 'orcamento', label: 'Orçamento' },
  ];
  readonly periodOptions = [
    { value: 'mes', label: 'Este mês' },
    { value: 'trimestre', label: 'Últimos 3 meses' },
    { value: 'semestre', label: 'Últimos 6 meses' },
    { value: 'ano', label: 'Este ano' },
  ];

  ngOnInit(): void {
    this.carregarDados();
    this.carregarLayoutPessoal();
  }

  ngOnDestroy():void {this.fecharAdicionarComponente();}

  abrirAdicionarComponente():void {
    this.componentToEdit=null;
    this.showAddComponent=true;
    this.anexarSeletorComponente();
  }

  private anexarSeletorComponente():void {
    if(this.pickerOverlay?.hasAttached())return;
    this.pickerOverlay=this.overlay.create({
      hasBackdrop:true,backdropClass:'dashboard-picker-backdrop',panelClass:'dashboard-picker-overlay',
      width:'100vw',height:'100dvh',positionStrategy:this.overlay.position().global().top('0').left('0'),
      scrollStrategy:this.overlay.scrollStrategies.block(),
    });
    this.pickerOverlay.backdropClick().subscribe(()=>this.fecharAdicionarComponente());
    this.pickerOverlay.keydownEvents().subscribe(event=>{if(event.key==='Escape')this.fecharAdicionarComponente();});
    const picker=this.pickerOverlay.attach(new ComponentPortal(DashboardComponentPicker,this.viewContainerRef));
    this.pickerComponent=picker;
    picker.setInput('componentes',this.widgets);
    picker.setInput('editarId',this.componentToEdit);
    picker.setInput('saving',this.layoutSaving);
    picker.setInput('error',this.layoutError);
    picker.instance.closePicker.subscribe(()=>this.fecharAdicionarComponente());
    picker.instance.saveLayout.subscribe(layout=>this.salvarLayoutPessoal(layout));
  }

  fecharAdicionarComponente():void {
    this.pickerOverlay?.dispose();this.pickerOverlay=undefined;
    this.pickerComponent=undefined;
    this.showAddComponent=false;this.componentToEdit=null;
  }

  private carregarLayoutPessoal(): void {
    this.preferences.consultar().subscribe({
      next: response => {
        this.widgets = this.normalizarComponentes(response.componentes);
        this.layoutError = '';
        this.carregarDadosDosWidgets();
      },
      error: err => {
        this.layoutError = err.status===403
          ? 'Sem permissão para carregar sua configuração pessoal.'
          : 'Não foi possível carregar seu layout. A disposição padrão é temporária.';
      }
    });
  }

  private normalizarComponentes(items:WidgetLayout[] | null | undefined):WidgetLayout[] {
    if(!Array.isArray(items))return DEFAULT_LAYOUT.map(x=>({...x}));
    const seen = new Set<string>();
    return items.filter(x=>{
      const maxColumns=x?.gradeVersao===2?4:2;
      if(!x || !WIDGET_ITEMS.some(y=>y.id===x.id) || seen.has(x.id)
        || !['indicador','grafico','listagem'].includes(x.tipo) || !Number.isInteger(x.colunas)
        || x.colunas<1 || x.colunas>maxColumns)
        return false;
      seen.add(x.id);return true;
    }).map(x=>({
      ...x,
      colunas:x.gradeVersao===2?x.colunas:x.colunas*2,
      gradeVersao:2,
      campos:Array.isArray(x.campos)?x.campos:DEFAULT_LAYOUT.find(defaultItem=>defaultItem.id===x.id)?.campos,
    }));
  }

  salvarLayoutPessoal(next:WidgetLayout[]):void {
    if(this.layoutSaving)return;
    this.layoutSaving=true;
    this.layoutError='';
    this.layoutNotice='';
    this.pickerComponent?.setInput('saving',true);
    this.preferences.salvar(this.normalizarComponentes(next)).subscribe({
      next:response=>{
        this.widgets=this.normalizarComponentes(response.componentes);
        this.selectedView='padrao';
        this.layoutNotice='Sua visão geral foi atualizada apenas para sua conta.';
        this.layoutSaving=false;
        this.pickerComponent?.setInput('componentes',this.widgets);
        this.pickerComponent?.setInput('saving',false);
        this.messages.add({severity:'success',summary:'Visão geral atualizada',detail:'Suas preferências foram salvas para esta conta.'});
      },
      error:err=>{
        this.layoutError=err.status===403
          ? 'Seu usuário não tem permissão para editar esta visão geral.'
          : 'Não foi possível salvar suas preferências. Nenhuma alteração foi aplicada.';
        this.layoutSaving=false;
        this.pickerComponent?.setInput('saving',false);
        this.pickerComponent?.setInput('error',this.layoutError);
        this.messages.add({severity:'error',summary:'Não foi possível salvar a visão geral',detail:this.layoutError});
      }
    });
  }
  private toggleWidget(id:string,enabled:boolean,tipo:'indicador'|'listagem'):void {
    const old=this.widgets.some(x=>x.id===id);
    if(old===enabled)return;
    const next=enabled ? [...this.widgets,{id,tipo,colunas:2,gradeVersao:2}] : this.widgets.filter(w=>w.id!==id);
    this.salvarLayoutPessoal(next);
  }
  removerComponente(id:string):void {
    const nome=this.widgetCatalog(id)?.nome??id;
    this.confirmations.confirm({title:'Remover componente',message:`Deseja remover “${nome}” da sua visão geral? A remoção altera apenas a configuração desta conta.`,confirmText:'Remover componente',cancelText:'Manter componente',type:'danger',icon:'delete'})
      .subscribe(confirmed=>{if(confirmed)this.salvarLayoutPessoal(this.widgets.filter(x=>x.id!==id));});
  }
  moverComponente(id:string,step:number):void {
    const index=this.widgets.findIndex(w=>w.id===id),target=index+step;
    if(index<0||target<0||target>=this.widgets.length)return;
    const copy=this.widgets.map(x=>({...x}));
    [copy[index],copy[target]]=[copy[target],copy[index]];
    this.salvarLayoutPessoal(copy);
    this.activeWidgetMenu='';
  }
  editarComponente(id:string):void {
    this.componentToEdit=id;
    this.showAddComponent=true;
    this.anexarSeletorComponente();
    this.activeWidgetMenu='';
  }
  widgetCatalog(id:string){return WIDGET_ITEMS.find(x=>x.id===id);}
  canShowChart(id:string):boolean {
    return (WIDGET_ITEMS.find(x=>x.id===id)?.dadosDisponiveis??false) && this.widgetRows(id).length>0;
  }
  widgetRows(id:string,layout?:WidgetLayout):{id:string,nome:string,valor:string}[]{
    const d=this.dataByWidget[id]??this.data; if(!d)return [];
    const money=(x:number|null|undefined)=>this.formatCurrency(x);
    const num=(x:number|null|undefined)=>String(x??0);
    const rows:{
      [key:string]:{id:string,nome:string,valor:string}[]
    }={
      'financeiro-os':[
        {id:'recebiveisDoDia',nome:'Recebíveis do dia',valor:money(d.recebiveisDoDia)},
        {id:'contasPagarVencidas',nome:'A pagar vencidos',valor:money(d.contasPagarVencidas)},
        {id:'contasPagarMes',nome:'A pagar do mês',valor:money(d.contasPagarMes)},
        {id:'recebiveisMes',nome:'Recebíveis do mês',valor:money(d.recebiveisMes)},
        {id:'valoresVencidos',nome:'Recebíveis vencidos',valor:money(d.valoresVencidos)},
      ],
      'ordens':[
        {id:'osAbertas',nome:'Ordens abertas no mês',valor:num(d.abertosMes)},
        {id:'osAbertasTotal',nome:'Ordens abertas (total)',valor:num(d.abertosTotal)},
        {id:'osAutorizadasMes',nome:'Ordens autorizadas no mês',valor:num(d.autorizadosMes)},
        {id:'osAutorizadasTotal',nome:'Ordens autorizadas (total)',valor:num(d.autorizadosTotal)},
        {id:'osCanceladasMes',nome:'Ordens canceladas no mês',valor:num(d.canceladosMes)},
        {id:'osCanceladasTotal',nome:'Ordens canceladas (total)',valor:num(d.canceladosTotal)},
        {id:'osFechadasMes',nome:'Ordens fechadas no mês',valor:num(d.fechadosMes)},
        {id:'osFechadasTotal',nome:'Ordens fechadas (total)',valor:num(d.fechadosTotal)},
        {id:'ticketMedioMes',nome:'Ticket médio do mês',valor:money(d.ticketMedioPeriodo)},
        {id:'entregasMes',nome:'Entregas do mês',valor:num(d.fechadosMes)},
        {id:'veiculosEmAtraso',nome:'Entregas atrasadas',valor:num(d.veiculosEmAtraso)},
        {id:'ticketMedio',nome:'Ticket médio total',valor:money(d.ticketMedio)},
        {id:'entradasVeiculosMes',nome:'Entradas de veículos no mês',valor:num(d.entradasVeiculosMes)},
        {id:'saidasVeiculosMes',nome:'Retornos de veículos no mês',valor:num(d.saidasVeiculosMes)}
      ],
      'gerencial':[{id:'ticketMedio',nome:'Ticket médio total',valor:money(d.ticketMedio)},{id:'veiculosEmAtraso',nome:'Entregas atrasadas',valor:num(d.veiculosEmAtraso)},{id:'faturamentoMes',nome:'Faturamento do período',valor:money(d.faturamentoMes)},{id:'lucroMes',nome:'Resultado do período',valor:money(d.lucroMes)},{id:'osEmAndamento',nome:'OS em andamento',valor:num(d.osEmAndamento)}],
      'padrao':[{id:'osAbertas',nome:'Ordens de serviço abertas no mês',valor:num(d.abertosMes)},{id:'osAbertasTotal',nome:'Ordens de serviço abertas (total)',valor:num(d.abertosTotal)},{id:'osAutorizadasMes',nome:'Ordens de serviço autorizadas no mês',valor:num(d.autorizadosMes)},{id:'osAutorizadasTotal',nome:'Ordens de serviço autorizadas (total)',valor:num(d.autorizadosTotal)},{id:'osCanceladasMes',nome:'Ordens de serviço canceladas no mês',valor:num(d.canceladosMes)},{id:'osCanceladasTotal',nome:'Ordens de serviço canceladas (total)',valor:num(d.canceladosTotal)},{id:'osFechadasMes',nome:'Ordens de serviço fechadas no mês',valor:num(d.fechadosMes)},{id:'osFechadasTotal',nome:'Ordens de serviço fechadas (total)',valor:num(d.fechadosTotal)}],
      'faturamento-geral':[{id:'faturamentoMes',nome:'Faturamento',valor:money(d.faturamentoMes)},{id:'faturamentoAnterior',nome:'Faturamento do período anterior',valor:money(d.faturamentoPeriodoAnterior)},{id:'ticketMedio',nome:'Ticket médio',valor:money(d.ticketMedio)}],
      'ticket-medio':[{id:'ticketMedio',nome:'Ticket médio total',valor:money(d.ticketMedio)}],
      'faturamento-passagem':[{id:'faturamentoMes',nome:'Faturamento',valor:money(d.faturamentoMes)},{id:'entradasVeiculosMes',nome:'Passagem de veículos',valor:num(d.entradasVeiculosMes)},{id:'ticketMedio',nome:'Ticket médio',valor:money(d.ticketMedio)}],
      'despesas-receitas':[{id:'receitas',nome:'Receitas',valor:money(d.faturamentoMes)},{id:'despesas',nome:'Despesas',valor:money(d.despesasMes)}],
      'faturamento-despesas':[{id:'faturamentoMes',nome:'Faturamento',valor:money(d.faturamentoMes)},{id:'despesasMes',nome:'Despesas',valor:money(d.despesasMes)},{id:'lucroMes',nome:'Resultado',valor:money(d.lucroMes)}],
      'passagem-veiculos':[{id:'entradasVeiculosMes',nome:'Entradas de veículos',valor:num(d.entradasVeiculosMes)},{id:'saidasVeiculosMes',nome:'Saídas de veículos',valor:num(d.saidasVeiculosMes)}]
    };
    let result=rows[id]??[];
    if(layout?.campos?.length)result=layout.campos.map(field=>result.find(row=>row.id===field)).filter((row):row is {id:string,nome:string,valor:string}=>Boolean(row));
    if(layout?.ocultarZeros)result=result.filter(row=>!/^R\$\s*0(?:,00)?$/.test(row.valor.trim()) && row.valor.trim()!=='0');
    return result;
  }
  widgetGridSpan(widget:WidgetLayout):number{return Math.min(4,Math.max(1,widget.colunas??2));}
  chartOptionsFor(widget:WidgetLayout):any{
    const rows=this.widgetRows(widget.id,widget);if(!rows.length)return null;
    const cacheKey=JSON.stringify({widget,rows});
    const cached=this.chartOptionsCache.get(widget.id);
    if(cached?.key===cacheKey)return cached.value;
    const numbers=rows.map(row=>Number(row.valor.replace(/[^\d,.-]/g,'').replace(/\.(?=\d{3})/g,'').replace(',','.'))||0);
    const type=widget.tipoGrafico??'linha';
    const value={series:type==='pizza'?numbers:[{name:widget.titulo??this.widgetCatalog(widget.id)?.nome??widget.id,data:numbers}],chart:{type:type==='pizza'?'donut':type==='barras'?'bar':'line',height:220,toolbar:{show:false},fontFamily:'Inter,ui-sans-serif,system-ui,sans-serif'},labels:type==='pizza'?rows.map(x=>x.nome):undefined,xaxis:{categories:rows.map(x=>x.nome),labels:{rotate:-20}},stroke:{curve:widget.tipoCurva==='linear'?'straight':'smooth',width:2.5},colors:['#2590fa','#13ba91','#ff821a','#bb48df','#ff5364'],dataLabels:{enabled:type==='pizza'},legend:{show:true,position:'bottom'},tooltip:{y:{formatter:(v:number)=>Number.isInteger(v)?String(v):this.formatCurrency(v)}}};
    this.chartOptionsCache.set(widget.id,{key:cacheKey,value});
    return value;
  }
  widgetMainValue(id:string):string{
    const rows=this.widgetRows(id);
    return rows.length?rows[0].valor:'—';
  }

  get saudacao(): string {
    const h = new Date().getHours();
    return h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite';
  }

  get variacaoFaturamentoPercentual(): number | null {
    const anterior = Number(this.data?.faturamentoPeriodoAnterior);
    const atual = Number(this.data?.faturamentoMes);
    if (!Number.isFinite(anterior) || anterior <= 0) return null;
    return Math.round(((atual - anterior) / anterior) * 1000) / 10;
  }

  get variacaoFaturamentoLabel(): string {
    return this.variacaoFaturamentoPercentual === null ? '' :
      Math.abs(this.variacaoFaturamentoPercentual).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + '%';
  }

  get periodoSelecionadoLabel(): string {
    return this.periodOptions.find(option => option.value === this.selectedPeriod)?.label ?? 'Período';
  }

  get selectedViewIndex(): number {
    return this.viewOptions.findIndex(option => option.value === this.selectedView);
  }

  get margemPercentual(): number {
    const faturamento = Number(this.data?.faturamentoMes ?? 0);
    return faturamento > 0 ? Math.round((Number(this.data?.lucroMes ?? 0) / faturamento) * 100) : 0;
  }

  get hasData(): boolean {
    if (!this.data) return false;
    return [
      this.data.totalClientes,
      this.data.osAbertas,
      this.data.osConcluidas,
      this.data.faturamentoMes,
      this.data.contasReceber,
      this.data.abertosTotal,
      this.data.autorizadosTotal,
      this.data.fechadosTotal,
    ].some(value => Number(value) > 0);
  }

  carregarDados(): void {
    this.loading = true;
    this.error = false;
    const { inicio, fim } = this.getPeriodRange();

    this.dashboardService.getDashboardData(inicio, fim).subscribe({
      next: data => {
        this.data = data;
        this.carregarDadosDosWidgets();
        this.chartOptions = this.buildChart(data);
        this.lastUpdatedAt = new Date();
        this.loading = false;
      },
      error: err => {
        this.error = true;
        this.errorMessage = err.status === 403
          ? 'Seu perfil não tem permissão para visualizar estes indicadores.'
          : 'Os dados da oficina não puderam ser carregados agora. Verifique a conexão e tente novamente.';
        this.loading = false;
      },
    });
  }

  private getPeriodRange(): { inicio: string; fim: string } {
    const today = new Date();
    let firstMonth = today.getMonth();
    let firstYear = today.getFullYear();
    if (this.selectedPeriod === 'trimestre') {
      const start = new Date(today.getFullYear(), today.getMonth() - 2, 1);
      firstMonth = start.getMonth();
      firstYear = start.getFullYear();
    } else if (this.selectedPeriod === 'semestre') {
      const start = new Date(today.getFullYear(), today.getMonth() - 5, 1);
      firstMonth = start.getMonth();
      firstYear = start.getFullYear();
    } else if (this.selectedPeriod === 'ano') {
      firstMonth = 0;
    }
    const inicio = new Date(firstYear, firstMonth, 1);
    const format = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    return { inicio: format(inicio), fim: format(today) };
  }

  private getWidgetPeriodRange(widget:WidgetLayout):{inicio:string;fim:string}|null {
    const today=new Date();
    const toIso=(value:Date)=>`${value.getFullYear()}-${String(value.getMonth()+1).padStart(2,'0')}-${String(value.getDate()).padStart(2,'0')}`;
    const end=new Date(today.getFullYear(),today.getMonth(),today.getDate());
    if(widget.periodo==='personalizado'){
      return widget.dataInicio&&widget.dataFim?{inicio:widget.dataInicio,fim:widget.dataFim}:null;
    }
    if(widget.periodo==='hoje')return {inicio:toIso(end),fim:toIso(end)};
    if(widget.periodo==='ontem'){
      const yesterday=new Date(end);yesterday.setDate(yesterday.getDate()-1);
      return {inicio:toIso(yesterday),fim:toIso(yesterday)};
    }
    if(widget.periodo==='7dias'||widget.periodo==='30dias'){
      const start=new Date(end);start.setDate(start.getDate()-(widget.periodo==='7dias'?6:29));
      return {inicio:toIso(start),fim:toIso(end)};
    }
    if(widget.periodo==='mes')return {inicio:toIso(new Date(today.getFullYear(),today.getMonth(),1)),fim:toIso(end)};
    return null;
  }

  private carregarDadosDosWidgets():void {
    const base=this.getPeriodRange();
    const baseKey=`${base.inicio}|${base.fim}`;
    const grouped=new Map<string,{range:{inicio:string;fim:string};ids:string[]}>();
    this.dataByWidget={};
    for(const widget of this.widgets){
      const range=this.getWidgetPeriodRange(widget);
      if(!range){continue;}
      const key=`${range.inicio}|${range.fim}`;
      if(key===baseKey)continue;
      const group=grouped.get(key)??{range,ids:[]};
      group.ids.push(widget.id);grouped.set(key,group);
    }
    if(!grouped.size)return;
    const loadId=++this.widgetDataLoadId;
    const requests=Object.fromEntries([...grouped].map(([key,{range}])=>[
      key,this.dashboardService.getDashboardData(range.inicio,range.fim).pipe(catchError(()=>of(null)))
    ]));
    forkJoin(requests).subscribe(results=>{
      if(loadId!==this.widgetDataLoadId)return;
      for(const [key,{ids}] of grouped){
        const payload=(results as Record<string,DashboardDTO|null>)[key];
        if(payload)for(const id of ids)this.dataByWidget[id]=payload;
      }
    });
  }

  private buildChart(data: DashboardDTO): any {
    return {
      series: [
        { name: 'Faturamento', data: data.historicoFaturamento ?? [] },
        { name: 'Despesas', data: data.historicoDespesas ?? [] },
      ],
      chart: {
        type: 'area',
        height: 320,
        toolbar: { show: false },
        fontFamily: 'Inter, ui-sans-serif, system-ui, sans-serif',
        zoom: { enabled: false },
      },
      dataLabels: { enabled: false },
      stroke: { curve: 'smooth', width: 2.5 },
      colors: ['#2563eb', '#f59e0b'],
      fill: {
        type: 'gradient',
        gradient: { opacityFrom: 0.18, opacityTo: 0.02, stops: [0, 100] },
      },
      grid: { borderColor: '#e5e7eb', strokeDashArray: 4 },
      xaxis: {
        categories: data.historicoMeses ?? [],
        axisBorder: { show: false },
        axisTicks: { show: false },
      },
      yaxis: {
        labels: { formatter: (value: number) => this.formatCurrency(value) },
      },
      tooltip: {
        y: { formatter: (value: number) => this.formatCurrency(value) },
      },
      legend: { position: 'top', horizontalAlign: 'left' },
    };
  }

  barHeight(value: number | null | undefined): number {
    const numericValue = Number(value ?? 0);
    return Math.max(18, Math.min(100, Math.round((numericValue / 140000) * 100)));
  }

  formatCurrency(value: number | null | undefined): string {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL',
      maximumFractionDigits: 2,
      minimumFractionDigits: 2,
    }).format(Number(value ?? 0));
  }

  selecionarVisao(view: DashboardView): void {
    this.selectedView = view;
  }

  onViewTabKeydown(event: KeyboardEvent, index: number): void {
    const direction = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    const target = event.key === 'Home' ? 0 : event.key === 'End' ? this.viewOptions.length - 1 :
      direction ? (index + direction + this.viewOptions.length) % this.viewOptions.length : -1;
    if (target < 0) return;
    event.preventDefault();
    this.selecionarVisao(this.viewOptions[target].value);
    document.getElementById(`dashboard-view-${target}`)?.focus();
  }

  comparacaoPercentual(atual: number | null | undefined, anterior: number | null | undefined): string {
    if (anterior == null || !Number.isFinite(Number(anterior)) || Number(anterior) <= 0) return 'Sem base comparativa';
    const change = ((Number(atual ?? 0) - Number(anterior)) / Number(anterior)) * 100;
    return `${Math.abs(change).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}% ${change >= 0 ? 'acima' : 'abaixo'}`;
  }

  navegarPara(route: string): void {
    this.router.navigateByUrl(route);
  }
}
