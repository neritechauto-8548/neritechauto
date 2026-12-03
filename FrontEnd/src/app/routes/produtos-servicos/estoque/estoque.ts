import { Component, inject, OnInit, ChangeDetectionStrategy, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule, Router } from '@angular/router';
import { Subject, catchError, concatMap, debounceTime, distinctUntilChanged, from, map, of, toArray } from 'rxjs';

import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';
import { TagModule } from 'primeng/tag';
import { TooltipModule } from 'primeng/tooltip';
import { MenuItem, MessageService } from 'primeng/api';
import { DialogModule } from 'primeng/dialog';
import { ButtonModule } from 'primeng/button';

import { MatMenuModule } from '@angular/material/menu';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { ProdutoService } from '../produto.service';
import { ProdutoRequest, ProdutoResponse } from '../models/produto.models';
import { ConfirmationService } from '../../../shared/services/confirmation.service';
import { CadastroProduto } from '../cadastro-produto/cadastro-produto';

interface EstoqueItem {
  codigo: number;
  descricao: string;
  fabricante?: string;
  fotoUrl?: string;
  codigoBarras?: string;
  codigoInterno?: string;
  codOriginal?: string;
  codFab?: string;
  categoria?: string;
  ativo?: boolean;
  preco: number;
  end?: string;
  estoqueAtual: number;
  estoqueMin: number;
  estoqueMax: number;
}
@Component({
  selector: 'app-estoque',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule,
    FormsModule,
    RouterModule,
    InputTextModule,
    TextareaModule,
    TagModule,
    TooltipModule,
    MatMenuModule,
    MatButtonModule,
    MatIconModule,
    DialogModule,
    ButtonModule,
    CadastroProduto
  ],
  templateUrl: './estoque.html',
  styleUrls: ['./estoque.scss'],
})
export class Estoque implements OnInit {
  constructor(private router: Router) {}
  private readonly produtoService = inject(ProdutoService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly messageService = inject(MessageService);
  private readonly confirmacao = inject(ConfirmationService);
  private readonly searchSubject = new Subject<string>();
  tipoProduto: 'PECA' | 'INSUMO' = 'PECA';
  // Barra superior
  imprimirItems: MenuItem[] = [
    { label: 'Imprimir', icon: 'pi pi-print', command: () => this.onImprimir() },
    { label: 'Imprimir etiquetas', icon: 'pi pi-ticket', command: () => this.onImprimirEtiquetas() },
  ];

  arquivosItems: MenuItem[] = [
    { label: 'Exportar CSV', icon: 'pi pi-file-export', command: () => this.onExport('CSV') },
    { label: 'Exportar XML', icon: 'pi pi-file-export', command: () => this.onExport('XML') },
    { separator: true },
    { label: 'Importar CSV', icon: 'pi pi-file-import', command: () => this.onImport('CSV') },
    { label: 'Importar XML', icon: 'pi pi-file-import', command: () => this.openImportXmlDialog() },
  ];

  // Filtros
  ordenarPor = 'asc';
  ordenarOptions = [
    { label: 'Ascendente', value: 'asc' },
    { label: 'Descendente', value: 'desc' },
  ];

  buscaTipo = '';
  buscaOptions = [
    { label: 'Campo - Livre', value: 'BUSCA GERAL' },
    { label: 'Código de barras', value: 'CODIGO' },
    { label: 'Descrição', value: 'DESCRICAO' },
    { label: 'Código do fabricante', value: 'COD_FAB' },
    { label: 'Código da empresa', value: 'COD_EMPRESA' },
  ];

  termo = '';
  painelFiltrosAberto = false;
  modalColunasAberto = false;
  painelCadastroAberto = false;
  insumosTabelaExpandida = false;
  produtoSelecionadoId: number | null = null;
  filtroDescricao = '';
  filtroObservacoes = '';
  filtroCodigoBarras = '';
  filtroCodigoInterno = '';
  filtroCodigoFabricante = '';
  filtroCodigoEmpresa = '';
  filtroFabricante = '';
  filtroGrupo = '';
  filtroLocalizacao = '';
  filtroAtivo: boolean | null = true;
  filtroComEstoque = false;
  filtroMostrarSubstitutas = false;
  buscaColunasOpcoes = '';
  buscaColunasSelecionadas = '';
  colunasRascunho = this.criarColunasPadrao();
  private colunaEmArraste: string | null = null;
  selecionados: number[] = [];
  colunaOrdenada = 'descricao';
  direcaoOrdenacao: 'asc' | 'desc' = 'asc';
  colunasDisponiveis = [
    { chave: 'descricao', titulo: 'Descrição', selecionada: true, fixa: true },
    { chave: 'codigoBarras', titulo: 'Cód. barras', selecionada: true, fixa: false },
    { chave: 'codigoInterno', titulo: 'Cód. interno', selecionada: true, fixa: false },
    { chave: 'codFab', titulo: 'Cód. fabric.', selecionada: true, fixa: false },
    { chave: 'preco', titulo: 'Preço de venda', selecionada: false, fixa: false },
    { chave: 'estoqueAtual', titulo: 'Estoque atual', selecionada: false, fixa: false },
    { chave: 'estoqueMin', titulo: 'Estoque mínimo', selecionada: false, fixa: false },
    { chave: 'estoqueMax', titulo: 'Estoque máximo', selecionada: false, fixa: false },
    { chave: 'end', titulo: 'Localização', selecionada: false, fixa: false }
  ];

  get colunasVisiveis() { return this.colunasDisponiveis.filter(coluna => coluna.selecionada); }
  get colunasRascunhoVisiveis() { return this.colunasRascunho.filter(coluna => coluna.selecionada); }
  get colunasRascunhoFiltradas() {
    const busca = this.buscaColunasOpcoes.trim().toLocaleLowerCase('pt-BR');
    return this.colunasRascunho.filter(coluna => !busca || coluna.titulo.toLocaleLowerCase('pt-BR').includes(busca));
  }
  get colunasSelecionadasFiltradas() {
    const busca = this.buscaColunasSelecionadas.trim().toLocaleLowerCase('pt-BR');
    return this.colunasRascunhoVisiveis.filter(coluna => !busca || coluna.titulo.toLocaleLowerCase('pt-BR').includes(busca));
  }
  get todasSelecionadasNaPagina() {
    return this.items.length > 0 && this.items.every(item => this.selecionados.includes(item.codigo));
  }

  // Tabela e paginação (mock)
  items: EstoqueItem[] = [];

  rows = 10;
  first = 0;
  totalRecords = 0;
  loading = false;
  loadError = false;

  get currentPage() {
    return Math.floor(this.first / this.rows) + 1;
  }

  get rangeStart() {
    return this.totalRecords === 0 ? 0 : this.first + 1;
  }

  get rangeEnd() {
    return Math.min(this.first + this.rows, this.totalRecords);
  }

  // Current item for the actions menu
  currentItem: EstoqueItem | null = null;

  setItem(item: EstoqueItem) {
    this.currentItem = item;
  }

  // History Popup State
  displayHistoryDialog = false;
  historyItems: any[] = [];
  historyItemsLimit = 5;
  historyLoading = false;

  // Label Printing State
  displayLabelDialog = false;
  labelSlots: boolean[] = [];
  labelPreviewProduct: EstoqueItem | null = null;
  labelPrinting = false;

  abrirEtiquetasDialog(row: EstoqueItem | null) {
    if (!row) return;
    this.labelPreviewProduct = row;
    this.labelSlots = Array(30).fill(true);
    this.displayLabelDialog = true;
    this.cdr.markForCheck();
  }

  toggleSlot(index: number) {
    this.labelSlots[index] = !this.labelSlots[index];
    this.cdr.markForCheck();
  }

  imprimirEtiquetasCustom() {
    if (!this.labelPreviewProduct) return;
    this.labelPrinting = true;
    this.cdr.markForCheck();

    const activePositions: number[] = [];
    this.labelSlots.forEach((active, idx) => {
      if (active) activePositions.push(idx + 1);
    });

    this.produtoService.printEtiquetasCustom(this.labelPreviewProduct.codigo, activePositions).subscribe({
      next: (blob) => {
        const fileUrl = window.URL.createObjectURL(blob);
        window.open(fileUrl, '_blank', 'noopener');
        this.labelPrinting = false;
        this.displayLabelDialog = false;
        this.cdr.markForCheck();
      },
      error: (e) => {
        console.error('Erro ao gerar etiquetas customizadas', e);
        this.labelPrinting = false;
        this.cdr.markForCheck();
      }
    });
  }

  abrirHistorico(row: EstoqueItem | null) {
    if (!row) return;
    this.historyLoading = true;
    this.historyItems = [];
    this.historyItemsLimit = 5;
    this.displayHistoryDialog = true;
    this.cdr.markForCheck();

    this.produtoService.getHistorico(row.codigo).subscribe({
      next: (res) => {
        this.historyItems = res || [];
        this.historyLoading = false;
        this.cdr.markForCheck();
      },
      error: () => {
        this.historyItems = [];
        this.historyLoading = false;
        this.cdr.markForCheck();
      }
    });
  }

  mostrarMaisHistorico() {
    this.historyItemsLimit += 5;
    this.cdr.markForCheck();
  }

  // Import Popup State
  displayImportXmlDialog = false;
  selectedFileName = 'Nenhum arquivo escolhido';
  selectedFile: File | null = null;

  openImportXmlDialog() {
    this.selectedFile = null;
    this.selectedFileName = 'Nenhum arquivo escolhido';
    this.displayImportXmlDialog = true;
  }

  onFileSelectedXml(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files && input.files[0];
    if (file) {
      this.selectedFile = file;
      this.selectedFileName = file.name;
    } else {
      this.selectedFile = null;
      this.selectedFileName = 'Nenhum arquivo escolhido';
    }
  }

  abrirSeletorArquivoXml() {
    document.getElementById('importXmlFileInput')?.click();
  }

  submitXmlImport() {
    if (!this.selectedFile) return;
    this.importFromXML(this.selectedFile);
    this.displayImportXmlDialog = false;
  }

  ngOnInit() {
    this.tipoProduto = this.router.url.includes('/insumos') ? 'INSUMO' : 'PECA';
    if (this.tipoProduto === 'INSUMO') this.filtroAtivo = null;
    this.carregarPreferenciaColunas();
    // Debounce de 300ms para não disparar uma chamada por tecla digitada
    this.searchSubject.pipe(
      debounceTime(300),
      distinctUntilChanged()
    ).subscribe(() => {
      this.first = 0;
      this.buscar();
    });
    this.buscar();
  }

  onTermoChange() {
    this.searchSubject.next(this.termo);
  }

  alternarExpansaoInsumos() {
    this.insumosTabelaExpandida = !this.insumosTabelaExpandida;
  }

  buscar() {
    this.loading = true;
    this.loadError = false;
    const page = Math.floor(this.first / this.rows);
    const params: Record<string, any> = { page, size: this.rows, sort: this.getSortParam(), tipoProduto: this.tipoProduto };
    const busca = this.termo.trim();
    if (busca && (!this.buscaTipo || this.buscaTipo === 'BUSCA GERAL')) params['search'] = busca;
    const filtrosTexto: Record<string, string> = {
      descricao: this.filtroDescricao || (this.buscaTipo === 'DESCRICAO' ? busca : ''),
      observacoes: this.filtroObservacoes,
      codigoBarras: this.filtroCodigoBarras,
      codigoInterno: this.filtroCodigoInterno || (this.buscaTipo === 'CODIGO' ? busca : ''),
      codigoFabricante: this.filtroCodigoFabricante || (this.buscaTipo === 'COD_FAB' ? busca : ''),
      codigoEmpresa: this.filtroCodigoEmpresa || (this.buscaTipo === 'COD_EMPRESA' ? busca : ''),
      fabricante: this.filtroFabricante,
      grupo: this.filtroGrupo,
      localizacao: this.filtroLocalizacao,
    };
    if (this.buscaTipo === 'CODIGO') filtrosTexto.codigoBarras = this.filtroCodigoBarras || busca;
    Object.entries(filtrosTexto).forEach(([chave, valor]) => {
      const filtro = valor.trim();
      if (filtro) params[chave] = filtro;
    });
    if (this.filtroAtivo !== null) params['ativo'] = this.filtroAtivo;
    if (this.filtroComEstoque) params['comEstoque'] = true;
    if (this.tipoProduto === 'PECA' && this.filtroMostrarSubstitutas) params['somenteSubstitutas'] = true;
    this.produtoService.list(params).subscribe({
      next: (res) => {
        this.items = (res?.content || []).map(p => this.mapProdutoToItem(p));
        this.totalRecords = res?.totalElements || this.items.length;
        this.loading = false;
        this.cdr.markForCheck();
      },
      error: () => {
        this.items = [];
        this.totalRecords = 0;
        this.loading = false;
        this.loadError = true;
        this.cdr.markForCheck();
      },
    });
  }

  private getSortParam(): string {
    const propriedades: Record<string, string> = {
      descricao: 'nome',
      codigoBarras: 'codigoBarras',
      codigoInterno: 'codigoInterno',
      codFab: 'codigoFabricante',
      preco: 'precoVenda',
      estoqueAtual: 'quantidadeEstoque',
      estoqueMin: 'estoqueMinimo',
      estoqueMax: 'estoqueMaximo',
      end: 'enderecoEstoque'
    };
    return `${propriedades[this.colunaOrdenada] || 'nome'},${this.direcaoOrdenacao}`;
  }

  ordenarColuna(chave: string) {
    if (this.colunaOrdenada === chave) {
      this.direcaoOrdenacao = this.direcaoOrdenacao === 'asc' ? 'desc' : 'asc';
    } else {
      this.colunaOrdenada = chave;
      this.direcaoOrdenacao = 'asc';
    }
    this.first = 0;
    this.buscar();
  }

  private criarColunasPadrao() {
    return [
      { chave: 'descricao', titulo: 'Descrição', selecionada: true, fixa: true },
      { chave: 'codigoBarras', titulo: 'Cód. barras', selecionada: true, fixa: false },
      { chave: 'codigoInterno', titulo: 'Cód. interno', selecionada: true, fixa: false },
      { chave: 'codFab', titulo: 'Cód. fabric.', selecionada: true, fixa: false },
      { chave: 'preco', titulo: 'Preço de venda', selecionada: false, fixa: false },
      { chave: 'estoqueAtual', titulo: 'Estoque atual', selecionada: false, fixa: false },
      { chave: 'estoqueMin', titulo: 'Estoque mínimo', selecionada: false, fixa: false },
      { chave: 'estoqueMax', titulo: 'Estoque máximo', selecionada: false, fixa: false },
      { chave: 'end', titulo: 'Localização', selecionada: false, fixa: false }
    ];
  }

  abrirModalColunas() {
    this.colunasRascunho = this.colunasDisponiveis.map(coluna => ({ ...coluna }));
    this.buscaColunasOpcoes = '';
    this.buscaColunasSelecionadas = '';
    this.modalColunasAberto = true;
  }

  cancelarModalColunas() {
    this.modalColunasAberto = false;
  }

  salvarColunas() {
    this.colunasDisponiveis = this.colunasRascunho.map(coluna => ({ ...coluna }));
    try {
      localStorage.setItem('colunas-produtos-estoque', JSON.stringify(this.colunasDisponiveis.map(coluna => ({ chave: coluna.chave, selecionada: coluna.selecionada }))));
    } catch {
      // A preferência continua aplicada durante esta sessão quando o armazenamento local está indisponível.
    }
    this.modalColunasAberto = false;
    this.cdr.markForCheck();
  }

  restaurarColunasPadrao() {
    this.colunasRascunho = this.criarColunasPadrao();
    this.buscaColunasOpcoes = '';
    this.buscaColunasSelecionadas = '';
  }

  private carregarPreferenciaColunas() {
    try {
      const preferencias = JSON.parse(localStorage.getItem('colunas-produtos-estoque') || '[]') as Array<{ chave: string; selecionada: boolean }>;
      if (!Array.isArray(preferencias) || preferencias.length === 0) return;
      const ordem = new Map(preferencias.map((preferencia, indice) => [preferencia.chave, indice]));
      this.colunasDisponiveis = this.colunasDisponiveis
        .map(coluna => ({ ...coluna, selecionada: coluna.fixa || (preferencias.find(item => item.chave === coluna.chave)?.selecionada ?? coluna.selecionada) }))
        .sort((a, b) => (ordem.get(a.chave) ?? Number.MAX_SAFE_INTEGER) - (ordem.get(b.chave) ?? Number.MAX_SAFE_INTEGER));
    } catch {
      // Preferências inválidas são ignoradas e a tabela mantém a configuração padrão.
    }
  }

  alternarColuna(chave: string) {
    const coluna = this.colunasRascunho.find(item => item.chave === chave);
    if (coluna && !coluna.fixa) coluna.selecionada = !coluna.selecionada;
  }

  iniciarArrasteColuna(evento: DragEvent, chave: string) {
    this.colunaEmArraste = chave;
    evento.dataTransfer?.setData('text/plain', chave);
    if (evento.dataTransfer) evento.dataTransfer.effectAllowed = 'move';
  }

  soltarColuna(evento: DragEvent, destino: string) {
    evento.preventDefault();
    const origem = this.colunaEmArraste || evento.dataTransfer?.getData('text/plain');
    this.colunaEmArraste = null;
    if (!origem || origem === destino) return;
    const indiceOrigem = this.colunasRascunho.findIndex(coluna => coluna.chave === origem);
    const indiceDestino = this.colunasRascunho.findIndex(coluna => coluna.chave === destino);
    if (indiceOrigem < 0 || indiceDestino < 0) return;
    const colunas = [...this.colunasRascunho];
    const [movida] = colunas.splice(indiceOrigem, 1);
    colunas.splice(indiceDestino, 0, movida);
    this.colunasRascunho = colunas;
  }

  alternarSelecaoItem(codigo: number, selecionado: boolean) {
    this.selecionados = selecionado
      ? Array.from(new Set([...this.selecionados, codigo]))
      : this.selecionados.filter(item => item !== codigo);
  }

  selecionarTodosDaPagina(selecionado: boolean) {
    const codigosPagina = this.items.map(item => item.codigo);
    this.selecionados = selecionado
      ? Array.from(new Set([...this.selecionados, ...codigosPagina]))
      : this.selecionados.filter(codigo => !codigosPagina.includes(codigo));
  }

  private mapProdutoToItem(p: ProdutoResponse): EstoqueItem {
    return {
      codigo: p.id,
      descricao: p.nome,
      fabricante: p.marca || '',
      fotoUrl: p.fotoPrincipalUrl ? this.produtoService.getFotoUrl(p.id) : undefined,
      codigoBarras: p.codigoBarras || '',
      codigoInterno: p.codigoInterno || '',
      codOriginal: p.codigoBarras || '',
      codFab: p.codigoFabricante || '',
      categoria: p.categoriaNome || '',
      ativo: p.ativo,
      preco: p.precoVenda || 0,
      end: p.enderecoEstoque || '',
      estoqueAtual: p.quantidadeEstoque || 0,
      estoqueMin: p.estoqueMinimo || 0,
      estoqueMax: p.estoqueMaximo || 0,
    };
  }

  cadastrarNovoProduto() {
    this.produtoSelecionadoId = null;
    this.painelCadastroAberto = true;
  }
  onImprimir() {
    this.produtoService.printEstoque().subscribe({
      next: (blob) => {
        const fileUrl = window.URL.createObjectURL(blob);
        window.open(fileUrl, '_blank', 'noopener');
      },
      error: (e) => console.error('Erro ao gerar relatório', e)
    });
  }

  onImprimirEtiquetas() {
    this.produtoService.printEtiquetas().subscribe({
      next: (blob) => {
        const fileUrl = window.URL.createObjectURL(blob);
        window.open(fileUrl, '_blank', 'noopener');
      },
      error: (e) => console.error('Erro ao gerar etiquetas', e)
    });
  }

  editarItem(codigo: number) {
    this.produtoSelecionadoId = codigo;
    this.painelCadastroAberto = true;
  }

  abrirDetalheItem(codigo: number) {
    this.router.navigate(['/produtos-servicos/produto', codigo]);
  }

  fecharCadastro() {
    this.painelCadastroAberto = false;
    this.produtoSelecionadoId = null;
  }

  aoSalvarProduto() {
    this.fecharCadastro();
    this.messageService.add({ severity: 'success', summary: 'Produto salvo', detail: 'Produto salvo com sucesso.' });
    this.buscar();
  }

  confirmarExclusao(item: EstoqueItem) {
    this.confirmacao.confirm({
      title: 'Excluir peça',
      message: `Deseja excluir a peça “${item.descricao}”?`,
      confirmText: 'Sim, excluir',
      cancelText: 'Cancelar',
      type: 'danger',
      icon: 'delete'
    }).subscribe(confirmado => {
      if (!confirmado) return;
      this.produtoService.delete(item.codigo).subscribe({
        next: () => {
          this.messageService.add({ severity: 'success', summary: 'Peça excluída', detail: 'A peça foi excluída com sucesso.' });
          this.buscar();
        },
        error: (erro) => this.messageService.add({ severity: 'error', summary: 'Não foi possível excluir', detail: erro?.error?.message || 'A peça pode estar vinculada a outros registros.' })
      });
    });
  }

  aplicarFiltros() {
    this.painelFiltrosAberto = false;
    this.direcaoOrdenacao = this.ordenarPor === 'desc' ? 'desc' : 'asc';
    this.first = 0;
    this.buscar();
  }

  limparFiltros() {
    this.filtroDescricao = '';
    this.filtroObservacoes = '';
    this.filtroCodigoBarras = '';
    this.filtroCodigoInterno = '';
    this.filtroCodigoFabricante = '';
    this.filtroCodigoEmpresa = '';
    this.filtroFabricante = '';
    this.filtroGrupo = '';
    this.filtroLocalizacao = '';
    this.filtroAtivo = this.tipoProduto === 'INSUMO' ? null : true;
    this.filtroComEstoque = false;
    this.filtroMostrarSubstitutas = false;
    this.termo = '';
    this.aplicarFiltros();
  }

  duplicarItem(row: EstoqueItem) {
    if (!row) return;
    this.loading = true;
    this.cdr.markForCheck();
    this.produtoService.duplicate(row.codigo).subscribe({
      next: () => {
        this.messageService.add({ severity: 'success', summary: 'Sucesso', detail: 'Produto duplicado com sucesso!' });
        this.buscar();
      },
      error: (err) => {
        this.loading = false;
        const msg = err.error?.message || 'Falha ao duplicar produto.';
        this.messageService.add({ severity: 'error', summary: 'Erro', detail: msg });
        this.cdr.markForCheck();
      }
    });
  }

  onExport(tipo: 'CSV' | 'XML') {
    if (tipo === 'CSV') {
      this.exportToCSV();
    } else {
      this.exportToXML();
    }
  }

  onImport(tipo: 'CSV' | 'XML') {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = tipo === 'CSV' ? '.csv' : '.xml';
    input.onchange = (event: any) => {
      const file = event.target.files[0];
      if (file) {
        if (tipo === 'CSV') {
          this.importFromCSV(file);
        } else {
          this.importFromXML(file);
        }
      }
    };
    input.click();
  }

  private exportToCSV() {
    const headers = ['Codigo', 'Descricao', 'Cod Original', 'Cod Fab', 'Preco', 'End', 'Estoque Atual', 'Estoque Min', 'Estoque Max'];
    const csvContent = [
      headers.join(','),
      ...this.items.map(item => [
        item.codigo,
        `"${item.descricao.replace(/"/g, '""')}"`,
        `"${item.codOriginal || ''}"`,
        `"${item.codFab || ''}"`,
        item.preco,
        `"${item.end || ''}"`,
        item.estoqueAtual,
        item.estoqueMin,
        item.estoqueMax
      ].join(','))
    ].join('\n');

    this.downloadFile(csvContent, 'estoque.csv', 'text/csv');
  }

  private exportToXML() {
    const xmlContent = `<?xml version="1.0" encoding="UTF-8"?>
<estoque>
${this.items.map(item => `  <item>
    <codigo>${item.codigo}</codigo>
    <descricao><![CDATA[${item.descricao}]]></descricao>
    <codOriginal><![CDATA[${item.codOriginal || ''}]]></codOriginal>
    <codFab><![CDATA[${item.codFab || ''}]]></codFab>
    <preco>${item.preco}</preco>
    <end><![CDATA[${item.end || ''}]]></end>
    <estoqueAtual>${item.estoqueAtual}</estoqueAtual>
    <estoqueMin>${item.estoqueMin}</estoqueMin>
    <estoqueMax>${item.estoqueMax}</estoqueMax>
  </item>`).join('\n')}
</estoque>`;

    this.downloadFile(xmlContent, 'estoque.xml', 'application/xml');
  }

  private importFromCSV(file: File) {
    const reader = new FileReader();
    reader.onerror = () => this.messageService.add({ severity: 'error', summary: 'Falha na importação', detail: 'Não foi possível ler o arquivo CSV.' });
    reader.onload = (e) => {
      const csv = `${e.target?.result ?? ''}`.replace(/^\uFEFF/, '');
      const lines = csv.split(/\r?\n/).filter(line => line.trim());
      const cabecalhoEsperado = ['codigo', 'descricao', 'cod original', 'cod fab', 'preco', 'end', 'estoque atual', 'estoque min', 'estoque max'];
      const cabecalho = lines.length ? this.parseCSVLine(lines[0]).map(valor =>
        valor.trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR')) : [];
      if (cabecalho.length !== cabecalhoEsperado.length || cabecalho.some((valor, indice) => valor !== cabecalhoEsperado[indice])) {
        this.messageService.add({ severity: 'error', summary: 'Formato CSV inválido', detail: 'Use o cabeçalho e as colunas do CSV exportado pela tela de peças.' });
        return;
      }

      const lote = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const produtos: Array<Omit<ProdutoRequest, 'empresaId'>> = [];
      let linhasInvalidas = 0;
      for (let i = 1; i < lines.length; i++) {
        const values = this.parseCSVLine(lines[i]).map(valor => valor.trim());
        const precoVenda = this.parseNumeroCSV(values[4] ?? '');
        const quantidadeEstoque = values[6]?.trim() ? this.parseNumeroCSV(values[6]) : 0;
        const estoqueMinimo = values[7]?.trim() ? this.parseNumeroCSV(values[7]) : 0;
        const estoqueMaximo = values[8]?.trim() ? this.parseNumeroCSV(values[8]) : 0;
        const codigoBarras = values[2] || undefined;
        const codigoFabricante = values[3] || undefined;
        const enderecoEstoque = values[5] || undefined;
        if (values.length < 9 || !values[1] || values[1].length > 255 || precoVenda === null
          || quantidadeEstoque === null || estoqueMinimo === null || estoqueMaximo === null
          || (codigoBarras?.length ?? 0) > 50 || (codigoFabricante?.length ?? 0) > 50
          || (enderecoEstoque?.length ?? 0) > 100 || estoqueMinimo > estoqueMaximo && estoqueMaximo > 0) {
          linhasInvalidas++;
          continue;
        }
        produtos.push({
          codigoInterno: `IMP-${lote}-${i}`,
          codigoBarras,
          codigoFabricante,
          nome: values[1],
          marca: '',
          tipoProduto: 'PECA',
          precoCusto: 0,
          precoVenda,
          quantidadeEstoque,
          estoqueMinimo,
          estoqueMaximo,
          enderecoEstoque,
          ativo: true,
        });
      }
      if (!produtos.length) {
        this.messageService.add({ severity: 'error', summary: 'Nenhuma peça importada', detail: `${linhasInvalidas} linhas inválidas ou sem dados.` });
        return;
      }

      this.loading = true;
      from(produtos).pipe(
        concatMap(produto => this.produtoService.create(produto).pipe(map(() => true), catchError(() => of(false)))),
        toArray(),
      ).subscribe({
        next: resultados => {
          const importados = resultados.filter(Boolean).length;
          const recusados = resultados.length - importados;
          this.first = 0;
          this.buscar();
          const parciais = linhasInvalidas + recusados;
          this.messageService.add({
            severity: parciais ? 'warn' : 'success',
            summary: parciais ? 'Importação parcial' : 'Importação concluída',
            detail: `${importados} peças importadas; ${parciais} linhas inválidas ou recusadas.`,
          });
          this.cdr.markForCheck();
        },
        error: () => {
          this.loading = false;
          this.messageService.add({ severity: 'error', summary: 'Falha na importação', detail: 'Não foi possível importar as peças do arquivo.' });
          this.cdr.markForCheck();
        },
      });
    };
    reader.readAsText(file, 'utf-8');
  }

  private parseNumeroCSV(valor: string): number | null {
    const texto = valor.trim();
    if (!texto) return null;
    const normalizado = texto.includes(',') ? texto.replace(/\./g, '').replace(',', '.') : texto;
    const numero = Number(normalizado);
    return Number.isFinite(numero) && numero >= 0 ? numero : null;
  }

  private importFromXML(file: File) {
    const reader = new FileReader();
    reader.onload = (e) => {
      const xml = e.target?.result as string;
      const parser = new DOMParser();
      const xmlDoc = parser.parseFromString(xml, 'application/xml');

      const itemNodes = xmlDoc.getElementsByTagName('item');
      const newItems: EstoqueItem[] = [];

      for (let i = 0; i < itemNodes.length; i++) {
        const item = itemNodes[i];
        newItems.push({
          codigo: parseInt(item.getElementsByTagName('codigo')[0]?.textContent || '0'),
          descricao: item.getElementsByTagName('descricao')[0]?.textContent || '',
          codOriginal: item.getElementsByTagName('codOriginal')[0]?.textContent || '',
          codFab: item.getElementsByTagName('codFab')[0]?.textContent || '',
          preco: parseFloat(item.getElementsByTagName('preco')[0]?.textContent || '0'),
          end: item.getElementsByTagName('end')[0]?.textContent || '',
          estoqueAtual: parseInt(item.getElementsByTagName('estoqueAtual')[0]?.textContent || '0'),
          estoqueMin: parseInt(item.getElementsByTagName('estoqueMin')[0]?.textContent || '0'),
          estoqueMax: parseInt(item.getElementsByTagName('estoqueMax')[0]?.textContent || '0')
        });
      }

      if (newItems.length > 0) {
        this.items = [...this.items, ...newItems];
        alert(`${newItems.length} itens importados com sucesso!`);
      }
    };
    reader.readAsText(file);
  }

  private parseCSVLine(line: string): string[] {
    const result = [];
    let current = '';
    let inQuotes = false;

    for (let i = 0; i < line.length; i++) {
      const char = line[i];

      if (char === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (char === ',' && !inQuotes) {
        result.push(current);
        current = '';
      } else {
        current += char;
      }
    }

    result.push(current);
    return result;
  }

  private downloadFile(content: string, filename: string, mimeType: string) {
    const blob = new Blob([content], { type: mimeType });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(url);
  }

  onPage(e: any) {
    this.first = e.first;
    this.rows = e.rows;
    this.buscar();
  }

  onSearch() {
    this.first = 0;
    this.buscar();
  }

  goPrev() {
    this.first = Math.max(0, this.first - this.rows);
    this.buscar();
  }

  goNext() {
    if (this.first + this.rows < this.totalRecords) {
      this.first = this.first + this.rows;
      this.buscar();
    }
  }

  getPage(state: any): number {
    const first = state?.first ?? this.first;
    const rows = state?.rows ?? this.rows;
    return Math.floor((first || 0) / (rows || 10)) + 1;
  }

  getTotalPages(state: any): number {
    const total = state?.totalRecords ?? this.items.length;
    const rows = state?.rows ?? this.rows;
    return Math.max(1, Math.ceil((total || 0) / (rows || 10)));
  }
}
