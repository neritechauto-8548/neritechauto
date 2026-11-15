import { CommonModule } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs/operators';
import { RelatoriosService } from '../relatorios.service';

type Plano = { id: number; codigo: string; nome: string };
type Linha = { id: number; codigo: string; plano: string; tipo: string; data: string; situacao: string; documento: string; valor: number };

@Component({
  selector: 'app-relatorio-dre-planos', standalone: true, imports: [CommonModule, FormsModule],
  templateUrl: './relatorio-dre-planos.html', styleUrl: './relatorio-dre-planos.scss',
})
export class RelatorioDrePlanos implements OnInit {
  private readonly service = inject(RelatoriosService);
  opcoes: { empresaId: number; empresa: string; planos: Plano[] } = { empresaId: 0, empresa: '', planos: [] };
  dataInicio = this.mesInicial();
  dataFim = this.hoje();
  referencia: 'EMISSAO' | 'PAGAMENTO' = 'EMISSAO';
  situacao: 'ABERTA' | 'LIQUIDADA' | 'AMBAS' = 'AMBAS';
  planoIds: number[] = [];
  carregando = false;
  consultado = false;
  erro = '';
  resultado?: { linhas: Linha[]; totalReceitas: number; totalDespesas: number; resultado: number };

  ngOnInit(): void {
    this.service.drePlanosOpcoes().subscribe({
      next: (r: any) => this.opcoes = r?.data ?? r,
      error: (e: any) => this.erro = e.error?.message ?? 'Não foi possível carregar os planos de contas.',
    });
  }
  private parametros(): Record<string, unknown> { return { dataInicio: this.dataInicio, dataFim: this.dataFim, referencia: this.referencia, situacao: this.situacao, planoIds: this.planoIds }; }
  consultar(): void {
    this.erro = '';
    if (!this.dataInicio || !this.dataFim || this.dataInicio > this.dataFim) { this.erro = 'Informe um período válido.'; return; }
    const inicio = new Date(`${this.dataInicio}T12:00:00`), fim = new Date(`${this.dataFim}T12:00:00`);
    const max = new Date(inicio); max.setMonth(max.getMonth() + 12); max.setDate(max.getDate() - 1);
    if (fim > max) { this.erro = 'O período não pode exceder 12 meses.'; return; }
    this.carregando = true;
    this.service.drePlanos(this.parametros()).pipe(finalize(() => this.carregando = false)).subscribe({
      next: (r: any) => { this.resultado = r?.data ?? r; this.consultado = true; },
      error: (e: any) => this.erro = e.error?.message ?? 'Não foi possível consultar o DRE por planos.',
    });
  }
  exportarCsv(): void { this.erro = ''; this.carregando = true; this.service.drePlanosCsv(this.parametros()).pipe(finalize(() => this.carregando = false)).subscribe({ next: b => this.baixar(b, 'dre-por-planos-de-contas.csv'), error: (e: any) => this.erro = e.error?.message ?? 'Não foi possível exportar o CSV.' }); }
  baixarPdf(): void { if (!this.consultado) { this.erro = 'Visualize o relatório antes de baixar o PDF.'; return; } this.carregando = true; this.service.drePlanosPdf(this.parametros()).pipe(finalize(() => this.carregando = false)).subscribe({ next: b => this.baixar(b, 'dre-por-planos-de-contas.pdf'), error: (e: any) => this.erro = e.error?.message ?? 'Não foi possível gerar o PDF.' }); }
  resetar(): void { this.dataInicio = this.mesInicial(); this.dataFim = this.hoje(); this.referencia = 'EMISSAO'; this.situacao = 'AMBAS'; this.planoIds = []; this.resultado = undefined; this.consultado = false; this.erro = ''; }
  hoje(): string { return this.iso(new Date()); }
  periodoMes(): void { this.dataInicio = this.mesInicial(); this.dataFim = this.hoje(); }
  private mesInicial(): string { const d = new Date(); return this.iso(new Date(d.getFullYear(), d.getMonth(), 1)); }
  private iso(d: Date): string { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
  private baixar(blob: Blob, nome: string): void { const url = URL.createObjectURL(blob), link = document.createElement('a'); link.href = url; link.download = nome; link.click(); URL.revokeObjectURL(url); }
}
