import { CommonModule } from '@angular/common';
import { Component, Input, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs/operators';
import { RelatoriosService } from '../relatorios.service';

type Linha = {
  id: number;
  nome: string;
  documento: string;
  tipoPessoa: string;
  situacao: string;
  estado: string;
  cidade: string;
};

@Component({
  selector: 'app-relatorio-clientes-sem-movimentacao',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './relatorio-clientes-sem-movimentacao.html',
  styleUrl: './relatorio-clientes-sem-movimentacao.scss',
})
export class RelatorioClientesSemMovimentacao implements OnInit {
  @Input() empresaId = '';

  private readonly service = inject(RelatoriosService);
  private revisaoConsulta = 0;

  readonly atalhos = ['Hoje', 'Ontem', 'Últimos 7 dias', 'Últimos 30 dias', 'Este mês', 'Personalizado'];
  readonly tipos = [
    { id: 'MANUTENCAO', nome: 'Manutenção' },
    { id: 'REPARO', nome: 'Reparo' },
    { id: 'REVISAO', nome: 'Revisão' },
    { id: 'DIAGNOSTICO', nome: 'Diagnóstico' },
    { id: 'ORCAMENTO', nome: 'Orçamento' },
    { id: 'GARANTIA', nome: 'Garantia' },
    { id: 'RECALL', nome: 'Recall' },
    { id: 'VENDA_PRODUTO', nome: 'Venda de produto' },
    { id: 'CORTESIA', nome: 'Cortesia' },
    { id: 'PERDA_TOTAL', nome: 'Perda total' },
  ];

  dataInicio = this.primeiroDia();
  dataFim = this.hoje();
  atalho = 'Personalizado';
  situacoes = ['FECHADOS'];
  tiposSelecionados = ['ORCAMENTO'];
  incluirInativos = false;
  filtrosAvancados = true;
  empresaNome = '';
  linhas: Linha[] = [];
  consultado = false;
  carregando = false;
  erro = '';

  ngOnInit(): void {
    this.service.clientesSemMovimentacaoOpcoes().subscribe({
      next: (resposta) => this.empresaNome = (resposta?.data ?? resposta).empresaNome ?? '',
      error: () => this.erro = 'Não foi possível carregar a empresa da sessão.',
    });
  }

  aplicarAtalho(valor: string): void {
    this.atalho = valor;
    if (valor === 'Personalizado') {
      this.invalidarConsulta();
      return;
    }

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

  alternar(valor: string): void {
    this.situacoes = this.alternarOpcao(this.situacoes, valor);
    this.invalidarConsulta();
  }

  alternarTipo(valor: string): void {
    this.tiposSelecionados = this.alternarOpcao(this.tiposSelecionados, valor);
    this.invalidarConsulta();
  }

  invalidarConsulta(): void {
    this.revisaoConsulta++;
    this.carregando = false;
    this.linhas = [];
    this.consultado = false;
    this.erro = '';
  }

  consultar(): void {
    this.invalidarConsulta();
    if (!this.dataInicio || !this.dataFim || this.dataInicio > this.dataFim) {
      this.erro = 'Informe um período válido.';
      return;
    }
    if (this.dataFim > this.limiteFinal(this.dataInicio)) {
      this.erro = 'O período deve ter no máximo 12 meses.';
      return;
    }
    if (!this.situacoes.length || !this.tiposSelecionados.length) {
      this.erro = 'Selecione ao menos uma situação e um tipo de ordem.';
      return;
    }

    const revisao = ++this.revisaoConsulta;
    this.carregando = true;
    this.service.clientesSemMovimentacao(this.parametros()).pipe(
      finalize(() => {
        if (revisao === this.revisaoConsulta) this.carregando = false;
      }),
    ).subscribe({
      next: (resposta) => {
        if (revisao !== this.revisaoConsulta) return;
        const resultado = resposta?.data ?? resposta;
        this.linhas = resultado.linhas ?? [];
        this.empresaNome = resultado.empresa ?? this.empresaNome;
        this.consultado = true;
      },
      error: (erro) => {
        if (revisao === this.revisaoConsulta) {
          this.erro = erro.error?.message ?? 'Não foi possível consultar clientes sem movimentação.';
        }
      },
    });
  }

  baixarPdf(): void {
    if (!this.consultado) {
      this.erro = 'Visualize o relatório antes de baixar o PDF.';
      return;
    }
    const revisao = this.revisaoConsulta;
    this.carregando = true;
    this.service.clientesSemMovimentacaoPdf(this.parametros()).pipe(
      finalize(() => {
        if (revisao === this.revisaoConsulta) this.carregando = false;
      }),
    ).subscribe({
      next: (arquivo) => {
        if (revisao === this.revisaoConsulta) this.baixar(arquivo, 'relatorio-clientes-sem-movimentacao.pdf');
      },
      error: (erro) => {
        if (revisao === this.revisaoConsulta) this.erro = erro.error?.message ?? 'Não foi possível gerar o PDF.';
      },
    });
  }

  exportarCsv(): void {
    if (!this.consultado) {
      this.erro = 'Visualize o relatório antes de exportar.';
      return;
    }
    const cabecalho = ['Cliente', 'CPF/CNPJ', 'Tipo', 'Situação', 'Estado', 'Cidade'];
    const linhas = this.linhas.map((linha) => [
      linha.nome,
      linha.documento,
      linha.tipoPessoa,
      linha.situacao,
      linha.estado,
      linha.cidade,
    ]);
    const csv = [cabecalho, ...linhas]
      .map((linha) => linha.map((valor) => this.valorCsv(valor)).join(';'))
      .join('\r\n');
    this.baixar(new Blob(['\ufeff', csv], { type: 'text/csv;charset=utf-8' }), 'clientes-sem-movimentacao.csv');
  }

  resetar(): void {
    this.dataInicio = this.primeiroDia();
    this.dataFim = this.hoje();
    this.atalho = 'Personalizado';
    this.situacoes = ['FECHADOS'];
    this.tiposSelecionados = ['ORCAMENTO'];
    this.incluirInativos = false;
    this.invalidarConsulta();
  }

  private parametros(): Record<string, unknown> {
    return {
      dataInicio: this.dataInicio,
      dataFim: this.dataFim,
      situacoes: [...this.situacoes],
      incluirInativos: this.incluirInativos,
      tipos: [...this.tiposSelecionados],
    };
  }

  private alternarOpcao(opcoes: string[], valor: string): string[] {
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

  private limiteFinal(inicio: string): string {
    const [ano, mes, dia] = inicio.split('-').map(Number);
    const proximoAno = ano + 1;
    const ultimoDia = new Date(Date.UTC(proximoAno, mes, 0)).getUTCDate();
    const aniversario = new Date(Date.UTC(proximoAno, mes - 1, Math.min(dia, ultimoDia)));
    aniversario.setUTCDate(aniversario.getUTCDate() - 1);
    return aniversario.toISOString().slice(0, 10);
  }

  private hoje(): string {
    return this.iso(new Date());
  }

  private primeiroDia(): string {
    const agora = new Date();
    return this.iso(new Date(agora.getFullYear(), agora.getMonth(), 1));
  }

  private iso(data: Date): string {
    return String(data.getFullYear()).padStart(4, '0')
      + '-' + String(data.getMonth() + 1).padStart(2, '0')
      + '-' + String(data.getDate()).padStart(2, '0');
  }
}
