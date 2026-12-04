import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { SelectModule } from 'primeng/select';
import { InputTextModule } from 'primeng/inputtext';
import { DialogModule } from 'primeng/dialog';
import { TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { TooltipModule } from 'primeng/tooltip';
import { DatePickerModule } from 'primeng/datepicker';
import { InputNumberModule } from 'primeng/inputnumber';
import { SelectButtonModule } from 'primeng/selectbutton';
import { TextareaModule } from 'primeng/textarea';
import { AutoCompleteModule } from 'primeng/autocomplete';
import { ConfirmationService, MessageService } from 'primeng/api';
import { NgxPermissionsService } from 'ngx-permissions';
import { Observable, catchError, finalize, forkJoin, map, of, switchMap, take } from 'rxjs';

import { FinanceiroService } from '../financeiro.service';
import { ClientesService } from '../../cliente/cliente/cliente.service';
import { FornecedorService } from '../../fornecedor/fornecedor.service';
import { DepartamentoService } from '../../configuracoes/departamentos/departamento.service';
import { ConfirmationService as ConfirmacaoGlobal } from '../../../shared/services/confirmation.service';
import {
  ContasPagarRequest,
  ContasPagarResponse,
  ContasReceberRequest,
  ContasReceberResponse,
  StatusTitulo,
  TipoTitulo
} from '../models/financeiro.models';

interface Pagina<T> {
  content: T[];
  totalPages: number;
}

interface UnifiedRow {
  chave: string;
  id: number;
  tipo: 'Receita' | 'Despesa';
  numero: string;
  descricao: string;
  ref: string;
  venc: string;
  pagamento?: string;
  valor: number;
  valorPg: number;
  valorPendente: number;
  status: StatusTitulo;
  contaBancariaId?: number;
  centroCustoId?: number;
  planoContasId?: number;
  formaPagamentoId?: number;
  __original: ContasPagarResponse | ContasReceberResponse;
}

@Component({
  standalone: true,
  selector: 'app-contas',
  imports: [
    CommonModule,
    FormsModule,
    ButtonModule,
    SelectModule,
    InputTextModule,
    DialogModule,
    TableModule,
    TagModule,
    TooltipModule,
    DatePickerModule,
    InputNumberModule,
    SelectButtonModule,
    TextareaModule,
    AutoCompleteModule
  ],
  templateUrl: './contas.html',
  styleUrls: ['./contas.scss'],
})
export class ContasComponent implements OnInit {
  private readonly service = inject(FinanceiroService);
  private readonly clientesService = inject(ClientesService);
  private readonly fornecedorService = inject(FornecedorService);
  private readonly departamentoService = inject(DepartamentoService);
  private readonly mensagens = inject(MessageService);
  private readonly confirmacao = inject(ConfirmacaoGlobal);
  private readonly permissoes = inject(NgxPermissionsService);

  loading = false;
  salvando = false;
  processandoQuitacao = false;
  rows: UnifiedRow[] = [];
  selectedRows: UnifiedRow[] = [];

  filtroTipo = 'Todas';
  tiposFiltro = [
    { label: 'Todas', value: 'Todas' },
    { label: 'Todas quitadas', value: 'Todas Quitado' },
    { label: 'Todas em aberto', value: 'Todas Aberto' },
    { label: 'Todas receitas', value: 'Todas Receita' },
    { label: 'Todas despesas', value: 'Todas Despesa' },
    { label: 'Despesas quitadas', value: 'Despesa Quitado' },
    { label: 'Despesas em aberto', value: 'Despesa Aberto' },
    { label: 'Receitas recebidas', value: 'Receita Quitado' },
    { label: 'Receitas em aberto', value: 'Receita Aberto' }
  ];

  vencInicio: Date | null = null;
  vencFim: Date | null = null;
  buscarPor = 'conta';
  filtroValor: number | string = 'TODOS';

  buscarPorOptions = [
    { label: 'Caixa/Conta', value: 'conta' },
    { label: 'Departamento', value: 'centroCusto' },
    { label: 'Plano de Contas', value: 'planoContas' },
    { label: 'Forma de Pagamento', value: 'formaPagamento' }
  ];

  incluirDialogVisible = false;
  quitarConfirmVisible = false;
  editingRow: UnifiedRow | null = null;

  totalReceber = 0;
  totalPagar = 0;
  totalRecebido = 0;
  totalPago = 0;

  departamentos: any[] = [];
  planosConta: any[] = [];
  contasBancarias: any[] = [];
  formasPagamento: any[] = [];
  suggestionsClientes: any[] = [];
  suggestionsFornecedores: any[] = [];

  novaConta: any = this.getEmptyConta();
  entidadeSelecionada: any = null;

  get podeVerPagar(): boolean {
    return this.temPermissao('perm_contas_pagar_visualizar_contas_pagar');
  }

  get podeVerReceber(): boolean {
    return this.temPermissao('perm_contas_receber_visualizar_contas_receber');
  }

  get tiposNovaConta(): Array<{ label: string; value: 'Despesa' | 'Receita' }> {
    if (this.editingRow) return [{ label: this.editingRow.tipo === 'Despesa' ? 'A Pagar (Despesa)' : 'A Receber (Receita)', value: this.editingRow.tipo }];
    const tipos: Array<{ label: string; value: 'Despesa' | 'Receita' }> = [];
    if (this.temPermissao('perm_contas_pagar_adicionar_contas_pagar')) tipos.push({ label: 'A Pagar (Despesa)', value: 'Despesa' });
    if (this.temPermissao('perm_contas_receber_adicionar_conta_receber')) tipos.push({ label: 'A Receber (Receita)', value: 'Receita' });
    return tipos;
  }

  get filtroValorOptions(): Array<{ label: string; value: number | string }> {
    const defaultOption = [{ label: 'TODOS', value: 'TODOS' }];
    switch (this.buscarPor) {
      case 'conta': return [...defaultOption, ...this.contasBancarias];
      case 'centroCusto': return [...defaultOption, ...this.departamentos];
      case 'planoContas': return [...defaultOption, ...this.planosConta];
      case 'formaPagamento': return [...defaultOption, ...this.formasPagamento];
      default: return defaultOption;
    }
  }

  ngOnInit(): void {
    const hoje = new Date();
    this.vencInicio = new Date(hoje.getFullYear(), hoje.getMonth(), 1);
    this.vencFim = new Date(hoje.getFullYear(), hoje.getMonth() + 1, 0);
    this.carregarDados();
    this.carregarAuxiliares();
  }

  private temPermissao(permissao: string): boolean {
    return !!this.permissoes.getPermission('ADMIN') || !!this.permissoes.getPermission(permissao);
  }

  onBuscarPorChange(): void {
    this.filtroValor = 'TODOS';
  }

  onTipoContaChange(): void {
    this.entidadeSelecionada = null;
    this.suggestionsClientes = [];
    this.suggestionsFornecedores = [];
  }

  carregarAuxiliares(): void {
    forkJoin({
      cc: this.departamentoService.list({ size: 1000 }),
      pc: this.service.listPlanosConta(),
      cb: this.service.listContasBancarias(),
      fp: this.service.listFormasPagamento()
    }).subscribe({
      next: (res: any) => {
        const ccs = res.cc?.content || res.cc || [];
        this.departamentos = ccs.map((i: any) => ({ label: i.descricao, value: i.id }));
        const pcs = res.pc?.content || res.pc || [];
        this.planosConta = pcs.map((i: any) => ({ label: i.nome || i.descricao, value: i.id }));
        const cbs = res.cb?.content || res.cb || [];
        this.contasBancarias = cbs.map((i: any) => ({
          label: i.nome || [i.bancoNome, i.agencia && i.conta ? i.agencia + '/' + i.conta : i.conta].filter(Boolean).join(' • '),
          value: i.id
        }));
        const fps = res.fp?.content || res.fp || [];
        this.formasPagamento = fps.map((i: any) => ({ label: i.nome, value: i.id }));
      },
      error: () => this.mensagens.add({
        severity: 'error',
        summary: 'Filtros indisponíveis',
        detail: 'Não foi possível carregar as classificações financeiras.'
      })
    });
  }

  searchEntidade(event: any): void {
    let query = event.query || '';
    if (typeof query !== 'string') query = '';
    if (this.novaConta.tipo === 'Receita') {
      this.clientesService.list({ nome: query, page: 0, size: 10 }).subscribe({
        next: res => this.suggestionsClientes = res?.content || [],
        error: () => {
          this.suggestionsClientes = [];
          this.mensagens.add({ severity: 'error', summary: 'Clientes indisponíveis', detail: 'Não foi possível pesquisar clientes.' });
        }
      });
      return;
    }

    this.fornecedorService.list({ nome: query, page: 0, size: 10 }).subscribe({
      next: res => this.suggestionsFornecedores = res?.content || [],
      error: () => {
        this.suggestionsFornecedores = [];
        this.mensagens.add({ severity: 'error', summary: 'Fornecedores indisponíveis', detail: 'Não foi possível pesquisar fornecedores.' });
      }
    });
  }

  private getEmptyConta(): any {
    return {
      tipo: 'Despesa',
      descricao: '',
      valor: null,
      vencimento: new Date(),
      dataEmissao: new Date(),
      centroCustoId: null,
      planoContaId: null,
      contaBancariaId: null,
      formaPagamentoId: null,
      observacoes: ''
    };
  }

  incluirConta(): void {
    if (!this.tiposNovaConta.length) {
      this.mensagens.add({ severity: 'warn', summary: 'Sem permissão', detail: 'Seu perfil não pode incluir contas a pagar ou a receber.' });
      return;
    }
    this.editingRow = null;
    this.novaConta = this.getEmptyConta();
    this.novaConta.tipo = this.tiposNovaConta[0].value;
    this.entidadeSelecionada = null;
    this.incluirDialogVisible = true;
  }

  editarConta(row: UnifiedRow): void {
    if (!this.podeEditar(row)) {
      this.mensagens.add({ severity: 'warn', summary: 'Edição indisponível', detail: 'A conta não está aberta ou seu perfil não tem permissão para editá-la.' });
      return;
    }

    const original = row.__original;
    this.editingRow = row;
    this.novaConta = {
      tipo: row.tipo,
      descricao: row.descricao,
      valor: row.valor,
      vencimento: this.paraDataPicker(row.venc),
      dataEmissao: this.paraDataPicker(original.dataEmissao),
      centroCustoId: row.centroCustoId ?? null,
      planoContaId: row.planoContasId ?? null,
      contaBancariaId: row.contaBancariaId ?? null,
      formaPagamentoId: row.formaPagamentoId ?? null,
      observacoes: original.observacoes || ''
    };
    const entidadeId = row.tipo === 'Despesa'
      ? (original as ContasPagarResponse).fornecedorId ?? (original as ContasPagarResponse).funcionarioId
      : (original as ContasReceberResponse).clienteId;
    this.entidadeSelecionada = entidadeId ? { id: entidadeId, nome: row.ref } : null;
    this.incluirDialogVisible = true;
  }

  salvarConta(): void {
    const descricao = String(this.novaConta.descricao ?? '').trim();
    const valor = Number(this.novaConta.valor);
    const dataEmissao = this.dataLocal(this.novaConta.dataEmissao);
    const dataVencimento = this.dataLocal(this.novaConta.vencimento);

    if (!descricao || descricao.length > 255 || !Number.isFinite(valor) || valor <= 0 || Math.round(valor * 100) !== valor * 100 || !dataEmissao || !dataVencimento) {
      this.mensagens.add({
        severity: 'warn',
        summary: 'Dados inválidos',
        detail: 'Informe descrição, valor positivo com até duas casas decimais e datas válidas.'
      });
      return;
    }
    if (this.editingRow && !this.podeEditar(this.editingRow)) {
      this.mensagens.add({ severity: 'error', summary: 'Sem permissão', detail: 'Seu perfil não pode editar esta conta.' });
      return;
    }
    if (!this.editingRow && this.novaConta.tipo === 'Despesa' && !this.temPermissao('perm_contas_pagar_adicionar_contas_pagar')) return;
    if (!this.editingRow && this.novaConta.tipo === 'Receita' && !this.temPermissao('perm_contas_receber_adicionar_conta_receber')) return;
    const entidadeId = this.entidadeSelecionada?.id ? Number(this.entidadeSelecionada.id) : null;
    if (!this.editingRow && this.novaConta.tipo === 'Receita' && !entidadeId) {
      this.mensagens.add({ severity: 'warn', summary: 'Cliente obrigatório', detail: 'Selecione um cliente válido para a conta a receber.' });
      return;
    }
    if (this.editingRow?.tipo === 'Receita' &&
        Number((this.editingRow.__original as ContasReceberResponse).valorOriginal) !== valor &&
        !this.temPermissao('perm_contas_receber_permitir_alterar_valor')) {
      this.mensagens.add({ severity: 'error', summary: 'Valor protegido', detail: 'Seu perfil não pode alterar o valor deste título.' });
      return;
    }

    const original = this.editingRow?.__original;
    const common = {
      descricao,
      dataEmissao,
      dataVencimento,
      valorOriginal: valor,
      status: original?.status ?? StatusTitulo.ABERTO,
      tipoTitulo: original?.tipoTitulo ?? TipoTitulo.OUTROS,
      centroCustoId: this.novaConta.centroCustoId ?? undefined,
      planoContasId: this.novaConta.planoContaId ?? undefined,
      contaBancariaId: this.novaConta.contaBancariaId ?? undefined,
      formaPagamentoId: this.novaConta.formaPagamentoId ?? undefined,
      observacoes: String(this.novaConta.observacoes ?? '').trim() || undefined,
    };

    let requisicao: Observable<unknown>;
    if (this.novaConta.tipo === 'Despesa') {
      const atual = original as ContasPagarResponse | undefined;
      const dados: ContasPagarRequest = {
        ...common,
        fornecedorId: atual?.fornecedorId ?? entidadeId ?? undefined,
        funcionarioId: atual?.funcionarioId,
        tipoFavorecido: atual?.funcionarioId && !atual.fornecedorId
          ? 'FUNCIONARIO'
          : (atual?.fornecedorId || entidadeId ? 'FORNECEDOR' : undefined),
        tipoDocumentoId: atual?.tipoDocumentoId,
        valorAcrescimoDesconto: atual?.valorAcrescimoDesconto,
        grupoId: atual?.grupoId,
        etiquetaId: atual?.etiquetaId,
        numeroDocumento: atual?.numeroDocumento,
        valorPago: atual?.valorPago,
        dataPagamento: atual?.dataPagamento,
        numeroTitulo: atual?.numeroTitulo || ('CP-' + Date.now()),
        codigoBarras: atual?.codigoBarras
      };
      requisicao = this.editingRow
        ? this.service.updatePagar(this.editingRow.id, dados)
        : this.service.createPagar(dados);
    } else {
      const atual = original as ContasReceberResponse | undefined;
      const dados: ContasReceberRequest = {
        ...common,
        clienteId: atual?.clienteId ?? entidadeId ?? 0,
        faturaId: atual?.faturaId,
        valorRecebido: atual?.valorRecebido,
        valorJuros: atual?.valorJuros,
        valorMulta: atual?.valorMulta,
        valorDesconto: atual?.valorDesconto,
        saldoDevedor: atual?.saldoDevedor,
        dataRecebimento: atual?.dataRecebimento,
        numeroTitulo: atual?.numeroTitulo || ('CR-' + Date.now()),
        numeroDocumento: atual?.numeroDocumento,
        tipoFavorecido: atual?.tipoFavorecido || 'CLIENTE',
        seguradoraId: atual?.seguradoraId,
        valorAcrescimoDesconto: atual?.valorAcrescimoDesconto,
        valorTarifa: atual?.valorTarifa,
        etiquetaId: atual?.etiquetaId,
        tipoDocumentoId: atual?.tipoDocumentoId
      };
      requisicao = this.editingRow
        ? this.service.updateReceber(this.editingRow.id, dados)
        : this.service.createReceber(dados);
    }

    this.salvando = true;
    requisicao.pipe(finalize(() => this.salvando = false)).subscribe({
      next: () => {
        this.mensagens.add({ severity: 'success', summary: 'Conta salva', detail: 'O lançamento foi persistido com sucesso.' });
        this.incluirDialogVisible = false;
        this.editingRow = null;
        this.entidadeSelecionada = null;
        this.carregarDados();
      },
      error: (err: any) => this.mensagens.add({
        severity: 'error',
        summary: 'Falha ao salvar',
        detail: err?.error?.message || 'Não foi possível salvar o lançamento. Confira os campos e tente novamente.'
      })
    });
  }

  private carregarPaginas<T>(consultar: (pagina: number) => Observable<Pagina<T>>): Observable<T[]> {
    return consultar(0).pipe(switchMap(primeira => {
      const demais = Array.from({ length: Math.max(0, primeira.totalPages - 1) }, (_, indice) => consultar(indice + 1));
      if (!demais.length) return of(primeira.content || []);
      return forkJoin([of(primeira), ...demais]).pipe(map(paginas => paginas.flatMap(pagina => pagina.content || [])));
    }));
  }

  carregarDados(): void {
    if (this.vencInicio && this.vencFim && this.vencInicio > this.vencFim) {
      this.mensagens.add({ severity: 'warn', summary: 'Intervalo inválido', detail: 'O início do vencimento deve ser anterior ou igual ao fim.' });
      return;
    }
    this.loading = true;
    this.selectedRows = [];
    const dataInicio = this.vencInicio ? this.dataLocal(this.vencInicio) : undefined;
    const dataFim = this.vencFim ? this.dataLocal(this.vencFim) : undefined;
    const tamanhoPagina = 100;

    forkJoin({
      pagar: this.podeVerPagar
        ? this.carregarPaginas(pagina => this.service.listPagar({ page: pagina, size: tamanhoPagina, dataInicio, dataFim }))
        : of([] as ContasPagarResponse[]),
      receber: this.podeVerReceber
        ? this.carregarPaginas(pagina => this.service.listReceber({ page: pagina, size: tamanhoPagina, dataInicio, dataFim }))
        : of([] as ContasReceberResponse[])
    }).subscribe({
      next: ({ pagar, receber }) => {
        const listaPagar: UnifiedRow[] = pagar.map((conta: ContasPagarResponse) => {
          const valorPago = Number(conta.valorPago || 0);
          const valorPendente = Number(conta.saldoDevedor ?? Math.max(0, Number(conta.valorOriginal) - valorPago));
          return {
            chave: 'pagar:' + conta.id,
            id: conta.id,
            tipo: 'Despesa',
            numero: conta.numeroDocumento || conta.numeroTitulo || '-',
            descricao: conta.descricao,
            ref: conta.fornecedorId ? 'Fornecedor #' + conta.fornecedorId : 'Funcionário #' + (conta.funcionarioId || '-'),
            venc: conta.dataVencimento,
            pagamento: conta.dataPagamento,
            valor: Number(conta.valorOriginal || 0),
            valorPg: valorPago,
            valorPendente,
            status: conta.status,
            contaBancariaId: conta.contaBancariaId,
            centroCustoId: conta.centroCustoId,
            planoContasId: conta.planoContasId,
            formaPagamentoId: conta.formaPagamentoId,
            __original: conta
          };
        });
        const listaReceber: UnifiedRow[] = receber.map((conta: ContasReceberResponse) => {
          const valorPago = Number(conta.valorRecebido || 0);
          const valorPendente = Number(conta.saldoDevedor ?? Math.max(0, Number(conta.valorOriginal) - valorPago));
          return {
            chave: 'receber:' + conta.id,
            id: conta.id,
            tipo: 'Receita',
            numero: conta.faturaNumero || conta.numeroTitulo || '-',
            descricao: conta.descricao,
            ref: conta.faturaId ? 'Fatura #' + conta.faturaId : 'Cliente #' + conta.clienteId,
            venc: conta.dataVencimento,
            pagamento: conta.dataRecebimento,
            valor: Number(conta.valorOriginal || 0),
            valorPg: valorPago,
            valorPendente,
            status: conta.status,
            contaBancariaId: conta.contaBancariaId,
            centroCustoId: conta.centroCustoId,
            planoContasId: conta.planoContasId,
            formaPagamentoId: conta.formaPagamentoId,
            __original: conta
          };
        });
        this.rows = [...listaReceber, ...listaPagar].sort((a, b) =>
          a.venc.localeCompare(b.venc) || a.tipo.localeCompare(b.tipo) || a.id - b.id
        );
        this.calcularTotais();
        this.loading = false;
      },
      error: (err: any) => {
        this.loading = false;
        this.mensagens.add({
          severity: 'error',
          summary: 'Falha ao carregar contas',
          detail: err?.error?.message || 'Não foi possível carregar os lançamentos do período selecionado.'
        });
      }
    });
  }

  private somaValores(valores: number[]): number {
    return Math.round(valores.reduce((total, valor) => total + valor, 0) * 100) / 100;
  }

  calcularTotais(): void {
    this.totalReceber = this.somaValores(this.rows.filter(row => row.tipo === 'Receita' && this.emAberto(row)).map(row => row.valorPendente));
    this.totalPagar = this.somaValores(this.rows.filter(row => row.tipo === 'Despesa' && this.emAberto(row)).map(row => row.valorPendente));
    this.totalRecebido = this.somaValores(this.rows.filter(row => row.tipo === 'Receita').map(row => row.valorPg));
    this.totalPago = this.somaValores(this.rows.filter(row => row.tipo === 'Despesa').map(row => row.valorPg));
  }

  private emAberto(row: UnifiedRow): boolean {
    return row.status === StatusTitulo.ABERTO || row.status === StatusTitulo.VENCIDO || row.status === StatusTitulo.PROTESTADO;
  }

  get filteredRows(): UnifiedRow[] {
    let result = [...this.rows];
    if (this.filtroTipo !== 'Todas') {
      switch (this.filtroTipo) {
        case 'Todas Quitado': result = result.filter(row => row.status === StatusTitulo.PAGO); break;
        case 'Todas Aberto': result = result.filter(row => this.emAberto(row)); break;
        case 'Todas Receita': result = result.filter(row => row.tipo === 'Receita'); break;
        case 'Todas Despesa': result = result.filter(row => row.tipo === 'Despesa'); break;
        case 'Despesa Quitado': result = result.filter(row => row.tipo === 'Despesa' && row.status === StatusTitulo.PAGO); break;
        case 'Despesa Aberto': result = result.filter(row => row.tipo === 'Despesa' && this.emAberto(row)); break;
        case 'Receita Quitado': result = result.filter(row => row.tipo === 'Receita' && row.status === StatusTitulo.PAGO); break;
        case 'Receita Aberto': result = result.filter(row => row.tipo === 'Receita' && this.emAberto(row)); break;
      }
    }

    if (this.vencInicio) {
      const inicio = this.dataLocal(this.vencInicio);
      result = result.filter(row => row.venc >= inicio);
    }
    if (this.vencFim) {
      const fim = this.dataLocal(this.vencFim);
      result = result.filter(row => row.venc <= fim);
    }
    if (this.filtroValor !== 'TODOS') {
      const id = Number(this.filtroValor);
      switch (this.buscarPor) {
        case 'conta': result = result.filter(row => row.contaBancariaId === id); break;
        case 'centroCusto': result = result.filter(row => row.centroCustoId === id); break;
        case 'planoContas': result = result.filter(row => row.planoContasId === id); break;
        case 'formaPagamento': result = result.filter(row => row.formaPagamentoId === id); break;
      }
    }
    return result;
  }

  podeLiquidar(row: UnifiedRow): boolean {
    return this.emAberto(row) && this.temPermissao(row.tipo === 'Despesa'
      ? 'perm_contas_pagar_liquidar_parcela_contas_pagar'
      : 'perm_contas_receber_liquidar_parcela_receber');
  }

  podeEditar(row: UnifiedRow): boolean {
    if (!this.emAberto(row)) return false;
    if (row.tipo === 'Receita' && row.valorPg > 0) return false;
    return this.temPermissao(row.tipo === 'Despesa'
      ? 'perm_contas_pagar_editar_contas_pagar'
      : 'perm_contas_receber_editar_conta_receber');
  }

  podeExcluir(row: UnifiedRow): boolean {
    if (!this.emAberto(row) || row.valorPg > 0) return false;
    return this.temPermissao(row.tipo === 'Despesa'
      ? 'perm_contas_pagar_excluir_parcela_pagar'
      : 'perm_contas_receber_excluir_parcela_conta_receber');
  }

  quitarContas(): void {
    const selecionadas = this.selectedRows.filter(row => this.podeLiquidar(row));
    if (!selecionadas.length) {
      this.mensagens.add({ severity: 'warn', summary: 'Quitação indisponível', detail: 'Selecione uma conta aberta que seu perfil possa liquidar.' });
      return;
    }
    this.selectedRows = selecionadas;
    this.quitarConfirmVisible = true;
  }

  private requestRecebimento(row: UnifiedRow): Observable<ContasReceberResponse> {
    const original = row.__original as ContasReceberResponse;
    const pagamento: ContasReceberRequest = {
      descricao: original.descricao,
      clienteId: original.clienteId,
      faturaId: original.faturaId,
      dataEmissao: original.dataEmissao,
      dataVencimento: original.dataVencimento,
      dataRecebimento: this.dataLocal(new Date()),
      valorOriginal: original.valorOriginal,
      valorRecebido: row.valorPendente,
      valorJuros: 0,
      valorMulta: 0,
      valorDesconto: 0,
      saldoDevedor: row.valorPendente,
      status: original.status,
      tipoTitulo: original.tipoTitulo,
      formaPagamentoId: original.formaPagamentoId,
      contaBancariaId: original.contaBancariaId,
      centroCustoId: original.centroCustoId,
      planoContasId: original.planoContasId,
      observacoes: original.observacoes,
      numeroTitulo: original.numeroTitulo,
      numeroDocumento: original.numeroDocumento,
      tipoFavorecido: original.tipoFavorecido,
      seguradoraId: original.seguradoraId,
      valorAcrescimoDesconto: original.valorAcrescimoDesconto,
      valorTarifa: original.valorTarifa,
      etiquetaId: original.etiquetaId,
      tipoDocumentoId: original.tipoDocumentoId
    };
    return this.service.receberTitulo(row.id, pagamento);
  }

  confirmarQuitar(): void {
    if (this.processandoQuitacao || !this.selectedRows.length) return;
    this.processandoQuitacao = true;
    const resultados = this.selectedRows.map(row => {
      const requisicao: Observable<unknown> = row.tipo === 'Despesa'
        ? this.service.quitarPagar(row.id)
        : this.requestRecebimento(row);
      return requisicao.pipe(map(() => true), catchError(() => of(false)));
    });
    forkJoin(resultados).pipe(finalize(() => this.processandoQuitacao = false)).subscribe(concluidos => {
      const totalConcluido = concluidos.filter(Boolean).length;
      const totalFalhou = concluidos.length - totalConcluido;
      if (totalConcluido && !totalFalhou) {
        this.mensagens.add({ severity: 'success', summary: 'Contas quitadas', detail: totalConcluido + ' lançamento(s) liquidado(s).' });
      } else if (totalConcluido) {
        this.mensagens.add({ severity: 'warn', summary: 'Quitação parcial', detail: totalConcluido + ' de ' + concluidos.length + ' lançamentos foram liquidados; recarregue e confira os demais.' });
      } else {
        this.mensagens.add({ severity: 'error', summary: 'Falha na quitação', detail: 'Nenhum lançamento foi liquidado. Confira o caixa e as permissões.' });
      }
      this.quitarConfirmVisible = false;
      this.selectedRows = [];
      this.carregarDados();
    });
  }

  getStatusSeverity(status: StatusTitulo): 'success' | 'info' | 'warn' | 'danger' | 'secondary' | 'contrast' | undefined {
    switch (status) {
      case StatusTitulo.PAGO: return 'success';
      case StatusTitulo.ABERTO: return 'warn';
      case StatusTitulo.VENCIDO:
      case StatusTitulo.PROTESTADO: return 'danger';
      case StatusTitulo.CANCELADO: return 'secondary';
      default: return 'info';
    }
  }

  isVencido(row: UnifiedRow): boolean {
    if (row.status === StatusTitulo.PAGO || row.status === StatusTitulo.CANCELADO || !row.venc) return false;
    const vencimento = this.paraDataPicker(row.venc);
    const hoje = new Date();
    hoje.setHours(0, 0, 0, 0);
    return !!vencimento && vencimento < hoje;
  }

  formatDate(dateStr?: string): string {
    if (!dateStr) return '-';
    const date = this.paraDataPicker(dateStr);
    return date ? date.toLocaleDateString('pt-BR') : '-';
  }

  getDisplayName(item: any): string {
    if (!item) return '';
    return item.nome || item.nomeFantasia || item.razaoSocial || item.nomeCompleto || item.pessoaNome || ('ID: ' + item.id);
  }

  excluirConta(row: UnifiedRow): void {
    if (!this.podeExcluir(row)) {
      this.mensagens.add({ severity: 'warn', summary: 'Exclusão indisponível', detail: 'Somente contas abertas e autorizadas podem ser excluídas.' });
      return;
    }
    this.confirmacao.confirm({
      title: 'Excluir lançamento financeiro?',
      message: 'A conta "' + row.descricao + '" será removida da empresa. A operação é permitida somente enquanto não houver pagamento ou recebimento.',
      confirmText: 'Excluir conta',
      cancelText: 'Cancelar',
      type: 'danger'
    }).pipe(take(1)).subscribe(confirmado => {
      if (!confirmado) return;
      const requisicao = row.tipo === 'Despesa'
        ? this.service.deletePagar(row.id)
        : this.service.deleteReceber(row.id);
      requisicao.subscribe({
        next: () => {
          this.mensagens.add({ severity: 'success', summary: 'Conta excluída', detail: 'O lançamento foi removido.' });
          this.carregarDados();
        },
        error: (err: any) => this.mensagens.add({
          severity: 'error',
          summary: 'Falha ao excluir',
          detail: err?.error?.message || 'Não foi possível excluir o lançamento.'
        })
      });
    });
  }

  private dataLocal(data: Date | string | null | undefined): string {
    if (!data) return '';
    if (typeof data === 'string') return data.slice(0, 10);
    if (Number.isNaN(data.getTime())) return '';
    const ano = data.getFullYear();
    const mes = String(data.getMonth() + 1).padStart(2, '0');
    const dia = String(data.getDate()).padStart(2, '0');
    return ano + '-' + mes + '-' + dia;
  }

  private paraDataPicker(data?: string | null): Date | null {
    if (!data) return null;
    const texto = data.slice(0, 10);
    const partes = texto.split('-').map(Number);
    if (partes.length !== 3 || partes.some(parte => !Number.isFinite(parte))) return null;
    return new Date(partes[0], partes[1] - 1, partes[2]);
  }
}
