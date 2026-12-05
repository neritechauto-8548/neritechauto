import { CommonModule } from '@angular/common';
import { Component, Input, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DatePickerModule } from 'primeng/datepicker';
import { finalize } from 'rxjs/operators';
import { RelatoriosService } from '../relatorios.service';

type Opcao = { id: number; nome: string };

type Linha = {
  ordemId: number;
  numeroOS: string;
  tipoOS: string;
  cliente: string;
  placa: string;
  funcionario: string;
  situacao: string;
  dataReferencia: string;
  descricao: string;
  quantidade: number;
  valorBase: number;
  percentual: number;
  comissao: number;
};

@Component({
  selector: 'app-relatorio-comissao-movimentacao',
  standalone: true,
  imports: [CommonModule, FormsModule, DatePickerModule],
  templateUrl: './relatorio-comissao-movimentacao.html',
  styleUrl: './relatorio-comissao-movimentacao.scss',
})
export class RelatorioComissaoMovimentacao implements OnInit {
  @Input() empresaId = '';

  private readonly service = inject(RelatoriosService);
  private consultaId = 0;

  opcoes: { empresaNome: string; funcionarios: Opcao[] } = { empresaNome: '', funcionarios: [] };
  dataInicio: Date | null = this.primeiroDia();
  dataFim: Date | null = this.hoje();
  atalho = 'Personalizado';
  dataReferencia = 'FECHAMENTO';
  situacoes = ['FECHADOS'];
  modelo = 'FUNCIONARIO_POR_ITEM';
  itens = ['SERVICOS'];
  tiposOS = ['ORCAMENTO'];
  funcionarioIds: number[] = [];
  detalharItens = false;
  somenteParticular = false;
  filtrosAvancados = true;
  linhas: Linha[] = [];
  consultado = false;
  carregando = false;
  erro = '';

  readonly referencias = [
    { valor: 'ENTRADA', nome: 'Entrada' },
    { valor: 'AUTORIZACAO', nome: 'Autorização' },
    { valor: 'FECHAMENTO', nome: 'Fechamento' },
  ];
  readonly modelos = [
    { valor: 'VENDEDOR_ORCAMENTISTA', nome: 'Vendedor / Orçamentista', disponivel: false },
    { valor: 'FUNCIONARIO_POR_ITEM', nome: 'Funcionário por item', disponivel: true },
    { valor: 'PECA_PINTADA', nome: 'Peça pintada', disponivel: false },
  ];
  readonly situacoesDisponiveis = [
    { valor: 'ABERTOS', nome: 'Abertas' },
    { valor: 'AUTORIZADOS', nome: 'Autorizadas' },
    { valor: 'FECHADOS', nome: 'Fechadas' },
  ];
  readonly itensDisponiveis = [
    { valor: 'PECAS', nome: 'Peças', disponivel: false },
    { valor: 'PECAS_FORNECIDAS', nome: 'Peças fornecidas', disponivel: false },
    { valor: 'SERVICOS', nome: 'Serviços', disponivel: true },
    { valor: 'SERVICOS_TERCEIROS', nome: 'Serviços de terceiros', disponivel: false },
    { valor: 'VENDA_DIRETA', nome: 'Venda direta', disponivel: false },
  ];
  readonly tipos = [
    { valor: 'ORCAMENTO', nome: 'Orçamento' },
    { valor: 'GARANTIA', nome: 'Garantia' },
    { valor: 'REPARO', nome: 'Retorno' },
    { valor: 'CORTESIA', nome: 'Cortesia' },
    { valor: 'PERDA_TOTAL', nome: 'Perda total' },
    { valor: 'REVISAO', nome: 'Revisão' },
  ];

  ngOnInit(): void {
    this.service.comissaoMovimentacaoOpcoes().subscribe({
      next: response => (this.opcoes = response?.data ?? response),
      error: () => (this.erro = 'Não foi possível carregar funcionários da empresa da sessão.'),
    });
  }

  invalidarConsulta(): void {
    this.consultaId++;
    this.consultado = false;
    this.carregando = false;
    this.linhas = [];
    this.erro = '';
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

    this.dataInicio = inicio;
    this.dataFim = fim;
    this.invalidarConsulta();
  }

  toggleItem(valor: string): void {
    if (valor !== 'SERVICOS') return;
    this.itens = this.alternar(this.itens, valor);
    this.invalidarConsulta();
  }

  toggleTipo(valor: string): void {
    this.tiposOS = this.alternar(this.tiposOS, valor);
    this.invalidarConsulta();
  }

  toggleSituacao(valor: string): void {
    this.situacoes = this.alternar(this.situacoes, valor);
    this.invalidarConsulta();
  }

  consultar(): void {
    this.invalidarConsulta();
    if (
      !this.dataInicio ||
      !this.dataFim ||
      this.iso(this.dataInicio) > this.iso(this.dataFim)
    ) {
      this.erro = 'Informe um período válido.';
      return;
    }
    if (!this.situacoes.length) {
      this.erro = 'Selecione ao menos uma situação da ordem de serviço.';
      return;
    }
    if (this.itens.length !== 1 || this.itens[0] !== 'SERVICOS') {
      this.erro =
        'Selecione Serviços; os demais cálculos ainda não têm fonte de comissão confirmada.';
      return;
    }

    const id = this.consultaId;
    this.carregando = true;
    this.service
      .comissaoMovimentacao(this.params())
      .pipe(
        finalize(() => {
          if (id === this.consultaId) this.carregando = false;
        })
      )
      .subscribe({
        next: response => {
          if (id !== this.consultaId) return;
          const resultado = response?.data ?? response;
          this.linhas = resultado.linhas ?? [];
          this.consultado = true;
        },
        error: response => {
          if (id === this.consultaId) {
            this.erro = response.error?.message ?? 'Não foi possível calcular as comissões.';
          }
        },
      });
  }

  baixarPdf(): void {
    if (!this.consultado || this.carregando) {
      this.erro = 'Visualize as comissões antes de baixar o PDF.';
      return;
    }
    this.carregando = true;
    this.service
      .comissaoMovimentacaoPdf(this.params())
      .pipe(finalize(() => (this.carregando = false)))
      .subscribe({
        next: blob => this.baixar(blob, 'comissao-movimentacao.pdf'),
        error: response => (this.erro = response.error?.message ?? 'Não foi possível gerar o PDF.'),
      });
  }

  exportarCsv(): void {
    if (!this.consultado || this.carregando) {
      this.erro = 'Visualize as comissões antes de exportar.';
      return;
    }
    const cabecalho = [
      'O.S.',
      'Tipo',
      'Cliente',
      'Placa',
      'Funcionário',
      'Situação',
      'Data',
      'Item',
      'Quantidade',
      'Base',
      'Percentual',
      'Comissão',
    ];
    const linhas = this.linhas.map(linha => [
      linha.numeroOS,
      linha.tipoOS,
      linha.cliente,
      linha.placa,
      linha.funcionario,
      linha.situacao,
      linha.dataReferencia,
      linha.descricao,
      linha.quantidade,
      linha.valorBase,
      linha.percentual,
      linha.comissao,
    ]);
    const conteudo = [cabecalho, ...linhas]
      .map(linha => linha.map(valor => this.csvCell(valor)).join(';'))
      .join('\r\n');
    this.baixar(
      new Blob(['\ufeff', conteudo], { type: 'text/csv;charset=utf-8' }),
      'comissao-movimentacao.csv'
    );
  }

  resetar(): void {
    this.dataInicio = this.primeiroDia();
    this.dataFim = this.hoje();
    this.atalho = 'Personalizado';
    this.dataReferencia = 'FECHAMENTO';
    this.situacoes = ['FECHADOS'];
    this.modelo = 'FUNCIONARIO_POR_ITEM';
    this.itens = ['SERVICOS'];
    this.tiposOS = ['ORCAMENTO'];
    this.funcionarioIds = [];
    this.detalharItens = false;
    this.somenteParticular = false;
    this.filtrosAvancados = true;
    this.invalidarConsulta();
  }

  private params(): Record<string, unknown> {
    return {
      dataInicio: this.iso(this.dataInicio),
      dataFim: this.iso(this.dataFim),
      dataReferencia: this.dataReferencia,
      situacoes: this.situacoes,
      modelo: this.modelo,
      itens: this.itens,
      tipos: this.tiposOS,
      funcionarioIds: this.funcionarioIds,
      detalharItens: this.detalharItens,
      somenteParticular: this.somenteParticular,
    };
  }

  private csvCell(valor: unknown): string {
    const texto = String(valor ?? '');
    const neutralizado =
      typeof valor !== 'number' && /^[\u0000-\u0020]*[=+\-@]/.test(texto) ? `'${texto}` : texto;
    return `"${neutralizado.replaceAll('"', '""')}"`;
  }

  private alternar(valores: string[], valor: string): string[] {
    return valores.includes(valor) ? valores.filter(atual => atual !== valor) : [...valores, valor];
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
    const data = new Date();
    return new Date(data.getFullYear(), data.getMonth(), 1);
  }

  private iso(data: Date | null): string {
    if (!data || Number.isNaN(data.getTime())) return '';
    return `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, '0')}-${String(data.getDate()).padStart(2, '0')}`;
  }
}
