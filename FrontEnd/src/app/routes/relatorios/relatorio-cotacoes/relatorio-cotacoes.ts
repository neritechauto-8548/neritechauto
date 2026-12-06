import { CommonModule } from '@angular/common';
import { Component, Input, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MessageService } from 'primeng/api';
import { finalize } from 'rxjs/operators';
import { csvCell } from '../../../shared/utils/csv-safety';
import { RelatoriosService } from '../relatorios.service';

type Opcao = { id: number; nome: string };

type Linha = {
  cotacaoId: number;
  dataCriacao: string;
  situacao: string;
  itemId: number | null;
  tipoItem: string;
  descricao: string;
  quantidade: number;
  ordemServico: string;
  placa: string;
  fornecedor: string;
  grupo: string;
};

type Opcoes = {
  empresaId: number;
  empresaNome: string;
  empresas: Opcao[];
  fornecedores: Opcao[];
  veiculos: Opcao[];
  situacoesPersistidas: string[];
};

const MODELOS = new Set([
  'ITENS_POR_FORNECEDOR',
  'FORNECEDORES_POR_ITEM',
  'VEICULO_POR_COTACAO',
  'OS_POR_COTACAO',
]);

@Component({
  selector: 'app-relatorio-cotacoes',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './relatorio-cotacoes.html',
  styleUrl: './relatorio-cotacoes.scss',
})
export class RelatorioCotacoes implements OnInit {
  @Input() empresaId = '';

  private readonly service = inject(RelatoriosService);
  private readonly mensagens = inject(MessageService);

  opcoes: Opcoes = {
    empresaId: 0,
    empresaNome: '',
    empresas: [],
    fornecedores: [],
    veiculos: [],
    situacoesPersistidas: [],
  };
  dataInicio = this.primeiroDiaMes();
  dataFim = this.hoje();
  situacoes = ['CONFIGURANDO'];
  modelo = 'ITENS_POR_FORNECEDOR';
  ordenarMenorPreco = false;
  fornecedorIds: number[] = [];
  veiculoIds: number[] = [];
  linhas: Linha[] = [];
  consultado = false;
  carregando = false;
  carregandoOpcoes = false;
  erro = '';

  ngOnInit(): void {
    this.carregandoOpcoes = true;
    this.service.cotacoesOpcoes()
      .pipe(finalize(() => this.carregandoOpcoes = false))
      .subscribe({
        next: resposta => this.opcoes = resposta?.data ?? resposta,
        error: () => this.mensagens.add({
          severity: 'error',
          summary: 'Cotações',
          detail: 'Não foi possível carregar as opções do relatório.',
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
    const indice = this.situacoes.indexOf(situacao);
    this.situacoes = indice < 0
      ? [...this.situacoes, situacao]
      : this.situacoes.filter(item => item !== situacao);
    this.invalidarResultado();
  }

  definirModelo(modelo: string): void {
    if (!MODELOS.has(modelo)) return;
    this.modelo = modelo;
    this.invalidarResultado();
  }

  parametros(): Record<string, unknown> {
    const parametros: Record<string, unknown> = {
      dataInicio: this.dataInicio,
      dataFim: this.dataFim,
      situacoes: this.situacoes,
      modelo: this.modelo,
      ordenarMenorPreco: this.ordenarMenorPreco,
    };
    if (this.opcoes.empresaId) parametros['empresaIds'] = [this.opcoes.empresaId];
    if (this.fornecedorIds.length) parametros['fornecedorIds'] = this.fornecedorIds;
    if (this.veiculoIds.length) parametros['veiculoIds'] = this.veiculoIds;
    return parametros;
  }

  visualizar(): void {
    this.invalidarResultado();
    if (!this.periodoValido) {
      this.erro = 'Informe um período válido; a data inicial deve ser anterior ou igual à data final.';
      return;
    }
    if (!this.situacoes.length) {
      this.erro = 'Selecione ao menos uma situação persistida.';
      return;
    }
    if (this.carregando || this.carregandoOpcoes || !this.opcoes.empresaId) return;

    this.carregando = true;
    this.service.cotacoes(this.parametros())
      .pipe(finalize(() => this.carregando = false))
      .subscribe({
        next: resposta => {
          const resultado = resposta?.data ?? resposta;
          this.linhas = resultado.linhas ?? [];
          this.consultado = true;
        },
        error: () => this.mensagens.add({
          severity: 'error',
          summary: 'Falha ao consultar',
          detail: 'Não foi possível consultar cotações. Tente novamente.',
        }),
      });
  }

  baixarPdf(): void {
    if (!this.consultado || this.carregando) return;

    this.carregando = true;
    this.service.cotacoesPdf(this.parametros())
      .pipe(finalize(() => this.carregando = false))
      .subscribe({
        next: arquivo => this.baixar(arquivo, 'cotacoes.pdf'),
        error: () => this.mensagens.add({
          severity: 'error',
          summary: 'Falha ao gerar PDF',
          detail: 'Não foi possível gerar o PDF de cotações. Tente novamente.',
        }),
      });
  }

  exportarCsv(): void {
    if (!this.consultado || this.carregando) return;

    const cabecalho = [
      'Grupo', 'Cotação', 'Data', 'Situação persistida', 'Tipo',
      'Descrição', 'Quantidade', 'O.S.', 'Veículo', 'Fornecedor atribuído',
    ];
    const linhas = this.linhas.map(linha => [
      linha.grupo,
      linha.cotacaoId,
      this.formatarData(linha.dataCriacao),
      linha.situacao,
      linha.tipoItem,
      linha.descricao,
      linha.quantidade,
      linha.ordemServico,
      linha.placa,
      linha.fornecedor,
    ]);
    const csv = [cabecalho, ...linhas]
      .map(linha => linha.map(csvCell).join(';'))
      .join('\r\n');

    this.baixar(new Blob(['\ufeff', csv], { type: 'text/csv;charset=utf-8' }), 'cotacoes.csv');
  }

  resetar(): void {
    if (this.carregando) return;
    this.dataInicio = this.primeiroDiaMes();
    this.dataFim = this.hoje();
    this.situacoes = ['CONFIGURANDO'];
    this.modelo = 'ITENS_POR_FORNECEDOR';
    this.ordenarMenorPreco = false;
    this.fornecedorIds = [];
    this.veiculoIds = [];
    this.invalidarResultado();
  }

  private primeiroDiaMes(): string {
    const data = new Date();
    return this.formatarIso(new Date(data.getFullYear(), data.getMonth(), 1));
  }

  private hoje(): string {
    return this.formatarIso(new Date());
  }

  private formatarIso(data: Date): string {
    return `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, '0')}-${String(data.getDate()).padStart(2, '0')}`;
  }

  private formatarData(data: string): string {
    const [ano, mes, dia] = data.split('-');
    return ano && mes && dia ? `${dia}/${mes}/${ano}` : data;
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
