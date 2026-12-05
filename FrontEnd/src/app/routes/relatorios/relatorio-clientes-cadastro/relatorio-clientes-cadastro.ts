import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, Input, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MessageService } from 'primeng/api';
import { finalize } from 'rxjs/operators';
import { RelatoriosService } from '../relatorios.service';

type Opcao = { id: number; nome: string };
type Linha = {
  id: number;
  tipoPessoa: string;
  nome: string;
  documento: string;
  situacao: string;
  genero: string;
  aniversario: string;
  cadastro: string;
  estado: string;
  cidade: string;
  marca: string;
  modelo: string;
};
type OpcoesRelatorio = {
  empresaNome: string;
  estados: string[];
  marcas: Opcao[];
  recomendacoes: Opcao[];
};

@Component({
  selector: 'app-relatorio-clientes-cadastro',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './relatorio-clientes-cadastro.html',
  styleUrl: './relatorio-clientes-cadastro.scss',
})
export class RelatorioClientesCadastro implements OnInit {
  @Input() empresaId = '';

  private readonly service = inject(RelatoriosService);
  private readonly messages = inject(MessageService);
  private consultaVersion = 0;
  private cidadesVersion = 0;
  private modelosVersion = 0;

  opcoes: OpcoesRelatorio = { empresaNome: '', estados: [], marcas: [], recomendacoes: [] };
  cidades: string[] = [];
  modelos: Opcao[] = [];
  tipoPessoa = '';
  situacao = '';
  genero = '';
  estado = '';
  cidade = '';
  marcaId: number | null = null;
  modeloId: number | null = null;
  cadastroInicio = '';
  cadastroFim = '';
  aniversarioInicio = '';
  aniversarioFim = '';
  considerarAno = false;
  recomendacaoIds: number[] = [];
  filtrosAvancados = true;
  linhas: Linha[] = [];
  consultado = false;
  carregando = false;
  erro = '';

  readonly tipos = [
    { v: 'PESSOA_FISICA', t: 'Pessoa física' },
    { v: 'PESSOA_JURIDICA', t: 'Pessoa jurídica' },
  ];
  readonly situacoes = ['ATIVO', 'INATIVO', 'BLOQUEADO', 'PROSPECTO'];
  readonly generos = [
    { v: 'M', t: 'Masculino' },
    { v: 'F', t: 'Feminino' },
    { v: 'O', t: 'Outro' },
  ];

  ngOnInit(): void {
    this.service.clientesCadastroOpcoes().subscribe({
      next: resposta => {
        this.opcoes = resposta?.data ?? resposta;
      },
      error: erro => this.notificarFalha('Não foi possível carregar as opções do relatório.', erro),
    });
  }

  invalidarConsulta(): void {
    this.consultaVersion += 1;
    this.consultado = false;
    this.carregando = false;
    this.linhas = [];
    this.erro = '';
  }

  alterarEstado(): void {
    const estado = this.estado.trim().toUpperCase();
    this.cidade = '';
    this.cidades = [];
    this.invalidarConsulta();
    const versao = ++this.cidadesVersion;
    if (!estado) return;

    this.service.clientesCidades(estado).subscribe({
      next: resposta => {
        if (versao === this.cidadesVersion && estado === this.estado.toUpperCase()) {
          this.cidades = resposta?.data ?? resposta;
        }
      },
      error: erro => {
        if (versao === this.cidadesVersion) {
          this.notificarFalha('Não foi possível carregar as cidades.', erro);
        }
      },
    });
  }

  alterarMarca(): void {
    this.modeloId = null;
    this.modelos = [];
    this.invalidarConsulta();
    const marcaId = this.marcaId;
    const versao = ++this.modelosVersion;
    if (!marcaId) return;

    this.service.clientesModelos(marcaId).subscribe({
      next: resposta => {
        if (versao === this.modelosVersion && marcaId === this.marcaId) {
          this.modelos = resposta?.data ?? resposta;
        }
      },
      error: erro => {
        if (versao === this.modelosVersion) {
          this.notificarFalha('Não foi possível carregar os modelos.', erro);
        }
      },
    });
  }

  consultar(): void {
    this.invalidarConsulta();
    const aniversarioInicio = this.converterMesDia(this.aniversarioInicio);
    const aniversarioFim = this.converterMesDia(this.aniversarioFim);
    if ((this.cadastroInicio && !this.cadastroFim)
        || (this.cadastroFim && !this.cadastroInicio)
        || (this.cadastroInicio && this.cadastroInicio > this.cadastroFim)) {
      this.erro = 'Informe as duas datas de cadastro em uma ordem válida.';
      return;
    }
    if ((this.aniversarioInicio && !aniversarioInicio)
        || (this.aniversarioFim && !aniversarioFim)
        || (!!aniversarioInicio !== !!aniversarioFim)) {
      this.erro = 'Informe as duas datas válidas de aniversário no formato DD/MM.';
      return;
    }

    const versao = ++this.consultaVersion;
    this.carregando = true;
    this.service.clientesCadastro(this.parametros()).pipe(
      finalize(() => {
        if (versao === this.consultaVersion) this.carregando = false;
      }),
    ).subscribe({
      next: resposta => {
        if (versao !== this.consultaVersion) return;
        const dados = resposta?.data ?? resposta;
        this.linhas = dados.linhas ?? [];
        this.consultado = true;
      },
      error: erro => {
        if (versao !== this.consultaVersion) return;
        if (erro instanceof HttpErrorResponse && [400, 422].includes(erro.status)) {
          this.erro = erro.error?.message ?? 'Confira os filtros informados.';
        } else {
          this.notificarFalha('Não foi possível consultar os clientes.', erro);
        }
      },
    });
  }

  baixarPdf(): void {
    if (!this.consultado) {
      this.erro = 'Visualize o relatório antes de baixar o PDF.';
      return;
    }
    const versao = this.consultaVersion;
    this.carregando = true;
    this.service.clientesCadastroPdf(this.parametros()).pipe(
      finalize(() => {
        if (versao === this.consultaVersion) this.carregando = false;
      }),
    ).subscribe({
      next: arquivo => {
        if (versao === this.consultaVersion) this.baixar(arquivo, 'relatorio-clientes.pdf');
      },
      error: erro => {
        if (versao === this.consultaVersion) {
          this.notificarFalha('Não foi possível gerar o PDF.', erro);
        }
      },
    });
  }

  exportarCsv(): void {
    if (!this.consultado) {
      this.erro = 'Visualize o relatório antes de exportar.';
      return;
    }
    const cabecalho = ['Tipo', 'Cliente', 'CPF/CNPJ', 'Situação', 'Gênero', 'Aniversário', 'Cadastro', 'Estado', 'Cidade', 'Marca', 'Modelo'];
    const linhas = this.linhas.map(linha => [
      linha.tipoPessoa,
      linha.nome,
      linha.documento,
      linha.situacao,
      linha.genero,
      linha.aniversario,
      linha.cadastro,
      linha.estado,
      linha.cidade,
      linha.marca,
      linha.modelo,
    ]);
    const csv = [cabecalho, ...linhas]
      .map(linha => linha.map(valor => this.valorCsv(valor)).join(';'))
      .join('\r\n');
    this.baixar(new Blob(['\ufeff', csv], { type: 'text/csv;charset=utf-8' }), 'relatorio-clientes.csv');
  }

  resetar(): void {
    this.invalidarConsulta();
    this.cidadesVersion += 1;
    this.modelosVersion += 1;
    this.tipoPessoa = '';
    this.situacao = '';
    this.genero = '';
    this.estado = '';
    this.cidade = '';
    this.marcaId = null;
    this.modeloId = null;
    this.cadastroInicio = '';
    this.cadastroFim = '';
    this.aniversarioInicio = '';
    this.aniversarioFim = '';
    this.considerarAno = false;
    this.recomendacaoIds = [];
    this.cidades = [];
    this.modelos = [];
  }

  private parametros(): Record<string, unknown> {
    const filtros = {
      tipoPessoa: this.tipoPessoa || undefined,
      situacao: this.situacao || undefined,
      genero: this.genero || undefined,
      estado: this.estado || undefined,
      cidade: this.cidade || undefined,
      marcaId: this.marcaId || undefined,
      modeloId: this.modeloId || undefined,
      cadastroInicio: this.cadastroInicio || undefined,
      cadastroFim: this.cadastroFim || undefined,
      aniversarioInicio: this.converterMesDia(this.aniversarioInicio) ?? undefined,
      aniversarioFim: this.converterMesDia(this.aniversarioFim) ?? undefined,
      considerarAno: this.considerarAno,
      recomendacaoIds: this.recomendacaoIds.length ? this.recomendacaoIds : undefined,
    };
    return Object.fromEntries(Object.entries(filtros).filter(([, valor]) => valor !== undefined && valor !== null));
  }

  private converterMesDia(valor: string): number | null {
    const partes = /^(\d{2})\/(\d{2})$/.exec(valor.trim());
    if (!partes) return null;
    const dia = Number(partes[1]);
    const mes = Number(partes[2]);
    const data = new Date(2000, mes - 1, dia);
    if (data.getFullYear() !== 2000 || data.getMonth() !== mes - 1 || data.getDate() !== dia) return null;
    return mes * 100 + dia;
  }

  private valorCsv(valor: string | null | undefined): string {
    const texto = String(valor ?? '');
    const seguro = /^[\t\r\n ]*[=+\-@]/.test(texto) ? `'${texto}` : texto;
    return `"${seguro.replaceAll('"', '""')}"`;
  }

  private notificarFalha(fallback: string, erro: unknown): void {
    const detalhe = erro instanceof HttpErrorResponse && typeof erro.error?.message === 'string'
      ? erro.error.message
      : fallback;
    this.messages.add({ severity: 'error', summary: 'Relatório de clientes', detail: detalhe });
  }

  private baixar(arquivo: Blob, nome: string): void {
    const url = URL.createObjectURL(arquivo);
    const link = document.createElement('a');
    link.href = url;
    link.download = nome;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
  }
}
