import { AbasGestaoPessoas } from '../../configuracoes/abas-gestao-pessoas';
import {
  Component, DestroyRef, OnDestroy, OnInit, TemplateRef, ViewChild, ViewContainerRef, inject,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { A11yModule } from '@angular/cdk/a11y';
import { Overlay, OverlayModule, OverlayRef } from '@angular/cdk/overlay';
import { TemplatePortal } from '@angular/cdk/portal';
import { ConfirmationService } from '@shared/services/confirmation.service';
import { MessageService } from 'primeng/api';
import { Observable, Subject, Subscription, debounceTime } from 'rxjs';
import { RelatoriosService } from '../../relatorios/relatorios.service';
import { ComissaoFinanceiraService, ComissaoLinha, FiltrosComissoes, PlanoContaComissao } from './comissao-financeira.service';

@Component({
  standalone: true,
  selector: 'app-comissoes',
  templateUrl: './comissoes.html',
  styleUrls: ['./comissoes.scss'],
  imports: [CommonModule, FormsModule, AbasGestaoPessoas, A11yModule, OverlayModule]
})
export class ComissoesComponent implements OnInit, OnDestroy {
  @ViewChild('filtroPortal', { static: true }) private filtroPortal!: TemplateRef<unknown>;
  @ViewChild('quitacaoPortal', { static: true }) private quitacaoPortal!: TemplateRef<unknown>;
  private service = inject(ComissaoFinanceiraService);
  private relatorios = inject(RelatoriosService);
  private readonly mensagens = inject(MessageService);
  private readonly confirmation = inject(ConfirmationService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly overlay = inject(Overlay);
  private readonly viewContainer = inject(ViewContainerRef);
  private drawerRef?: OverlayRef;
  private listSub?: Subscription;
  private planosSub?: Subscription;
  private readonly alteracoesBusca = new Subject<string>();
  private readonly assinaturaBusca = this.alteracoesBusca.pipe(debounceTime(320))
    .subscribe(() => this.pesquisar());
  alterarBusca(valor: string): void { this.busca = valor; this.alteracoesBusca.next(valor); }
  acompanharComissao(_indice: number, item: ComissaoLinha): number { return item.id; }
  hoje = this.localDate(new Date());
  empresaExibicao = 'Empresa autenticada';
  empresaCnpjExibicao = '';
  erroFiltros = '';
  fecharFiltros(): void { this.drawerRef?.detach(); this.erroFiltros = ''; }
  formatarValor(valor: number | null | undefined): string {
    return valor == null ? '—' : Number(valor).toLocaleString('pt-BR', {
      minimumFractionDigits: 2, maximumFractionDigits: 2
    });
  }
  registros: ComissaoLinha[] = [];
  selecionados = new Set<number>();
  lote = false;
  idsQuitacao: number[] = [];
  selecionar(id: number, marcado: boolean): void { if(marcado)this.selecionados.add(id);else this.selecionados.delete(id); }
  selecionarTodos(marcado: boolean): void { this.selecionados.clear(); if(marcado) this.registros.filter(x => !x.pago).forEach(x => this.selecionados.add(x.id)); }
  get totalSelecionaveis(): number { return this.registros.filter(x => !x.pago).length; }
  get todosSelecionados(): boolean { return this.totalSelecionaveis>0 && this.registros.filter(x => !x.pago).every(x => this.selecionados.has(x.id)); }
  abrirQuitacaoLote(): void {
    if (!this.selecionados.size || this.busy || this.loading) return;
    this.prepararQuitacao([...this.selecionados], true);
  }
  loading = false;
  busy = false;
  pdfLoading = false;
  error = '';
  busca = '';
  filtros: FiltrosComissoes = {};
  rascunho: { os: string; paga: string; cliente: string; placa: string; inicio: string; fim: string } = {
    os: '', paga: '', cliente: '', placa: '', inicio: '', fim: ''
  };
  pagina = 0;
  total = 0;
  totalPaginas = 1;
  dataPagamento = '';
  observacao = '';
  operacaoErro = '';
  gerarContaPagar = false;
  planoContaId: number | null = null;
  tipoDocumento = '';
  planosContas: PlanoContaComissao[] = [];
  carregandoPlanos = false;
  erroPlanos = false;
  get planoSelecionado(): boolean { return !this.gerarContaPagar || (!!this.planoContaId && !!this.tipoDocumento); }
  aoMarcarConta(gerar = this.gerarContaPagar): void {
    this.gerarContaPagar = gerar;
    this.planosSub?.unsubscribe();
    if (!this.gerarContaPagar) {
      this.planoContaId = null;
      this.tipoDocumento = '';
      this.carregandoPlanos = false;
      this.operacaoErro = '';
      return;
    }
    this.carregandoPlanos = true;
    this.erroPlanos = false;
    this.planosContas = [];
    this.operacaoErro = '';
    this.planosSub = this.service.listarPlanos().subscribe({
      next: lista => { this.planosContas = lista; this.carregandoPlanos = false; },
      error: () => { this.carregandoPlanos = false; this.erroPlanos = true; }
    });
  }

  ngOnInit(): void { this.carregar(); }
  ngOnDestroy(): void {
    this.listSub?.unsubscribe();
    this.planosSub?.unsubscribe();
    this.assinaturaBusca.unsubscribe();
    this.alteracoesBusca.complete();
    this.drawerRef?.dispose();
  }

  carregar(): void {
    this.listSub?.unsubscribe();
    this.loading = true; this.error = '';
    const filters = { ...this.filtros, nome: this.busca.trim() || undefined };
    this.listSub = this.service.listar(filters, this.pagina, 20).subscribe({
      next: page => {
        this.totalPaginas = Math.max(1, page.totalPages ?? 1);
        if (this.pagina >= this.totalPaginas) {
          this.pagina = this.totalPaginas - 1;
          this.carregar();
          return;
        }
        this.registros = page.content ?? [];
        this.empresaExibicao = this.registros.find(r => !!r.empresaNome)?.empresaNome || this.empresaExibicao;
        this.empresaCnpjExibicao = this.registros.find(r => !!r.empresaCnpj)?.empresaCnpj || this.empresaCnpjExibicao;
        this.selecionados.clear();
        this.total = page.totalElements ?? 0;
        this.loading = false;
      },
      error: err => {
        this.registros = [];
        this.selecionados.clear();
        this.total = 0;
        this.totalPaginas = 1;
        this.loading = false;
        this.error = err.status === 403 ? 'Você não possui permissão para consultar comissões.'
          : 'Falha ao consultar comissões desta empresa.';
      }
    });
  }
  pesquisar(): void { this.pagina = 0; this.carregar(); }
  mudarPagina(delta: number): void {
    const nova = this.pagina + delta;
    if (nova < 0 || nova >= this.totalPaginas || this.loading) return;
    this.pagina = nova; this.carregar();
  }
  abrirFiltros(): void {
    this.rascunho = {
      os: this.filtros.numeroOs || '',
      paga: this.filtros.paga === undefined ? '' : String(this.filtros.paga),
      cliente: this.filtros.cliente || '', placa: this.filtros.placa || '',
      inicio: this.filtros.inicio || '', fim: this.filtros.fim || ''
    };
    this.erroFiltros = '';
    this.abrirPainel(this.filtroPortal);
  }
  aplicarFiltros(): void {
    const os = this.rascunho.os.trim();
    if (this.rascunho.inicio && this.rascunho.fim && this.rascunho.inicio > this.rascunho.fim) {
      this.erroFiltros = 'Data inicial não pode ser posterior à final.'; return;
    }
    this.error = ''; this.erroFiltros = '';
    this.filtros = {
      numeroOs: os || undefined,
      paga: this.rascunho.paga === '' ? undefined : this.rascunho.paga === 'true',
      cliente: this.rascunho.cliente.trim() || undefined, placa: this.rascunho.placa.trim() || undefined,
      inicio: this.rascunho.inicio || undefined,
      fim: this.rascunho.fim || undefined
    };
    this.fecharFiltros();
    this.pesquisar();
  }
  limparFiltros(): void {
    this.rascunho = { os: '', paga: '', cliente: '', placa: '', inicio: '', fim: '' };
    this.filtros = {};
    this.busca = '';
    this.fecharFiltros();
    this.pesquisar();
  }
  private abrirPainel(template: TemplateRef<unknown>): void {
    this.drawerRef ??= this.overlay.create({
      panelClass: 'nt-comissoes-painel',
      positionStrategy: this.overlay.position().global().top('0').left('0'),
      scrollStrategy: this.overlay.scrollStrategies.block()
    });
    this.drawerRef.attach(new TemplatePortal(template, this.viewContainer));
  }

  abrirQuitacao(linha: ComissaoLinha): void {
    if (!linha.pago && !this.busy) this.prepararQuitacao([linha.id], false);
  }

  private prepararQuitacao(ids: number[], lote: boolean): void {
    this.idsQuitacao = ids;
    this.lote = lote;
    this.observacao = '';
    this.dataPagamento = this.hoje = this.localDate(new Date());
    this.operacaoErro = '';
    this.gerarContaPagar = false;
    this.planoContaId = null;
    this.tipoDocumento = '';
    this.carregandoPlanos = false;
    this.abrirPainel(this.quitacaoPortal);
  }

  fecharOperacao(): void {
    if (this.busy) return;
    this.planosSub?.unsubscribe();
    this.drawerRef?.detach();
    this.idsQuitacao = [];
  }

  confirmarOperacao(): void {
    if (!this.idsQuitacao.length || this.busy || this.carregandoPlanos) return;
    if (!this.dataPagamento || this.dataPagamento > this.localDate(new Date())) {
      this.operacaoErro = 'Informe a data real do pagamento, até hoje.';
      return;
    }
    if (!this.planoSelecionado) {
      this.operacaoErro = 'Selecione plano de contas e tipo de documento.';
      return;
    }
    this.busy = true;
    this.operacaoErro = '';
    const opcoes = {
      gerarContaPagar: this.gerarContaPagar,
      planoContaId: this.gerarContaPagar ? this.planoContaId ?? undefined : undefined,
      tipoDocumento: this.gerarContaPagar ? this.tipoDocumento : undefined
    };
    const operacao: Observable<unknown> = this.lote
      ? this.service.quitarLote(this.idsQuitacao, this.dataPagamento, this.observacao, opcoes)
      : this.service.processarQuitacao(this.idsQuitacao[0], this.dataPagamento, this.observacao, opcoes);
    operacao.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        const detalhe = this.gerarContaPagar
          ? 'A conta a pagar fica em aberto para pagamento no financeiro.'
          : undefined;
        this.busy = false;
        this.fecharOperacao();
        this.selecionados.clear();
        this.mensagens.add({ severity: 'success', summary: 'Quitação registrada.', detail: detalhe });
        this.carregar();
      },
      error: () => { this.busy = false; }
    });
  }

  abrirEstorno(linha: ComissaoLinha): void {
    if (this.busy || !linha.pago) return;
    this.confirmation.confirm({
      title: 'Estornar comissão',
      message: `Deseja estornar a quitação de “${linha.funcionarioNome}”? A comissão voltará para pendente e a conta a pagar vinculada será cancelada se estiver em aberto.`,
      confirmText: 'Estornar',
      cancelText: 'Cancelar',
      type: 'danger'
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(confirmado => {
      if (!confirmado || this.busy) return;
      this.busy = true;
      this.service.estornar(linha.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: () => {
          this.busy = false;
          this.mensagens.add({ severity: 'success', summary: 'Quitação estornada.' });
          this.carregar();
        },
        error: () => { this.busy = false; }
      });
    });
  }

  private localDate(d: Date): string {
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-'
      + String(d.getDate()).padStart(2, '0');
  }
  imprimirRelatorio(): void {
    if (this.pdfLoading) return;
    this.pdfLoading = true;
    const { inicio, fim, ...filtros } = this.filtros;
    const payload = Object.fromEntries(Object.entries({
      ...filtros, nome: this.busca.trim(), dataInicio: inicio, dataFim: fim
    }).filter(([, valor]) => valor != null && valor !== ''));
    this.relatorios.gerarRelatorio('comissoes', payload).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: blob => { this.pdfLoading = false; this.relatorios.abrirBlobEmNovaAba(blob); },
      error: () => { this.pdfLoading = false; }
    });
  }
}
