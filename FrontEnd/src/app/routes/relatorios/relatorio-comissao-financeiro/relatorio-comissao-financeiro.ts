import { CommonModule } from '@angular/common';
import { Component, Input, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs/operators';
import { RelatoriosService } from '../relatorios.service';

type OpcaoComissao = { id: number; nome: string };
type LinhaComissao = { id: number; funcionario: string; numeroOS: string; documentos: string; dataReferencia: string; tipoComissao: string; baseCalculo: number; percentual: number; comissao: number; desconto: number; situacao: string };

@Component({ selector: 'app-relatorio-comissao-financeiro', standalone: true, imports: [CommonModule, FormsModule], templateUrl: './relatorio-comissao-financeiro.html', styleUrl: './relatorio-comissao-financeiro.scss' })
export class RelatorioComissaoFinanceiro implements OnInit {
  @Input() empresaId = '';
  private readonly service = inject(RelatoriosService);
  opcoes: { empresaNome: string; funcionarios: OpcaoComissao[]; tiposDocumento: OpcaoComissao[] } = { empresaNome: '', funcionarios: [], tiposDocumento: [] };
  dataInicio = this.primeiroDia(); dataFim = this.hoje(); atalho = 'Personalizado'; dataReferencia = 'VENCIMENTO'; situacoes = ['ABERTO', 'LIQUIDADO'];
  funcionarioIds: number[] = []; tipoDocumentoIds: number[] = []; deducaoPercentual: number | null = null;
  linhas: LinhaComissao[] = []; consultado = false; carregando = false; erro = ''; filtrosAvancados = true;
  readonly referencias = [{ valor: 'EMISSAO', rotulo: 'Emissão' }, { valor: 'VENCIMENTO', rotulo: 'Vencimento' }, { valor: 'RECEBIMENTO', rotulo: 'Recebimento' }];
  ngOnInit(): void { this.service.comissaoFinanceiroOpcoes().subscribe({ next: r => this.opcoes = r?.data ?? r, error: () => this.erro = 'Não foi possível carregar as opções financeiras.' }); }
  aplicarAtalho(valor: string): void {
    this.atalho = valor; if (valor === 'Personalizado') return;
    const fim = new Date(); fim.setHours(0, 0, 0, 0); const inicio = new Date(fim);
    if (valor === 'Hoje') { /* mantém o dia */ }
    else if (valor === 'Ontem') { inicio.setDate(inicio.getDate() - 1); fim.setDate(fim.getDate() - 1); }
    else if (valor === 'Últimos 7 dias') inicio.setDate(inicio.getDate() - 6);
    else if (valor === 'Últimos 30 dias') inicio.setDate(inicio.getDate() - 29);
    else if (valor === 'Este mês') { inicio.setDate(1); fim.setMonth(fim.getMonth() + 1, 0); }
    this.dataInicio = this.iso(inicio); this.dataFim = this.iso(fim);
  }
  alternarSituacao(valor: string): void { this.situacoes = this.situacoes.includes(valor) ? this.situacoes.filter(x => x !== valor) : [...this.situacoes, valor]; }
  consultar(): void {
    this.erro = ''; this.consultado = false;
    if (!this.dataInicio || !this.dataFim || this.dataInicio > this.dataFim || !this.situacoes.length) { this.erro = 'Informe um período válido e selecione ao menos uma situação.'; return; }
    this.carregando = true; this.service.comissaoFinanceiro(this.parametros()).pipe(finalize(() => this.carregando = false)).subscribe({
      next: r => { const dados = r?.data ?? r; this.linhas = dados?.linhas ?? []; this.consultado = true; },
      error: e => this.erro = e.error?.message ?? 'Não foi possível consultar as comissões financeiras.'
    });
  }
  exportarCsv(): void {
    if (!this.consultado) return;
    const cabecalho = ['Funcionário', 'O.S.', 'Documento', 'Data de referência', 'Comissão', 'Base de cálculo', 'Percentual', 'Desconto', 'Situação'];
    const linhas = this.linhas.map(l => [l.funcionario, l.numeroOS, l.documentos, l.dataReferencia, l.comissao, l.baseCalculo, l.percentual, l.desconto, l.situacao]);
    const csv = [cabecalho, ...linhas].map(r => r.map(v => `"${String(v ?? '').replaceAll('"', '""')}"`).join(';')).join('\r\n');
    this.baixar(new Blob(['\ufeff', csv], { type: 'text/csv;charset=utf-8' }), 'comissao-financeiro.csv');
  }
  baixarPdf(): void {
    if (!this.consultado) { this.erro = 'Visualize o relatório antes de gerar o PDF.'; return; }
    this.carregando = true; this.service.comissaoFinanceiroPdf(this.parametros()).pipe(finalize(() => this.carregando = false)).subscribe({ next: b => this.baixar(b, 'comissao-financeiro.pdf'), error: e => this.erro = e.error?.message ?? 'Não foi possível gerar o PDF.' });
  }
  private parametros(): Record<string, unknown> { return { dataInicio: this.dataInicio, dataFim: this.dataFim, dataReferencia: this.dataReferencia, situacoes: this.situacoes, funcionarioIds: this.funcionarioIds, tipoDocumentoIds: this.tipoDocumentoIds, deducaoPercentual: this.deducaoPercentual }; }
  private baixar(blob: Blob, nome: string): void { const url = URL.createObjectURL(blob); const link = document.createElement('a'); link.href = url; link.download = nome; link.click(); URL.revokeObjectURL(url); }
  private hoje(): string { return this.iso(new Date()); }
  private primeiroDia(): string { const hoje = new Date(); return this.iso(new Date(hoje.getFullYear(), hoje.getMonth(), 1)); }
  private iso(data: Date): string { return `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, '0')}-${String(data.getDate()).padStart(2, '0')}`; }
}
