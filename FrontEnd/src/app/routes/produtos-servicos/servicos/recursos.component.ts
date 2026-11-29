import { ChangeDetectorRef, Component, OnDestroy, OnInit, TemplateRef, ViewChild, ViewContainerRef, inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { CommonModule } from '@angular/common';
import { A11yModule } from '@angular/cdk/a11y';
import { ConnectedPosition, Overlay, OverlayModule, OverlayRef } from '@angular/cdk/overlay';
import { TemplatePortal } from '@angular/cdk/portal';
import { FormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { MessageService } from 'primeng/api';
import { InputNumberModule } from 'primeng/inputnumber';
import { NgxPermissionsService } from 'ngx-permissions';
import { firstValueFrom, type Subscription } from 'rxjs';
import { ConfirmationService } from '@shared/services/confirmation.service';
import {
  RecursosApi, AreaRecurso, SubareaRecurso, ServicoRecurso,
  AcessorioRecurso, OpcaoRecurso, AplicacaoRecurso, EmpresaPrecoRecurso,
  LinhaServicoImportacao, LinhaPrecoServicoImportacao
} from './recursos-api.service';

type AbaRecurso = 'areas' | 'servicos' | 'acessorios';
type DrawerRecurso = null | 'area' | 'acessorio' | 'filtro-servicos' | 'filtro-acessorios';
type ModalRecurso = null | 'colunas' | 'precos' | 'importacao';
type ChaveColuna = 'descricao' | 'codigoTempario' | 'area' | 'preco' | 'checklist' | 'padrao' | 'ativo';

@Component({
  selector: 'app-recursos',
  standalone: true,
  imports: [CommonModule, FormsModule, A11yModule, OverlayModule, InputNumberModule],
  templateUrl: './recursos.component.html',
  styleUrls: ['./recursos.component.scss']
})
export class RecursosComponent implements OnInit, OnDestroy {
  @ViewChild('painelDrawer') private readonly painelDrawer?: TemplateRef<unknown>;
  @ViewChild('painelModal') private readonly painelModal?: TemplateRef<unknown>;
  private readonly api = inject(RecursosApi);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly route = inject(ActivatedRoute);
  private readonly overlay = inject(Overlay);
  private readonly viewContainer = inject(ViewContainerRef);
  private readonly notificacoes = inject(MessageService);
  private readonly confirmacoes = inject(ConfirmationService);
  private readonly permissoes = inject(NgxPermissionsService, { optional: true });
  private referenciaDrawer?: OverlayRef;
  private referenciaModal?: OverlayRef;
  private consultaLista?: Subscription;
  private consultaModelos?: Subscription;
  private consultaSubareas?: Subscription;
  aba: AbaRecurso = 'servicos';
  drawer: DrawerRecurso = null;
  modal: ModalRecurso = null;
  carregando = false;
  erroLista = '';
  paginaAtual = 0;
  tamanhoPagina = 20;
  total = 0;
  decrescente = false;
  exportando = false;
  salvando = false;
  pesquisa = '';
  filtroSituacao: '' | 'true' | 'false' = 'true';
  filtroCodigo = '';
  filtroDescricao = '';
  filtroChecklist = false;
  filtroAreaId: number | null = null;
  filtrosRascunho = { codigo: '', descricao: '', situacao: '' as '' | 'true' | 'false', checklist: false, areaId: null as number | null };
  areas: AreaRecurso[] = [];
  areasOpcoes: AreaRecurso[] = [];
  subareasOpcoes: SubareaRecurso[] = [];
  servicos: ServicoRecurso[] = [];
  acessorios: AcessorioRecurso[] = [];
  areaDraft: AreaRecurso = this.novaArea();
  acessorioDraft: AcessorioRecurso = this.novoAcessorio();
  servicoDraft: Partial<ServicoRecurso> = this.novoServico();
  servicoDetalhe = false;
  servicoAba: 'geral' | 'aplicacoes' = 'geral';
  aplicacoes: AplicacaoRecurso[] = [];
  marcas: OpcaoRecurso[] = [];
  modelos: OpcaoRecurso[] = [];
  marcaId: number | null = null;
  modeloId: number | null = null;
  tempoAplicacao: number | null = null;
  precoVisualizado: number | null = null;
  readonly posicoesPreco: ConnectedPosition[] = [
    { originX: 'end', originY: 'bottom', overlayX: 'end', overlayY: 'top', offsetY: 8 },
    { originX: 'end', originY: 'top', overlayX: 'end', overlayY: 'bottom', offsetY: -8 }
  ];
  valorLote: number | null = null;
  operacaoLote: 'SOMAR_VALOR' | 'SUBSTITUIR_VALOR' | 'SOMAR_PERCENTUAL' = 'SOMAR_VALOR';
  empresaAtualSelecionada = true;
  csvEtapa: 1 | 2 | 3 | 4 = 1;
  csvLinhas: LinhaServicoImportacao[] = [];
  csvPrecos: LinhaPrecoServicoImportacao[] = [];
  csvNome = '';
  csvPrecoNome = '';
  csvErro = '';
  csvArquivoCarregado = false;
  empresasPreco: EmpresaPrecoRecurso[] = [];
  empresasSelecionadas: number[] = [];
  listaEmpresasAberta = false;
  areaPrecoId: number | null = null;
  buscaColunasDisponiveis = '';
  buscaColunasSelecionadas = '';
  arrastandoColuna: ChaveColuna | null = null;
  colunas: ChaveColuna[] = ['descricao','codigoTempario','area','preco'];
  readonly unidades = [{ valor:'Hr',nome:'Horas' },{ valor:'Mi',nome:'Minutos' },{ valor:'D',nome:'Dias' },{ valor:'Sm',nome:'Semanas' },{ valor:'Me',nome:'Meses' }];
  readonly rotulos: Record<ChaveColuna, string> = {
    descricao:'Descrição', codigoTempario:'Cód. Tempário', area:'Área', preco:'Preços',
    checklist:'Checklist', padrao:'Padrão', ativo:'Ativo'
  };
  readonly colunasServicos: ChaveColuna[] = ['descricao','codigoTempario','area','preco'];
  readonly colunasAcessorios: ChaveColuna[] = ['descricao','checklist','padrao','ativo'];
  get nomeEmpresaAtual(): string { return this.empresasPreco[0]?.nome || 'Empresa atual'; }
  get rotuloEmpresasSelecionadas(): string {
    const nomes = this.empresasPreco.filter(empresa => this.empresasSelecionadas.includes(empresa.id)).map(empresa => empresa.nome);
    return nomes.length ? nomes.join(', ') : 'Selecione as empresas';
  }
  get colunasDisponiveisFiltradas(): ChaveColuna[] {
    const busca = this.buscaColunasDisponiveis.trim().toLocaleLowerCase('pt-BR');
    return this.colunasDisponiveis.filter(coluna => !busca || this.rotulos[coluna].toLocaleLowerCase('pt-BR').includes(busca));
  }
  get colunasSelecionadasFiltradas(): ChaveColuna[] {
    const busca = this.buscaColunasSelecionadas.trim().toLocaleLowerCase('pt-BR');
    return this.colunas.filter(coluna => !busca || this.rotulos[coluna].toLocaleLowerCase('pt-BR').includes(busca));
  }

  ngOnInit() {
    // Cadastros abre Áreas; a URL legada de Serviços mantém sua aba inicial.
    this.aba = this.route.snapshot.routeConfig?.path === 'recursos' ? 'areas' : 'servicos';
    this.recuperarColunas();
    if (this.aba === 'servicos') this.carregarDadosDoServico();
    this.carregar();
  }
  ngOnDestroy(): void {
    this.consultaLista?.unsubscribe();
    this.consultaModelos?.unsubscribe();
    this.consultaSubareas?.unsubscribe();
    this.referenciaDrawer?.dispose();
    this.referenciaModal?.dispose();
  }

  pode(permissao: string): boolean {
    return !!(this.permissoes?.getPermission('ADMIN') || this.permissoes?.getPermission(permissao));
  }

  get podeCriar(): boolean { return this.pode(this.aba === 'servicos' ? 'PS_INC_SERV' : 'GERAL_CONFIG_SISTEMA'); }
  get podeEditar(): boolean { return this.pode(this.aba === 'servicos' ? 'PS_EDIT_SERV' : 'GERAL_CONFIG_SISTEMA'); }
  get podeExcluir(): boolean { return this.pode(this.aba === 'servicos' ? 'PS_EXC_SERV' : 'GERAL_CONFIG_SISTEMA'); }
  get totalPaginas(): number { return Math.max(1, Math.ceil(this.total / this.tamanhoPagina)); }
  novaArea(): AreaRecurso { return { id: 0, descricao: '', ativo: true, versao: 0, subareas: [] }; }
  novoAcessorio(): AcessorioRecurso {
    return { id: 0, descricao: '', checklist: false, padrao: true, ativo: false, comentario: '', versao: 0 };
  }
  novoServico(): Partial<ServicoRecurso> {
    return { descricao:'',codigoTempario:'',areaId:undefined, unidade:'',tempo:undefined,
      vidaUtilDias:null,kmManutencao:null,nbs:null,observacao:'',preco:0,custoFixo:0,comissao:0,ativo:true };
  }
  get colunasDisponiveis(): ChaveColuna[] {
    return this.aba === 'acessorios' ? this.colunasAcessorios : this.colunasServicos;
  }
  get duplicado(): boolean {
    const nome = this.acessorioDraft.descricao.trim().toLocaleLowerCase('pt-BR');
    return !!nome && this.acessorios.some(a => a.descricao.trim().toLocaleLowerCase('pt-BR') === nome
      && a.id !== this.acessorioDraft.id);
  }
  get servicoAtualId(): number { return this.servicoDraft.id ?? 0; }
  get tituloServico(): string {
    return this.servicoDraft.id ? 'Serviço - ' + this.servicoDraft.descricao : 'Criação do serviço';
  }
  trocarAba(aba: AbaRecurso) {
    this.aba = aba; this.servicoDetalhe = false; this.fecharDrawer(); this.fecharModal();
    this.pesquisa = ''; this.filtroSituacao = aba === 'areas' ? 'true' : ''; this.filtroCodigo = ''; this.filtroDescricao = '';
    this.filtroChecklist = false; this.filtroAreaId = null; this.precoVisualizado = null;
    this.decrescente = false;
    if (aba === 'servicos') this.carregarDadosDoServico();
    this.recuperarColunas(); this.buscar();
  }
  private tratarErro(err: unknown, fallback: string): string {
    const http = err as HttpErrorResponse;
    if (http?.status === 403) return 'Você não possui permissão para essa operação.';
    if (http?.status === 0) return 'Sem conexão com o sistema. Tente novamente.';
    if (http?.status === 409) return http.error?.detail ?? http.error?.message ?? 'Registro duplicado ou alterado por outra pessoa.';
    if (http?.status === 422 || http?.status === 400) return http.error?.detail ?? http.error?.message ?? 'Revise os dados informados.';
    return fallback;
  }
  carregarAreas() {
    this.api.areas().subscribe({
      next: rows => { this.areasOpcoes = rows; this.cdr.detectChanges(); },
      error: () => this.cdr.detectChanges()
    });
  }
  private carregarDadosDoServico(): void {
    this.carregarAreas();
    this.carregarEmpresasPreco();
  }
  carregarEmpresasPreco(): void {
    this.api.empresasPreco().subscribe({
      next: empresas => {
        this.empresasPreco = empresas || [];
        if (this.empresasPreco.length === 1) this.empresasSelecionadas = [this.empresasPreco[0].id];
        this.cdr.detectChanges();
      },
      error: () => { this.empresasPreco = []; this.cdr.detectChanges(); }
    });
  }
  carregar() {
    this.consultaLista?.unsubscribe();
    this.carregando = true;
    this.erroLista = '';
    const aba = this.aba;
    this.consultaLista = this.api.pagina(aba, { ...this.filtrosDaLista(), pagina: this.paginaAtual, tamanho: this.tamanhoPagina })
      .subscribe({ next: resposta => {
        this.total = resposta.total;
        if (this.paginaAtual >= this.totalPaginas) {
          this.paginaAtual = this.totalPaginas - 1;
          this.carregar();
          return;
        }
        if (aba === 'areas') this.areas = resposta.registros as AreaRecurso[];
        if (aba === 'servicos') this.servicos = resposta.registros as ServicoRecurso[];
        if (aba === 'acessorios') this.acessorios = resposta.registros as AcessorioRecurso[];
        this.carregando = false;
        this.cdr.detectChanges();
      }, error: erro => this.falha(erro) });
  }
  buscar(): void { this.paginaAtual = 0; this.carregar(); }
  mudarPagina(delta: number): void { this.paginaAtual += delta; this.carregar(); }

  private filtrosDaLista(): Record<string, unknown> {
    const filtros = { busca: this.pesquisa.trim(), ativo: this.filtroSituacao || null, decrescente: this.decrescente };
    if (this.aba === 'servicos') return { ...filtros, codigo: this.filtroCodigo, areaId: this.filtroAreaId };
    if (this.aba === 'acessorios') return { ...filtros, checklist: this.filtroChecklist ? true : null };
    return filtros;
  }

  private falha(erro: unknown) {
    this.carregando = false;
    this.erroLista = this.tratarErro(erro, 'Não foi possível carregar os cadastros.');
    this.cdr.detectChanges();
  }
  private avisarSucesso(detalhe: string) {
    this.notificacoes.add({ severity: 'success', summary: 'Sucesso', detail: detalhe });
  }
  private avisarCampos(detalhe: string) {
    this.notificacoes.add({ severity: 'warn', summary: 'Verifique os dados', detail: detalhe });
  }
  private sucesso(detalhe: string) {
    this.salvando = false; this.fecharDrawer(); this.fecharModal();
    this.avisarSucesso(detalhe); this.carregar();
  }
  private erroSalvar(_erro: unknown) {
    // O interceptor global já mostra o erro HTTP no toast padrão.
    this.salvando = false; this.cdr.detectChanges();
  }

  private abrirPainelDrawer(tipo: DrawerRecurso): void {
    this.drawer = tipo;
    if (!tipo || !this.painelDrawer || this.referenciaDrawer?.hasAttached()) return;
    this.referenciaDrawer ??= this.overlay.create({
      hasBackdrop: false, panelClass: 'nt-recursos-painel-lateral',
      positionStrategy: this.overlay.position().global().top('0').left('0'),
      scrollStrategy: this.overlay.scrollStrategies.block()
    });
    this.referenciaDrawer.attach(new TemplatePortal(this.painelDrawer, this.viewContainer));
  }
  fecharDrawer(): void { if (!this.salvando) { this.drawer = null; this.referenciaDrawer?.detach(); } }
  private abrirPainelModal(tipo: ModalRecurso): void {
    this.modal = tipo;
    if (!tipo || !this.painelModal || this.referenciaModal?.hasAttached()) return;
    this.referenciaModal ??= this.overlay.create({
      hasBackdrop: false, panelClass: 'nt-recursos-painel-modal',
      positionStrategy: this.overlay.position().global().top('0').left('0'),
      scrollStrategy: this.overlay.scrollStrategies.block()
    });
    this.referenciaModal.attach(new TemplatePortal(this.painelModal, this.viewContainer));
  }
  fecharModal(): void { if (!this.salvando) { this.modal = null; this.referenciaModal?.detach(); } }
  abrirNovaArea() { this.areaDraft = this.novaArea(); this.abrirPainelDrawer('area'); }
  editarArea(area: AreaRecurso) {
    this.api.area(area.id).subscribe({
      next: dado => { this.areaDraft = structuredClone(dado); this.abrirPainelDrawer('area'); this.cdr.detectChanges(); },
      error: err => this.erroSalvar(err)
    });
  }
  adicionarSubarea() {
    this.areaDraft.subareas = [...(this.areaDraft.subareas ?? []),{descricao:'',ativo:true}];
  }
  removerSubarea(indice: number) {
    const subarea = this.areaDraft.subareas?.[indice];
    if (subarea?.id) {
      this.confirmacoes.confirm({ title: 'Inativar subárea',
        message: `Inativar “${subarea.descricao}” ao salvar a área? O cadastro permanece no histórico.`,
        confirmText: 'Inativar', cancelText: 'Cancelar', type: 'danger' })
        .subscribe(aceito => { if (aceito) subarea.ativo = false; });
    } else this.areaDraft.subareas?.splice(indice, 1);
  }
  marcarSituacaoSubarea(subarea: SubareaRecurso, ativo: boolean): void {
    if (ativo || !subarea.id) subarea.ativo = ativo;
    else if (subarea.ativo) this.removerSubarea(this.areaDraft.subareas?.indexOf(subarea) ?? -1);
  }

  marcarSituacao(registro: AreaRecurso | AcessorioRecurso, ativo: boolean): void {
    if (ativo || !registro.id) { registro.ativo = ativo; return; }
    if (!registro.ativo) return;
    this.confirmacoes.confirm({ title: 'Inativar cadastro',
      message: `Inativar “${registro.descricao}” ao salvar? Os registros existentes serão preservados.`,
      confirmText: 'Inativar', cancelText: 'Cancelar', type: 'danger' })
      .subscribe(aceito => { if (aceito) registro.ativo = false; });
  }
  salvarArea() {
    if (this.salvando) return;
    if (!this.areaDraft.descricao.trim() || this.areaDraft.subareas?.some(s => !s.descricao.trim())) {
      this.avisarCampos('Preencha a descrição da área e de todas as subáreas.'); return;
    }
    this.salvando = true;
    const obs = this.areaDraft.id
      ? this.api.atualizarArea(this.areaDraft.id,this.areaDraft)
      : this.api.criarArea(this.areaDraft);
    obs.subscribe({ next: () => this.sucesso('Área salva com sucesso.'),error: err => this.erroSalvar(err) });
  }
  excluirArea(area: AreaRecurso) {
    this.confirmacoes.confirm({
      title: 'Excluir área',
      message: `Deseja excluir a área “${area.descricao}”? Esta ação é definitiva.`,
      confirmText: 'Sim, excluir', cancelText: 'Cancelar', type: 'warning', icon: 'warning'
    }).subscribe(confirmado => {
      if (!confirmado || this.salvando) return;
      this.salvando = true;
      this.api.excluirArea(area.id).subscribe({
        next: () => this.sucesso('Área excluída.'), error: err => this.erroSalvar(err)
      });
    });
  }

  abrirNovoAcessorio() { this.acessorioDraft = this.novoAcessorio(); this.abrirPainelDrawer('acessorio'); }
  editarAcessorio(item: AcessorioRecurso) {
    this.api.acessorio(item.id).subscribe({ next: acessorio => {
      this.acessorioDraft = acessorio;
      this.abrirPainelDrawer('acessorio');
      this.cdr.markForCheck();
    }, error: erro => this.erroSalvar(erro) });
  }
  salvarAcessorio() {
    if (this.salvando) return;
    if (!this.acessorioDraft.descricao.trim()) { this.avisarCampos('Descrição obrigatória.');return; }
    if (this.duplicado) { this.avisarCampos('Descrição já cadastrada. Não é possível duplicar o item.');return; }
    this.salvando = true;
    const obs = this.acessorioDraft.id
      ? this.api.atualizarAcessorio(this.acessorioDraft.id,this.acessorioDraft)
      : this.api.criarAcessorio(this.acessorioDraft);
    obs.subscribe({
      next: () => this.sucesso('Acessório salvo com sucesso.'),
      error: err => this.erroSalvar(err)
    });
  }
  excluirAcessorio(item: AcessorioRecurso) {
    this.confirmacoes.confirm({
      title: 'Excluir acessório',
      message: `Deseja excluir o acessório “${item.descricao}”? Esta ação é definitiva.`,
      confirmText: 'Sim, excluir', cancelText: 'Cancelar', type: 'warning', icon: 'warning'
    }).subscribe(confirmado => {
      if (!confirmado || this.salvando) return;
      this.salvando = true;
      this.api.excluirAcessorio(item.id).subscribe({
        next: () => this.sucesso('Acessório excluído.'),
        error: err => this.erroSalvar(err)
      });
    });
  }

  criarServico() {
    this.servicoDraft = this.novoServico(); this.subareasOpcoes = []; this.servicoDetalhe = true; this.servicoAba = 'geral';
  }
  editarServico(servico: ServicoRecurso) {
    this.api.servico(servico.id).subscribe({
      next: dado => {
        this.servicoDraft = { ...dado }; this.servicoDetalhe = true; this.servicoAba = 'geral';
        this.carregarSubareas(dado.areaId);
        this.cdr.detectChanges();
      },
      error: err => this.erroSalvar(err)
    });
  }
  selecionarAreaServico(id: number | null): void {
    this.servicoDraft.subareaId = null;
    this.carregarSubareas(id);
  }

  private carregarSubareas(id: number | null): void {
    this.consultaSubareas?.unsubscribe();
    this.subareasOpcoes = [];
    if (!id) return;
    this.consultaSubareas = this.api.area(id).subscribe({ next: area => {
      this.subareasOpcoes = area.subareas ?? [];
      this.cdr.markForCheck();
    }, error: erro => this.erroSalvar(erro) });
  }
  voltarServicos() { this.servicoDetalhe = false; this.servicoAba = 'geral'; this.carregar(); }
  alternarPreco(id: number): void { this.precoVisualizado = this.precoVisualizado === id ? null : id; }
  salvarServico() {
    if (this.salvando) return;
    const f = this.servicoDraft;
    if (!f.descricao?.trim() || !f.areaId || !f.unidade || f.tempo == null || f.tempo <= 0) {
      this.avisarCampos('Descrição, área, unidade e tempo maior que zero são obrigatórios.'); return;
    }
    if (f.tempo > 999999.99 || Number(f.tempo.toFixed(2)) !== f.tempo
      || [f.vidaUtilDias, f.kmManutencao].some(valor => valor != null && (!Number.isInteger(valor) || valor < 0 || valor > 2147483647))) {
      this.avisarCampos('Revise o tempo, a vida útil e a quilometragem.'); return;
    }
    if ((f.preco ?? 0) < 0 || (f.preco ?? 0) > 99999999.99 || (f.custoFixo ?? 0) < 0 || (f.custoFixo ?? 0) > 99999999.99 || (f.comissao ?? 0) < 0 ||
      (f.comissao ?? 0) > 100) { this.avisarCampos('Revise os valores e a comissão (0 a 100%).'); return; }
    this.salvando = true;
    const obs = f.id ? this.api.atualizarServico(f.id,f) : this.api.criarServico(f);
    obs.subscribe({
      next: dado => {
        this.servicoDraft = { ...dado }; this.salvando = false;
        this.avisarSucesso('Serviço salvo com sucesso.');
        this.carregar(); this.cdr.detectChanges();
      },
      error: err => this.erroSalvar(err)
    });
  }
  excluirServico(servico: ServicoRecurso) {
    this.confirmacoes.confirm({
      title: 'Excluir serviço',
      message: `Deseja excluir o serviço “${servico.descricao}”? Esta ação é definitiva.`,
      confirmText: 'Sim, excluir', cancelText: 'Cancelar', type: 'warning', icon: 'warning'
    }).subscribe(confirmado => {
      if (!confirmado || this.salvando) return;
      this.salvando = true;
      this.api.excluirServico(servico.id).subscribe({
        next: () => { this.servicoDetalhe = false; this.sucesso('Serviço excluído.'); },
        error: err => this.erroSalvar(err)
      });
    });
  }
  marcarSituacaoServico(ativo: boolean): void {
    if (ativo) { this.servicoDraft.ativo = true; return; }
    this.confirmacoes.confirm({ title: 'Inativar serviço',
      message: `Inativar “${this.servicoDraft.descricao}” ao salvar? O histórico permanece disponível.`,
      confirmText: 'Inativar', cancelText: 'Cancelar', type: 'danger' })
      .subscribe(aceito => { if (aceito) this.servicoDraft.ativo = false; });
  }
  removerServicoAtual(): void {
    const servico = this.servicoDraft;
    if (!servico.id) return;
    this.excluirServico({ ...servico, id: servico.id, descricao: servico.descricao || '' } as ServicoRecurso);
  }
  selecionarAbaServico(aba: 'geral' | 'aplicacoes') {
    if (aba === 'aplicacoes' && !this.servicoDraft.id) {
      this.avisarCampos('Salve o serviço antes de cadastrar aplicações.'); return;
    }
    this.servicoAba = aba;
    if (aba === 'aplicacoes') { this.carregarAplicacoes(); this.api.marcas().subscribe({
      next: result => { this.marcas=result;this.cdr.detectChanges(); }, error: err => this.erroSalvar(err)
    }); }
  }
  carregarAplicacoes() {
    if (!this.servicoAtualId) return;
    this.api.aplicacoes(this.servicoAtualId).subscribe({
      next: result => { this.aplicacoes=result;this.cdr.detectChanges(); },error: err => this.erroSalvar(err)
    });
  }
  escolherMarca() {
    this.consultaModelos?.unsubscribe();
    this.modeloId=null;this.modelos=[];
    if (!this.marcaId) return;
    this.consultaModelos = this.api.modelos(this.marcaId).subscribe({
      next: result => { this.modelos=result;this.cdr.detectChanges(); },error: err => this.erroSalvar(err)
    });
  }
  incluirAplicacao() {
    if (this.salvando) return;
    if (!this.marcaId || !this.modeloId || !this.tempoAplicacao || this.tempoAplicacao<=0 || !this.servicoAtualId) {
      this.avisarCampos('Informe montadora, modelo e tempo válido.');return;
    }
    this.salvando = true;
    this.api.adicionarAplicacao(this.servicoAtualId,{marcaId:this.marcaId,modeloId:this.modeloId,tempo:this.tempoAplicacao}).subscribe({
      next: () => {this.salvando=false;this.carregarAplicacoes();this.avisarSucesso('Aplicação vinculada.');this.modeloId=null;this.tempoAplicacao=null;},
      error: err => this.erroSalvar(err)
    });
  }
  salvarTempoAplicacao(item: AplicacaoRecurso) {
    if (this.salvando) return;
    if (!item.tempo || item.tempo<=0) {this.avisarCampos('Tempo inválido.');return;}
    this.salvando = true;
    this.api.alterarAplicacao(this.servicoAtualId,item.id,{tempo:item.tempo, versao:item.versao}).subscribe({
      next: () => {this.salvando=false;this.avisarSucesso('Tempo atualizado.');this.carregarAplicacoes();},
      error: err => this.erroSalvar(err)
    });
  }
  removerAplicacao(item: AplicacaoRecurso) {
    this.confirmacoes.confirm({
      title: 'Remover aplicação',
      message: `Deseja remover a aplicação do modelo “${item.modelo}” para este serviço?`,
      confirmText: 'Sim, remover', cancelText: 'Cancelar', type: 'danger', icon: 'delete'
    }).subscribe(confirmado => {
      if (!confirmado || this.salvando) return;
      this.salvando = true;
      this.api.removerAplicacao(this.servicoAtualId,item.id).subscribe({
        next: () => {this.salvando=false;this.avisarSucesso('Aplicação removida.');this.carregarAplicacoes();},
        error: err => this.erroSalvar(err)
      });
    });
  }

  abrirColunas() { this.abrirPainelModal('colunas'); }
  possuiColuna(col: ChaveColuna) { return this.colunas.includes(col); }
  alternarColuna(col: ChaveColuna) {
    if (col==='descricao') return;
    this.colunas = this.possuiColuna(col) ? this.colunas.filter(c=>c!==col) :
      [...this.colunas,col];
  }
  alternarEmpresaPreco(id: number): void {
    this.empresasSelecionadas = this.empresasSelecionadas.includes(id)
      ? this.empresasSelecionadas.filter(empresaId => empresaId !== id)
      : [...this.empresasSelecionadas, id];
  }
  iniciarArrasteColuna(coluna: ChaveColuna): void { this.arrastandoColuna = coluna; }
  soltarColuna(alvo: ChaveColuna): void {
    const origem = this.arrastandoColuna;
    this.arrastandoColuna = null;
    if (!origem || origem === alvo || origem === 'descricao' || alvo === 'descricao') return;
    const colunasNovas = [...this.colunas];
    const indiceOrigem = colunasNovas.indexOf(origem);
    const indiceAlvo = colunasNovas.indexOf(alvo);
    if (indiceOrigem < 0 || indiceAlvo < 0) return;
    colunasNovas.splice(indiceOrigem, 1);
    colunasNovas.splice(indiceAlvo, 0, origem);
    this.colunas = colunasNovas;
  }
  moverColuna(col: ChaveColuna, step: number) {
    const i = this.colunas.indexOf(col), j=i+step;
    if (col==='descricao' || j<=0 || j>=this.colunas.length) return;
    const clone=[...this.colunas];[clone[i],clone[j]]=[clone[j],clone[i]];this.colunas=clone;
  }
  restaurarColunas() { this.colunas = [...this.colunasDisponiveis]; }
  salvarColunas() {
    window.localStorage.setItem('neritech-recursos-colunas-'+this.aba,JSON.stringify(this.colunas));
    this.fecharModal();
  }
  recuperarColunas() {
    const defaultCols = this.aba==='acessorios'?this.colunasAcessorios:this.colunasServicos;
    try {
      const saved = JSON.parse(window.localStorage.getItem('neritech-recursos-colunas-'+this.aba) ?? 'null');
      this.colunas = Array.isArray(saved) ? [...new Set<ChaveColuna>(['descricao',...saved.filter((c:ChaveColuna)=>defaultCols.includes(c))])] : [...defaultCols];
    } catch { this.colunas=[...defaultCols]; }
  }
  abrirFiltro() {
    this.filtrosRascunho = { codigo: this.filtroCodigo, descricao: this.filtroDescricao, situacao: this.filtroSituacao,
      checklist: this.filtroChecklist, areaId: this.filtroAreaId };
    this.abrirPainelDrawer(this.aba==='servicos'?'filtro-servicos':'filtro-acessorios');
  }
  filtrar() {
    this.filtroCodigo = this.filtrosRascunho.codigo;
    this.filtroDescricao = this.filtrosRascunho.descricao;
    this.filtroSituacao = this.filtrosRascunho.situacao;
    this.filtroChecklist = this.filtrosRascunho.checklist;
    this.filtroAreaId = this.filtrosRascunho.areaId;
    if (this.aba === 'servicos') this.pesquisa = this.filtroDescricao;
    this.fecharDrawer(); this.buscar();
  }
  resetarFiltros() {
    this.pesquisa='';this.filtroCodigo='';this.filtroDescricao='';this.filtroSituacao=this.aba === 'areas' ? 'true' : '';this.filtroChecklist=false;
    this.filtroAreaId = null;
    this.buscar();
  }
  abrirPrecos() {
    this.abrirPainelModal('precos'); this.valorLote=null; this.operacaoLote='SOMAR_VALOR';
    this.areaPrecoId=null; this.empresasSelecionadas=this.empresasPreco.map(empresa => empresa.id); this.listaEmpresasAberta=false;
  }
  aplicarPrecos() {
    if (this.valorLote == null || this.valorLote<0) {this.avisarCampos('Informe o valor.');return;}
    if (!this.empresasSelecionadas.length) {this.avisarCampos('Selecione ao menos uma empresa.');return;}
    this.confirmacoes.confirm({
      title: 'Confirmar alteração de preços',
      message: `Deseja alterar os preços dos serviços ativos nas ${this.empresasSelecionadas.length} empresa(s) selecionada(s)?`,
      confirmText: 'Sim, alterar preços', cancelText: 'Cancelar', type: 'warning', icon: 'warning'
    }).subscribe(confirmado => {
      if (!confirmado || this.salvando) return;
      this.salvando=true;
      this.api.alterarPrecos({operacao:this.operacaoLote,valor:this.valorLote!,areaId:this.areaPrecoId,empresasIds:[...this.empresasSelecionadas]}).subscribe({
        next: resp => this.sucesso(resp.alterados+' preços atualizados.'),
        error: err => this.erroSalvar(err)
      });
    });
  }
  abrirImportacao() {
    this.abrirPainelModal('importacao'); this.csvEtapa=1; this.csvLinhas=[];
    this.csvPrecos=[]; this.csvErro=''; this.csvNome=''; this.csvPrecoNome=''; this.csvArquivoCarregado=false;
  }
  baixarModelo() {
    const modelo='Código do Serviço;Descrição;Área;Subárea;Unidade;Tempo\nSRV001;Revisão geral;OFICINA;;Hr;1,50\n';
    this.baixarArquivo('modelo-servicos.csv',modelo);
  }
  private baixarArquivo(filename: string,content: string) {
    const url=URL.createObjectURL(new Blob(['\uFEFF',content],{type:'text/csv;charset=utf-8;'}));
    const a=document.createElement('a');a.href=url;a.download=filename;a.click();URL.revokeObjectURL(url);
  }
  async exportarRelatorio(): Promise<void> {
    if (this.exportando) return;
    this.exportando = true;
    const aba = this.aba;
    const filtros = this.filtrosDaLista();
    const colunas: ChaveColuna[] = aba === 'areas' ? ['descricao', 'ativo'] : [...this.colunas];
    const csv = (valor: unknown) => {
      const texto = typeof valor === 'boolean' ? (valor ? 'Sim' : 'Não') : String(valor ?? '');
      const seguro = /^[\s\uFEFF]*[=+@-]|^[\t\r\n]/.test(texto) ? "'" + texto : texto;
      return '"' + seguro.replace(/"/g, '""') + '"';
    };
    const linhas = [colunas.map(coluna => csv(this.rotulos[coluna])).join(';')];
    try {
      for (let pagina = 0; ; pagina++) {
        const resultado = await firstValueFrom(this.api.pagina(aba, { ...filtros, pagina, tamanho: 100 }));
        linhas.push(...resultado.registros.map(registro => colunas.map(coluna =>
          csv((registro as unknown as Record<string, unknown>)[coluna])).join(';')));
        if ((pagina + 1) * 100 >= resultado.total || resultado.registros.length === 0) break;
      }
      this.baixarArquivo(`neritech-${aba}.csv`, linhas.join('\r\n'));
    } catch (erro) {
      this.notificacoes.add({ severity: 'error', summary: 'Exportação interrompida',
        detail: this.tratarErro(erro, 'Não foi possível gerar o CSV. Tente novamente.') });
    } finally {
      this.exportando = false;
      this.cdr.markForCheck();
    }
  }
  async arquivoCsv(event: Event) {
    this.csvErro='';this.csvArquivoCarregado=false;this.csvLinhas=[];
    const file=(event.target as HTMLInputElement).files?.[0];if(!file)return;
    this.csvNome=file.name;
    try {
      const content=await file.text();
      const linhas=content.replace(/^\uFEFF/,'').split(/\r?\n/).filter(l=>l.trim());
      if(linhas.length<2){this.csvErro='Arquivo sem dados.';return;}
      const delim=linhas[0].includes(';')?';':',';
      const parse=(line:string):string[] => {
        const parts:string[]=[];let cur='';let quoted=false;
        for(let i=0;i<line.length;i++){
          if(line[i]==='"'){if(quoted && line[i+1]==='"'){cur+='"';i++;}else quoted=!quoted;}
          else if(line[i]===delim&&!quoted){parts.push(cur.trim());cur='';}
          else cur+=line[i];
        } parts.push(cur.trim());return parts;
      };
      const header=parse(linhas[0]).map(s=>s.toLocaleLowerCase('pt-BR').normalize('NFD').replace(/[\u0300-\u036f]/g,''));
      const col=(nome:string)=>header.findIndex(x=>x===nome);
      const ci=col('codigo do servico'), di=col('descricao'), ai=col('area'), si=col('subarea'), ui=col('unidade'), ti=col('tempo');
      if([ci,di,ui].some(i=>i<0)){this.csvErro='Cabeçalhos necessários: Código do Serviço, Descrição e Unidade.';return;}
      const registros=linhas.slice(1).map((line,i)=>{
        const val=parse(line);const areaNome=ai>=0?val[ai]??'':'';const subareaNome=si>=0?val[si]??'':'';
        const number=(raw:string|undefined)=>{ const s=(raw??'0').trim(); return Number(s.includes(',') ? s.replace(/\./g,'').replace(',','.') : s); };
        return {codigo:val[ci],descricao:val[di],area:areaNome,subarea:subareaNome,unidade:val[ui],
          tempo:ti>=0&&val[ti]?number(val[ti]):1};
      });
      if(registros.length>1000)throw new Error('Máximo de 1000 linhas por importação.');
      const codes=new Set<string>();
      for(const [i,r] of registros.entries()){
        if(!r.codigo||!r.descricao||!r.unidade||r.unidade.length>5||!Number.isFinite(r.tempo)
          ||r.tempo<=0||Number(r.tempo.toFixed(2))!==r.tempo
          ||codes.has(r.codigo.toLowerCase()))throw new Error('Dados inválidos ou código repetido na linha '+(i+2));
        codes.add(r.codigo.toLowerCase());
      }
      this.csvLinhas=registros;this.csvArquivoCarregado=true;this.cdr.detectChanges();
    } catch(err){this.csvErro=(err as Error).message;this.cdr.detectChanges();}
  }
  async arquivoPrecosCsv(event: Event): Promise<void> {
    this.csvErro='';this.csvPrecos=[];
    const arquivo=(event.target as HTMLInputElement).files?.[0];if(!arquivo)return;
    this.csvPrecoNome=arquivo.name;
    try {
      const conteudo=await arquivo.text();
      const linhas=conteudo.replace(/^\uFEFF/,'').split(/\r?\n/).filter(l=>l.trim());
      if(linhas.length<2)throw new Error('Arquivo de preços sem dados.');
      const delimitador=linhas[0].includes(';')?';':',';
      const separar=(linha:string):string[]=>{const partes:string[]=[];let atual='';let entreAspas=false;for(let i=0;i<linha.length;i++){if(linha[i]==='"'){if(entreAspas&&linha[i+1]==='"'){atual+='"';i++;}else entreAspas=!entreAspas;}else if(linha[i]===delimitador&&!entreAspas){partes.push(atual.trim());atual='';}else atual+=linha[i];}partes.push(atual.trim());return partes;};
      const cabecalhos=separar(linhas[0]).map(valor=>valor.toLocaleLowerCase('pt-BR').normalize('NFD').replace(/[\u0300-\u036f]/g,''));
      const coluna=(nome:string)=>cabecalhos.findIndex(valor=>valor===nome);
      const codigoIndice=coluna('codigo do servico'),precoIndice=coluna('preco'),custoIndice=coluna('custo fixo'),comissaoIndice=coluna('comissao');
      if(codigoIndice<0||precoIndice<0)throw new Error('Cabeçalhos necessários no arquivo de preços: Código do Serviço e Preço.');
      const converter=(valor:string|undefined)=>{const texto=(valor??'0').trim();const numero=Number(texto.includes(',')?texto.replace(/\./g,'').replace(',','.'):texto);if(!Number.isFinite(numero)||numero<0)throw new Error('Arquivo de preços contém um valor inválido.');return numero;};
      const codigosServicos=new Set(this.csvLinhas.map(linha=>linha.codigo.toLocaleLowerCase('pt-BR')));
      const precos=linhas.slice(1).map((linha,indice)=>{const valores=separar(linha);const codigo=valores[codigoIndice]??'';if(!codigo||!codigosServicos.has(codigo.toLocaleLowerCase('pt-BR')))throw new Error('Linha '+(indice+2)+': código sem serviço correspondente no arquivo.');return {codigo,preco:converter(valores[precoIndice]),custoFixo:custoIndice>=0?converter(valores[custoIndice]):0,comissao:comissaoIndice>=0?converter(valores[comissaoIndice]):0};});
      if(precos.length>1000)throw new Error('Máximo de 1000 linhas no arquivo de preços.');
      const codigos=new Set<string>();for(const preco of precos){const chave=preco.codigo.toLocaleLowerCase('pt-BR');if(codigos.has(chave))throw new Error('Código repetido no arquivo de preços: '+preco.codigo);if(preco.comissao>100)throw new Error('Comissão deve estar entre 0 e 100%.');codigos.add(chave);}
      this.csvPrecos=precos;this.cdr.detectChanges();
    } catch(erro){this.csvPrecoNome='';this.csvErro=(erro as Error).message;this.cdr.detectChanges();}
  }
  avancarValidacaoImportacao(): void {
    if (!this.csvArquivoCarregado || !this.csvLinhas.length) return;
    this.csvEtapa=2;
  }
  avancarRevisaoImportacao(): void {
    if (!this.csvLinhas.length) return;
    this.csvEtapa=3;
  }
  confirmarImportacao() {
    if(this.salvando || !this.csvLinhas.length)return;
    this.salvando=true;this.csvErro='';
    this.api.importarServicos({servicos:this.csvLinhas,precos:this.csvPrecos}).subscribe({
      next: result=>{this.csvEtapa=4;this.avisarSucesso(result.importados+' serviços importados.');this.salvando=false;this.carregar();this.cdr.detectChanges();},
      error: err=>{this.csvErro=this.tratarErro(err,'Arquivo recusado pelo servidor. Nenhum dado foi confirmado.');this.salvando=false;this.cdr.detectChanges();}
    });
  }
  moeda(valor: number|null|undefined): string {
    return new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(valor??0);
  }
}
