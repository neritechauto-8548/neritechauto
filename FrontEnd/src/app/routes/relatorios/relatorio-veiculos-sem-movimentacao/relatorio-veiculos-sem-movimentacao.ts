import { CommonModule } from '@angular/common';
import { Component, Input, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs/operators';
import { RelatoriosService } from '../relatorios.service';

type Linha = {
  id: number;
  placa: string;
  marca: string;
  modelo: string;
  cliente: string;
  situacao: string;
  ultimaEntrada: string;
};

@Component({
  selector: 'app-relatorio-veiculos-sem-movimentacao',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './relatorio-veiculos-sem-movimentacao.html',
  styleUrl: './relatorio-veiculos-sem-movimentacao.scss',
})
export class RelatorioVeiculosSemMovimentacao implements OnInit {
  @Input() empresaId = '';

  private readonly service = inject(RelatoriosService);

  readonly atalhos = ['Hoje', 'Ontem', 'Últimos 7 dias', 'Últimos 30 dias', 'Este mês', 'Personalizado'];
  readonly situacoesOp = [
    { id: 'ABERTOS', nome: 'Abertos' },
    { id: 'AUTORIZADOS', nome: 'Autorizados' },
    { id: 'FECHADOS', nome: 'Fechados' },
  ];
  readonly tiposOp = [
    { id: 'ORCAMENTO', nome: 'Orçamento' },
    { id: 'GARANTIA', nome: 'Garantia' },
    { id: 'REPARO', nome: 'Retorno' },
    { id: 'CORTESIA', nome: 'Cortesia' },
    { id: 'PERDA_TOTAL', nome: 'Perda total' },
    { id: 'REVISAO', nome: 'Revisão' },
  ];
  readonly ordens = [
    { id: 'CLIENTE', nome: 'Cliente' },
    { id: 'MARCA', nome: 'Marca' },
    { id: 'MODELO', nome: 'Modelo' },
    { id: 'ULTIMA_ENTRADA', nome: 'Última data de entrada' },
    { id: 'PLACA', nome: 'Placa' },
  ];

  dataInicio = this.primeiroDia();
  dataFim = this.hoje();
  atalho = 'Personalizado';
  situacoes = ['FECHADOS'];
  tipos = ['ORCAMENTO'];
  ordenarPor = 'CLIENTE';
  mostrarClientesInativos = false;
  empresaNome = '';
  linhas: Linha[] = [];
  consultado = false;
  carregando = false;
  erro = '';

  ngOnInit(): void {
    this.service.clientesCadastroOpcoes().subscribe({
      next: (response) => {
        const resultado = response?.data ?? response;
        this.empresaNome = resultado?.empresaNome ?? '';
      },
      error: () => {
        this.erro = 'Não foi possível carregar a empresa da sessão.';
      },
    });
  }

  aplicarAtalho(valor: string): void {
    this.atalho = valor;
    if (valor === 'Personalizado') return;

    const fim = new Date();
    fim.setHours(0, 0, 0, 0);
    const inicio = new Date(fim);
    if (valor === 'Ontem') {
      inicio.setDate(inicio.getDate() - 1);
      fim.setDate(fim.getDate() - 1);
    } else if (valor === 'Últimos 7 dias') {
      inicio.setDate(inicio.getDate() - 6);
    } else if (valor === 'Últimos 30 dias') {
      inicio.setDate(inicio.getDate() - 29);
    } else if (valor === 'Este mês') {
      inicio.setDate(1);
      fim.setMonth(fim.getMonth() + 1, 0);
    }
    this.dataInicio = this.iso(inicio);
    this.dataFim = this.iso(fim);
    this.invalidarConsulta();
  }

  toggleSituacao(valor: string): void {
    this.situacoes = this.alternar(this.situacoes, valor);
    this.invalidarConsulta();
  }

  toggleTipo(valor: string): void {
    this.tipos = this.alternar(this.tipos, valor);
    this.invalidarConsulta();
  }

  alterarOrdenacao(valor: string): void {
    this.ordenarPor = valor;
    this.invalidarConsulta();
  }

  invalidarConsulta(): void {
    this.consultado = false;
    this.linhas = [];
    this.erro = '';
  }

  consultar(): void {
    this.erro = '';
    this.consultado = false;
    if (!this.dataInicio || !this.dataFim || this.dataInicio > this.dataFim || !this.situacoes.length || !this.tipos.length) {
      this.erro = 'Informe período, situação e tipo de ordem.';
      return;
    }

    this.carregando = true;
    this.service.veiculosSemMovimentacao(this.params())
      .pipe(finalize(() => this.carregando = false))
      .subscribe({
        next: (response) => {
          const resultado = response?.data ?? response;
          this.linhas = resultado.linhas ?? [];
          this.empresaNome = resultado.empresa ?? this.empresaNome;
          this.consultado = true;
        },
        error: (error) => {
          this.erro = error.error?.message ?? 'Não foi possível consultar os veículos.';
        },
      });
  }

  baixarPdf(): void {
    if (!this.consultado) {
      this.erro = 'Visualize o relatório antes de baixar o PDF.';
      return;
    }
    this.carregando = true;
    this.service.veiculosSemMovimentacaoPdf(this.params())
      .pipe(finalize(() => this.carregando = false))
      .subscribe({
        next: (arquivo) => this.baixar(arquivo, 'veiculos-sem-movimentacao.pdf'),
        error: (error) => {
          this.erro = error.error?.message ?? 'Não foi possível gerar o PDF.';
        },
      });
  }

  exportarCsv(): void {
    if (!this.consultado) {
      this.erro = 'Visualize o relatório antes de exportar.';
      return;
    }
    const cabecalho = ['Placa', 'Marca', 'Modelo', 'Cliente', 'Situação', 'Última entrada'];
    const linhas = this.linhas.map((linha) => [
      linha.placa,
      linha.marca,
      linha.modelo,
      linha.cliente,
      linha.situacao,
      linha.ultimaEntrada,
    ]);
    const csv = [cabecalho, ...linhas]
      .map((linha) => linha.map((valor) => this.valorCsv(valor)).join(';'))
      .join('\r\n');
    this.baixar(new Blob(['\ufeff', csv], { type: 'text/csv;charset=utf-8' }), 'veiculos-sem-movimentacao.csv');
  }

  resetar(): void {
    this.dataInicio = this.primeiroDia();
    this.dataFim = this.hoje();
    this.atalho = 'Personalizado';
    this.situacoes = ['FECHADOS'];
    this.tipos = ['ORCAMENTO'];
    this.ordenarPor = 'CLIENTE';
    this.mostrarClientesInativos = false;
    this.linhas = [];
    this.consultado = false;
    this.erro = '';
  }

  private params(): Record<string, unknown> {
    return {
      dataInicio: this.dataInicio,
      dataFim: this.dataFim,
      situacoes: this.situacoes,
      tipos: this.tipos,
      ordenarPor: this.ordenarPor,
      mostrarClientesInativos: this.mostrarClientesInativos,
    };
  }

  private alternar(opcoes: string[], valor: string): string[] {
    return opcoes.includes(valor) ? opcoes.filter((item) => item !== valor) : [...opcoes, valor];
  }

  private valorCsv(valor: unknown): string {
    const texto = String(valor ?? '');
    const neutralizado = /^[\u0000-\u0020]*[=+\-@]/.test(texto) ? "'" + texto : texto;
    return '"' + neutralizado.replaceAll('"', '""') + '"';
  }

  private baixar(arquivo: Blob, nome: string): void {
    const url = URL.createObjectURL(arquivo);
    const link = document.createElement('a');
    link.href = url;
    link.download = nome;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  private hoje(): string {
    return this.iso(new Date());
  }

  private primeiroDia(): string {
    const agora = new Date();
    return this.iso(new Date(agora.getFullYear(), agora.getMonth(), 1));
  }

  private iso(data: Date): string {
    return data.getFullYear() + '-' + String(data.getMonth() + 1).padStart(2, '0') + '-' + String(data.getDate()).padStart(2, '0');
  }
}
