import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { finalize } from 'rxjs/operators';
import { RelatoriosService } from '../relatorios.service';

type ContaBancaria = { id: number; nome: string };
type LinhaFluxo = { id: number; grupo: string; dataOrdenacao: string; dataReferencia: string; tipo: string; origem: string; documento: string; contaBancaria: string; situacao: string; entrada: number; saida: number; saldo: number };
type OpcoesFluxo = { empresaId: number; empresa: string; contasBancarias: ContaBancaria[] };

@Component({
  selector: 'app-relatorio-fluxo-caixa-grupo',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './relatorio-fluxo-caixa-grupo.html',
  styleUrl: './relatorio-fluxo-caixa-grupo.scss',
})
export class RelatorioFluxoCaixaGrupo implements OnInit, OnDestroy {
  private readonly relatorios = inject(RelatoriosService);
  private readonly sanitizador = inject(DomSanitizer);
  opcoes: OpcoesFluxo = { empresaId: 0, empresa: '', contasBancarias: [] };
  dataInicio = this.inicioMes();
  dataFim = this.hoje();
  dataReferencia = 'VENCIMENTO';
  modelo = 'SEMANAL';
  situacoes = ['ABERTO', 'LIQUIDADO'];
  sintetico = false;
  pagarReceber = true;
  tarifas = false;
  lancamentosBancarios = false;
  contaBancariaIds: number[] = [];
  linhas: LinhaFluxo[] = [];
  resultado?: { totalEntradas: number; totalSaidas: number; saldo: number };
  consultado = false;
  carregando = false;
  erro = '';
  previewUrl = '';
  previewSeguro?: SafeResourceUrl;

  ngOnInit(): void {
    this.relatorios.fluxoCaixaOpcoes().subscribe({
      next: (r: any) => this.opcoes = r?.data ?? r,
      error: (e: any) => this.erro = e.error?.message ?? 'Não foi possível carregar as contas bancárias da empresa da sessão.',
    });
  }

  ngOnDestroy(): void { this.fecharPreview(); }

  parametros(): Record<string, unknown> {
    return {
      dataInicio: this.dataInicio, dataFim: this.dataFim, dataReferencia: this.dataReferencia,
      situacoes: this.situacoes, modelo: this.modelo, sintetico: this.sintetico,
      pagarReceber: this.pagarReceber, tarifas: this.tarifas,
      lancamentosBancarios: this.lancamentosBancarios, contaBancariaIds: this.contaBancariaIds,
    };
  }

  consultar(): void {
    this.erro = ''; this.consultado = false; this.carregando = true;
    this.relatorios.fluxoCaixa(this.parametros()).pipe(finalize(() => this.carregando = false)).subscribe({
      next: (r: any) => { const d = r?.data ?? r; this.linhas = d.linhas ?? []; this.resultado = d; this.consultado = true; },
      error: (e: any) => this.erro = e.error?.message ?? 'Não foi possível consultar o fluxo de caixa.',
    });
  }

  visualizarPdf(): void {
    this.erro = ''; this.carregando = true;
    this.relatorios.fluxoCaixaPdf(this.parametros()).pipe(finalize(() => this.carregando = false)).subscribe({
      next: blob => { this.fecharPreview(); this.previewUrl = URL.createObjectURL(blob); this.previewSeguro = this.sanitizador.bypassSecurityTrustResourceUrl(this.previewUrl); },
      error: (e: any) => this.erro = e.error?.message ?? 'Não foi possível gerar a pré-visualização PDF.',
    });
  }

  baixarPdf(): void {
    this.carregando = true;
    this.relatorios.fluxoCaixaPdf(this.parametros()).pipe(finalize(() => this.carregando = false)).subscribe({
      next: blob => this.baixar(blob, 'fluxo-de-caixa.pdf'),
      error: (e: any) => this.erro = e.error?.message ?? 'Não foi possível gerar o PDF.',
    });
  }

  exportarCsv(): void {
    this.erro = ''; this.carregando = true;
    this.relatorios.fluxoCaixaCsv(this.parametros()).pipe(finalize(() => this.carregando = false)).subscribe({
      next: blob => this.baixar(blob, 'fluxo-de-caixa.csv'),
      error: (e: any) => this.erro = e.error?.message ?? 'Não foi possível exportar o CSV.',
    });
  }

  alternarSituacao(valor: 'ABERTO' | 'LIQUIDADO', marcado: boolean): void {
    if (!marcado && this.situacoes.length === 1) { this.erro = 'Selecione ao menos uma situação.'; return; }
    this.erro = '';
    this.situacoes = marcado ? [...new Set([...this.situacoes, valor])] : this.situacoes.filter(s => s !== valor);
    if (valor === 'LIQUIDADO' && !marcado) this.lancamentosBancarios = false;
  }

  resetar(): void {
    this.dataInicio = this.inicioMes(); this.dataFim = this.hoje(); this.dataReferencia = 'VENCIMENTO';
    this.modelo = 'SEMANAL'; this.situacoes = ['ABERTO', 'LIQUIDADO']; this.sintetico = false;
    this.pagarReceber = true; this.tarifas = false; this.lancamentosBancarios = false;
    this.contaBancariaIds = []; this.linhas = []; this.resultado = undefined; this.consultado = false; this.erro = '';
  }

  fecharPreview(): void { if (this.previewUrl) URL.revokeObjectURL(this.previewUrl); this.previewUrl = ''; this.previewSeguro = undefined; }
  private inicioMes(): string { const d = new Date(); return this.iso(new Date(d.getFullYear(), d.getMonth(), 1)); }
  private hoje(): string { return this.iso(new Date()); }
  private iso(d: Date): string { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
  private baixar(blob: Blob, nome: string): void { const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = nome; a.click(); URL.revokeObjectURL(url); }
}
