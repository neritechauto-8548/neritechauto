import { CommonModule } from '@angular/common';
import { Component, Input, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs/operators';
import { RelatoriosService } from '../relatorios.service';

type OpcaoHora = { id: number; nome: string };
type LinhaHora = {
  grupoId: string;
  grupo: string;
  area: string;
  funcionario: string;
  horasVendidas: number;
  horasReais: number;
  ordens: number;
  itens: number;
  modelos: string;
};

@Component({
  selector: 'app-relatorio-horas-vendidas',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './relatorio-horas-vendidas.html',
  styleUrl: './relatorio-horas-vendidas.scss',
})
export class RelatorioHorasVendidas implements OnInit {
  @Input() empresaId = '';
  private readonly service = inject(RelatoriosService);

  opcoes: { empresaNome: string; funcionarios: OpcaoHora[]; areas: OpcaoHora[]; tiposOS: string[] } = {
    empresaNome: '', funcionarios: [], areas: [], tiposOS: [],
  };
  dataInicio = this.primeiroDia();
  dataFim = this.hoje();
  atalho = 'Personalizado';
  dataReferencia = 'AUTORIZACAO';
  situacoes = ['AUTORIZADOS'];
  tiposOS = ['MANUTENCAO', 'REPARO', 'REVISAO', 'DIAGNOSTICO', 'ORCAMENTO', 'GARANTIA', 'RECALL', 'VENDA_PRODUTO', 'CORTESIA', 'PERDA_TOTAL'];
  agruparPor = 'FUNCIONARIO';
  diasUteis: number | null = null;
  horasTrabalhadas: number | null = null;
  funcionarioId: number | null = null;
  areaId: number | null = null;
  mostrarModeloVersao = false;
  filtrosAvancados = true;
  linhas: LinhaHora[] = [];
  totalHorasVendidas = 0;
  totalHorasReais = 0;
  periodo = '';
  consultado = false;
  carregando = false;
  erro = '';

  readonly referencias = [
    { v: 'ENTRADA', n: 'Entrada' }, { v: 'AUTORIZACAO', n: 'Autorização' },
    { v: 'FECHAMENTO', n: 'Fechamento' }, { v: 'SAIDA', n: 'Saída' },
  ];
  readonly estados = [
    { v: 'ABERTOS', n: 'Abertos' }, { v: 'AUTORIZADOS', n: 'Autorizados' },
    { v: 'FECHADOS', n: 'Fechados' }, { v: 'CANCELADOS', n: 'Cancelados' },
  ];
  readonly tipos = [
    { v: 'MANUTENCAO', n: 'Manutenção' }, { v: 'REPARO', n: 'Reparo' },
    { v: 'REVISAO', n: 'Revisão' }, { v: 'DIAGNOSTICO', n: 'Diagnóstico' },
    { v: 'ORCAMENTO', n: 'Orçamento' }, { v: 'GARANTIA', n: 'Garantia' },
    { v: 'RECALL', n: 'Recall' }, { v: 'VENDA_PRODUTO', n: 'Venda de produto' },
    { v: 'CORTESIA', n: 'Cortesia' }, { v: 'PERDA_TOTAL', n: 'Perda total' },
  ];

  ngOnInit(): void {
    this.service.horasVendidasOpcoes().subscribe({
      next: response => this.opcoes = response?.data ?? response,
      error: () => this.erro = 'Não foi possível carregar funcionários e áreas.',
    });
  }

  aplicarAtalho(periodo: string): void {
    this.invalidarResultado();
    this.atalho = periodo;
    if (periodo === 'Personalizado') return;
    const fim = new Date();
    fim.setHours(0, 0, 0, 0);
    const inicio = new Date(fim);
    if (periodo === 'Ontem') {
      inicio.setDate(inicio.getDate() - 1);
      fim.setDate(fim.getDate() - 1);
    } else if (periodo === 'Últimos 7 dias') {
      inicio.setDate(inicio.getDate() - 6);
    } else if (periodo === 'Últimos 30 dias') {
      inicio.setDate(inicio.getDate() - 29);
    } else if (periodo === 'Este mês') {
      inicio.setDate(1);
      fim.setMonth(fim.getMonth() + 1, 0);
    }
    this.dataInicio = this.iso(inicio);
    this.dataFim = this.iso(fim);
  }

  alternar(lista: string[], valor: string): string[] {
    this.invalidarResultado();
    return lista.includes(valor) ? lista.filter(item => item !== valor) : [...lista, valor];
  }

  invalidarResultado(): void {
    this.consultado = false;
    this.linhas = [];
    this.totalHorasVendidas = 0;
    this.totalHorasReais = 0;
    this.periodo = '';
    this.erro = '';
  }

  consultar(): void {
    this.invalidarResultado();
    if (!this.periodoValido() || !this.situacoes.length || !this.tiposOS.length
      || !Number.isInteger(this.diasUteis) || this.diasUteis! < 1 || this.diasUteis! > 31
      || this.horasTrabalhadas == null || this.horasTrabalhadas <= 0 || this.horasTrabalhadas > 24) {
      this.erro = 'Informe um período de até 12 meses, situação, tipo de O.S., dias úteis e horas trabalhadas válidos.';
      return;
    }
    this.carregando = true;
    this.service.horasVendidas(this.params()).pipe(finalize(() => this.carregando = false)).subscribe({
      next: response => {
        const data = response?.data ?? response;
        this.linhas = data.linhas ?? [];
        this.totalHorasVendidas = data.totalHorasVendidas ?? 0;
        this.totalHorasReais = data.totalHorasReais ?? 0;
        this.periodo = data.periodo ?? '';
        this.consultado = true;
      },
      error: error => this.erro = error.error?.message ?? 'Não foi possível consultar as horas dos serviços.',
    });
  }

  baixarPdf(): void {
    if (!this.consultado) {
      this.erro = 'Visualize o relatório antes de gerar o PDF.';
      return;
    }
    this.carregando = true;
    this.service.horasVendidasPdf(this.params()).pipe(finalize(() => this.carregando = false)).subscribe({
      next: blob => this.baixar(blob, 'horas-vendidas.pdf'),
      error: error => this.erro = error.error?.message ?? 'Não foi possível gerar o PDF.',
    });
  }

  exportarCsv(): void {
    if (!this.consultado) return;
    const cabecalho = ['Agrupamento', 'Área', 'Funcionário', 'Horas vendidas', 'Horas executadas', 'Ordens', 'Itens', 'Modelo e versão'];
    const linhas = this.linhas.map(row => [row.grupo, row.area, row.funcionario, row.horasVendidas, row.horasReais, row.ordens, row.itens, row.modelos]);
    const csv = [cabecalho, ...linhas].map(row => row.map(valor => this.csvCell(valor)).join(';')).join('\r\n');
    this.baixar(new Blob(['\ufeff', csv], { type: 'text/csv;charset=utf-8' }), 'horas-vendidas.csv');
  }

  resetar(): void {
    this.dataInicio = this.primeiroDia();
    this.dataFim = this.hoje();
    this.atalho = 'Personalizado';
    this.dataReferencia = 'AUTORIZACAO';
    this.situacoes = ['AUTORIZADOS'];
    this.tiposOS = this.tipos.map(tipo => tipo.v);
    this.agruparPor = 'FUNCIONARIO';
    this.diasUteis = this.horasTrabalhadas = null;
    this.funcionarioId = this.areaId = null;
    this.mostrarModeloVersao = false;
    this.invalidarResultado();
  }

  private periodoValido(): boolean {
    if (!this.dataInicio || !this.dataFim || this.dataInicio > this.dataFim) return false;
    const inicio = new Date(`${this.dataInicio}T00:00:00`);
    const fim = new Date(`${this.dataFim}T00:00:00`);
    const limite = this.adicionarMeses(inicio, 12);
    limite.setDate(limite.getDate() - 1);
    return Number.isFinite(inicio.getTime()) && Number.isFinite(fim.getTime()) && fim <= limite;
  }

  private adicionarMeses(data: Date, meses: number): Date {
    const dia = data.getDate();
    const limite = new Date(data.getFullYear(), data.getMonth() + meses + 1, 0).getDate();
    return new Date(data.getFullYear(), data.getMonth() + meses, Math.min(dia, limite));
  }

  private params(): Record<string, unknown> {
    const params: Record<string, unknown> = {
      dataInicio: this.dataInicio, dataFim: this.dataFim, dataReferencia: this.dataReferencia,
      situacoes: this.situacoes, tiposOS: this.tiposOS, agruparPor: this.agruparPor,
      diasUteis: this.diasUteis, horasTrabalhadas: this.horasTrabalhadas,
      mostrarModeloVersao: this.mostrarModeloVersao,
    };
    if (this.funcionarioId != null) params.funcionarioId = this.funcionarioId;
    if (this.areaId != null) params.areaId = this.areaId;
    return params;
  }

  private csvCell(value: string | number): string {
    let text = String(value ?? '');
    if (typeof value === 'string' && /^[\u0000-\u0020]*[=+\-@]/.test(text)) text = `'${text}`;
    return `"${text.replaceAll('"', '""')}"`;
  }

  private baixar(blob: Blob, nome: string): void {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = nome;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  private hoje(): string { return this.iso(new Date()); }
  private primeiroDia(): string { const data = new Date(); return this.iso(new Date(data.getFullYear(), data.getMonth(), 1)); }
  private iso(data: Date): string { return `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, '0')}-${String(data.getDate()).padStart(2, '0')}`; }
}
