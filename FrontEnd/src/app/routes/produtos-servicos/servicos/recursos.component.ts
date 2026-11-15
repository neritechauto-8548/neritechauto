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
  private referenciaDrawer?: OverlayRef;
  private referenciaModal?: OverlayRef;
  aba: AbaRecurso = 'servicos';
  drawer: DrawerRecurso = null;
  modal: ModalRecurso = null;
  carregando = false;
  salvando = false;
  pesquisa = '';
  filtroSituacao: '' | 'true' | 'false' = 'true';
  filtroCodigo = '';
  filtroDescricao = '';
  filtroChecklist = false;
  areas: AreaRecurso[] = [];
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
  readonly opcoesNbs = [{ codigo: '1.2001.31.10', descricao: 'Serviços de manutenção e reparação de veículos rodoviários motorizados' }];
  colunas: ChaveColuna[] = ['descricao','codigoTempario','area','preco'];
  readonly sugeridos = ['Estepe','Macaco','Chave de roda','Triângulo','Extintor','Tapetes','Calotas','Documentos','Ar-condicionado','Rádio'];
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
  get opcoesNbsDisponiveis(): Array<{ codigo: string; descricao: string }> {
    const atual = this.servicoDraft.nbs?.trim();
    if (atual && !this.opcoesNbs.some(opcao => opcao.codigo === atual))
      return [...this.opcoesNbs, { codigo: atual, descricao: 'Código já salvo neste serviço' }];
    return this.opcoesNbs;
  }
  get descricaoNbsAtual(): string {
    return this.opcoesNbsDisponiveis.find(opcao => opcao.codigo === this.servicoDraft.nbs)?.descricao || '';
  }

  ngOnInit() {
    // Cadastros abre Áreas; a URL legada de Serviços mantém sua aba inicial.
    this.aba = this.route.snapshot.routeConfig?.path === 'recursos' ? 'areas' : 'servicos';
    this.recuperarColunas();
    this.carregarAreas();
    this.carregarEmpresasPreco();
    this.carregar();
  }
  ngOnDestroy(): void { this.referenciaDrawer?.dispose(); this.referenciaModal?.dispose(); }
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
      && a.id !== this.acessorioDraft.id && a.ativo);
  }
  get servicoAtualId(): number { return this.servicoDraft.id ?? 0; }
  get tituloServico(): string {
    return this.servicoDraft.id ? 'Serviço - ' + this.servicoDraft.descricao : 'Criação do serviço';
  }
  trocarAba(aba: AbaRecurso) {
    this.aba = aba; this.servicoDetalhe = false; this.fecharDrawer(); this.fecharModal();
    this.pesquisa = ''; this.filtroSituacao = aba === 'areas' ? 'true' : ''; this.filtroCodigo = ''; this.filtroDescricao = '';
    this.filtroChecklist = false; this.precoVisualizado = null;
    this.recuperarColunas(); this.carregar();
  }
  private tratarErro(err: unknown, fallback: string): string {
    const http = err as HttpErrorResponse;
    if (http?.status === 403) return 'Você não possui permissão para essa operação.';
    if (http?.status === 409) return http.error?.detail ?? 'Registro duplicado ou alterado por outra pessoa.';
    if (http?.status === 422 || http?.status === 400) return http.error?.detail ?? http.error?.message ?? 'Revise os dados informados.';
    return fallback;
  }
  carregarAreas() {
    this.api.areas().subscribe({
      next: rows => { this.areas = rows; this.cdr.detectChanges(); },
      error: () => this.cdr.detectChanges()
    });
  }
  carregarEmpresasPreco(): void {
    this.api.empresasPreco().subscribe({
      next: empresas => {
        this.empresasPreco = empresas || [];
        if (this.empresasPreco.length === 1) this.empresasSelecionadas = [this.empresasPreco[0].id];
        this.cdr.detectChanges();
      },
      error: erro => this.falha(erro)
    });
  }
  carregar() {
    this.carregando = true;
    const ativo = this.filtroSituacao || null;
    if (this.aba === 'areas') {
      this.api.areas({ busca: this.pesquisa, ativo }).subscribe({
        next: rows => { this.areas = rows; this.carregando=false; this.cdr.detectChanges(); },
        error: err => this.falha(err)
      });
    } else if (this.aba === 'servicos') {
      this.api.servicos({ busca: this.pesquisa || this.filtroDescricao,
        codigo:this.filtroCodigo,areaId:null,ativo }).subscribe({
        next: rows => { this.servicos = rows; this.carregando=false; this.cdr.detectChanges(); },
        error: err => this.falha(err)
      });
    } else {
      this.api.acessorios({ busca: this.pesquisa, ativo, checklist: this.filtroChecklist ? true : null }).subscribe({
        next: rows => { this.acessorios = rows; this.carregando=false; this.cdr.detectChanges(); },
        error: err => this.falha(err)
      });
    }
  }
  private falha(_erro: unknown) {
    this.carregando = false;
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
    this.avisarSucesso(detalhe); this.carregar(); this.carregarAreas();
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
  fecharDrawer(): void { this.drawer = null; this.referenciaDrawer?.detach(); }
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
  fecharModal(): void { this.modal = null; this.referenciaModal?.detach(); }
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
    this.areaDraft.subareas?.splice(indice,1);
  }
  salvarArea() {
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
      if (!confirmado) return;
      this.api.excluirArea(area.id).subscribe({
        next: () => this.sucesso('Área excluída.'), error: err => this.erroSalvar(err)
      });
    });
  }

  abrirNovoAcessorio() { this.acessorioDraft = this.novoAcessorio(); this.abrirPainelDrawer('acessorio'); }
  editarAcessorio(item: AcessorioRecurso) {
    this.acessorioDraft = { ...item }; this.abrirPainelDrawer('acessorio');
  }
  escolherSugestao(nome: string) { this.acessorioDraft.descricao = nome; }
  salvarAcessorio() {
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
      if (!confirmado) return;
      this.api.excluirAcessorio(item.id).subscribe({
        next: () => this.sucesso('Acessório excluído.'),
        error: err => this.erroSalvar(err)
      });
    });
  }

  criarServico() {
    this.servicoDraft = this.novoServico(); this.servicoDetalhe = true; this.servicoAba = 'geral';
  }
  editarServico(servico: ServicoRecurso) {
    this.api.servico(servico.id).subscribe({
      next: dado => {
        this.servicoDraft = { ...dado }; this.servicoDetalhe = true; this.servicoAba = 'geral';
        this.api.marcas().subscribe({next: rows => {this.marcas = rows;this.cdr.detectChanges();}});
        this.carregarAplicacoes(); this.cdr.detectChanges();
      },
      error: err => this.erroSalvar(err)
    });
  }
  voltarServicos() { this.servicoDetalhe = false; this.servicoAba = 'geral'; this.carregar(); }
  alternarPreco(id: number): void { this.precoVisualizado = this.precoVisualizado === id ? null : id; }
  salvarServico() {
    const f = this.servicoDraft;
    if (!f.descricao?.trim() || !f.areaId || !f.unidade || f.tempo == null || f.tempo <= 0) {
      this.avisarCampos('Descrição, área, unidade e tempo maior que zero são obrigatórios.'); return;
    }
    if ((f.preco ?? 0) < 0 || (f.custoFixo ?? 0) < 0 || (f.comissao ?? 0) < 0 ||
      (f.comissao ?? 0) > 100) { this.avisarCampos('Revise os valores e a comissão (0 a 100%).'); return; }
    this.salvando = true;
    const obs = f.id ? this.api.atualizarServico(f.id,f) : this.api.criarServico(f);
    obs.subscribe({
      next: dado => {
        this.servicoDraft = { ...dado }; this.salvando = false;
        this.avisarSucesso('Serviço salvo com sucesso.');
        this.carregar(); this.carregarAplicacoes(); this.cdr.detectChanges();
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
      if (!confirmado) return;
      this.api.excluirServico(servico.id).subscribe({
        next: () => this.sucesso('Serviço excluído.'),
        error: err => this.erroSalvar(err)
      });
    });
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
    this.modeloId=null;this.modelos=[];
    if (!this.marcaId) return;
    this.api.modelos(this.marcaId).subscribe({
      next: result => { this.modelos=result;this.cdr.detectChanges(); },error: err => this.erroSalvar(err)
    });
  }
  incluirAplicacao() {
    if (!this.marcaId || !this.modeloId || !this.tempoAplicacao || this.tempoAplicacao<=0 || !this.servicoAtualId) {
      this.avisarCampos('Informe montadora, modelo e tempo válido.');return;
    }
    this.api.adicionarAplicacao(this.servicoAtualId,{marcaId:this.marcaId,modeloId:this.modeloId,tempo:this.tempoAplicacao}).subscribe({
      next: () => {this.carregarAplicacoes();this.avisarSucesso('Aplicação vinculada.');this.modeloId=null;this.tempoAplicacao=null;},
      error: err => this.erroSalvar(err)
    });
  }
  salvarTempoAplicacao(item: AplicacaoRecurso) {
    if (!item.tempo || item.tempo<=0) {this.avisarCampos('Tempo inválido.');return;}
    this.api.alterarAplicacao(this.servicoAtualId,item.id,{tempo:item.tempo}).subscribe({
      next: () => {this.avisarSucesso('Tempo atualizado.');this.carregarAplicacoes();},
      error: err => this.erroSalvar(err)
    });
  }
  removerAplicacao(item: AplicacaoRecurso) {
    this.confirmacoes.confirm({
      title: 'Remover aplicação',
      message: `Deseja remover a aplicação do modelo “${item.modelo}” para este serviço?`,
      confirmText: 'Sim, remover', cancelText: 'Cancelar', type: 'danger', icon: 'delete'
    }).subscribe(confirmado => {
      if (!confirmado) return;
      this.api.removerAplicacao(this.servicoAtualId,item.id).subscribe({
        next: () => {this.avisarSucesso('Aplicação removida.');this.carregarAplicacoes();},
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
  abrirFiltro() {this.abrirPainelDrawer(this.aba==='servicos'?'filtro-servicos':'filtro-acessorios');}
  filtrar() {this.fecharDrawer();this.carregar();}
  resetarFiltros() {
    this.filtroCodigo='';this.filtroDescricao='';this.filtroSituacao='';this.filtroChecklist=false;
    this.carregar();
  }
  abrirPrecos() {
    this.abrirPainelModal('precos'); this.valorLote=null; this.operacaoLote='SOMAR_VALOR';
    this.areaPrecoId=null; this.empresasSelecionadas=[]; this.listaEmpresasAberta=false;
  }
  aplicarPrecos() {
    if (this.valorLote == null || this.valorLote<0) {this.avisarCampos('Informe o valor.');return;}
    if (!this.empresasSelecionadas.length) {this.avisarCampos('Selecione ao menos uma empresa.');return;}
    this.confirmacoes.confirm({
      title: 'Confirmar alteração de preços',
      message: `Deseja alterar os preços dos serviços ativos nas ${this.empresasSelecionadas.length} empresa(s) selecionada(s)?`,
      confirmText: 'Sim, alterar preços', cancelText: 'Cancelar', type: 'warning', icon: 'warning'
    }).subscribe(confirmado => {
      if (!confirmado) return;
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
  exportarRelatorio() {
    const headers=this.colunas.map(c=>this.rotulos[c]);
    const rows=this.aba==='areas'
      ? this.areas.map(a=>[a.descricao,a.ativo?'Sim':'Não'])
      : this.aba==='servicos'
        ? this.servicos.map(s=>this.colunas.map(c=>String(s[c as keyof ServicoRecurso]??'')))
        : this.acessorios.map(a=>this.colunas.map(c=>String(a[c as keyof AcessorioRecurso]??'')));
    const linhas=[this.aba==='areas'?['Descrição','Ativo']:headers,...rows];
    this.baixarArquivo('neritech-'+this.aba+'.csv',linhas.map(row=>row.map(cell=>'"'+String(cell).replace(/"/g,'""')+'"').join(';')).join('\r\n'));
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
    if(!this.csvLinhas.length)return;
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
