import { CommonModule } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MessageService } from 'primeng/api';
import { Subject, debounceTime, distinctUntilChanged } from 'rxjs';
import {
  AjusteEstoque, CorrecoesEstoqueService, Pagina, ProdutoAjusteEstoque,
} from './correcoes-estoque.service';

@Component({
  selector: 'app-correcoes-estoque',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './correcoes-estoque.html',
  styleUrl: './correcoes-estoque.scss',
})
export class CorrecoesEstoque implements OnInit {
  private readonly service = inject(CorrecoesEstoqueService);
  private readonly messages = inject(MessageService);
  private readonly busca$ = new Subject<string>();
  private carregamentoProdutosId = 0;

  tipoProduto: 'PECA' | 'INSUMO' = 'PECA';
  buscaProduto = '';
  produtos: ProdutoAjusteEstoque[] = [];
  paginaProdutos = 0;
  totalProdutos = 0;
  carregandoProdutos = false;
  produtosCarregados = false;
  produto: ProdutoAjusteEstoque | null = null;

  quantidadeAtual: number | null = null;
  motivo = '';
  observacoes = '';
  tentouSalvar = false;
  salvando = false;

  ajustes: AjusteEstoque[] = [];
  paginaHistorico = 0;
  totalPaginasHistorico = 0;
  totalAjustes = 0;
  carregandoHistorico = false;
  erroHistorico = '';

  get saldoAtual(): number { return this.produto?.quantidadeAtual ?? 0; }
  get diferenca(): number | null {
    if (!this.produto || this.quantidadeAtual === null || !Number.isFinite(this.quantidadeAtual)) return null;
    return Number((this.quantidadeAtual - this.saldoAtual).toFixed(2));
  }
  get diferencaLabel(): string {
    if (this.diferenca === null) return 'Informe o saldo contado';
    if (this.diferenca > 0) return `Acréscimo de ${this.diferenca.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    if (this.diferenca < 0) return `Redução de ${Math.abs(this.diferenca).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    return 'O saldo contado é igual ao saldo atual';
  }
  get formularioValido(): boolean {
    return !!this.produto && this.quantidadeAtual !== null && Number.isFinite(this.quantidadeAtual)
      && this.quantidadeAtual >= 0 && this.quantidadeAtual <= 99_999_999.99
      && this.quantidadeComPrecisaoValida
      && !!this.motivo.trim() && this.motivo.trim().length <= 500
      && this.diferenca !== 0;
  }
  get quantidadeComPrecisaoValida(): boolean {
    if (this.quantidadeAtual === null || !Number.isFinite(this.quantidadeAtual)) return false;
    const escala = this.quantidadeAtual * 100;
    return Math.abs(escala - Math.round(escala)) < 0.0000001;
  }
  get saldoInvalido(): boolean {
    return this.quantidadeAtual === null || !Number.isFinite(this.quantidadeAtual)
      || this.quantidadeAtual < 0 || this.quantidadeAtual > 99_999_999.99 || !this.quantidadeComPrecisaoValida;
  }

  ngOnInit(): void {
    this.busca$.pipe(debounceTime(300), distinctUntilChanged()).subscribe(() => this.carregarProdutos(true));
    this.carregarProdutos(true);
    this.carregarHistorico(0);
  }

  alterarTipoProduto(tipo: 'PECA' | 'INSUMO'): void {
    if (this.tipoProduto === tipo) return;
    this.tipoProduto = tipo;
    this.limparProdutoSelecionado();
    this.carregarProdutos(true);
  }

  alterarBuscaProduto(valor: string): void {
    this.buscaProduto = valor;
    if (this.produto) {
      const rotuloSelecionado = `${this.produto.nome}${this.produto.codigoInterno ? ` · ${this.produto.codigoInterno}` : ''}`;
      if (valor !== rotuloSelecionado) {
        this.produto = null;
        this.quantidadeAtual = null;
        this.tentouSalvar = false;
      }
    }
    this.busca$.next(valor);
  }

  carregarProdutos(novaBusca = false): void {
    if (novaBusca) {
      this.paginaProdutos = 0;
      this.produtos = [];
      this.produtosCarregados = false;
    }
    const carregamentoId = ++this.carregamentoProdutosId;
    this.carregandoProdutos = true;
    this.service.buscarProdutos(this.tipoProduto, this.buscaProduto, this.paginaProdutos).subscribe({
      next: resposta => {
        if (carregamentoId !== this.carregamentoProdutosId) return;
        const pagina = this.unwrap<Pagina<ProdutoAjusteEstoque>>(resposta);
        this.produtos = novaBusca ? pagina.content ?? [] : [...this.produtos, ...(pagina.content ?? [])];
        this.totalProdutos = pagina.totalElements ?? this.produtos.length;
        this.produtosCarregados = true;
        this.carregandoProdutos = false;
      },
      error: erro => {
        if (carregamentoId !== this.carregamentoProdutosId) return;
        this.carregandoProdutos = false;
        this.produtosCarregados = true;
        this.mensagemErro(erro, 'Não foi possível buscar os produtos.');
      },
    });
  }

  carregarMaisProdutos(): void {
    if (this.carregandoProdutos || this.produtos.length >= this.totalProdutos) return;
    this.paginaProdutos++;
    this.carregarProdutos();
  }

  selecionarProduto(produto: ProdutoAjusteEstoque): void {
    this.produto = produto;
    this.quantidadeAtual = null;
    this.buscaProduto = `${produto.nome}${produto.codigoInterno ? ` · ${produto.codigoInterno}` : ''}`;
    this.tentouSalvar = false;
  }

  limparProdutoSelecionado(): void {
    this.produto = null;
    this.quantidadeAtual = null;
    this.buscaProduto = '';
  }

  registrarAjuste(): void {
    this.tentouSalvar = true;
    if (!this.formularioValido || !this.produto || this.quantidadeAtual === null || this.salvando) return;
    this.salvando = true;
    this.service.registrar({
      produtoId: this.produto.id,
      quantidadeAtual: this.quantidadeAtual,
      motivo: this.motivo.trim(),
      observacoes: this.observacoes.trim() || undefined,
    }).subscribe({
      next: () => {
        this.salvando = false;
        this.messages.add({ severity: 'success', summary: 'Ajuste registrado', detail: 'O saldo e o histórico foram atualizados.' });
        this.limparFormulario();
        this.carregarProdutos(true);
        this.carregarHistorico(0);
      },
      error: erro => {
        this.salvando = false;
        this.mensagemErro(erro, 'Não foi possível registrar o ajuste.');
      },
    });
  }

  limparFormulario(): void {
    this.limparProdutoSelecionado();
    this.motivo = '';
    this.observacoes = '';
    this.tentouSalvar = false;
  }

  carregarHistorico(pagina: number): void {
    if (this.carregandoHistorico) return;
    this.carregandoHistorico = true;
    this.erroHistorico = '';
    this.service.buscarHistorico(pagina).subscribe({
      next: resposta => {
        const dados = this.unwrap<Pagina<AjusteEstoque>>(resposta);
        this.ajustes = dados.content ?? [];
        this.paginaHistorico = dados.number ?? pagina;
        this.totalPaginasHistorico = dados.totalPages ?? 0;
        this.totalAjustes = dados.totalElements ?? this.ajustes.length;
        this.carregandoHistorico = false;
      },
      error: erro => {
        this.carregandoHistorico = false;
        this.erroHistorico = this.textoErro(erro, 'Não foi possível carregar o histórico de ajustes.');
        this.messages.add({ severity: 'error', summary: 'Histórico indisponível', detail: this.erroHistorico });
      },
    });
  }

  paginaAnterior(): void { if (this.paginaHistorico > 0) this.carregarHistorico(this.paginaHistorico - 1); }
  proximaPagina(): void { if (this.paginaHistorico + 1 < this.totalPaginasHistorico) this.carregarHistorico(this.paginaHistorico + 1); }
  trackAjuste(_index: number, ajuste: AjusteEstoque): number { return ajuste.id; }

  private unwrap<T>(value: unknown): T {
    let result = value as { data?: unknown };
    while (result && typeof result === 'object' && 'data' in result && result.data) result = result.data as { data?: unknown };
    return result as T;
  }

  private mensagemErro(erro: any, padrao: string): void {
    const detail = this.textoErro(erro, padrao);
    this.messages.add({ severity: 'error', summary: 'Não foi possível concluir', detail });
  }

  private textoErro(erro: any, padrao: string): string {
    if (erro?.status === 403) return 'Seu perfil não tem permissão para esta operação.';
    if (erro?.status === 404) return 'O produto não está disponível para esta empresa.';
    if (erro?.status === 409) return erro?.error?.detail ?? erro?.error?.message ?? 'O saldo mudou ou já corresponde ao valor informado. Atualize a tela e confira o produto.';
    if (erro?.status === 0) return 'Sem resposta do servidor. Verifique a conexão e tente novamente.';
    return erro?.error?.detail ?? erro?.error?.message ?? padrao;
  }
}
