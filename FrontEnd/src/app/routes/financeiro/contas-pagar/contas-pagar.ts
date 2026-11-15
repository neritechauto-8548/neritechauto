import { Component, inject, OnDestroy, OnInit, TemplateRef, ViewChild, ViewContainerRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { DialogModule } from 'primeng/dialog';
import { DatePickerModule } from 'primeng/datepicker';
import { InputNumberModule } from 'primeng/inputnumber';
import { TextareaModule } from 'primeng/textarea';
import { AutoCompleteModule } from 'primeng/autocomplete';
import { ToastModule } from 'primeng/toast';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { SelectModule } from 'primeng/select';
import { TabsModule } from 'primeng/tabs';
import { CheckboxModule } from 'primeng/checkbox';
import { MessageService } from 'primeng/api';
import { ConfirmationService } from '../../../shared/services/confirmation.service';
import { ConfirmationDialogComponent } from '../../../shared/components/confirmation-dialog/confirmation-dialog.component';
import { forkJoin, map } from 'rxjs';
import { Overlay, OverlayModule, OverlayRef } from '@angular/cdk/overlay';
import { TemplatePortal } from '@angular/cdk/portal';
import { CdkTrapFocus } from '@angular/cdk/a11y';

import { FinanceiroService } from '../financeiro.service';
import { FornecedorService } from '../../fornecedor/fornecedor.service';
import { DepartamentoService } from '../../configuracoes/departamentos/departamento.service';
import { FuncionarioService } from '../../configuracoes/colaboradores/funcionario.service';
import { TipoDocumentoService, TipoDocumento } from '../tipos-documentos/tipo-documento.service';
import { RelatoriosService } from '../../relatorios/relatorios.service';
import {
  ContasPagarRequest,
  ContasPagarResponse,
  StatusTitulo,
  TipoTitulo
} from '../models/financeiro.models';

@Component({
  standalone: true,
  selector: 'app-contas-pagar',
  templateUrl: './contas-pagar.html',
  imports: [
    CommonModule, FormsModule, RouterModule, ButtonModule, InputTextModule, TableModule,
    TagModule, DialogModule, DatePickerModule, InputNumberModule, TextareaModule,
    AutoCompleteModule, ToastModule, SelectModule, ConfirmationDialogComponent,
    TabsModule, CheckboxModule, OverlayModule, CdkTrapFocus
  ],
  providers: [MessageService, ConfirmationService]
})
export class ContasPagarComponent implements OnInit, OnDestroy {
  private service = inject(FinanceiroService);
  private fornecedorService = inject(FornecedorService);
  private messageService = inject(MessageService);
  private confirmationService = inject(ConfirmationService);
  private departamentoService = inject(DepartamentoService);
  private funcionarioService = inject(FuncionarioService);
  private tipoDocumentoService = inject(TipoDocumentoService);
  private relatoriosService = inject(RelatoriosService);
  empresaAtivaNome = '';
  private overlay = inject(Overlay);
  private router = inject(Router);
  private viewContainer = inject(ViewContainerRef);
  private formPanelRef?: OverlayRef;
  private ultimoFoco?: HTMLElement;
  @ViewChild('paymentFormPanel') private paymentFormPanel?: TemplateRef<unknown>;

  loading = false;
  tabelaExpandida = false;
  salvando = false;
  rows: ContasPagarResponse[] = [];
  selectedRows: ContasPagarResponse[] = [];
  termo = '';

  // Paginação
  page = 0;
  pageSize = 15;
  totalElements = 0;

  // Totais
  totalAberto = 0;
  totalVencido = 0;
  totalPago = 0;

  // Dialogs
  dialogVisible = false;
  quitarDialogVisible = false;
  quitarLoteDialogVisible = false;
  editandoId: number | null = null;
  quitarRowSelected!: ContasPagarResponse;
  formPagamento: any = {};
  valorTotalQuitarLote = 0;
  contaQuitarLoteId: number | null = null;
  contasQuitarLote: ContasPagarResponse[] = [];
  numeroParcelas = 1;
  intervaloDias = 30;
  valorAcrescimoDesconto = 0;
  modoPrevisaoRapida = false;
  periodicidadePrevisao: 'MES' | 'SEMANA' = 'MES';
  emissaoNoVencimento = false;

  // Filtros Avançados
  filtroTipo = 'Todas';
  vencInicio: Date | null = null;
  vencFim: Date | null = null;
  buscarPor = 'conta';
  filtroValor: any = 'TODOS';

  tiposFiltro = [
    { label: 'Todas', value: 'Todas' },
    { label: 'Todas Quitado', value: 'Todas Quitado' },
    { label: 'Todas Aberto', value: 'Todas Aberto' },
    { label: 'Todas Receita', value: 'Todas Receita' },
    { label: 'Todas Despesa', value: 'Todas Despesa' },
    { label: 'Despesa Quitado', value: 'Despesa Quitado' },
    { label: 'Despesa Aberto', value: 'Despesa Aberto' },
    { label: 'Receita Quitado', value: 'Receita Quitado' },
    { label: 'Receita Aberto', value: 'Receita Aberto' },
    { label: 'Transferencias', value: 'Transferencias' }
  ];

  buscarPorOptions = [
    { label: 'Caixa/Conta', value: 'conta' },
    { label: 'Departamento', value: 'centroCusto' },
    { label: 'Plano de Contas', value: 'planoContas' },
    { label: 'Forma de Pagamento', value: 'formaPagamento' }
  ];

  get filtroValorOptions() {
      const defaultOption = [{ label: 'TODOS', value: 'TODOS' }];
      switch (this.buscarPor) {
          case 'conta':
              return [...defaultOption, ...this.contasBancarias];
          case 'centroCusto':
              return [...defaultOption, ...this.departamentos];
          case 'planoContas':
              return [...defaultOption, ...this.planosConta];
          case 'formaPagamento':
              return [...defaultOption, ...this.formasPagamento];
          default:
              return defaultOption;
      }
  }

  onBuscarPorChange() {
      this.filtroValor = 'TODOS';
  }

  // Auxiliares
  formasPagamento: any[] = [];
  contasBancarias: any[] = [];
  departamentos: any[] = [];
  planosConta: any[] = [];
  funcionarios: any[] = [];
  tiposDocumento: { label: string; value: string | number }[] = Object.values(TipoTitulo).map(v => ({ label: v, value: v }));
  tiposDocumentoFinanceiro: TipoDocumento[] = [];
  etiquetasFinanceiras: { id: number; descricao: string; cor: string }[] = [];

  // Autocomplete fornecedor
  fornecedoresFiltrados: any[] = [];
  fornecedoresNomes = new Map<number, string>();
  funcionariosNomes = new Map<number, string>();
  tiposDocumentoNomes = new Map<number, string>();
  private _fornecedorNome = '';
  get fornecedorNome(): any { return this._fornecedorNome; }
  set fornecedorNome(val: any) {
    if (val && typeof val === 'object') {
      this._fornecedorNome = val.nomeFantasia || val.razaoSocial || '';
      this.form.fornecedorId = val.id;
      this.form.fornecedorObj = val;
    } else {
      this._fornecedorNome = val || '';
    }
  }

  form: any = this.emptyForm();

  emptyForm() {
    return {
      descricao: '',
      fornecedorId: null as number | null,
      fornecedorObj: null as any,
      dataEmissao: new Date(),
      dataVencimento: new Date(),
      valorOriginal: 0,
      tipoTitulo: TipoTitulo.OUTROS,
      observacoes: '',
      quitarAgora: false,
      formaPagamentoId: null as number | null,
      contaBancariaId: null as number | null,
      centroCustoId: null as number | null,
      planoContasId: null as number | null,
      numeroTitulo: '',
      numeroDocumento: '',
      tipoFavorecido: 'FORNECEDOR',
      funcionarioId: null as number | null,
      tipoDocumentoId: null as number | null,
      valorAcrescimoDesconto: 0,
      numeroParcelas: 1,
      intervaloDias: 30,
    };
  }

  ngOnInit() {
    const hoje = new Date();
    this.vencInicio = new Date(hoje.getFullYear(), hoje.getMonth(), 1);
    this.vencFim = new Date(hoje.getFullYear(), hoje.getMonth() + 1, 0);
    this.carregar();
    this.carregarAuxiliares();
    this.service.empresaAtivaFinanceira().subscribe({ next: empresa => this.empresaAtivaNome = empresa.nome || '', error: () => this.empresaAtivaNome = '' });
  }

  ngOnDestroy(): void { this.formPanelRef?.dispose(); }

  get parcelasPrevistas(): { numero: number; vencimento: Date; valor: number }[] {
    const vencimentos = this.modoPrevisaoRapida ? this.datasPrevisao : null;
    if (this.modoPrevisaoRapida && !vencimentos?.length) return [];
    const quantidade = Math.max(1, Math.min(120, vencimentos?.length || Number(this.form.numeroParcelas || 1)));
    const base = Number(this.form.valorOriginal || 0) / quantidade;
    const arredondado = Math.floor(base * 100) / 100;
    const vencimentoBase = this.form.dataVencimento instanceof Date ? this.form.dataVencimento : new Date(this.form.dataVencimento);
    return Array.from({ length: quantidade }, (_, indice) => {
      const vencimento = vencimentos?.[indice] ? new Date(vencimentos[indice]) : new Date(vencimentoBase);
      if (!vencimentos) vencimento.setDate(vencimento.getDate() + indice * Math.max(1, Number(this.form.intervaloDias || 30)));
      const valor = indice === quantidade - 1
        ? Number((Number(this.form.valorOriginal || 0) - arredondado * (quantidade - 1)).toFixed(2))
        : arredondado;
      return { numero: indice + 1, vencimento, valor };
    });
  }

  get datasPrevisao(): Date[] {
    const periodo = Array.isArray(this.form.periodo) ? this.form.periodo : [];
    const inicio = periodo[0] instanceof Date ? periodo[0] : new Date(periodo[0] || this.form.dataVencimento);
    const fim = periodo[1] instanceof Date ? periodo[1] : new Date(periodo[1] || '');
    if (!Number.isFinite(inicio.getTime()) || !Number.isFinite(fim.getTime()) || fim < inicio) return [];
    const datas: Date[] = [];
    if (this.periodicidadePrevisao === 'SEMANA') {
      const atual = new Date(inicio);
      while (atual <= fim && datas.length < 120) { datas.push(new Date(atual)); atual.setDate(atual.getDate() + 7); }
    } else {
      const dia = Math.min(31, Math.max(1, Number(this.form.diaPagamento || 1)));
      const atual = new Date(inicio.getFullYear(), inicio.getMonth(), 1);
      while (atual <= fim && datas.length < 120) {
        const ultimoDia = new Date(atual.getFullYear(), atual.getMonth() + 1, 0).getDate();
        const data = new Date(atual.getFullYear(), atual.getMonth(), Math.min(dia, ultimoDia));
        if (data >= inicio && data <= fim) datas.push(data);
        atual.setMonth(atual.getMonth() + 1);
      }
    }
    return datas;
  }

  abrirPrevisaoRapida(): void {
    this.editandoId = null;
    const hoje = new Date();
    this.form = { ...this.emptyForm(), periodo: [hoje, hoje], diaPagamento: hoje.getDate() };
    this._fornecedorNome = '';
    this.periodicidadePrevisao = 'MES';
    this.emissaoNoVencimento = false;
    this.modoPrevisaoRapida = true;
    this.abrirPainelFormulario();
  }

  private abrirPainelFormulario(): void {
    this.formPanelRef?.dispose();
    this.ultimoFoco = document.activeElement instanceof HTMLElement ? document.activeElement : undefined;
    this.dialogVisible = true;
    if (!this.paymentFormPanel) return;
    this.formPanelRef = this.overlay.create({
      hasBackdrop: true,
      panelClass: 'nt-contas-pagar-panel',
      width: 'min(1450px, 93vw)',
      height: '100dvh',
      scrollStrategy: this.overlay.scrollStrategies.block(),
      positionStrategy: this.overlay.position().global().right('0').top('0'),
    });
    this.formPanelRef.backdropClick().subscribe(() => this.fecharPainelFormulario());
    this.formPanelRef.keydownEvents().subscribe(event => { if (event.key === 'Escape') this.fecharPainelFormulario(); });
    this.formPanelRef.attach(new TemplatePortal(this.paymentFormPanel, this.viewContainer));
  }

  fecharPainelFormulario(): void {
    this.formPanelRef?.dispose();
    this.formPanelRef = undefined;
    this.dialogVisible = false;
    this.ultimoFoco?.focus();
  }

  carregarAuxiliares() {
    this.service.listFormasPagamento().subscribe({
      next: res => {
        const items = res?.content || res || [];
        this.formasPagamento = items.map((x: any) => ({ label: x.nome, value: x.id }));
      },
      error: err => console.error('Erro formas pagamento', err)
    });
    this.service.listContasBancarias().subscribe({
      next: res => {
        const items = res?.content || res || [];
        this.contasBancarias = items.map((x: any) => ({
          label: x.nome || `${x.bancoNome} • ${x.agencia}/${x.conta}`,
          value: x.id
        }));
      },
      error: err => console.error('Erro contas bancarias', err)
    });
    this.departamentoService.list({ size: 1000 }).subscribe({
      next: res => {
        const items = res?.content || res || [];
        this.departamentos = items.map((x: any) => ({ label: x.descricao, value: x.id }));
      },
      error: err => console.error('Erro departamentos', err)
    });
    this.service.listPlanosConta().subscribe({
      next: res => {
        const items = res?.content || res || [];
        this.planosConta = items.map((x: any) => ({ label: x.nome || x.descricao, value: x.id }));
      },
      error: err => console.error('Erro planos conta', err)
    });
    this.funcionarioService.list({ page: 0, size: 100, status: 'ATIVO' }).subscribe({
      next: res => {
        const itens = res?.content || [];
        this.funcionarios = itens.map(x => ({ label: x.nomeCompleto, value: x.id }));
        this.funcionariosNomes = new Map(itens.map(x => [x.id, x.nomeCompleto]));
      },
      error: err => console.error('Erro funcionários', err)
    });
    this.tipoDocumentoService.listar().subscribe({
      next: res => {
        this.tiposDocumentoFinanceiro = res.filter(x => x.ativo && x.geraFinanceiro);
        this.tiposDocumento = this.tiposDocumentoFinanceiro.map(x => ({ label: x.descricao, value: x.id }));
        this.tiposDocumentoNomes = new Map(this.tiposDocumentoFinanceiro.map(x => [x.id, x.descricao]));
      },
      error: err => console.error('Erro tipos de documento', err)
    });
    this.fornecedorService.list({ page: 0, size: 500 }).subscribe({
      next: res => this.fornecedoresNomes = new Map((res?.content || []).map((x: any) => [x.id, x.nomeFantasia || x.razaoSocial || `Fornecedor #${x.id}`])),
      error: err => console.error('Erro fornecedores', err)
    });
    this.service.listarEtiquetasPagar().subscribe({
      next: res => this.etiquetasFinanceiras = res || [],
      error: err => console.error('Erro etiquetas financeiras', err)
    });
  }

  nomeCredor(row: ContasPagarResponse): string {
    if (row.tipoFavorecido === 'FUNCIONARIO') return this.funcionariosNomes.get(row.funcionarioId || 0) || (row.funcionarioId ? `Funcionário #${row.funcionarioId}` : '-');
    return this.fornecedoresNomes.get(row.fornecedorId || 0) || (row.fornecedorId ? `Fornecedor #${row.fornecedorId}` : '-');
  }

  nomeTipoDocumento(id?: number): string { return id ? this.tiposDocumentoNomes.get(id) || `Documento #${id}` : '-'; }

  salvarEtiqueta(row: ContasPagarResponse, etiquetaId: number | null): void {
    this.service.atribuirEtiquetaPagar(row.id, etiquetaId).subscribe({
      next: response => row.etiquetaId = response.etiquetaId,
      error: e => this.messageService.add({ severity: 'error', summary: 'Etiqueta', detail: e?.error?.message || 'Não foi possível salvar a etiqueta.' })
    });
  }

  carregar() {
    this.loading = true;
    this.service.listPagar({ page: this.page, size: this.pageSize, sort: 'dataVencimento,asc' }).subscribe({
      next: (res) => {
        this.rows = res.content || [];
        this.totalElements = res.totalElements || 0;
        this.calcularTotais();
        this.loading = false;
      },
      error: () => {
        this.loading = false;
        this.messageService.add({ severity: 'error', summary: 'Erro', detail: 'Erro ao carregar contas.' });
      }
    });
  }

  agruparSelecionadas(): void {
    const elegiveis = this.selectedRows.filter(conta => !conta.grupoId && conta.status !== StatusTitulo.CANCELADO);
    if (elegiveis.length < 2) {
      this.messageService.add({ severity: 'warn', summary: 'Agrupamento', detail: 'Selecione ao menos duas contas ainda não agrupadas.' });
      return;
    }
    this.salvando = true;
    this.service.agruparPagar(elegiveis.map(conta => conta.id)).subscribe({
      next: () => {
        this.salvando = false;
        this.selectedRows = [];
        this.messageService.add({ severity: 'success', summary: 'Contas agrupadas', detail: `${elegiveis.length} contas vinculadas.` });
        this.carregar();
      },
      error: e => {
        this.salvando = false;
        this.messageService.add({ severity: 'error', summary: 'Erro', detail: e?.error?.message || 'Não foi possível agrupar as contas.' });
      }
    });
  }

  calcularTotais() {
    const hoje = new Date(); hoje.setHours(0,0,0,0);
    this.totalAberto = this.rows.filter(r => r.status === StatusTitulo.ABERTO).reduce((s, r) => s + r.valorOriginal, 0);
    this.totalVencido = this.rows.filter(r => r.status === StatusTitulo.VENCIDO || (r.status === StatusTitulo.ABERTO && new Date(r.dataVencimento) < hoje)).reduce((s, r) => s + r.valorOriginal, 0);
    this.totalPago = this.rows.filter(r => r.status === StatusTitulo.PAGO).reduce((s, r) => s + (r.valorPago || 0), 0);
  }

  get rowsFiltradas() {
    let result = this.rows;
    if (this.termo) {
      const t = this.termo.toLowerCase();
      result = result.filter(r =>
        r.descricao?.toLowerCase().includes(t) ||
        r.numeroDocumento?.toLowerCase().includes(t)
      );
    }
    
    // 1. Filtro de Tipo
    if (this.filtroTipo !== 'Todas') {
        switch (this.filtroTipo) {
            case 'Todas Quitado':
            case 'Despesa Quitado':
                result = result.filter(r => r.status === StatusTitulo.PAGO);
                break;
            case 'Todas Aberto':
            case 'Despesa Aberto':
                result = result.filter(r => r.status !== StatusTitulo.PAGO && r.status !== StatusTitulo.CANCELADO);
                break;
            case 'Todas Despesa':
                break;
            case 'Todas Receita':
            case 'Receita Quitado':
            case 'Receita Aberto':
                result = [];
                break;
            case 'Transferencias':
                result = result.filter(r => 
                    r.descricao?.toLowerCase().includes('transferência') ||
                    (r.observacoes && r.observacoes.toLowerCase().includes('transferência'))
                );
                break;
        }
    }

    // 2. Filtros Avançados
    // Filtro por data
    if (this.vencInicio) {
        const start = new Date(this.vencInicio);
        start.setHours(0, 0, 0, 0);
        result = result.filter(r => {
            if (!r.dataVencimento) return false;
            const d = new Date(r.dataVencimento + 'T00:00');
            return d >= start;
        });
    }
    if (this.vencFim) {
        const end = new Date(this.vencFim);
        end.setHours(23, 59, 59, 999);
        result = result.filter(r => {
            if (!r.dataVencimento) return false;
            const d = new Date(r.dataVencimento + 'T00:00');
            return d <= end;
        });
    }

    // Filtro por Caixa, Centro de Custo, Plano de Contas, Forma de Pagamento
    if (this.buscarPor && this.filtroValor && this.filtroValor !== 'TODOS') {
        const filterId = Number(this.filtroValor);
        switch (this.buscarPor) {
            case 'conta':
                result = result.filter(r => r.contaBancariaId === filterId);
                break;
            case 'centroCusto':
                result = result.filter(r => r.centroCustoId === filterId);
                break;
            case 'planoContas':
                result = result.filter(r => r.planoContasId === filterId);
                break;
            case 'formaPagamento':
                result = result.filter(r => r.formaPagamentoId === filterId);
                break;
        }
    }

    return result;
  }

  imprimir(tipo: string) {
    if (tipo === 'pdf') {
      let dataInicio = '';
      let dataFim = '';
      if (this.vencInicio) {
        const d = new Date(this.vencInicio);
        const year = d.getFullYear();
        const month = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        dataInicio = `${year}-${month}-${day}`;
      }
      if (this.vencFim) {
        const d = new Date(this.vencFim);
        const year = d.getFullYear();
        const month = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        dataFim = `${year}-${month}-${day}`;
      }

      this.messageService.add({
        severity: 'info',
        summary: 'Impressão',
        detail: 'Gerando relatório financeiro...'
      });

      this.relatoriosService.gerarRelatorio('financeiro', { dataInicio, dataFim }).subscribe({
        next: (blob) => {
          this.relatoriosService.abrirBlobEmNovaAba(blob);
        },
        error: (err) => {
          console.error(err);
          this.messageService.add({ severity: 'error', summary: 'Erro', detail: 'Erro ao gerar relatório.' });
        }
      });
    } else {
      this.messageService.add({
        severity: 'info',
        summary: 'Impressão',
        detail: `Exportando em formato ${tipo.toUpperCase()}...`
      });
    }
  }

  abrirNovo() {
    this.editandoId = null;
    this.modoPrevisaoRapida = false;
    this.form = this.emptyForm();
    this.fornecedorNome = '';
    this.numeroParcelas = 1;
    this.intervaloDias = 30;
    this.valorAcrescimoDesconto = 0;
    this.abrirPainelFormulario();
  }

  abrirEditar(row: ContasPagarResponse) {
    this.modoPrevisaoRapida = false;
    this.editandoId = row.id;
    this.form = {
      descricao: row.descricao,
      fornecedorId: row.fornecedorId,
      funcionarioId: row.funcionarioId,
      tipoFavorecido: row.tipoFavorecido || 'FORNECEDOR',
      tipoDocumentoId: row.tipoDocumentoId,
      valorAcrescimoDesconto: row.valorAcrescimoDesconto || 0,
      fornecedorObj: null,
      numeroDocumento: row.numeroDocumento || '',
      dataEmissao: row.dataEmissao ? new Date(row.dataEmissao + 'T00:00') : new Date(),
      dataVencimento: row.dataVencimento ? new Date(row.dataVencimento + 'T00:00') : new Date(),
      valorOriginal: row.valorOriginal,
      tipoTitulo: row.tipoTitulo,
      observacoes: row.observacoes || '',
      quitarAgora: false,
      formaPagamentoId: row.formaPagamentoId,
      contaBancariaId: row.contaBancariaId,
      centroCustoId: row.centroCustoId,
      planoContasId: row.planoContasId,
      numeroParcelas: 1,
      intervaloDias: 30,
      numeroTitulo: row.numeroTitulo || '',
    };
    this._fornecedorNome = row.fornecedorId ? `Fornecedor #${row.fornecedorId}` : '';
    this.numeroParcelas = 1;
    this.intervaloDias = 30;
    this.valorAcrescimoDesconto = 0;
    this.abrirPainelFormulario();
  }

  abrirDetalhes(row: ContasPagarResponse) {
    this.router.navigate(['/financeiro/pagar', row.id]);
  }

  abrirComprovante(row: ContasPagarResponse): void {
    this.service.comprovantePagar(row.id).subscribe({
      next: blob => this.relatoriosService.abrirBlobEmNovaAba(blob),
      error: () => this.messageService.add({ severity: 'error', summary: 'Erro', detail: 'Não foi possível gerar o comprovante da parcela.' })
    });
  }

  baixarComprovanteCsv(row: ContasPagarResponse): void {
    const campos = [
      ['Conta/Parcela', row.numeroTitulo || String(row.id)],
      ['Situação', this.getStatusLabel(row.status, row.dataVencimento)],
      ['Tipo de documento', this.nomeTipoDocumento(row.tipoDocumentoId)],
      ['Emissão', this.formatDate(row.dataEmissao)],
      ['Vencimento', this.formatDate(row.dataVencimento)],
      ['Favorecido', this.nomeCredor(row)],
      ['Descrição', row.descricao],
      ['Valor da parcela', String(row.valorOriginal)],
      ['Acréscimo/desconto', String(row.valorAcrescimoDesconto || 0)],
      ['Valor líquido', String(row.valorOriginal + (row.valorAcrescimoDesconto || 0))],
    ];
    const csv = '\uFEFF' + campos.map(([campo, valor]) => `${this.csv(campo)},${this.csv(valor)}`).join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `comprovante-conta-pagar-${row.id}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  private csv(valor: unknown): string { return `"${String(valor ?? '').replaceAll('"', '""')}"`; }

  estornar(row: ContasPagarResponse): void {
    if (row.status !== StatusTitulo.PAGO) return;
    const dto: ContasPagarRequest = {
      descricao: row.descricao,
      fornecedorId: row.fornecedorId,
      funcionarioId: row.funcionarioId,
      tipoFavorecido: row.tipoFavorecido || 'FORNECEDOR',
      tipoDocumentoId: row.tipoDocumentoId,
      valorAcrescimoDesconto: row.valorAcrescimoDesconto,
      grupoId: row.grupoId,
      numeroDocumento: row.numeroDocumento,
      dataEmissao: row.dataEmissao,
      dataVencimento: row.dataVencimento,
      valorOriginal: row.valorOriginal,
      tipoTitulo: row.tipoTitulo,
      status: StatusTitulo.ABERTO,
      centroCustoId: row.centroCustoId,
      planoContasId: row.planoContasId,
      numeroTitulo: row.numeroTitulo,
      observacoes: row.observacoes,
    };
    this.service.updatePagar(row.id, dto).subscribe({
      next: () => { this.messageService.add({ severity: 'success', summary: 'Pagamento estornado' }); this.carregar(); },
      error: e => this.messageService.add({ severity: 'error', summary: 'Erro', detail: e?.error?.message || 'Não foi possível estornar o pagamento.' })
    });
  }

  filtrarFornecedores(event: any) {
    this.fornecedorService.list({ nome: event.query, page: 0, size: 10 }).subscribe(
      page => this.fornecedoresFiltrados = page.content
    );
  }

  salvar() {
    const favorecidoObrigatorio = this.form.tipoFavorecido === 'FUNCIONARIO' ? this.form.funcionarioId : this.form.fornecedorId;
    if (!this.form.descricao || !this.form.valorOriginal || !this.form.dataEmissao || !this.form.dataVencimento || !this.form.planoContasId || !this.form.tipoDocumentoId || !favorecidoObrigatorio || (this.modoPrevisaoRapida && !this.datasPrevisao.length)) {
      this.messageService.add({ severity: 'warn', summary: 'Atenção', detail: 'Preencha os campos obrigatórios da conta.' });
      return;
    }
    this.salvando = true;
    const toISO = (d: Date | string) => {
      if (typeof d === 'string') return d;
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    };

    const vencimentosPrevisao = this.modoPrevisaoRapida ? this.datasPrevisao : [];
    const quantidade = this.editandoId ? 1 : this.modoPrevisaoRapida ? vencimentosPrevisao.length : Math.max(1, Math.min(120, Number(this.form.numeroParcelas || 1)));
    const baseValor = Math.floor((Number(this.form.valorOriginal) / quantidade) * 100) / 100;
    const intervalo = Math.max(1, Number(this.form.intervaloDias || 30));
    const baseVencimento = this.form.dataVencimento instanceof Date ? this.form.dataVencimento : new Date(`${this.form.dataVencimento}T00:00:00`);
    const baseNumero = this.form.numeroTitulo || `CP-${Date.now()}`;
    const payloads = Array.from({ length: quantidade }, (_, indice) => {
    const vencimento = vencimentosPrevisao[indice] ? new Date(vencimentosPrevisao[indice]) : new Date(baseVencimento);
    if (!vencimentosPrevisao.length) vencimento.setDate(vencimento.getDate() + indice * intervalo);
    const valorParcela = indice === quantidade - 1
      ? Number((Number(this.form.valorOriginal) - baseValor * (quantidade - 1)).toFixed(2))
      : baseValor;
    const dto: ContasPagarRequest = {
      descricao: this.form.descricao,
      fornecedorId: this.form.tipoFavorecido === 'FORNECEDOR' ? this.form.fornecedorId || undefined : undefined,
      funcionarioId: this.form.tipoFavorecido === 'FUNCIONARIO' ? this.form.funcionarioId || undefined : undefined,
      tipoFavorecido: this.form.tipoFavorecido,
      tipoDocumentoId: this.form.tipoDocumentoId || undefined,
      valorAcrescimoDesconto: Number(this.form.valorAcrescimoDesconto || 0) / quantidade,
      numeroDocumento: this.form.numeroDocumento || undefined,
      dataEmissao: toISO(this.modoPrevisaoRapida && this.emissaoNoVencimento ? vencimento : this.form.dataEmissao),
      dataVencimento: toISO(vencimento),
      valorOriginal: valorParcela,
      tipoTitulo: this.form.tipoTitulo,
      observacoes: this.form.observacoes || undefined,
      status: this.form.quitarAgora ? StatusTitulo.PAGO : StatusTitulo.ABERTO,
      dataPagamento: this.form.quitarAgora ? toISO(new Date()) : undefined,
      valorPago: this.form.quitarAgora ? valorParcela : undefined,
      formaPagamentoId: this.form.formaPagamentoId || undefined,
      contaBancariaId: this.form.contaBancariaId || undefined,
      centroCustoId: this.form.centroCustoId || undefined,
      planoContasId: this.form.planoContasId || undefined,
      numeroTitulo: quantidade > 1 ? `${baseNumero}-${String(indice + 1).padStart(2, '0')}-${quantidade}` : baseNumero,
    };

    return dto;
    });
    const op$ = this.editandoId
      ? this.service.updatePagar(this.editandoId, payloads[0]).pipe(map(conta => [conta]))
      : this.service.gerarParcelasPagar(payloads);

    op$.subscribe({
      next: () => {
        this.messageService.add({ severity: 'success', summary: 'Sucesso', detail: this.editandoId ? 'Conta atualizada!' : `${quantidade} conta(s) cadastrada(s)!` });
        this.fecharPainelFormulario();
        this.salvando = false;
        this.carregar();
      },
      error: (e) => {
        this.salvando = false;
        this.messageService.add({ severity: 'error', summary: 'Erro', detail: e?.error?.message || 'Erro ao salvar.' });
      }
    });
  }

  quitar(row: ContasPagarResponse) {
    this.quitarRowSelected = row;

    // Calcular juros e multa sugeridos
    const hoje = new Date(); hoje.setHours(0,0,0,0);
    const vencimento = new Date(row.dataVencimento + 'T00:00');
    let juros = 0;
    let multa = 0;

    if (vencimento < hoje) {
      // Multa padrão de 2%
      multa = row.valorOriginal * 0.02;
      // Juros padrão de 0.033% ao dia
      const diffTime = Math.abs(hoje.getTime() - vencimento.getTime());
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
      juros = row.valorOriginal * 0.00033 * diffDays;
    }

    this.formPagamento = {
      id: row.id,
      descricao: row.descricao,
      valorOriginal: row.valorOriginal,
      valorJuros: Number(juros.toFixed(2)),
      valorMulta: Number(multa.toFixed(2)),
      valorDesconto: 0,
      valorTotal: Number((row.valorOriginal + juros + multa).toFixed(2)),
      dataPagamento: new Date(),
      formaPagamentoId: row.formaPagamentoId || (this.formasPagamento.length > 0 ? this.formasPagamento[0].value : null),
      contaBancariaId: row.contaBancariaId || (this.contasBancarias.length > 0 ? this.contasBancarias[0].value : null),
    };

    this.quitarDialogVisible = true;
  }

  recalcularTotalPagamento() {
    const original = this.formPagamento.valorOriginal || 0;
    const juros = this.formPagamento.valorJuros || 0;
    const multa = this.formPagamento.valorMulta || 0;
    const desconto = this.formPagamento.valorDesconto || 0;
    this.formPagamento.valorTotal = Number((original + juros + multa - desconto).toFixed(2));
  }

  salvarPagamento() {
    this.salvando = true;
    const toISO = (d: Date) => d instanceof Date ? d.toISOString().split('T')[0] : d;

    const dto: ContasPagarRequest = {
      descricao: this.quitarRowSelected.descricao,
      fornecedorId: this.quitarRowSelected.fornecedorId,
      funcionarioId: this.quitarRowSelected.funcionarioId,
      tipoFavorecido: this.quitarRowSelected.tipoFavorecido || 'FORNECEDOR',
      tipoDocumentoId: this.quitarRowSelected.tipoDocumentoId,
      valorAcrescimoDesconto: this.quitarRowSelected.valorAcrescimoDesconto,
      numeroDocumento: this.quitarRowSelected.numeroDocumento,
      dataEmissao: this.quitarRowSelected.dataEmissao,
      dataVencimento: this.quitarRowSelected.dataVencimento,
      valorOriginal: this.quitarRowSelected.valorOriginal,
      tipoTitulo: this.quitarRowSelected.tipoTitulo,
      observacoes: this.quitarRowSelected.observacoes,
      status: StatusTitulo.PAGO,
      dataPagamento: toISO(this.formPagamento.dataPagamento),
      valorPago: this.formPagamento.valorTotal,
      valorJuros: this.formPagamento.valorJuros,
      valorMulta: this.formPagamento.valorMulta,
      valorDesconto: this.formPagamento.valorDesconto,
      formaPagamentoId: this.formPagamento.formaPagamentoId,
      contaBancariaId: this.formPagamento.contaBancariaId,
      centroCustoId: this.quitarRowSelected.centroCustoId,
      planoContasId: this.quitarRowSelected.planoContasId,
      numeroTitulo: this.quitarRowSelected.numeroTitulo,
    };

    this.service.updatePagar(this.formPagamento.id, dto).subscribe({
      next: () => {
        this.messageService.add({ severity: 'success', summary: 'Sucesso', detail: 'Conta marcada como paga.' });
        this.quitarDialogVisible = false;
        this.salvando = false;
        this.carregar();
      },
      error: () => {
        this.salvando = false;
        this.messageService.add({ severity: 'error', summary: 'Erro', detail: 'Não foi possível registrar o pagamento.' });
      }
    });
  }

  quitarContas() {
    this.contasQuitarLote = this.selectedRows.filter(row => row.status !== StatusTitulo.PAGO && row.status !== StatusTitulo.CANCELADO);
    if (!this.contasQuitarLote.length) {
      this.messageService.add({ severity: 'warn', summary: 'Atenção', detail: 'Selecione ao menos um lançamento.' });
      return;
    }

    this.valorTotalQuitarLote = this.contasQuitarLote.reduce((sum, row) => sum + row.valorOriginal, 0);
    this.contaQuitarLoteId = null;
    this.quitarLoteDialogVisible = true;
  }

  estornarSelecionadas(): void {
    const pagas = this.selectedRows.filter(row => row.status === StatusTitulo.PAGO);
    if (!pagas.length) {
      this.messageService.add({ severity: 'warn', summary: 'Estorno', detail: 'Selecione contas pagas para estornar.' });
      return;
    }
    const requests = pagas.map(row => this.service.updatePagar(row.id, {
      descricao: row.descricao, fornecedorId: row.fornecedorId, funcionarioId: row.funcionarioId,
      tipoFavorecido: row.tipoFavorecido || 'FORNECEDOR', tipoDocumentoId: row.tipoDocumentoId,
      valorAcrescimoDesconto: row.valorAcrescimoDesconto, grupoId: row.grupoId,
      numeroDocumento: row.numeroDocumento, dataEmissao: row.dataEmissao, dataVencimento: row.dataVencimento,
      valorOriginal: row.valorOriginal, tipoTitulo: row.tipoTitulo, status: StatusTitulo.ABERTO,
      formaPagamentoId: row.formaPagamentoId, contaBancariaId: row.contaBancariaId,
      centroCustoId: row.centroCustoId, planoContasId: row.planoContasId, numeroTitulo: row.numeroTitulo,
      observacoes: row.observacoes,
    }));
    forkJoin(requests).subscribe({
      next: () => { this.selectedRows = []; this.messageService.add({ severity: 'success', summary: 'Estorno', detail: `${pagas.length} pagamento(s) estornado(s).` }); this.carregar(); },
      error: e => this.messageService.add({ severity: 'error', summary: 'Erro', detail: e?.error?.message || 'Não foi possível concluir os estornos.' })
    });
  }

  excluirSelecionadas(): void {
    const selecionadas = [...this.selectedRows];
    if (!selecionadas.length) {
      this.messageService.add({ severity: 'warn', summary: 'Remover contas', detail: 'Selecione ao menos uma conta.' });
      return;
    }
    this.confirmationService.confirm({
      title: 'Remover múltiplas contas',
      message: `Deseja remover ${selecionadas.length} conta(s) selecionada(s)? Contas pagas não podem ser removidas.`,
      confirmText: 'Remover', cancelText: 'Cancelar', type: 'danger'
    }).subscribe(confirmado => {
      if (!confirmado) return;
      const removiveis = selecionadas.filter(row => row.status !== StatusTitulo.PAGO);
      if (!removiveis.length) {
        this.messageService.add({ severity: 'warn', summary: 'Remover contas', detail: 'As contas selecionadas estão pagas.' });
        return;
      }
      forkJoin(removiveis.map(row => this.service.deletePagar(row.id))).subscribe({
        next: () => { this.selectedRows = []; this.messageService.add({ severity: 'success', summary: 'Remover contas', detail: `${removiveis.length} conta(s) removida(s).` }); this.carregar(); },
        error: e => this.messageService.add({ severity: 'error', summary: 'Erro', detail: e?.error?.message || 'Não foi possível remover todas as contas.' })
      });
    });
  }

  confirmarQuitar() {
    if (!this.contaQuitarLoteId) {
      this.messageService.add({ severity: 'warn', summary: 'Atenção', detail: 'Selecione a conta bancária para o pagamento.' });
      return;
    }
    
    this.loading = true;
    const requests = this.contasQuitarLote.map(row => {
      const payload: ContasPagarRequest = {
        descricao: row.descricao,
        fornecedorId: row.fornecedorId,
        funcionarioId: row.funcionarioId,
        tipoFavorecido: row.tipoFavorecido || 'FORNECEDOR',
        tipoDocumentoId: row.tipoDocumentoId,
        valorAcrescimoDesconto: row.valorAcrescimoDesconto,
        numeroDocumento: row.numeroDocumento,
        dataEmissao: row.dataEmissao,
        dataVencimento: row.dataVencimento,
        valorOriginal: row.valorOriginal,
        tipoTitulo: row.tipoTitulo,
        centroCustoId: row.centroCustoId,
        planoContasId: row.planoContasId,
        dataPagamento: new Date().toISOString().split('T')[0],
        valorPago: row.valorOriginal,
        formaPagamentoId: row.formaPagamentoId || 1,
        contaBancariaId: this.contaQuitarLoteId!,
        status: StatusTitulo.PAGO,
        observacoes: row.observacoes || 'Pagamento em lote',
        numeroTitulo: row.numeroTitulo,
      };
      return this.service.updatePagar(row.id, payload);
    });

    forkJoin(requests).subscribe({
      next: () => {
        this.messageService.add({ severity: 'success', summary: 'Sucesso', detail: `${this.contasQuitarLote.length} contas pagas!` });
        this.selectedRows = [];
        this.contasQuitarLote = [];
        this.quitarLoteDialogVisible = false;
        this.carregar();
      },
      error: (err: any) => {
        console.error(err);
        this.loading = false;
        this.messageService.add({ severity: 'error', summary: 'Erro', detail: 'Falha ao pagar uma ou mais contas.' });
      }
    });
  }

  excluir(row: ContasPagarResponse) {
    this.confirmationService.confirm({
      title: 'Confirmar Exclusão',
      message: `Deseja realmente excluir "<strong>${row.descricao}</strong>"? Esta ação não pode ser desfeita.`,
      confirmText: 'Excluir',
      cancelText: 'Cancelar',
      type: 'danger'
    }).subscribe(confirmed => {
      if (confirmed) {
        this.service.deletePagar(row.id).subscribe({
          next: () => { this.messageService.add({ severity: 'success', summary: 'Excluído!' }); this.carregar(); },
          error: () => this.messageService.add({ severity: 'error', summary: 'Erro', detail: 'Não foi possível excluir.' })
        });
      }
    });
  }

  getStatusLabel(status: StatusTitulo, venc?: string): string {
    if (status === StatusTitulo.PAGO) return 'Pago';
    if (status === StatusTitulo.CANCELADO) return 'Cancelado';
    if (venc) {
      const v = new Date(venc + 'T00:00'); const h = new Date(); h.setHours(0,0,0,0);
      if (v < h) return 'Vencido';
    }
    return 'Em aberto';
  }

  getStatusClass(status: StatusTitulo, venc?: string): string {
    if (status === StatusTitulo.PAGO) return 'status-pago';
    if (status === StatusTitulo.CANCELADO) return 'status-cancelado';
    if (venc) {
      const v = new Date(venc + 'T00:00'); const h = new Date(); h.setHours(0,0,0,0);
      if (v < h) return 'status-vencido';
    }
    return 'status-aberto';
  }

  formatDate(s: string): string {
    if (!s) return '-';
    const [y, m, d] = s.split('-');
    return `${d}/${m}/${y}`;
  }

  formatCurrency(v: number): string {
    return v?.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) ?? '-';
  }

  onPage(event: any) {
    this.page = event.first / event.rows;
    this.pageSize = event.rows;
    this.carregar();
  }
}
