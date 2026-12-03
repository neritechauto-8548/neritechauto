import { CommonModule, DatePipe } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { MessageService } from 'primeng/api';
import { NgxPermissionsService } from 'ngx-permissions';
import { OrdemServicoService } from '../os/ordem-servico.service';
import { FinanceiroService } from '../financeiro/financeiro.service';
import { ConfirmationService } from '@shared/services/confirmation.service';
import { DataViewState, NeriTechIcon } from '@shared';

@Component({
  standalone: true,
  selector: 'app-detalhe-venda',
  imports: [CommonModule, RouterLink, NeriTechIcon, DataViewState, DatePipe],
  templateUrl: './detalhe-venda.html',
  styleUrl: './detalhe-venda.scss',
})
export class DetalheVenda implements OnInit {
  private readonly rota = inject(ActivatedRoute);
  private readonly osService = inject(OrdemServicoService);
  private readonly financeiroService = inject(FinanceiroService);
  private readonly confirmations = inject(ConfirmationService);
  private readonly messages = inject(MessageService);
  private readonly permissions = inject(NgxPermissionsService);

  readonly id = Number(this.rota.snapshot.paramMap.get('id'));
  venda: any;
  itens: any[] = [];
  parcelas: any[] = [];
  aba: 'geral' | 'fiscal' | 'financeiro' = 'geral';
  loading = true;
  erro = '';
  erroFinanceiro = '';
  financeiroLoading = false;
  imprimindo = false;
  processando = false;

  get podeEditar(): boolean { return this.temPermissao('perm_venda_editar_venda'); }
  get podeAutorizar(): boolean { return this.temPermissao('perm_venda_autorizar_venda'); }
  get podeCancelar(): boolean { return this.temPermissao('perm_venda_cancelar_venda'); }
  get podeImprimir(): boolean { return this.temPermissao('perm_venda_imprimir_venda'); }
  get valorFinanceiro(): number { return this.parcelas.reduce((total, parcela) => total + Number(parcela.valorOriginal ?? 0), 0); }
  get valorPendente(): number { return this.parcelas.reduce((total, parcela) => total + Number(parcela.saldoDevedor ?? 0), 0); }

  ngOnInit(): void {
    if (!Number.isSafeInteger(this.id) || this.id <= 0) {
      this.erro = 'Identificador da venda inválido.';
      this.loading = false;
      return;
    }
    this.carregarVenda();
  }

  formatarMoeda(valor: number | string | null | undefined): string {
    const numero = Number(valor);
    return Number.isFinite(numero)
      ? new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(numero)
      : '—';
  }

  imprimir(modelo: 'a4' | 'bobina' | 'termo-lgpd' = 'a4'): void {
    if (!this.podeImprimir || this.imprimindo) return;
    this.imprimindo = true;
    this.osService.imprimirVendaDireta(this.id, modelo).subscribe({
      next: pdf => {
        const url = URL.createObjectURL(pdf);
        const link = document.createElement('a');
        link.href = url;
        link.target = '_blank';
        link.rel = 'noopener';
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 60_000);
        this.imprimindo = false;
      },
      error: err => {
        this.erro = err?.error?.message || 'Não foi possível gerar o comprovante da venda.';
        this.imprimindo = false;
      },
    });
  }

  autorizar(): void {
    if (!this.podeAutorizar || this.processando) return;
    this.confirmations.confirm({
      title: 'Autorizar venda direta',
      message: 'A autorização baixa os itens do estoque e gera o título financeiro. Deseja continuar?',
      confirmText: 'Autorizar venda',
      cancelText: 'Voltar',
      type: 'warning',
      icon: 'warning',
    }).subscribe(confirmed => {
      if (!confirmed) return;
      this.processando = true;
      this.osService.autorizarVendaBalcao(this.id).subscribe({
        next: venda => {
          this.venda = venda;
          this.itens = venda.produtos ?? [];
          this.processando = false;
          this.erro = '';
          this.messages.add({ severity: 'success', summary: 'Venda autorizada', detail: 'Estoque e título financeiro foram processados.' });
          this.carregarFinanceiro();
        },
        error: err => {
          this.erro = err?.error?.message || 'Não foi possível autorizar a venda.';
          this.processando = false;
        },
      });
    });
  }

  cancelar(): void {
    if (!this.podeCancelar || this.processando) return;
    this.confirmations.confirm({
      title: 'Cancelar venda direta',
      message: 'O histórico será preservado e, se a venda estiver autorizada, o estoque e o título serão estornados. Deseja continuar?',
      confirmText: 'Cancelar venda',
      cancelText: 'Voltar',
      type: 'danger',
      icon: 'warning',
    }).subscribe(confirmed => {
      if (!confirmed) return;
      this.processando = true;
      this.osService.cancelarVendaBalcao(this.id).subscribe({
        next: venda => {
          this.venda = venda;
          this.itens = venda.produtos ?? [];
          this.processando = false;
          this.erro = '';
          this.messages.add({ severity: 'success', summary: 'Venda cancelada', detail: 'O cancelamento foi registrado.' });
          this.carregarFinanceiro();
        },
        error: err => {
          this.erro = err?.error?.message || 'Não foi possível cancelar a venda.';
          this.processando = false;
        },
      });
    });
  }

  private carregarVenda(): void {
    this.osService.getVendaDireta(this.id).subscribe({
      next: venda => {
        this.venda = venda;
        this.itens = venda.produtos ?? [];
        this.loading = false;
        if (venda.situacaoVenda === 'AUTORIZADA' || venda.situacaoVenda === 'CANCELADA') {
          this.carregarFinanceiro();
        }
      },
      error: err => {
        this.erro = err?.error?.message || 'Não foi possível consultar esta venda. Ela pode não existir ou não pertencer à empresa da sessão.';
        this.loading = false;
      },
    });
  }

  private carregarFinanceiro(): void {
    if (!this.venda) return;
    this.financeiroLoading = true;
    this.erroFinanceiro = '';
    this.financeiroService.listReceber({ termo: this.venda.numeroOS, page: 0, size: 100 }).subscribe({
      next: (response: any) => {
        const page = response?.data ?? response;
        this.parcelas = (page?.content ?? []).filter((parcela: any) =>
          parcela.numeroTitulo === this.venda.numeroOS || parcela.descricao?.includes(this.venda.numeroOS));
        this.financeiroLoading = false;
      },
      error: err => {
        this.parcelas = [];
        this.erroFinanceiro = err?.status === 403
          ? 'Seu perfil não tem acesso à consulta de contas a receber.'
          : 'Não foi possível consultar os títulos financeiros desta venda.';
        this.financeiroLoading = false;
      },
    });
  }

  private temPermissao(permissao: string): boolean {
    return !!this.permissions.getPermission('ADMIN') || !!this.permissions.getPermission(permissao);
  }
}
