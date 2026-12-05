import { CommonModule } from '@angular/common';
import { Component, Input, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DatePickerModule } from 'primeng/datepicker';
import { finalize } from 'rxjs/operators';
import { RelatoriosService } from '../relatorios.service';

type OpcaoComissao = { id: number; nome: string };
type LinhaComissao = {
  id: number;
  funcionario: string;
  numeroOS: string;
  documentos: string;
  dataReferencia: string;
  tipoComissao: string;
  baseCalculo: number;
  percentual: number;
  comissao: number;
  desconto: number;
  situacao: string;
};

type Resultado = { empresa: string; periodo: string; linhas: LinhaComissao[] };

@Component({
  selector: 'app-relatorio-comissao-financeiro',
  standalone: true,
  imports: [CommonModule, FormsModule, DatePickerModule],
  templateUrl: './relatorio-comissao-financeiro.html',
  styleUrl: './relatorio-comissao-financeiro.scss',
})
export class RelatorioComissaoFinanceiro implements OnInit {
  @Input() empresaId = '';

  private readonly service = inject(RelatoriosService);
  private consultaId = 0;

  opcoes: {
    empresaNome: string;
    funcionarios: OpcaoComissao[];
    tiposDocumento: OpcaoComissao[];
  } = { empresaNome: '', funcionarios: [], tiposDocumento: [] };
  dataInicio: Date | null = this.primeiroDia();
  dataFim: Date | null = this.hoje();
  atalho = 'Personalizado';
  dataReferencia = 'VENCIMENTO';
  situacoes = ['ABERTO', 'LIQUIDADO'];
  funcionarioIds: number[] = [];
  tipoDocumentoIds: number[] = [];
  deducaoPercentual: number | null = null;
  linhas: LinhaComissao[] = [];
  consultado = false;
  carregando = false;
  erro = '';
  filtrosAvancados = true;

  readonly referencias = [
    { valor: 'EMISSAO', rotulo: 'Emissão', disponivel: true },
    { valor: 'VENCIMENTO', rotulo: 'Vencimento', disponivel: true },
    { valor: 'RECEBIMENTO', rotulo: 'Recebimento', disponivel: false },
  ];

  ngOnInit(): void {
    this.service.comissaoFinanceiroOpcoes().subscribe({
      next: response => (this.opcoes = response?.data ?? response),
      error: () => (this.erro = 'Não foi possível carregar as opções financeiras da empresa da sessão.'),
    });
  }

  aplicarAtalho(valor: string): void {
    this.atalho = valor;
    if (valor === 'Personalizado') {
      this.invalidarConsulta();
      return;
    }

    const fim = this.hoje();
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
    this.dataInicio = inicio;
    this.dataFim = fim;
    this.invalidarConsulta();
  }

  alterarReferencia(valor: string): void {
    if (valor === 'RECEBIMENTO') return;
    this.dataReferencia = valor;
    this.invalidarConsulta();
  }

  alternarSituacao(valor: string): void {
    this.situacoes = this.situacoes.includes(valor)
      ? this.situacoes.filter(atual => atual !== valor)
      : [...this.situacoes, valor];
    this.invalidarConsulta();
  }

  invalidarConsulta(): void {
    this.consultaId++;
    this.consultado = false;
    this.carregando = false;
    this.linhas = [];
    this.erro = '';
  }

  consultar(): void {
    this.invalidarConsulta();
    if (!this.dataInicio || !this.dataFim || this.iso(this.dataInicio) > this.iso(this.dataFim)) {
      this.erro = 'Informe um período válido.';
      return;
    }
    if (this.dataFim > this.limiteFinal(this.dataInicio)) {
      this.erro = 'Informe um período de até 12 meses.';
      return;
    }
    if (!this.situacoes.length) {
      this.erro = 'Selecione ao menos uma situação.';
      return;
    }

    const id = this.consultaId;
    this.carregando = true;
    this.service
      .comissaoFinanceiro(this.parametros())
      .pipe(finalize(() => {
        if (id === this.consultaId) this.carregando = false;
      }))
      .subscribe({
        next: response => {
          if (id !== this.consultaId) return;
          const resultado = (response?.data ?? response) as Resultado;
          this.linhas = resultado?.linhas ?? [];
          this.consultado = true;
        },
        error: response => {
          if (id === this.consultaId) {
            this.erro = response.error?.message ?? 'Não foi possível consultar as comissões financeiras.';
          }
        },
      });
  }

  exportarCsv(): void {
    if (!this.consultado || this.carregando) return;
    const cabecalho = [
      'Funcionário', 'O.S.', 'Documento', 'Data de referência', 'Tipo de comissão',
      'Comissão', 'Base de cálculo', 'Percentual', 'Desconto', 'Situação',
    ];
    const linhas = this.linhas.map(linha => [
      linha.funcionario,
      linha.numeroOS,
      linha.documentos,
      linha.dataReferencia,
      linha.tipoComissao,
      linha.comissao,
      linha.baseCalculo,
      linha.percentual,
      linha.desconto,
      linha.situacao,
    ]);
    const conteudo = [cabecalho, ...linhas]
      .map(linha => linha.map(valor => this.csvCell(valor)).join(';'))
      .join('\r\n');
    this.baixar(
      new Blob(['\ufeff', conteudo], { type: 'text/csv;charset=utf-8' }),
      'comissao-financeiro.csv'
    );
  }

  baixarPdf(): void {
    if (!this.consultado || this.carregando) return;
    const id = this.consultaId;
    this.carregando = true;
    this.service
      .comissaoFinanceiroPdf(this.parametros())
      .pipe(finalize(() => {
        if (id === this.consultaId) this.carregando = false;
      }))
      .subscribe({
        next: blob => {
          if (id === this.consultaId) this.baixar(blob, 'comissao-financeiro.pdf');
        },
        error: response => {
          if (id === this.consultaId) {
            this.erro = response.error?.message ?? 'Não foi possível gerar o PDF.';
          }
        },
      });
  }

  resetar(): void {
    this.dataInicio = this.primeiroDia();
    this.dataFim = this.hoje();
    this.atalho = 'Personalizado';
    this.dataReferencia = 'VENCIMENTO';
    this.situacoes = ['ABERTO', 'LIQUIDADO'];
    this.funcionarioIds = [];
    this.tipoDocumentoIds = [];
    this.deducaoPercentual = null;
    this.filtrosAvancados = true;
    this.invalidarConsulta();
  }

  private parametros(): Record<string, unknown> {
    const parametros: Record<string, unknown> = {
      dataInicio: this.iso(this.dataInicio),
      dataFim: this.iso(this.dataFim),
      dataReferencia: this.dataReferencia,
      situacoes: this.situacoes,
      funcionarioIds: this.funcionarioIds,
      tipoDocumentoIds: this.tipoDocumentoIds,
    };
    if (this.deducaoPercentual !== null) parametros['deducaoPercentual'] = this.deducaoPercentual;
    return parametros;
  }

  private csvCell(valor: unknown): string {
    const texto = String(valor ?? '');
    const neutralizado = typeof valor !== 'number' && /^[\u0000-\u0020]*[=+\-@]/.test(texto)
      ? `'${texto}`
      : texto;
    return `"${neutralizado.replaceAll('"', '""')}"`;
  }

  private baixar(blob: Blob, nome: string): void {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = nome;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  private hoje(): Date {
    const hoje = new Date();
    return new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());
  }

  private primeiroDia(): Date {
    const hoje = new Date();
    return new Date(hoje.getFullYear(), hoje.getMonth(), 1);
  }

  private limiteFinal(inicio: Date): Date {
    const limite = new Date(inicio.getFullYear(), inicio.getMonth() + 12, inicio.getDate());
    limite.setDate(limite.getDate() - 1);
    return limite;
  }

  private iso(data: Date | null): string {
    if (!data || Number.isNaN(data.getTime())) return '';
    return `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, '0')}-${String(data.getDate()).padStart(2, '0')}`;
  }
}
