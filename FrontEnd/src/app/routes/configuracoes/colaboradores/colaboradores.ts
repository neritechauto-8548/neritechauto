import { AbasGestaoPessoas } from '../abas-gestao-pessoas';
import { Component, inject, OnInit, OnDestroy, TemplateRef, ViewChild, ViewContainerRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatButtonModule } from '@angular/material/button';
import { MessageService } from 'primeng/api';
import { FuncionarioService, FuncionarioResponse } from './funcionario.service';
import { LocalStorageService } from '@shared/services/storage.service';
import { empresaIdAtual } from '@shared/utils/empresa-context';
import { Subscription } from 'rxjs';
import { A11yModule } from '@angular/cdk/a11y';
import { Overlay, OverlayRef } from '@angular/cdk/overlay';
import { TemplatePortal } from '@angular/cdk/portal';
import { CadastroColaborador } from './cadastro-colaborador/cadastro-colaborador';

@Component({
  selector: 'colaboradores',
  standalone: true,
  templateUrl: './colaboradores.html',
  styleUrls: ['./colaboradores.scss'],
  imports: [
    CommonModule, FormsModule, AbasGestaoPessoas,
    MatIconModule, MatMenuModule, MatButtonModule, CadastroColaborador, A11yModule
  ],
})
export class Colaboradores implements OnInit, OnDestroy {
  private readonly router    = inject(Router);
  private readonly mensagens = inject(MessageService);
  private readonly service   = inject(FuncionarioService);
  private readonly storage = inject(LocalStorageService);
  private readonly sobreposicao = inject(Overlay);
  private readonly localVisualizacao = inject(ViewContainerRef);
  private painelCadastroFuncionario?: OverlayRef;
  private painelAuxiliar?: OverlayRef;

  @ViewChild('painelCadastroFuncionarioPortal') private painelCadastroFuncionarioPortal?: TemplateRef<unknown>;
  @ViewChild('painelFiltrosPortal') private painelFiltrosPortal?: TemplateRef<unknown>;
  @ViewChild('painelColunasPortal') private painelColunasPortal?: TemplateRef<unknown>;


  // As colunas e sua ordem são uma preferência visual local, isolada por empresa.
  employeeDrawerOpen = false;
  drawerEmployeeId?: number;
  readonly columnOptions = [
    { key: 'sexo', label: 'Gênero' },
    { key: 'matricula', label: 'Nº Registro' },
    { key: 'cargo', label: 'Função' },
    { key: 'status', label: 'Situação' }
  ];
  selectedColumnKeys: string[] = ['sexo', 'matricula', 'cargo'];
  draftColumnKeys: string[] = [];
  buscaOpcoesColunas = '';
  buscaColunasSelecionadas = '';
  get selectedColumns() {
    return this.selectedColumnKeys.map(key => this.columnOptions.find(option => option.key === key))
      .filter((option): option is { key: string; label: string } => !!option);
  }
  get opcoesColunasFiltradas() {
    const termo = this.buscaOpcoesColunas.trim().toLocaleLowerCase('pt-BR');
    return this.columnOptions.filter(option => !termo || option.label.toLocaleLowerCase('pt-BR').includes(termo));
  }
  get colunasSelecionadasFiltradas() {
    const termo = this.buscaColunasSelecionadas.trim().toLocaleLowerCase('pt-BR');
    return this.draftColumnKeys.map(key => this.columnOptions.find(option => option.key === key))
      .filter((option): option is { key: string; label: string } => !!option && (!termo || option.label.toLocaleLowerCase('pt-BR').includes(termo)));
  }
  get visibleColumnCount() { return this.selectedColumns.length + 1; }

  private get columnsStorageKey(): string {
    return 'neritech.funcionarios.colunas.' + String(empresaIdAtual(this.storage) ?? 'sem-empresa');
  }

  private restoreColumns(): void {
    try {
      const saved: unknown = JSON.parse(localStorage.getItem(this.columnsStorageKey) || 'null');
      if (Array.isArray(saved) && saved.every(key => typeof key === 'string')) {
        const allowed = saved.filter((key: string) => this.columnOptions.some(option => option.key === key));
        this.selectedColumnKeys = Array.from(new Set(allowed));
      } else if (saved && typeof saved === 'object') {
        // Compatibilidade com preferências publicadas no primeiro lote.
        const old = saved as Record<string, unknown>;
        this.selectedColumnKeys = ['sexo', 'matricula', 'cargo', 'status']
          .filter(key => key === 'sexo' || old[key] === true);
      }
    } catch {
      this.selectedColumnKeys = ['sexo', 'matricula', 'cargo'];
    }
  }

  openColumnPanel(): void {
    this.draftColumnKeys = [...this.selectedColumnKeys];
    this.buscaOpcoesColunas = '';
    this.buscaColunasSelecionadas = '';
    this.abrirPainelAuxiliar(this.painelColunasPortal);
  }

  fecharPainelAuxiliar(): void { this.painelAuxiliar?.detach(); }

  private abrirPainelAuxiliar(template?: TemplateRef<unknown>): void {
    if (!template || this.painelAuxiliar?.hasAttached()) return;
    this.painelAuxiliar ??= this.sobreposicao.create({
      panelClass: ['nt-funcionarios-modal-painel', 'nt-funcionarios-painel-auxiliar'],
      positionStrategy: this.sobreposicao.position().global().top('0').left('0'),
      scrollStrategy: this.sobreposicao.scrollStrategies.block()
    });
    this.painelAuxiliar.attach(new TemplatePortal(template, this.localVisualizacao));
  }

  isColumnSelected(key: string): boolean { return this.draftColumnKeys.includes(key); }
  toggleColumn(key: string, selected: boolean): void {
    if (!this.columnOptions.some(option => option.key === key)) return;
    this.draftColumnKeys = selected
      ? [...this.draftColumnKeys.filter(k => k !== key), key]
      : this.draftColumnKeys.filter(k => k !== key);
  }

  moveColumn(key: string, distance: number): void {
    const idx = this.draftColumnKeys.indexOf(key);
    const target = idx + distance;
    if (idx < 0 || target < 0 || target >= this.draftColumnKeys.length) return;
    const reordered = [...this.draftColumnKeys];
    [reordered[idx], reordered[target]] = [reordered[target], reordered[idx]];
    this.draftColumnKeys = reordered;
  }

  restoreDefaultColumns(): void { this.draftColumnKeys = ['sexo', 'matricula', 'cargo']; }

  saveColumns(): void {
    try {
      localStorage.setItem(this.columnsStorageKey, JSON.stringify(this.draftColumnKeys));
      this.selectedColumnKeys = [...this.draftColumnKeys];
      this.fecharPainelAuxiliar();
      this.mensagens.add({ severity: 'success', summary: 'Colunas atualizadas' });
    } catch {
      this.mensagens.add({ severity: 'error', summary: 'Não foi possível salvar as preferências de colunas.' });
    }
  }

  abrirCadastroFuncionario(): void {
    this.abrirPainelCadastroFuncionario();
  }

  abrirDetalheFuncionario(funcionarioId: number): void {
    this.router.navigate(['/configuracoes/colaboradores/cadastro', funcionarioId]);
  }

  abrirPainelCadastroFuncionario(funcionarioId?: number): void {
    this.drawerEmployeeId = funcionarioId;
    this.employeeDrawerOpen = true;
    this.montarPainelCadastroFuncionario();
  }

  closeEmployeeDrawer(saved: boolean): void {
    const estavaEditando = this.drawerEmployeeId != null;
    this.employeeDrawerOpen = false;
    this.painelCadastroFuncionario?.detach();
    this.drawerEmployeeId = undefined;
    if (saved) {
      this.mensagens.add({ severity: 'success', summary: estavaEditando ? 'Funcionário atualizado' : 'Funcionário salvo', detail: estavaEditando ? 'Funcionário atualizado com sucesso.' : 'Funcionário salvo com sucesso.' });
      this.loadData();
    }
  }

  montarPainelCadastroFuncionario(): void {
    if (!this.employeeDrawerOpen || !this.painelCadastroFuncionarioPortal || this.painelCadastroFuncionario?.hasAttached()) return;
    this.painelCadastroFuncionario ??= this.sobreposicao.create({
      hasBackdrop: false,
      panelClass: 'nt-funcionarios-modal-painel',
      positionStrategy: this.sobreposicao.position().global().top('0').left('0'),
      scrollStrategy: this.sobreposicao.scrollStrategies.block()
    });
    this.painelCadastroFuncionario.attach(new TemplatePortal(this.painelCadastroFuncionarioPortal, this.localVisualizacao));
  }

  searchTerm = '';
  filters = { nome: '', funcao: '', registro: '', status: '' };
  draftFilters = { nome: '', funcao: '', registro: '', status: '' };
  readonly statuses = [
    { value: '', label: 'Todas as situações' },
    { value: 'ATIVO', label: 'Ativo' },
    { value: 'INATIVO', label: 'Inativo' },
    { value: 'AFASTADO', label: 'Afastado' },
    { value: 'DEMITIDO', label: 'Demitido' },
    { value: 'APOSENTADO', label: 'Aposentado' }
  ];
  get activeFilterCount(): number {
    return Object.values(this.filters).filter(value => !!value).length;
  }

  rows = 20;
  first = 0;
  totalRecords = 0;
  colaboradores: FuncionarioResponse[] = [];
  loading = false;
  loadError = '';
  sortField = 'nomeCompleto';
  sortDirection: 'asc' | 'desc' = 'asc';
  private listSubscription?: Subscription;
  private temporizadorBusca?: ReturnType<typeof setTimeout>;

  ngOnInit(): void { this.restoreColumns(); this.loadData(); }
  ngOnDestroy(): void {
    this.listSubscription?.unsubscribe();
    if (this.temporizadorBusca) clearTimeout(this.temporizadorBusca);
    this.painelCadastroFuncionario?.dispose();
    this.painelAuxiliar?.dispose();
  }

  loadData(): void {
    this.listSubscription?.unsubscribe();
    this.loading = true;
    this.loadError = '';
    const pagina = Math.floor(this.first / this.rows);
    const params: Record<string, string | number> = {
      page: pagina,
      size: this.rows,
      sort: this.sortField + ',' + this.sortDirection
    };
    if (this.searchTerm.trim()) params['nomeCompleto'] = this.searchTerm.trim();
    if (this.filters.nome) params['nome'] = this.filters.nome;
    if (this.filters.funcao) params['funcao'] = this.filters.funcao;
    if (this.filters.registro) params['registro'] = this.filters.registro;
    if (this.filters.status) params['status'] = this.filters.status;

    this.listSubscription = this.service.list(params).subscribe({
      next: data => {
        this.colaboradores = data.content ?? [];
        this.totalRecords = data.totalElements ?? 0;
        if (this.first > 0 && this.first >= this.totalRecords) {
          this.first = (this.maxPage - 1) * this.rows;
          if (this.first !== pagina * this.rows) {
            this.loadData();
            return;
          }
        }
        this.loading = false;
      },
      error: error => {
        this.loading = false;
        this.colaboradores = [];
        this.totalRecords = 0;
        this.loadError = error?.status === 403
          ? 'Você não tem permissão para consultar funcionários.'
          : 'Não foi possível carregar os funcionários.';
      }
    });
  }

  onSearch(): void {
    if (this.temporizadorBusca) clearTimeout(this.temporizadorBusca);
    this.first = 0;
    this.temporizadorBusca = setTimeout(() => this.loadData(), 250);
  }
  buscarAgora(): void {
    if (this.temporizadorBusca) clearTimeout(this.temporizadorBusca);
    this.first = 0;
    this.loadData();
  }
  openFilters(): void {
    this.draftFilters = { ...this.filters };
    this.abrirPainelAuxiliar(this.painelFiltrosPortal);
  }
  applyFilters(): void {
    this.filters = {
      nome: this.draftFilters.nome.trim(),
      funcao: this.draftFilters.funcao.trim(),
      registro: this.draftFilters.registro.trim(),
      status: this.draftFilters.status
    };
    this.fecharPainelAuxiliar();
    this.first = 0;
    this.loadData();
  }
  resetFilters(): void {
    this.filters = { nome: '', funcao: '', registro: '', status: '' };
    this.draftFilters = { ...this.filters };
    this.first = 0;
    this.loadData();
  }

  limparBuscaEFiltros(): void {
    this.searchTerm = '';
    this.resetFilters();
  }

  ordemAcessivel(campo: string): 'ascending' | 'descending' | null {
    if (campo !== this.sortField) return null;
    return this.sortDirection === 'asc' ? 'ascending' : 'descending';
  }

  changeSort(field: 'nomeCompleto' | 'sexo' | 'matricula' | 'status'): void {
    if (this.sortField === field) this.sortDirection = this.sortDirection === 'asc' ? 'desc' : 'asc';
    else { this.sortField = field; this.sortDirection = 'asc'; }
    this.first = 0;
    this.loadData();
  }

  goPrev(): void {
    if (this.first >= this.rows) { this.first -= this.rows; this.loadData(); }
  }
  goNext(): void {
    if (this.first + this.rows < this.totalRecords) { this.first += this.rows; this.loadData(); }
  }

  get currentPage() { return Math.floor(this.first / this.rows) + 1; }
  get maxPage() { return Math.max(1, Math.ceil(this.totalRecords / this.rows)); }
  get rangeStart(): number { return this.totalRecords === 0 ? 0 : this.first + 1; }
  get rangeEnd(): number { return Math.min(this.first + this.rows, this.totalRecords); }

  genderLabel(sexo: string | undefined): string {
    return ({ M: 'Masculino', F: 'Feminino', O: 'Outro' } as Record<string, string>)[sexo ?? '']
      || 'Não informado';
  }

  exportCurrentPage(): void {
    if (!this.colaboradores.length) return;
    // Exporta exclusivamente o resultado da página carregada, sem sugerir relatório completo.
    const header = ['Funcionário', 'Gênero', 'Nº Registro', 'Função', 'Situação'];
    const rows = this.colaboradores.map(row => [
      row.nomeCompleto, this.genderLabel(row.sexo), row.matricula,
      row.cargoNome || 'Não informado', row.status || 'Não informado'
    ]);
    const safeCsvField = (value: unknown) => {
      let text = String(value ?? '');
      if (/^[\s]*[=+\-@\t\r]/.test(text)) text = "'" + text;
      return '"' + text.replace(/"/g, '""') + '"';
    };
    const csv = [header, ...rows].map(values => values.map(safeCsvField).join(';')).join('\r\n');
    const href = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = href;
    a.download = 'neritech-funcionarios-pagina-' + this.currentPage + '.csv';
    a.click();
    URL.revokeObjectURL(href);
  }

  getInitials(nome: string | undefined): string {
    if (!nome) return '??';
    const parts = nome.trim().split(/\s+/);
    if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
    return (parts[0].charAt(0) + parts[parts.length - 1].charAt(0)).toUpperCase();
  }

  getBadgeClass(status: string | undefined): string {
    const base = 'inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold';
    const map: Record<string, string> = {
      ATIVO:      `${base} bg-emerald-100 text-emerald-700`,
      INATIVO:    `${base} bg-slate-100 text-slate-600`,
      AFASTADO:   `${base} bg-yellow-100 text-yellow-700`,
      DEMITIDO:   `${base} bg-red-100 text-red-700`,
      APOSENTADO: `${base} bg-blue-100 text-blue-700`,
    };
    return (status ? map[status] : undefined) ?? `${base} bg-slate-100 text-slate-600`;
  }
}
