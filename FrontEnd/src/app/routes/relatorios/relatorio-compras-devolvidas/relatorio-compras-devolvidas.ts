import { CommonModule } from '@angular/common';
import { Component, Input, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MessageService } from 'primeng/api';
import { finalize } from 'rxjs/operators';
import { csvCell } from '../../../shared/utils/csv-safety';
import { RelatoriosService } from '../relatorios.service';

const formatadorMoeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

type Linha = {
  id: number;
  fornecedor: string;
  compra: string;
  produto: string;
  chaveNfe: string;
  quantidade: number;
  valorDevolvido: number;
  valorCreditado: number;
  dataLancamento: string;
  quantidadeItens: number;
};

@Component({
  selector: 'app-relatorio-compras-devolvidas',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './relatorio-compras-devolvidas.html',
  styleUrl: './relatorio-compras-devolvidas.scss',
})
export class RelatorioComprasDevolvidas implements OnInit {
  @Input() empresaId = '';

  private readonly service = inject(RelatoriosService);
  private readonly mensagens = inject(MessageService);

  opcoes = { empresaId: 0, empresaNome: '' };
  dataInicio = this.primeiroDiaMes();
  dataFim = this.hoje();
  dataReferencia = 'LANCAMENTO';
  situacoes = ['CREDITADO'];
  detalharItens = false;
  linhas: Linha[] = [];
  consultado = false;
  carregando = false;
  carregandoOpcoes = false;
  erro = '';

  ngOnInit(): void {
    this.carregandoOpcoes = true;
    this.service.comprasDevolvidasOpcoes()
      .pipe(finalize(() => this.carregandoOpcoes = false))
      .subscribe({
        next: resposta => this.opcoes = resposta?.data ?? resposta,
        error: () => this.mensagens.add({
          severity: 'error',
          summary: 'Compras devolvidas',
          detail: 'Não foi possível carregar a empresa da sessão.',
        }),
      });
  }

  get periodoValido(): boolean {
    return Boolean(this.dataInicio && this.dataFim && this.dataInicio <= this.dataFim);
  }

  invalidarResultado(): void {
    this.consultado = false;
    this.linhas = [];
    this.erro = '';
  }

  alternarSituacao(situacao: string): void {
    if (situacao !== 'CREDITADO' || this.carregando) return;
    this.situacoes = this.situacoes.includes(situacao) ? [] : [situacao];
    this.invalidarResultado();
  }

  parametros(): Record<string, unknown> {
    return {
      dataInicio: this.dataInicio,
      dataFim: this.dataFim,
      dataReferencia: this.dataReferencia,
      situacoes: this.situacoes,
      detalharItens: this.detalharItens,
    };
  }

  visualizar(): void {
    this.erro = '';
    this.invalidarResultado();
    if (!this.periodoValido) {
      this.erro = 'Informe um período válido. A data inicial deve ser anterior ou igual à data final.';
      return;
    }
    if (!this.situacoes.length) {
      this.erro = 'Selecione uma situação disponível para consultar.';
      return;
    }
    if (this.carregando || this.carregandoOpcoes) return;

    this.carregando = true;
    this.service.comprasDevolvidas(this.parametros())
      .pipe(finalize(() => this.carregando = false))
      .subscribe({
        next: resposta => {
          const resultado = resposta?.data ?? resposta;
          this.linhas = resultado.linhas ?? [];
          this.consultado = true;
        },
        error: resposta => this.mensagens.add({
          severity: 'error',
          summary: 'Falha ao consultar',
          detail: resposta.error?.message ?? 'Não foi possível consultar compras devolvidas.',
        }),
      });
  }

  baixarPdf(): void {
    if (!this.consultado || this.carregando) return;
    this.carregando = true;
    this.service.comprasDevolvidasPdf(this.parametros())
      .pipe(finalize(() => this.carregando = false))
      .subscribe({
        next: arquivo => this.baixar(arquivo, 'compras-devolvidas.pdf'),
        error: () => this.mensagens.add({
          severity: 'error',
          summary: 'Falha ao gerar PDF',
          detail: 'Não foi possível gerar o PDF de compras devolvidas.',
        }),
      });
  }

  exportarCsv(): void {
    if (!this.consultado || this.carregando) return;
    const cabecalho = [
      'Fornecedor', 'Compra', 'Data de lançamento', 'Item/itens',
      'Chave NF-e', 'Quantidade', 'Valor devolvido', 'Crédito registrado',
    ];
    const linhas = this.linhas.map(linha => [
      linha.fornecedor,
      linha.compra,
      linha.dataLancamento.split('-').reverse().join('/'),
      linha.produto,
      linha.chaveNfe,
      linha.quantidade,
      formatadorMoeda.format(linha.valorDevolvido),
      formatadorMoeda.format(linha.valorCreditado),
    ]);
    const csv = [cabecalho, ...linhas]
      .map(linha => linha.map(csvCell).join(';'))
      .join('\r\n');
    this.baixar(new Blob(['\ufeff', csv], { type: 'text/csv;charset=utf-8' }), 'compras-devolvidas.csv');
  }

  resetar(): void {
    if (this.carregando) return;
    this.dataInicio = this.primeiroDiaMes();
    this.dataFim = this.hoje();
    this.dataReferencia = 'LANCAMENTO';
    this.situacoes = ['CREDITADO'];
    this.detalharItens = false;
    this.invalidarResultado();
  }

  private primeiroDiaMes(): string {
    const data = new Date();
    return this.formato(new Date(data.getFullYear(), data.getMonth(), 1));
  }

  private hoje(): string {
    return this.formato(new Date());
  }

  private formato(data: Date): string {
    return `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, '0')}-${String(data.getDate()).padStart(2, '0')}`;
  }

  private baixar(arquivo: Blob, nome: string): void {
    const url = URL.createObjectURL(arquivo);
    const link = document.createElement('a');
    link.href = url;
    link.download = nome;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
