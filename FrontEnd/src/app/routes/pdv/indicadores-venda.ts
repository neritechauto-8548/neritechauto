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
  indicadores: Array<{ situacaoVenda: string; quantidade: number; valorTotal: number }> = [];
  carregando = true;
  erro = '';

  ngOnInit(): void { this.carregar(); }

  carregar(): void {
    this.carregando = true;
    this.erro = '';
    this.osService.indicadoresVendasDiretas({ de: this.inicio || undefined, ate: this.fim || undefined }).subscribe({
      next: resposta => { this.indicadores = resposta ?? []; this.carregando = false; },
      error: () => { this.erro = 'Não foi possível carregar os indicadores para o período informado.'; this.indicadores = []; this.carregando = false; },
    });
  }

  get total(): number { return this.indicadores.reduce((n, item) => n + Number(item.valorTotal ?? 0), 0); }
  get autorizadas(): number { return this.somarPorSituacao('AUTORIZADA'); }
  get abertas(): number { return this.somarPorSituacao('ABERTA'); }
  get canceladas(): number { return this.somarPorSituacao('CANCELADA'); }
  get percentuais(): { abertas: number; autorizadas: number; canceladas: number } {
    const base = this.total || 1;
    return { abertas: this.abertas / base * 100, autorizadas: this.autorizadas / base * 100, canceladas: this.canceladas / base * 100 };
  }
  get setores(): string {
    const p = this.percentuais;
    return `conic-gradient(#2186e8 0 ${p.abertas}%, #39bd58 ${p.abertas}% ${p.abertas + p.autorizadas}%, #f04f59 ${p.abertas + p.autorizadas}% 100%)`;
  }
  private somarPorSituacao(situacao: string): number {
    return this.indicadores.filter(item => item.situacaoVenda === situacao)
      .reduce((n, item) => n + Number(item.valorTotal ?? 0), 0);
  }
  private dataISO(data: Date): string { return `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, '0')}-${String(data.getDate()).padStart(2, '0')}`; }
}
