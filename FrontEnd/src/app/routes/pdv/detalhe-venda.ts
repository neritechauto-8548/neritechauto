import { CommonModule, DatePipe } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { OrdemServicoService } from '../os/ordem-servico.service';
import { FinanceiroService } from '../financeiro/financeiro.service';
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
  readonly id = Number(this.rota.snapshot.paramMap.get('id'));
  venda: any;
  itens: any[] = [];
  parcelas: any[] = [];
  aba: 'geral' | 'fiscal' | 'financeiro' = 'geral';
  loading = true;
  erro = '';
  imprimindo = false;
  processando = false;
  get valorFinanceiro(): number { return this.parcelas.reduce((total, parcela) => total + Number(parcela.valorOriginal ?? 0), 0); }
  get valorPendente(): number { return this.parcelas.reduce((total, parcela) => total + Number(parcela.saldoDevedor ?? 0), 0); }
  formatarMoeda(valor: number | string | null | undefined): string {
    const numero = Number(valor);
    return Number.isFinite(numero)
      ? new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(numero)
      : '—';
  }

  ngOnInit(): void {
    if (!Number.isSafeInteger(this.id) || this.id <= 0) { this.erro = 'Identificador da venda inválido.'; this.loading = false; return; }
    this.osService.getById(this.id).subscribe({
      next: venda => {
        this.venda = venda;
        this.loading = false;
        this.osService.getProdutos(this.id).subscribe({ next: itens => this.itens = itens ?? [], error: () => this.itens = [] });
        this.financeiroService.listReceber({ termo: venda.numeroOS, page: 0, size: 100 }).subscribe({
          next: page => this.parcelas = (page.content ?? []).filter((p: any) => p.numeroTitulo === venda.numeroOS || p.descricao?.includes(venda.numeroOS)),
          error: () => this.parcelas = [],
        });
      },
      error: () => { this.erro = 'Não foi possível consultar esta venda. Ela pode não existir ou não pertencer à empresa da sessão.'; this.loading = false; },
    });
  }

  imprimir(modelo: 'a4' | 'bobina' | 'termo-lgpd' = 'a4'): void {
    this.imprimindo = true;
    this.osService.imprimirVendaDireta(this.id, modelo).subscribe({
      next: pdf => { const url = URL.createObjectURL(pdf); window.open(url, '_blank', 'noopener'); setTimeout(() => URL.revokeObjectURL(url), 60_000); this.imprimindo = false; },
      error: () => { this.erro = 'Não foi possível gerar o comprovante da venda.'; this.imprimindo = false; },
    });
  }

  autorizar(): void {
    if (!window.confirm('Autorizar esta venda? A autorização baixa o estoque e gera o título financeiro.')) return;
    this.processando = true;
    this.osService.autorizarVendaBalcao(this.id).subscribe({
      next: venda => { this.venda = venda; this.processando = false; this.carregarFinanceiro(); },
      error: err => { this.erro = err?.error?.message || 'Não foi possível autorizar a venda.'; this.processando = false; },
    });
  }

  cancelar(): void {
    if (!window.confirm('Cancelar esta venda? O histórico será preservado e o estoque será estornado quando aplicável.')) return;
    this.processando = true;
    this.osService.cancelarVendaBalcao(this.id).subscribe({
      next: venda => { this.venda = venda; this.processando = false; this.carregarFinanceiro(); },
      error: err => { this.erro = err?.error?.message || 'Não foi possível cancelar a venda.'; this.processando = false; },
    });
  }

  private carregarFinanceiro(): void {
    this.financeiroService.listReceber({ termo: this.venda.numeroOS, page: 0, size: 100 }).subscribe({
      next: page => this.parcelas = (page.content ?? []).filter((p: any) => p.numeroTitulo === this.venda.numeroOS || p.descricao?.includes(this.venda.numeroOS)),
      error: () => this.parcelas = [],
    });
  }
}
