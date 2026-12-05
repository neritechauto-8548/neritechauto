import { CommonModule } from '@angular/common';
import { Component, Input, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs/operators';
import { RelatoriosService } from '../relatorios.service';

type Opcao = { id: number; nome: string };
type Linha = {
  id: number;
  nome: string;
  matricula: string;
  cpf: string;
  situacao: string;
  genero: string;
  area: string;
  cargo: string;
  estado: string;
  cidade: string;
  salario: number | null;
  aniversario: string;
  admissao: string;
};

@Component({
  selector: 'app-relatorio-funcionarios',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './relatorio-funcionarios.html',
  styleUrl: './relatorio-funcionarios.scss',
})
export class RelatorioFuncionarios implements OnInit {
  @Input() empresaId = '';

  private readonly service = inject(RelatoriosService);
  private cidadesRequest = 0;

  opcoes: { empresaNome: string; areas: Opcao[]; cargos: Opcao[]; estados: string[] } = {
    empresaNome: '',
    areas: [],
    cargos: [],
    estados: [],
  };
  cidades: string[] = [];
  situacao = '';
  genero = '';
  areaId: number | null = null;
  cargoId: number | null = null;
  estado = '';
  cidade = '';
  salarioDe: number | null = null;
  salarioAte: number | null = null;
  aniversarioInicio = '';
  aniversarioFim = '';
  dataEspecifica = false;
  linhas: Linha[] = [];
  consultado = false;
  carregando = false;
  erro = '';

  readonly situacoes = ['ATIVO', 'INATIVO', 'AFASTADO', 'DEMITIDO', 'APOSENTADO'];
  readonly generos = [
    { v: 'M', n: 'Masculino' },
    { v: 'F', n: 'Feminino' },
    { v: 'O', n: 'Outro' },
  ];

  ngOnInit(): void {
    this.service.funcionariosOpcoes().subscribe({
      next: response => this.opcoes = response?.data ?? response,
      error: () => this.erro = 'Não foi possível carregar opções de funcionários.',
    });
  }

  invalidarConsulta(): void {
    this.consultado = false;
    this.linhas = [];
    this.erro = '';
  }

  alterarEstado(): void {
    const estadoSelecionado = this.estado;
    const request = ++this.cidadesRequest;
    this.cidade = '';
    this.cidades = [];
    this.invalidarConsulta();

    if (!estadoSelecionado) return;

    this.service.funcionariosCidades(estadoSelecionado).subscribe({
      next: response => {
        if (request === this.cidadesRequest && this.estado === estadoSelecionado) {
          this.cidades = response?.data ?? response;
        }
      },
      error: () => {
        if (request === this.cidadesRequest && this.estado === estadoSelecionado) {
          this.erro = 'Não foi possível carregar cidades.';
        }
      },
    });
  }

  consultar(): void {
    this.invalidarConsulta();
    if (!!this.aniversarioInicio !== !!this.aniversarioFim
      || this.aniversarioInicio && this.aniversarioInicio > this.aniversarioFim) {
      this.erro = 'Informe um intervalo de aniversário completo e válido.';
      return;
    }
    if ((this.salarioDe != null && this.salarioDe < 0)
      || (this.salarioAte != null && this.salarioAte < 0)
      || (this.salarioDe != null && this.salarioAte != null && this.salarioDe > this.salarioAte)) {
      this.erro = 'Informe uma faixa salarial válida.';
      return;
    }

    this.carregando = true;
    this.service.funcionarios(this.params()).pipe(finalize(() => this.carregando = false)).subscribe({
      next: response => {
        const result = response?.data ?? response;
        this.linhas = result.linhas ?? [];
        this.opcoes = { ...this.opcoes, empresaNome: result.empresa ?? this.opcoes.empresaNome };
        this.consultado = true;
      },
      error: error => this.erro = error.error?.message ?? 'Não foi possível consultar funcionários.',
    });
  }

  baixarPdf(): void {
    if (!this.consultado || this.carregando) {
      this.erro = 'Visualize os funcionários antes de baixar o PDF.';
      return;
    }
    this.carregando = true;
    this.service.funcionariosPdf(this.params()).pipe(finalize(() => this.carregando = false)).subscribe({
      next: blob => this.baixar(blob, 'relatorio-funcionarios.pdf'),
      error: error => this.erro = error.error?.message ?? 'Não foi possível gerar PDF.',
    });
  }

  exportarCsv(): void {
    if (!this.consultado || this.carregando) {
      this.erro = 'Visualize os funcionários antes de exportar.';
      return;
    }
    const headers = ['Funcionário', 'Matrícula', 'CPF', 'Situação', 'Gênero', 'Área', 'Cargo', 'Estado', 'Cidade', 'Salário', 'Aniversário', 'Admissão'];
    const rows = this.linhas.map(row => [
      row.nome, row.matricula, row.cpf, row.situacao, row.genero, row.area, row.cargo,
      row.estado, row.cidade, row.salario, row.aniversario, row.admissao,
    ]);
    const contents = [headers, ...rows]
      .map(row => row.map(value => this.csvCell(value)).join(';'))
      .join('\r\n');
    this.baixar(new Blob(['\ufeff', contents], { type: 'text/csv;charset=utf-8' }), 'relatorio-funcionarios.csv');
  }

  resetar(): void {
    this.cidadesRequest++;
    this.situacao = '';
    this.genero = '';
    this.areaId = null;
    this.cargoId = null;
    this.estado = '';
    this.cidade = '';
    this.cidades = [];
    this.salarioDe = null;
    this.salarioAte = null;
    this.aniversarioInicio = '';
    this.aniversarioFim = '';
    this.dataEspecifica = false;
    this.linhas = [];
    this.consultado = false;
    this.erro = '';
  }

  private params(): Record<string, unknown> {
    const parametros: Record<string, unknown> = {
      situacao: this.situacao || undefined,
      genero: this.genero || undefined,
      areaId: this.areaId || undefined,
      cargoId: this.cargoId || undefined,
      estado: this.estado || undefined,
      cidade: this.cidade || undefined,
      salarioDe: this.salarioDe ?? undefined,
      salarioAte: this.salarioAte ?? undefined,
      aniversarioInicio: this.aniversarioInicio || undefined,
      aniversarioFim: this.aniversarioFim || undefined,
      dataEspecifica: this.dataEspecifica,
    };
    return Object.fromEntries(Object.entries(parametros).filter(([, value]) =>
      value !== undefined && value !== null && value !== ''));
  }

  private csvCell(value: unknown): string {
    const raw = String(value ?? '');
    const text = typeof value !== 'number' && /^[\u0000-\u0020]*[=+\-@]/.test(raw) ? `'${raw}` : raw;
    return `"${text.replaceAll('"', '""')}"`;
  }

  private baixar(blob: Blob, filename: string): void {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
