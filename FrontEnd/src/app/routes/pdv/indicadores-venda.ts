import { CommonModule, CurrencyPipe } from '@angular/common';
import { Component, inject, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { OrdemServicoService } from '../os/ordem-servico.service';
import { LocalStorageService } from '@shared/services/storage.service';

@Component({
  standalone: true,
  selector: 'app-indicadores-venda-direta',
  imports: [CommonModule, FormsModule, RouterLink, CurrencyPipe],
  templateUrl: './indicadores-venda.html',
  styleUrl: './indicadores-venda.scss',
})
export class IndicadoresVendaDireta implements OnInit {
  private readonly osService = inject(OrdemServicoService);
  private readonly storage = inject(LocalStorageService);
  readonly empresaId = Number(this.storage.get('tenantId')) || 0;
  inicio = this.dataISO(new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  fim = this.dataISO(new Date());
  vendas: any[] = [];
  carregando = true;
  erro = '';
  totalPaginas = 1;

  ngOnInit(): void { this.carregarTodasAsPaginas(0, []); }

  private carregarTodasAsPaginas(pagina: number, acumulado: any[]): void {
    this.osService.list({ page: pagina, size: 100, tipo: 'VENDA_PRODUTO' }).subscribe({
      next: resposta => {
        const linhas = [...acumulado, ...(resposta.content ?? [])];
        this.totalPaginas = resposta.totalPages ?? (resposta.content?.length ? pagina + 1 : 1);
        if (pagina + 1 < this.totalPaginas) { this.carregarTodasAsPaginas(pagina + 1, linhas); return; }
        this.vendas = linhas;
        this.carregando = false;
      },
      error: () => { this.erro = 'Não foi possível carregar os indicadores de venda direta.'; this.carregando = false; },
    });
  }

  get vendasPeriodo(): any[] {
    const inicio = this.inicio ? new Date(`${this.inicio}T00:00:00`) : null;
    const fim = this.fim ? new Date(`${this.fim}T23:59:59`) : null;
    return this.vendas.filter(venda => {
      const data = venda.dataAbertura ? new Date(venda.dataAbertura) : null;
      return !!data && (!inicio || data >= inicio) && (!fim || data <= fim);
    });
  }
  get total(): number { return this.vendasPeriodo.reduce((n, v) => n + Number(v.valorTotal ?? 0), 0); }
  get autorizadas(): number { return this.somarPorSituacao('autoriz'); }
  get abertas(): number { return this.somarPorSituacao('abert'); }
  get canceladas(): number { return this.somarPorSituacao('cancel'); }
  get percentuais(): { abertas: number; autorizadas: number; canceladas: number } {
    const base = this.total || 1;
    return { abertas: this.abertas / base * 100, autorizadas: this.autorizadas / base * 100, canceladas: this.canceladas / base * 100 };
  }
  get setores(): string {
    const p = this.percentuais;
    return `conic-gradient(#2186e8 0 ${p.abertas}%, #39bd58 ${p.abertas}% ${p.abertas + p.autorizadas}%, #f04f59 ${p.abertas + p.autorizadas}% 100%)`;
  }
  private somarPorSituacao(prefixo: string): number {
    return this.vendasPeriodo.filter(v => String(v.statusNome ?? v.status?.nome ?? 'Aberta').toLocaleLowerCase('pt-BR').includes(prefixo))
      .reduce((n, v) => n + Number(v.valorTotal ?? 0), 0);
  }
  private dataISO(data: Date): string { return `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, '0')}-${String(data.getDate()).padStart(2, '0')}`; }
}
