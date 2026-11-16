import { CommonModule } from '@angular/common';
import { Component, inject, OnDestroy, OnInit, Pipe, PipeTransform, ViewContainerRef } from '@angular/core';
import { Overlay, OverlayRef } from '@angular/cdk/overlay';
import { ComponentPortal } from '@angular/cdk/portal';
import { CadastroOS } from '../cadastro-os/cadastro-os';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';

// Angular Material
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatButtonModule } from '@angular/material/button';

// PrimeNG
import { InputTextModule } from 'primeng/inputtext';

// Shared
import { OrdemServicoService } from '../ordem-servico.service';
import { OrdemServicoResponse } from '../models/os.models';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { NgxPermissionsService } from 'ngx-permissions';

@Pipe({ name: 'min', standalone: true })
export class MinPipe implements PipeTransform {
  transform(values: number[]): number {
    return Math.min(...values);
  }
}

@Component({
  selector: 'ordem-servico',
  standalone: true,
  templateUrl: './ordem-servico.html',
  styleUrls: ['./ordem-servico.scss'],
  imports: [
    CommonModule,
    FormsModule,
    RouterModule,
    InputTextModule,
    MatIconModule,
    MatMenuModule,
    MatButtonModule,
    ConfirmDialogModule,
    MinPipe,
  ],
  providers: [ConfirmationService],
})
export class OrdemServico implements OnInit, OnDestroy {
  private readonly sobreposicao = inject(Overlay);
  private readonly contextoVisual = inject(ViewContainerRef);
  private painelAbertura?: OverlayRef;
  selecaoHabilitada = true;
  readonly selecionadas = new Set<number>();
  readonly colunas = ['Nº OS', 'Veículo', 'Cliente', 'Preço', 'Situação', 'Tipo', 'Status', 'Etiqueta'];
  readonly colunasOcultas = new Set<number>();

  colunaVisivel(indice: number): boolean { return !this.colunasOcultas.has(indice); }
  alternarColuna(indice: number): void {
    if (this.colunasOcultas.has(indice)) this.colunasOcultas.delete(indice);
    else this.colunasOcultas.add(indice);
  }
  alternarSelecao(id: number): void {
    if (this.selecionadas.has(id)) this.selecionadas.delete(id);
    else this.selecionadas.add(id);
  }
  get todasSelecionadas(): boolean {
    return this.orders.length > 0 && this.orders.every(row => this.selecionadas.has(row.os));
  }
  selecionarPagina(): void {
    const limpar = this.todasSelecionadas;
    this.orders.forEach(row => limpar ? this.selecionadas.delete(row.os) : this.selecionadas.add(row.os));
  }
  alternarModoSelecao(): void {
    this.selecaoHabilitada = !this.selecaoHabilitada;
    if (!this.selecaoHabilitada) this.selecionadas.clear();
  }
  async alternarTelaCheia(elemento: HTMLElement): Promise<void> {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await elemento.requestFullscreen();
    } catch {
      this.messageService.add({ severity: 'warn', summary: 'Tela cheia indisponível', detail: 'O navegador não permitiu ampliar a tabela.' });
    }
  }
  ngOnDestroy(): void { this.painelAbertura?.dispose(); }
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly osService = inject(OrdemServicoService);
  private readonly messageService = inject(MessageService);
  private readonly confirmationService = inject(ConfirmationService);
  private readonly permissionsService = inject(NgxPermissionsService);

  // Filtro
  search = '';
  statusParam: string | null = null;

  // Dados
  orders: any[] = [];
  currentRow: any = null;

  // Paginação
  loading = false;
  totalItems = 0;
  first = 0;
  rows = 15;

  ngOnInit() {
    const qp = this.route.snapshot.queryParamMap;
    this.statusParam = qp.get('status');
    this.load();
  }

  onBuscar() {
    this.first = 0;
    this.load();
  }

  setCurrent(row: any) {
    this.currentRow = row;
  }

  podeExcluirOS(): boolean {
    return !!this.permissionsService.getPermission('OS_EXCLUIR');
  }

  excluirOS(row: any): void {
    if (!this.podeExcluirOS()) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Atenção',
        detail: 'Seu perfil não possui permissão para excluir esta ordem de serviço.',
      });
      return;
    }

    this.confirmationService.confirm({
      header: 'Excluir ordem de serviço',
      message: `Deseja excluir a OS ${row.numeroOS}? Esta ação não pode ser desfeita.`,
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Excluir',
      rejectLabel: 'Cancelar',
      acceptButtonStyleClass: 'p-button-danger',
      accept: () => this.osService.delete(row.os).subscribe({
        next: () => {
          this.messageService.add({ severity: 'success', summary: 'OS excluída', detail: `${row.numeroOS} foi removida.` });
          this.load();
        },
        error: (err: any) => this.messageService.add({
          severity: 'error',
          summary: 'Não foi possível excluir a OS',
          detail: err?.error?.message || 'Verifique os vínculos e tente novamente.',
        }),
      }),
    });
  }

  goPrev() {
    if (this.first >= this.rows) {
      this.first -= this.rows;
      this.load();
    }
  }

  goNext() {
    if (this.first + this.rows < this.totalItems) {
      this.first += this.rows;
      this.load();
    }
  }

  onCadastrar() {
    if (!this.permissionsService.getPermission('OS_INCLUIR')) {
      this.messageService.add({ 
        severity: 'warn', 
        summary: 'Atenção', 
        detail: 'Seu perfil não possui permissão para realizar esta operação.' 
      });
      return;
    }
    if (this.painelAbertura?.hasAttached()) return;
    const focoAnterior = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const painel = this.sobreposicao.create({
      hasBackdrop: true,
      backdropClass: 'nt-os-abertura-fundo',
      panelClass: 'nt-os-abertura-painel',
      width: '900px', maxWidth: '100vw', height: '100dvh',
      positionStrategy: this.sobreposicao.position().global().right('0').top('0'),
      scrollStrategy: this.sobreposicao.scrollStrategies.block(),
      disposeOnNavigation: true,
    });
    this.painelAbertura = painel;
    const fechar = () => { painel.dispose(); this.painelAbertura = undefined; focoAnterior?.focus(); };
    const componente = painel.attach(new ComponentPortal(CadastroOS, this.contextoVisual));
    componente.setInput('emPainel', true);
    componente.instance.fecharPainel.subscribe(fechar);
    painel.backdropClick().subscribe(fechar);
    painel.keydownEvents().subscribe(evento => { if (evento.key === 'Escape') { evento.preventDefault(); fechar(); } });
  }

  onCadastrarOrcamento() {
    if (!this.permissionsService.getPermission('OS_INCLUIR')) {
      this.messageService.add({ 
        severity: 'warn', 
        summary: 'Atenção', 
        detail: 'Seu perfil não possui permissão para realizar esta operação.' 
      });
      return;
    }
    this.router.navigate(['/os/cadastro'], { queryParams: { tipo: 'ORCAMENTO' } });
  }

  visualizarOS(row: any) {
    const numero = row?.os ?? row?.id ?? null;
    const url = numero ? `/os/visualizar-os/${numero}` : '/os/visualizar-os';
    setTimeout(() => this.router.navigateByUrl(url), 0);
  }

  editarOS(row: any) {
    if (!this.permissionsService.getPermission('OS_EDITAR')) {
      this.messageService.add({ 
        severity: 'warn', 
        summary: 'Atenção', 
        detail: 'Seu perfil não possui permissão para realizar esta operação.' 
      });
      return;
    }
    const id = row?.os ?? row?.id ?? null;
    if (id) this.router.navigate(['/os/cadastro', id]);
  }

  getStatusClass(statusNome: string, cor?: string): string {
    if (cor) return '';
    const n = (statusNome || '').toLowerCase();
    if (n.includes('aberta') || n.includes('aberto')) return 'bg-blue-50 text-blue-700 border-blue-200';
    if (n.includes('andamento')) return 'bg-amber-50 text-amber-700 border-amber-200';
    if (n.includes('conclu') || n.includes('finaliz')) return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    if (n.includes('cancel')) return 'bg-red-50 text-red-700 border-red-200';
    if (n.includes('orçamento') || n.includes('orcamento')) return 'bg-indigo-50 text-indigo-700 border-indigo-200';
    return 'bg-slate-100 text-slate-600 border-slate-200';
  }

  private load() {
    this.loading = true;
    const page = Math.floor(this.first / this.rows);
    const params: any = { page, size: this.rows, sort: 'numeroOS,desc', search: this.search, tipo: 'SERVICO' };
    if (this.statusParam) params.status = this.statusParam;

    this.osService.list(params).subscribe({
      next: (res) => {
        let list = res?.content || [];
        if (this.statusParam) {
          const target = this.statusParam.toUpperCase();
          list = list.filter(o => (o.statusNome || '').toUpperCase() === target);
        }
        this.orders = list.map(o => this.mapOS(o));
        this.totalItems = res?.totalElements || list.length;
        this.loading = false;
      },
      error: (err: any) => {
        this.orders = [];
        this.totalItems = 0;
        this.loading = false;
        this.messageService.add({
          severity: 'error',
          summary: 'Não foi possível carregar as ordens de serviço',
          detail: err?.error?.message || 'Verifique sua conexão e tente novamente.'
        });
      },
    });
  }

  private mapOS(o: OrdemServicoResponse) {
    let data = '', hora = '';
    if (o?.dataAbertura) {
      const date = new Date(o.dataAbertura);
      data = date.toLocaleDateString('pt-BR');
      hora = date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    }
    return {
      os: o?.id ?? 0,
      numeroOS: o?.numeroOS || '',
      placa: o?.placaVeiculo || '',
      cliente: o?.nomeCliente || 'Cliente N/A',
      veiculo: o?.nomeVeiculo || '',
      valorTotal: o?.valorTotal ?? null,
      tipoOS: o?.tipoOS || '',
      tipoLabel: this.getTipoLabel(o?.tipoOS),
      data, hora,
      statusNome: o?.statusNome || '',
      statusCor: o?.statusCor || ''
    };
  }

  private getTipoLabel(tipo?: string): string {
    const labels: Record<string, string> = {
      MANUTENCAO: 'Manutenção', REPARO: 'Reparo', REVISAO: 'Revisão',
      DIAGNOSTICO: 'Diagnóstico', ORCAMENTO: 'Orçamento', GARANTIA: 'Garantia',
      RECALL: 'Recall', VENDA_PRODUTO: 'Venda de produto', CORTESIA: 'Cortesia', PERDA_TOTAL: 'Perda total'
    };
    return tipo ? (labels[tipo] || tipo) : '—';
  }
}
