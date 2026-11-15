import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit, TemplateRef, ViewChild, ViewContainerRef, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import { Overlay, OverlayModule, OverlayRef } from '@angular/cdk/overlay';
import { TemplatePortal } from '@angular/cdk/portal';
import { CdkTrapFocus } from '@angular/cdk/a11y';
import { ButtonModule } from 'primeng/button';
import { CheckboxModule } from 'primeng/checkbox';
import { DatePickerModule } from 'primeng/datepicker';
import { DialogModule } from 'primeng/dialog';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { ToastModule } from 'primeng/toast';
import { TextareaModule } from 'primeng/textarea';
import { MessageService } from 'primeng/api';
import { FinanceiroService } from '../financeiro.service';

interface MovimentoBancario {
  id: number;
  empresaId: number;
  tipoMovimentacao: 'ENTRADA' | 'SAIDA' | 'TRANSFERENCIA';
  descricao: string;
  documentoNumero?: string;
  dataMovimento: string;
  contaBancariaId?: number;
  contaBancariaNome?: string;
  contaDestinoId?: number;
  contaDestinoNome?: string;
  planoContasId?: number;
  planoContasNome?: string;
  tipoDocumentoId?: number;
  tipoDocumentoNome?: string;
  valor: number;
  tarifa?: number;
  conciliado?: boolean;
  dataConciliacao?: string;
  pagamentoId?: number;
  recebimentoId?: number;
  funcionarioId?: number;
  clienteId?: number;
  fornecedorId?: number;
  estornado?: boolean;
  estornoDeId?: number;
  transferenciaId?: number;
  observacoes?: string;
  createdAt?: string;
}

@Component({
  standalone: true,
  selector: 'app-movimentacao-bancaria',
  templateUrl: './movimentacao-bancaria.html',
  imports: [CommonModule, FormsModule, RouterLink, OverlayModule, CdkTrapFocus, ButtonModule, CheckboxModule, DatePickerModule, DialogModule, InputNumberModule, InputTextModule, SelectModule, TextareaModule, ToastModule],
  providers: [MessageService],
})
export class MovimentacaoBancariaComponent implements OnInit, OnDestroy {
  private readonly financeiro = inject(FinanceiroService);
  private readonly overlay = inject(Overlay);
  private readonly viewContainer = inject(ViewContainerRef);
  private readonly sanitizer = inject(DomSanitizer);
  private readonly messages = inject(MessageService);
  private formOverlay?: OverlayRef;
  private previousFocus?: HTMLElement;
  private blankPdfBlob?: Blob;
  private blankPdfObjectUrl?: string;
  blankPdfSafeUrl?: SafeResourceUrl;
  @ViewChild('drawer') private drawer?: TemplateRef<unknown>;

  loading = false;
  saving = false;
  rows: MovimentoBancario[] = [];
  page = 0;
  pageSize = 25;
  total = 0;
  term = '';
  companyName = '';
  companyDocument = '';
  accountOptions: Array<{ label: string; value: number }> = [];
  get accountFilterOptions(): Array<{ label: string; value: number | null }> { return [{ label: 'Todas as contas', value: null }, ...this.accountOptions]; }
  chartOptions: Array<{ label: string; value: number }> = [];
  documentOptions: Array<{ label: string; value: number }> = [];
  employeeOptions: Array<{ label: string; value: number }> = [];
  natureOptions = [{ label: 'Todas', value: '' }, { label: 'Receita', value: 'ENTRADA' }, { label: 'Despesa', value: 'SAIDA' }, { label: 'Transferência', value: 'TRANSFERENCIA' }];
  natureFilter = '';
  accountFilter: number | null = null;
  dateStart: Date | null = null;
  dateEnd: Date | null = null;
  filterOpen = false;

  drawerMode: 'form' | 'detail' = 'form';
  selected?: MovimentoBancario;
  editing = false;
  form = this.emptyForm();
  showTransfer = false;
  estornoOpen = false;
  estornoPlanoId: number | null = null;
  estornoData = new Date();
  reciboDuasViasOpen = false;
  reciboFuncionarioId: number | null = null;
  reciboCpfFuncionario = false;
  reciboUsarEmpresa = false;
  reciboEmBrancoOpen = false;
  blankPreviewLoading = false;
  blank = this.emptyBlank();

  private emptyForm() {
    return { descricao: '', documentoNumero: '', natureza: 'ENTRADA' as 'ENTRADA' | 'SAIDA' | 'TRANSFERENCIA', planoContasId: null as number | null, contaBancariaId: null as number | null, tipoDocumentoId: null as number | null, dataMovimento: new Date(), dataConciliacao: null as Date | null, valor: 0, tarifa: 0, transferencia: false, contaDestinoId: null as number | null, observacoes: '' };
  }

  emptyBlank() {
    return { pagador: '', documentoPagador: '', recebedor: '', documentoRecebedor: '', numeroRecibo: '', dataPagamento: new Date(), valorBruto: null as number | null, ajusteLabel: 'Desconto/Acréscimo', ajusteValor: null as number | null, totalRecebido: null as number | null, referente: '', identificadoPor: '', planoContas: '', natureza: '', tipoDocumento: '', conta: '', assinatura: '' };
  }

  ngOnInit(): void {
    this.carregarAuxiliares();
    this.carregar();
  }

  ngOnDestroy(): void {
    this.formOverlay?.dispose();
    if (this.blankPdfObjectUrl) URL.revokeObjectURL(this.blankPdfObjectUrl);
  }

  private array(response: any): any[] { return response?.content ?? response?.items ?? response ?? []; }

  private carregarAuxiliares(): void {
    this.financeiro.empresaAtivaFinanceira().subscribe({ next: x => { this.companyName = x?.nome ?? ''; this.companyDocument = x?.documento ?? ''; } });
    this.financeiro.listContasBancarias().subscribe({ next: x => this.accountOptions = this.array(x).map((a: any) => ({ label: `${a.bancoNome ?? a.nome ?? 'Conta'}${a.conta ? ` · ${a.conta}` : ''}`, value: Number(a.id) })) });
    this.financeiro.listPlanosConta().subscribe({ next: x => this.chartOptions = this.array(x).map((a: any) => ({ label: `${a.codigo ?? ''} ${a.nome ?? a.descricao ?? ''}`.trim(), value: Number(a.id) })) });
    this.financeiro.listTiposDocumento().subscribe({ next: x => this.documentOptions = this.array(x).map((a: any) => ({ label: a.descricao ?? a.nome ?? '', value: Number(a.id) })) });
    this.financeiro.listFuncionariosFinanceiro().subscribe({ next: x => this.employeeOptions = this.array(x).map((a: any) => ({ label: a.nomeCompleto ?? a.nome ?? '', value: Number(a.id) })) });
  }

  carregar(): void {
    this.loading = true;
    const params: any = { page: this.page, size: this.pageSize, sort: 'dataMovimentacao,desc', includeClosed: true };
    if (this.term.trim()) params.termo = this.term.trim();
    if (this.natureFilter) params.tipoMovimentacao = this.natureFilter;
    if (this.accountFilter != null) params.contaBancariaId = this.accountFilter;
    if (this.dateStart) params.dataInicio = this.iso(this.dateStart);
    if (this.dateEnd) params.dataFim = this.iso(this.dateEnd);
    this.financeiro.listFluxoCaixa(params).subscribe({
      next: result => { this.rows = this.array(result); this.total = Number(result?.totalElements ?? this.rows.length); this.loading = false; },
      error: err => { this.loading = false; this.rows = []; this.messages.add({ severity: 'error', summary: 'Erro', detail: err?.error?.message || 'Não foi possível carregar os lançamentos bancários.' }); },
    });
  }

  pesquisar(): void { this.page = 0; this.carregar(); }
  limparFiltros(): void { this.natureFilter = ''; this.accountFilter = null; this.dateStart = null; this.dateEnd = null; this.pesquisar(); }
  proximaPagina(): void { if ((this.page + 1) * this.pageSize < this.total) { this.page++; this.carregar(); } }
  paginaAnterior(): void { if (this.page > 0) { this.page--; this.carregar(); } }

  novo(): void {
    this.editing = false; this.selected = undefined; this.showTransfer = false;
    this.form = this.emptyForm(); this.abrirDrawer('form');
  }

  private abrirDrawer(mode: 'form' | 'detail'): void {
    this.formOverlay?.dispose();
    this.previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : undefined;
    this.drawerMode = mode;
    if (!this.drawer) return;
    this.formOverlay = this.overlay.create({ hasBackdrop: true, panelClass: 'nt-movimentacao-bancaria-panel', width: 'min(1120px, 93vw)', height: '100dvh', scrollStrategy: this.overlay.scrollStrategies.block(), positionStrategy: this.overlay.position().global().right('0').top('0') });
    this.formOverlay.backdropClick().subscribe(() => this.fecharDrawer());
    this.formOverlay.keydownEvents().subscribe(event => { if (event.key === 'Escape') this.fecharDrawer(); });
    this.formOverlay.attach(new TemplatePortal(this.drawer, this.viewContainer));
  }

  fecharDrawer(): void { this.formOverlay?.dispose(); this.formOverlay = undefined; this.previousFocus?.focus(); }

  async abrirDetalhes(row: MovimentoBancario): Promise<void> {
    this.financeiro.buscarFluxoCaixa(row.id).subscribe({ next: result => { this.selected = result; this.abrirDrawer('detail'); }, error: () => this.messages.add({ severity: 'error', summary: 'Erro', detail: 'Não foi possível carregar o lançamento.' }) });
  }

  iniciarEdicao(): void {
    if (!this.selected) return;
    const d = this.selected;
    this.form = { descricao: d.descricao ?? '', documentoNumero: d.documentoNumero ?? '', natureza: d.tipoMovimentacao ?? 'ENTRADA', planoContasId: d.planoContasId ?? null, contaBancariaId: d.contaBancariaId ?? null, tipoDocumentoId: d.tipoDocumentoId ?? null, dataMovimento: this.toDate(d.dataMovimento), dataConciliacao: d.dataConciliacao ? this.toDate(d.dataConciliacao) : null, valor: Number(d.valor ?? 0), tarifa: Number(d.tarifa ?? 0), transferencia: d.tipoMovimentacao === 'TRANSFERENCIA' || d.transferenciaId != null, contaDestinoId: d.contaDestinoId ?? null, observacoes: d.observacoes ?? '' };
    this.editing = true; this.abrirDrawer('form');
  }

  salvar(): void {
    if (!this.form.descricao.trim() || !this.form.planoContasId || !this.form.tipoDocumentoId || !this.form.contaBancariaId || this.form.valor <= 0) {
      this.messages.add({ severity: 'warn', summary: 'Campos obrigatórios', detail: 'Informe descrição, plano de contas, conta bancária, tipo de documento e valor.' }); return;
    }
    if (this.form.transferencia && (!this.form.contaDestinoId || this.form.contaDestinoId === this.form.contaBancariaId)) {
      this.messages.add({ severity: 'warn', summary: 'Transferência', detail: 'Selecione contas de origem e destino diferentes.' }); return;
    }
    this.saving = true;
    const request = { dataMovimento: this.iso(this.form.dataMovimento), dataConciliacao: this.form.dataConciliacao ? this.iso(this.form.dataConciliacao) : undefined, descricao: this.form.descricao.trim(), tipoMovimentacao: this.form.transferencia ? 'SAIDA' as const : this.form.natureza, valor: this.form.valor, contaBancariaId: this.form.contaBancariaId!, contaDestinoId: this.form.transferencia ? this.form.contaDestinoId! : undefined, planoContasId: this.form.planoContasId!, tipoDocumentoId: this.form.tipoDocumentoId!, documentoTipo: 'FINANCEIRO', documentoNumero: this.form.documentoNumero.trim() || undefined, tarifa: this.form.tarifa || 0, observacoes: this.form.observacoes.trim() || undefined };
    const op = this.editing && this.selected ? this.financeiro.atualizarFluxoCaixa(this.selected.id, request) : this.financeiro.createFluxoCaixa(request);
    op.subscribe({ next: () => { this.saving = false; this.fecharDrawer(); this.carregar(); this.messages.add({ severity: 'success', summary: 'Salvo', detail: 'Lançamento bancário salvo.' }); }, error: err => { this.saving = false; this.messages.add({ severity: 'error', summary: 'Erro ao salvar', detail: err?.error?.message || 'Não foi possível salvar o lançamento.' }); } });
  }

  abrirEstorno(): void { if (!this.selected) return; this.estornoPlanoId = this.selected.planoContasId ?? null; this.estornoData = new Date(); this.estornoOpen = true; }
  confirmarEstorno(): void {
    if (!this.selected || !this.estornoPlanoId || !this.estornoData) return;
    this.financeiro.estornarFluxoCaixa(this.selected.id, { planoContasId: this.estornoPlanoId, dataEstorno: this.iso(this.estornoData) }).subscribe({ next: () => { this.estornoOpen = false; this.fecharDrawer(); this.carregar(); this.messages.add({ severity: 'success', summary: 'Estornado', detail: 'Foi criado o lançamento inverso do estorno.' }); }, error: err => this.messages.add({ severity: 'error', summary: 'Erro', detail: err?.error?.message || 'Não foi possível estornar o lançamento.' }) });
  }

  abrirReciboDuasVias(): void { this.reciboFuncionarioId = null; this.reciboCpfFuncionario = false; this.reciboUsarEmpresa = false; this.reciboDuasViasOpen = true; }
  gerarReciboDuasVias(): void { if (!this.selected || !this.reciboFuncionarioId) return; this.financeiro.reciboDuasViasFluxoCaixa(this.selected.id, this.reciboFuncionarioId, this.reciboCpfFuncionario, this.reciboUsarEmpresa).subscribe({ next: blob => this.abrirPdf(blob), error: () => this.messages.add({ severity: 'error', summary: 'Erro', detail: 'Não foi possível gerar o recibo.' }) }); }
  gerarReciboOficina(): void { if (!this.selected) return; this.financeiro.reciboOficinaFluxoCaixa(this.selected.id).subscribe({ next: blob => this.abrirPdf(blob), error: () => this.messages.add({ severity: 'error', summary: 'Erro', detail: 'Não foi possível gerar o recibo.' }) }); }
  abrirReciboEmBranco(): void { this.blank = this.emptyBlank(); this.blankPdfSafeUrl = undefined; this.reciboEmBrancoOpen = true; }

  visualizarReciboEmBranco(): void {
    this.blankPreviewLoading = true;
    const payload = { ...this.blank, dataPagamento: this.blank.dataPagamento ? this.iso(this.blank.dataPagamento) : null };
    this.financeiro.reciboEmBrancoFluxoCaixa(payload).subscribe({ next: blob => { this.blankPdfBlob = blob; if (this.blankPdfObjectUrl) URL.revokeObjectURL(this.blankPdfObjectUrl); this.blankPdfObjectUrl = URL.createObjectURL(blob); this.blankPdfSafeUrl = this.sanitizer.bypassSecurityTrustResourceUrl(this.blankPdfObjectUrl); this.blankPreviewLoading = false; }, error: err => { this.blankPreviewLoading = false; this.messages.add({ severity: 'error', summary: 'Erro', detail: err?.error?.message || 'Não foi possível gerar o recibo em branco.' }); } });
  }
  baixarReciboEmBranco(): void {
    if (this.blankPdfBlob) { this.baixarBlob(this.blankPdfBlob, 'recibo-em-branco.pdf'); return; }
    const payload = { ...this.blank, dataPagamento: this.blank.dataPagamento ? this.iso(this.blank.dataPagamento) : null };
    this.financeiro.reciboEmBrancoFluxoCaixa(payload).subscribe({ next: blob => { this.blankPdfBlob = blob; this.baixarBlob(blob, 'recibo-em-branco.pdf'); }, error: err => this.messages.add({ severity: 'error', summary: 'Erro', detail: err?.error?.message || 'Não foi possível gerar o recibo em branco.' }) });
  }

  private abrirPdf(blob: Blob): void { window.open(URL.createObjectURL(blob), '_blank', 'noopener'); }
  private baixarBlob(blob: Blob, filename: string): void { const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = filename; a.click(); URL.revokeObjectURL(url); }
  iso(value: Date | string): string { const d = value instanceof Date ? value : new Date(value); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
  private toDate(value: string): Date { const [y, m, d] = value.substring(0, 10).split('-').map(Number); return new Date(y, (m || 1) - 1, d || 1); }
  data(value?: string): string { if (!value) return '-'; return new Date(`${value.substring(0, 10)}T00:00:00`).toLocaleDateString('pt-BR'); }
  moeda(value?: number): string { return Number(value ?? 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }); }
  tipoLabel(value?: string): string { return value === 'ENTRADA' ? 'Receita' : value === 'SAIDA' ? 'Despesa' : 'Transferência'; }
}
