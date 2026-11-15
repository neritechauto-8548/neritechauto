import { CommonModule } from '@angular/common';
import { Component, Input, OnInit, OnChanges, SimpleChanges, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { forkJoin } from 'rxjs';
import { NeriTechIcon } from '@shared/components';
import { ClientePesquisa, PesquisaResposta, PesquisaResultadosService } from './pesquisa-resultados.service';
import { StatusPesquisa } from './questionario.service';

export interface PerguntaPesquisa { id?: number; texto: string; tipo: 'UE' | 'ME' | 'CL' | 'CO'; opcoes?: string[]; }

@Component({
  selector: 'app-pesquisa-resultados',
  standalone: true,
  imports: [CommonModule, FormsModule, NeriTechIcon],
  templateUrl: './pesquisa-resultados.html',
  styleUrls: ['./pesquisa-resultados.scss'],
})
export class PesquisaResultados implements OnInit, OnChanges {
  @Input({ required: true }) questionarioId!: number;
  @Input() perguntas: PerguntaPesquisa[] = [];
  @Input() titulo = '';
  @Input() statusPesquisa: StatusPesquisa = 'DRAFT';
  @Input() modo: 'sintetica' | 'individual' = 'individual';

  private readonly api = inject(PesquisaResultadosService);
  private requestSeq = 0;
  loading = false;
  error = '';
  total = 0;
  page = 0;
  readonly pageSize = 10;
  registros: PesquisaResposta[] = [];

  formularioAberto = false;
  buscandoClientes = false;
  buscaCliente = '';
  clientes: ClientePesquisa[] = [];
  clienteId: number | null = null;
  respostas: Record<number, string | string[]> = {};
  formularioErro = '';
  enviando = false;
  private pendingIdempotencyKey: string | null = null;
  periodo = 'PERSONALIZADO';
  dataInicio = '';
  dataFim = '';

  get paginas(): number { return Math.max(1, Math.ceil(this.total / this.pageSize)); }
  get podeRegistrar(): boolean { return this.statusPesquisa === 'PUBLISHED'
    && this.perguntas.length > 0 && this.perguntas.every(p => p.id != null); }
  nomeCliente(c: ClientePesquisa): string {
    return c.nomeCompleto || c.razaoSocial || c.nomeFantasia || `Cliente #${c.id}`;
  }

  ngOnInit(): void { this.carregar(); }
  ngOnChanges(changes: SimpleChanges): void {
    if (changes['questionarioId'] && !changes['questionarioId'].firstChange) this.carregar();
  }

  selecionarPeriodo(periodo: string): void {
    this.periodo = periodo;
    const hoje = new Date();
    const inicio = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());
    const fim = new Date(inicio);
    if (periodo === 'HOJE') { /* início e fim são hoje */ }
    else if (periodo === 'ONTEM') { inicio.setDate(inicio.getDate() - 1); fim.setDate(fim.getDate() - 1); }
    else if (periodo === '7_DIAS') inicio.setDate(inicio.getDate() - 6);
    else if (periodo === '30_DIAS') inicio.setDate(inicio.getDate() - 29);
    else if (periodo === 'MES') inicio.setDate(1);
    else { this.dataInicio = ''; this.dataFim = ''; this.page = 0; this.carregar(); return; }
    this.dataInicio = this.dataISO(inicio);
    this.dataFim = this.dataISO(fim);
    this.page = 0;
    this.carregar();
  }

  periodoPersonalizadoAlterado(): void {
    this.periodo = 'PERSONALIZADO';
    this.page = 0;
    this.carregar();
  }

  private dataISO(data: Date): string {
    return `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, '0')}-${String(data.getDate()).padStart(2, '0')}`;
  }
  carregar(): void {
    const version = ++this.requestSeq;
    this.loading = true;
    this.error = '';
    forkJoin({
      resumo: this.api.resumo(this.questionarioId, this.dataInicio, this.dataFim),
      pagina: this.api.listar(this.questionarioId, this.page, this.pageSize, this.dataInicio, this.dataFim)
    }).subscribe({
      next: result => {
        if (version !== this.requestSeq) return;
        this.total = result.resumo.totalRespostas;
        this.registros = result.pagina.content || [];
        this.loading = false;
      },
      error: err => {
        if (version !== this.requestSeq) return;
        this.loading = false;
        this.error = err.status === 403
          ? 'Seu perfil não tem permissão para ver estas respostas.'
          : 'Não foi possível carregar as respostas. Tente novamente.';
        this.registros = [];
      },
    });
  }
  navegar(page: number): void {
    if (page < 0 || page >= this.paginas || page === this.page) return;
    this.page = page; this.carregar();
  }

  buscarClientes(): void {
    const busca = this.buscaCliente.trim();
    if (busca.length < 2) {
      this.formularioErro = 'Digite pelo menos dois caracteres para buscar o cliente.';
      return;
    }
    this.formularioErro = '';
    this.buscandoClientes = true;
    this.clientes = [];
    this.clienteId = null;
    this.api.buscarClientes(busca).subscribe({
      next: page => {
        this.clientes = page.content || [];
        this.buscandoClientes = false;
      },
      error: () => {
        this.buscandoClientes = false;
        this.formularioErro = 'Não foi possível buscar clientes nesta empresa.';
      }
    });
  }

  abrirFormulario(): void {
    this.formularioAberto = !this.formularioAberto;
    this.formularioErro = '';
  }

  registrar(): void {
    if (this.enviando || !this.podeRegistrar) return;
    if (this.clienteId == null || !this.clientes.some(c => c.id === this.clienteId)) {
      this.formularioErro = 'Selecione um cliente da lista de resultados.';
      return;
    }
    const respostas = this.perguntas.map(p => {
      const resposta = this.respostas[p.id!];
      return p.tipo === 'ME'
        ? { perguntaId: p.id!, valores: Array.isArray(resposta) ? resposta : [] }
        : { perguntaId: p.id!, valor: typeof resposta === 'string' ? resposta.trim() : '' };
    });
    if (respostas.some(r => ('valor' in r ? !r.valor : !r.valores?.length))) {
      this.formularioErro = 'Responda todas as perguntas antes de salvar.';
      return;
    }
    if (!this.pendingIdempotencyKey) this.pendingIdempotencyKey = crypto.randomUUID();
    this.enviando = true;
    this.formularioErro = '';
    this.api.registrar(this.questionarioId, {
      clienteId: this.clienteId, chaveIdempotencia: this.pendingIdempotencyKey, respostas
    }).subscribe({
      next: () => {
        this.enviando = false;
        this.pendingIdempotencyKey = null;
        this.formularioAberto = false;
        this.respostas = {};
        this.clienteId = null;
        this.clientes = [];
        this.buscaCliente = '';
        this.page = 0;
        this.carregar();
      },
      error: err => {
        this.enviando = false;
        this.formularioErro = err.status === 403
          ? 'Sem permissão para registrar respostas.'
          : err.status === 400
            ? 'Dados recusados. Verifique o cliente, o tipo de resposta e se o questionário está ativo.'
            : 'Falha ao salvar. Tente novamente sem criar uma nova resposta.';
      },
    });
  }
}
