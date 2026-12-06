import { CommonModule } from '@angular/common';
import { Component, Input, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs/operators';
import { csvCell } from '../../../shared/utils/csv-safety';
import { RelatoriosService } from '../relatorios.service';

type Opcao = { id: number; nome: string };
type LinhaCompra = {
  compraId: number;
  situacao: string;
  numeroDocumento: string;
  chaveNfe: string;
  dataLancamento: string;
  dataEmissao: string | null;
  valorTotal: number;
  fornecedor: string;
  ordemServico: string;
  cfop: string;
  item: string;
  valorItem: number;
  tipoProduto: string;
  tipoDocumento: string;
  grupo: string;
};
type OpcoesCompras = {
  empresaId: number;
  empresaNome: string;
  empresas: Opcao[];
  fornecedores: Opcao[];
  tiposDocumento: string[];
  cfops: string[];
  ordensServico: string[];
};

@Component({
  selector: 'app-relatorio-compras',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './relatorio-compras.html',
  styleUrl: './relatorio-compras.scss',
})
export class RelatorioCompras implements OnInit {
  @Input() empresaId = '';

  private readonly service = inject(RelatoriosService);
  private versaoConsulta = 0;

  opcoes: OpcoesCompras = {
    empresaId: 0,
    empresaNome: '',
    empresas: [],
    fornecedores: [],
    tiposDocumento: [],
    cfops: [],
    ordensServico: [],
  };
  opcoesCarregadas = false;
  dataInicio = this.primeiroDiaMes();
  dataFim = this.hoje();
  dataReferencia = 'LANCAMENTO';
  situacoes = ['ABERTAS'];
  itens = ['PECAS', 'INSUMOS', 'NOTA_FRETE'];
  agrupamento = 'DATA';
  codigoCompra = '';
  numeroNota = '';
  chaveNota = '';
  fornecedorIds: number[] = [];
  tiposDocumento: string[] = [];
  cfops: string[] = [];
  ordensServico: string[] = [];
  linhas: LinhaCompra[] = [];
  consultado = false;
  carregando = false;
  erro = '';

  get periodoValido(): boolean {
    return Boolean(this.dataInicio && this.dataFim && this.dataFim >= this.dataInicio);
  }

  ngOnInit(): void {
    this.service.comprasOpcoes().subscribe({
      next: response => {
        this.opcoes = response?.data ?? response;
        this.opcoesCarregadas = true;
      },
      error: () => this.erro = 'Não foi possível carregar os filtros das compras.',
    });
  }

  invalidarResultado(): void {
    this.versaoConsulta++;
    this.consultado = false;
    this.linhas = [];
    this.carregando = false;
    this.erro = '';
  }

  alternar<T>(lista: T[], valor: T): void {
    const index = lista.indexOf(valor);
    if (index >= 0) lista.splice(index, 1);
    else lista.push(valor);
    this.invalidarResultado();
  }

  periodo(preset: string): void {
    const today = new Date();
    const format = (date: Date) => this.formato(date);

    if (preset === 'HOJE') this.dataInicio = this.dataFim = format(today);
    else if (preset === 'ONTEM') {
      today.setDate(today.getDate() - 1);
      this.dataInicio = this.dataFim = format(today);
    } else if (preset === '7D' || preset === '30D') {
      today.setDate(today.getDate() - (preset === '7D' ? 6 : 29));
      this.dataInicio = format(today);
      this.dataFim = format(new Date());
    } else if (preset === 'MES') {
      this.dataInicio = format(new Date(today.getFullYear(), today.getMonth(), 1));
      this.dataFim = format(today);
    }

    this.invalidarResultado();
  }

  parametros(): Record<string, unknown> {
    const params: Record<string, unknown> = {
      dataInicio: this.dataInicio,
      dataFim: this.dataFim,
      dataReferencia: this.dataReferencia,
      situacoes: [...this.situacoes],
      itens: [...this.itens],
      agrupamento: this.agrupamento,
      empresaIds: [this.opcoes.empresaId],
    };

    const codigoCompra = this.codigoCompra.trim();
    const numeroNota = this.numeroNota.trim();
    const chaveNota = this.chaveNota.trim();
    if (codigoCompra) params['codigoCompra'] = codigoCompra;
    if (numeroNota) params['numeroNota'] = numeroNota;
    if (chaveNota) params['chaveNota'] = chaveNota;
    if (this.fornecedorIds.length) params['fornecedorIds'] = [...this.fornecedorIds];
    if (this.tiposDocumento.length) params['tiposDocumento'] = [...this.tiposDocumento];
    if (this.cfops.length) params['cfops'] = [...this.cfops];
    if (this.ordensServico.length) params['ordensServico'] = [...this.ordensServico];

    return params;
  }

  visualizar(): void {
    if (!this.opcoesCarregadas || !this.periodoValido || !this.situacoes.length || !this.itens.length) return;

    this.invalidarResultado();
    const versao = this.versaoConsulta;
    this.carregando = true;
    this.service.compras(this.parametros()).pipe(
      finalize(() => {
        if (versao === this.versaoConsulta) this.carregando = false;
      }),
    ).subscribe({
      next: response => {
        if (versao !== this.versaoConsulta) return;
        const data = response?.data ?? response;
        this.linhas = data.linhas ?? [];
        this.consultado = true;
      },
      error: error => {
        if (versao === this.versaoConsulta) {
          this.erro = error.error?.message ?? 'Não foi possível consultar compras.';
        }
      },
    });
  }

  baixarPdf(): void {
    if (!this.consultado) {
      this.erro = 'Visualize antes de gerar o PDF.';
      return;
    }

    this.carregando = true;
    this.service.comprasPdf(this.parametros()).pipe(finalize(() => this.carregando = false)).subscribe({
      next: blob => this.baixar(blob, 'compras.pdf'),
      error: error => this.erro = error.error?.message ?? 'Não foi possível gerar o PDF.',
    });
  }

  exportarCsv(): void {
    if (!this.consultado) return;

    const header = [
      'Grupo', 'Compra', 'Data lançamento', 'Data emissão', 'Fornecedor', 'Situação', 'Documento',
      'Chave NF-e', 'O.S.', 'CFOP', 'Item', 'Tipo', 'Valor do item', 'Total da compra',
    ];
    const rows = this.linhas.map(line => [
      line.grupo, line.compraId, line.dataLancamento, line.dataEmissao, line.fornecedor, line.situacao,
      line.numeroDocumento, line.chaveNfe, line.ordemServico, line.cfop, line.item, line.tipoProduto,
      line.valorItem, line.valorTotal,
    ]);
    const csv = [header, ...rows].map(row => row.map(csvCell).join(';')).join('\r\n');
    this.baixar(new Blob(['\ufeff', csv], { type: 'text/csv;charset=utf-8' }), 'compras.csv');
  }

  resetar(): void {
    this.invalidarResultado();
    this.dataInicio = this.primeiroDiaMes();
    this.dataFim = this.hoje();
    this.dataReferencia = 'LANCAMENTO';
    this.situacoes = ['ABERTAS'];
    this.itens = ['PECAS', 'INSUMOS', 'NOTA_FRETE'];
    this.agrupamento = 'DATA';
    this.codigoCompra = this.numeroNota = this.chaveNota = '';
    this.fornecedorIds = [];
    this.tiposDocumento = [];
    this.cfops = [];
    this.ordensServico = [];
  }

  private primeiroDiaMes(): string {
    const today = new Date();
    return this.formato(new Date(today.getFullYear(), today.getMonth(), 1));
  }

  private hoje(): string {
    return this.formato(new Date());
  }

  private formato(date: Date): string {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  }

  private baixar(blob: Blob, nome: string): void {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = nome;
    link.click();
    URL.revokeObjectURL(url);
  }
}
