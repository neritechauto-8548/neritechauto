import { CommonModule } from '@angular/common';
import { Component, Input, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs/operators';
import { RelatoriosService } from '../relatorios.service';
type FuncionarioOpcao = { id: number; nome: string };
type ComissaoLinha = { id: number; funcionarioId: number | null; funcionario: string; numeroOS: string; placa: string; cliente: string; dataPagamento: string; tipoComissao: string; baseCalculo: number; percentual: number; comissao: number; desconto: number; valorPago: number };

@Component({ selector: 'app-relatorio-comissao-funcionario', standalone: true, imports: [CommonModule, FormsModule], templateUrl: './relatorio-comissao-funcionario.html', styleUrl: './relatorio-comissao-funcionario.scss' })
export class RelatorioComissaoFuncionario implements OnInit {
  @Input() empresaId = '';
  private readonly service = inject(RelatoriosService);
  opcoes: { empresaNome: string; funcionarios: FuncionarioOpcao[] } = { empresaNome: '', funcionarios: [] };
  dataInicio = this.primeiroDiaMes(); dataFim = this.hoje(); atalho = 'Personalizado'; funcionarioIds: number[] = [];
  numeroOS = ''; placa = ''; cliente = ''; agruparPorFuncionario = false; exibirEmpresa = true;
  linhas: ComissaoLinha[] = []; empresaNome = ''; periodo = ''; totalPago = 0; consultado = false; carregando = false; erro = ''; filtrosAvancados = true;
  ngOnInit(): void { this.service.comissaoFuncionarioOpcoes().subscribe({ next: r => { this.opcoes = r?.data ?? r; this.empresaNome = this.opcoes.empresaNome; }, error: () => this.erro = 'Não foi possível carregar os funcionários da empresa.' }); }
  aplicarAtalho(valor: string): void {
    this.atalho = valor; if (valor === 'Personalizado') return;
    const fim = new Date(); fim.setHours(0, 0, 0, 0); const inicio = new Date(fim);
    if (valor === 'Ontem') { inicio.setDate(inicio.getDate() - 1); fim.setDate(fim.getDate() - 1); }
    else if (valor === 'Últimos 7 dias') inicio.setDate(inicio.getDate() - 6);
    else if (valor === 'Últimos 30 dias') inicio.setDate(inicio.getDate() - 29);
    else if (valor === 'Este mês') { inicio.setDate(1); fim.setMonth(fim.getMonth() + 1, 0); }
    this.dataInicio = this.iso(inicio); this.dataFim = this.iso(fim); this.invalidarConsulta();
  }
  invalidarConsulta(): void { this.consultado = false; this.linhas = []; this.totalPago = 0; this.periodo = ''; }
  consultar(): void {
    this.erro = ''; this.invalidarConsulta();
    if (!this.dataInicio || !this.dataFim || this.dataInicio > this.dataFim) { this.erro = 'Informe um período válido.'; return; }
    this.carregando = true; this.service.comissaoFuncionario(this.parametros()).pipe(finalize(() => this.carregando = false)).subscribe({
      next: resposta => { const dados = resposta?.data ?? resposta; this.linhas = dados?.linhas ?? []; this.empresaNome = dados?.empresa ?? this.opcoes.empresaNome; this.periodo = dados?.periodo ?? ''; this.totalPago = dados?.totalPago ?? 0; this.consultado = true; },
      error: e => this.erro = e.error?.message ?? 'Não foi possível consultar as comissões pagas.'
    });
  }
  abrirPdf(): void {
    if (!this.consultado) { this.erro = 'Visualize o relatório antes de gerar o PDF.'; return; }
    this.carregando = true; this.service.comissaoFuncionarioPdf({ ...this.parametros(), agruparPorFuncionario: this.agruparPorFuncionario, exibirEmpresa: this.exibirEmpresa }).pipe(finalize(() => this.carregando = false)).subscribe({ next: pdf => this.baixar(pdf, 'comissao-funcionario.pdf'), error: e => this.erro = e.error?.message ?? 'Não foi possível gerar o PDF.' });
  }
  resetar(): void { this.dataInicio = this.primeiroDiaMes(); this.dataFim = this.hoje(); this.atalho = 'Personalizado'; this.funcionarioIds = []; this.numeroOS = this.placa = this.cliente = ''; this.agruparPorFuncionario = false; this.exibirEmpresa = true; this.invalidarConsulta(); this.erro = ''; }
  exportarCsv(): void {
    if (!this.consultado) return;
    const cabecalho = ['Funcionário', 'O.S.', 'Placa', 'Cliente', 'Data do pagamento', 'Tipo de comissão', 'Base', 'Percentual', 'Comissão calculada', 'Desconto', 'Valor pago'];
    const registros = this.linhas.map(l => [l.funcionario, l.numeroOS, l.placa, l.cliente, l.dataPagamento, l.tipoComissao, l.baseCalculo, l.percentual, l.comissao, l.desconto, l.valorPago]);
    const csv = [cabecalho, ...registros].map(l => l.map(v => `"${this.neutralizarCsv(v).replaceAll('"', '""')}"`).join(';')).join('\r\n');
    this.baixar(new Blob(['\ufeff', csv], { type: 'text/csv;charset=utf-8' }), 'comissao-funcionario.csv');
  }
  private parametros(): Record<string, unknown> { return { dataInicio: this.dataInicio, dataFim: this.dataFim, funcionarioIds: this.funcionarioIds, numeroOS: this.numeroOS, placa: this.placa, cliente: this.cliente }; }
  private baixar(arquivo: Blob, nome: string): void { const url = URL.createObjectURL(arquivo); const a = document.createElement('a'); a.href = url; a.download = nome; document.body.append(a); a.click(); a.remove(); window.setTimeout(() => URL.revokeObjectURL(url), 1000); }
  private neutralizarCsv(valor: unknown): string { const texto = String(valor ?? ''); return /^[\u0000-\u0020]*[=+\-@]/.test(texto) ? `'${texto}` : texto; }
  private hoje(): string { return this.iso(new Date()); }
  private primeiroDiaMes(): string { const agora = new Date(); return this.iso(new Date(agora.getFullYear(), agora.getMonth(), 1)); }
  private iso(data: Date): string { return `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, '0')}-${String(data.getDate()).padStart(2, '0')}`; }
}
