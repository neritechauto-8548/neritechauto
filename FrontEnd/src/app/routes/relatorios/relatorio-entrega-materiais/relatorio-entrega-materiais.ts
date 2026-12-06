import { CommonModule } from '@angular/common';
import { Component, Input, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs/operators';
import { RelatoriosService } from '../relatorios.service';

type Opcoes = { empresaId: number; empresaNome: string; funcionarios: string[]; estoquistas: string[] };
type Linha = { operacaoId: number; data: string; operacao: string; funcionario: string; estoquista: string; agrupadoPor: string; numeroOs: string; tipoProduto: string; codigo: string; descricao: string; quantidade: number; valorUnitario: number; valorTotal: number };

@Component({
  selector: 'app-relatorio-entrega-materiais', standalone: true, imports: [CommonModule, FormsModule],
  templateUrl: './relatorio-entrega-materiais.html', styleUrl: './relatorio-entrega-materiais.scss',
})
export class RelatorioEntregaMateriais implements OnInit {
  @Input() empresaId = '';
  private readonly service = inject(RelatoriosService);
  opcoes: Opcoes = { empresaId: 0, empresaNome: '', funcionarios: [], estoquistas: [] };
  dataInicio = this.inicioMes();
  dataFim = this.hoje();
  modelo: 'ENTREGA' | 'DEVOLUCAO' | 'FUNCIONARIO_INSUMOS' = 'ENTREGA';
  exibirFuncionario = false;
  tipoResponsavel: 'FUNCIONARIO' | 'ESTOQUISTA' = 'ESTOQUISTA';
  agrupamento: 'FUNCIONARIO' | 'DATA' = 'FUNCIONARIO';
  numeroOs = '';
  funcionariosSelecionados: string[] = [];
  estoquistasSelecionados: string[] = [];
  linhas: Linha[] = [];
  consultado = false;
  carregando = false;
  erro = '';

  ngOnInit(): void {
    this.service.entregaMateriaisOpcoes().subscribe({
      next: r => this.opcoes = r?.data ?? r,
      error: () => this.erro = 'Não foi possível carregar os responsáveis disponíveis.',
    });
  }

  get responsaveis(): string[] { return this.tipoResponsavel === 'FUNCIONARIO' ? this.opcoes.funcionarios : this.opcoes.estoquistas; }
  get responsaveisSelecionados(): string[] { return this.tipoResponsavel === 'FUNCIONARIO' ? this.funcionariosSelecionados : this.estoquistasSelecionados; }
  set responsaveisSelecionados(value: string[]) { if (this.tipoResponsavel === 'FUNCIONARIO') this.funcionariosSelecionados = value ?? []; else this.estoquistasSelecionados = value ?? []; }
  parametros(): Record<string, unknown> {
    const parametros: Record<string, unknown> = {
      dataInicio: this.dataInicio, dataFim: this.dataFim, modelo: this.modelo,
      tipoResponsavel: this.tipoResponsavel, agrupamento: this.agrupamento,
      exibirFuncionario: this.exibirFuncionario,
    };
    const numeroOs = this.numeroOs.trim();
    if (numeroOs) parametros['numeroOs'] = numeroOs;
    if (this.tipoResponsavel === 'FUNCIONARIO' && this.funcionariosSelecionados.length) {
      parametros['funcionarios'] = this.funcionariosSelecionados;
    }
    if (this.tipoResponsavel === 'ESTOQUISTA' && this.estoquistasSelecionados.length) {
      parametros['estoquistas'] = this.estoquistasSelecionados;
    }
    return parametros;
  }

  selecionarModelo(modelo: 'ENTREGA' | 'DEVOLUCAO' | 'FUNCIONARIO_INSUMOS'): void {
    this.modelo = modelo;
    if (modelo === 'FUNCIONARIO_INSUMOS') this.agrupamento = 'FUNCIONARIO';
    this.consultado = false;
  }

  visualizar(): void {
    if (!this.dataInicio || !this.dataFim || this.dataFim < this.dataInicio) { this.erro = 'Informe um período válido.'; return; }
    this.erro = ''; this.consultado = false; this.carregando = true;
    this.service.entregaMateriais(this.parametros()).pipe(finalize(() => this.carregando = false)).subscribe({
      next: r => { const d = r?.data ?? r; this.linhas = d.linhas ?? []; this.consultado = true; },
      error: e => this.erro = e.error?.message ?? 'Não foi possível consultar as entregas e devoluções.',
    });
  }

  exportarCsv(): void {
    if (!this.consultado) return;
    const cab = ['Data', 'Operação', 'Funcionário', 'Estoquista', 'O.S.', 'Tipo', 'Código', 'Material', 'Quantidade', 'Valor unitário', 'Valor total'];
    const rows = this.linhas.map(x => [x.data, x.operacao, x.funcionario, x.estoquista, x.numeroOs, x.tipoProduto, x.codigo, x.descricao, x.quantidade, x.valorUnitario, x.valorTotal]);
    const csv = [cab, ...rows].map(row => row.map(v => this.csvCell(v)).join(';')).join('\r\n');
    this.baixar(new Blob(['\ufeff', csv], { type: 'text/csv;charset=utf-8' }), 'entrega-materiais.csv');
  }

  baixarPdf(): void {
    if (!this.consultado) { this.erro = 'Visualize antes de gerar o PDF.'; return; }
    this.carregando = true;
    this.service.entregaMateriaisPdf(this.parametros()).pipe(finalize(() => this.carregando = false)).subscribe({
      next: blob => this.baixar(blob, 'entrega-materiais.pdf'),
      error: e => this.erro = e.error?.message ?? 'Não foi possível gerar o PDF.',
    });
  }

  periodoRapido(dias: number): void { const fim = new Date(); const inicio = new Date(); inicio.setDate(inicio.getDate() - dias + 1); this.dataInicio = this.formatar(inicio); this.dataFim = this.formatar(fim); }
  ontem(): void { const d = new Date(); d.setDate(d.getDate() - 1); this.dataInicio = this.dataFim = this.formatar(d); }
  esteMes(): void { this.dataInicio = this.inicioMes(); this.dataFim = this.hoje(); }
  resetar(): void { this.dataInicio = this.inicioMes(); this.dataFim = this.hoje(); this.modelo = 'ENTREGA'; this.exibirFuncionario = false; this.tipoResponsavel = 'ESTOQUISTA'; this.agrupamento = 'FUNCIONARIO'; this.numeroOs = ''; this.funcionariosSelecionados = []; this.estoquistasSelecionados = []; this.linhas = []; this.consultado = false; this.erro = ''; }
  hoje(): string { return this.formatar(new Date()); }
  private inicioMes(): string { const d = new Date(); return this.formatar(new Date(d.getFullYear(), d.getMonth(), 1)); }
  private formatar(d: Date): string { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
  private csvCell(value: unknown): string {
    const text = String(value ?? '');
    const formula = typeof value === 'string' && /^[\s\u0000-\u001f]*[=+\-@]/.test(text);
    const safe = formula ? `'${text}` : text;
    return `"${safe.replaceAll('"', '""')}"`;
  }
  private baixar(blob: Blob, nome: string): void { const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = nome; a.click(); URL.revokeObjectURL(url); }
}
