import { CommonModule, CurrencyPipe, DatePipe, DecimalPipe } from '@angular/common';
import { Component, ElementRef, HostListener, OnDestroy, OnInit, TemplateRef, ViewChild, ViewContainerRef, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { Overlay, OverlayModule, OverlayRef } from '@angular/cdk/overlay';
import { TemplatePortal } from '@angular/cdk/portal';
import { CdkTrapFocus } from '@angular/cdk/a11y';
import { MatIconModule } from '@angular/material/icon';
import { MessageService } from 'primeng/api';
import { ProdutoResponse } from '../models/produto.models';
import { ProdutoService } from '../produto.service';
import { DetalheProdutoService, EstoqueProduto, MovimentoEstoqueProduto } from '../detalhe-produto/detalhe-produto.service';
import { catchError, combineLatest, forkJoin, map, of, Subscription } from 'rxjs';

type AbaConsulta = 'Estoque' | 'Aplicações' | 'Peças substitutas' | 'Últimas compras';
type CampoPesquisa = 'LIVRE' | 'CODIGO_BARRAS' | 'CODIGO_INTERNO';
type SituacaoProduto = 'Ativado' | 'Desativado' | 'Todos';
interface AplicacaoPeca { descricao: string; anoInicial: number | null; anoFinal: number | null; }
interface SubstitutaPeca { codigo: string; produto?: ProdutoResponse; }
interface FiltrosConsulta {
  campo: CampoPesquisa;
  situacao: SituacaoProduto;
  barra: string;
  interno: string;
  fabricanteCodigo: string;
  empresaCodigo: string;
  descricao: string;
  fabricante: string;
  localizacao: string;
  substitutas: boolean;
  estoque: boolean;
  ordem: 'ASC' | 'DESC';
}
interface EstadoConsulta {
  termo: string;
  pagina: number;
  filtro: FiltrosConsulta;
  mostrarUltimasCompras: boolean;
  mostrarCodigoFabricante: boolean;
  mostrarCodigoInterno: boolean;
  mostrarCodigoBarras: boolean;
}

const APLICACOES_MARCADOR = '[[APLICACOES_V1]]';
const ABAS: AbaConsulta[] = ['Estoque', 'Aplicações', 'Peças substitutas', 'Últimas compras'];

@Component({
  selector: 'app-consulta-pecas',
  standalone: true,
  imports: [CommonModule, FormsModule, MatIconModule, OverlayModule, CdkTrapFocus, CurrencyPipe, DatePipe, DecimalPipe],
  templateUrl: './consulta-pecas.html',
  styleUrl: './consulta-pecas.scss',
})
export class ConsultaPecas implements OnInit, OnDestroy {
  readonly abas = ABAS;
  private readonly produtos = inject(ProdutoService);
  private readonly dadosDetalhe = inject(DetalheProdutoService);
  private readonly router = inject(Router);
  private readonly rota = inject(ActivatedRoute);
  private readonly overlay = inject(Overlay);
  private readonly view = inject(ViewContainerRef);
  private readonly mensagens = inject(MessageService);

  @ViewChild('painelFiltros') private portalFiltros?: TemplateRef<unknown>;
  @ViewChild('botaoFiltros') private botaoFiltros?: ElementRef<HTMLButtonElement>;
  @ViewChild('cartaoResultados') private cartaoResultados?: ElementRef<HTMLElement>;

  private readonly assinaturas = new Subscription();
  private consultaLista?: Subscription;
  private consultaDetalhe?: Subscription;
  private consultaEstoque?: Subscription;
  private consultaCompras?: Subscription;
  private consultaSubstitutas?: Subscription;
  private painelFiltro?: OverlayRef;
  private focoAnterior?: HTMLElement;
  idAtual: number | null | undefined;
  private estoqueCarregadoId: number | null = null;
  private comprasCarregadasId: number | null = null;
  private substitutasCarregadasId: number | null = null;
  private estadoConsulta?: EstadoConsulta;

  itens: ProdutoResponse[] = [];
  produto?: ProdutoResponse;
  aplicacoes: AplicacaoPeca[] = [];
  estoques: EstoqueProduto[] = [];
  movimentacoesCompra: MovimentoEstoqueProduto[] = [];
  pecasSubstitutas: SubstitutaPeca[] = [];
  termo = '';
  carregando = false;
  erroLista = '';
  pagina = 0;
  readonly tamanhoPagina = 10;
  totalElementos = 0;
  totalPaginas = 0;
  carregandoDetalhe = false;
  erroDetalhe = '';
  aba: AbaConsulta = 'Estoque';
  carregandoEstoque = false;
  erroEstoque = '';
  carregandoCompras = false;
  erroCompras = '';
  carregandoSubstitutas = false;
  erroSubstitutas = '';
  filtroAberto = false;
  filtrosAplicados = 1;
  colunasAberto = false;
  telaCheia = false;
  mostrarUltimasCompras = true;
  mostrarCodigoFabricante = true;
  mostrarCodigoInterno = true;
  mostrarCodigoBarras = true;
  private filtro: FiltrosConsulta = this.filtrosIniciais();

  get quantidadeColunas(): number {
    return 2 + Number(this.mostrarUltimasCompras) + Number(this.mostrarCodigoFabricante)
      + Number(this.mostrarCodigoInterno) + Number(this.mostrarCodigoBarras);
  }

  get primeiroResultado(): number {
    return this.totalElementos ? this.pagina * this.tamanhoPagina + 1 : 0;
  }

  get ultimoResultado(): number {
    return Math.min((this.pagina + 1) * this.tamanhoPagina, this.totalElementos);
  }

  get comprasOrdenadas(): MovimentoEstoqueProduto[] {
    return this.movimentacoesCompra
      .filter(movimento => movimento.tipoMovimentacao === 'ENTRADA' && !!movimento.fornecedorId)
      .sort((a, b) => String(b.dataMovimentacao || '').localeCompare(String(a.dataMovimentacao || '')));
  }

  get filtros(): FiltrosConsulta {
    return this.filtro;
  }

  get placeholderPesquisa(): string {
    if (this.filtro.campo === 'CODIGO_BARRAS') return 'Pesquisar por código de barras';
    if (this.filtro.campo === 'CODIGO_INTERNO') return 'Pesquisar por código interno';
    return 'Pesquisar peças';
  }

  ngOnInit(): void {
    this.restaurarEstadoConsulta(this.router.getCurrentNavigation()?.extras.state?.['consultaPecas']
      ?? window.history.state?.consultaPecas);
    this.assinaturas.add(combineLatest([this.rota.paramMap, this.rota.queryParamMap]).subscribe(([params, query]) => {
      const rawId = params.get('id');
      const id = rawId === null ? null : Number(rawId);
      const idValido = id === null || (Number.isInteger(id) && id > 0);
      const idRota = idValido ? id : -1;
      const abaSolicitada = this.lerAba(query.get('aba'));

      if (idRota === this.idAtual) {
        if (idRota !== null && idRota > 0 && this.aba !== abaSolicitada) {
          this.selecionarAbaLocal(abaSolicitada);
        }
        return;
      }

      this.idAtual = idRota;
      this.consultaDetalhe?.unsubscribe();
      this.limparEstadoDetalhe();
      if (idRota === null) {
        this.produto = undefined;
        this.carregandoDetalhe = false;
        this.buscar();
      } else if (idRota < 0) {
        this.erroDetalhe = 'Identificador de peça inválido.';
      } else {
        this.consultaLista?.unsubscribe();
        this.carregando = false;
        this.aba = abaSolicitada;
        this.carregarDetalhe(idRota);
      }
    }));
  }

  ngOnDestroy(): void {
    this.assinaturas.unsubscribe();
    this.consultaLista?.unsubscribe();
    this.consultaDetalhe?.unsubscribe();
    this.consultaEstoque?.unsubscribe();
    this.consultaCompras?.unsubscribe();
    this.consultaSubstitutas?.unsubscribe();
    this.painelFiltro?.dispose();
  }

  buscar(): void {
    if (this.idAtual !== null && this.idAtual !== undefined) return;
    this.carregando = true;
    this.erroLista = '';
    this.consultaLista?.unsubscribe();

    const parametros: Record<string, string | number | boolean> = {
      tipoProduto: 'PECA',
      page: this.pagina,
      size: this.tamanhoPagina,
      sort: this.filtro.ordem === 'ASC' ? 'nome,asc' : 'nome,desc',
    };
    const termo = this.termo.trim();
    if (termo) {
      if (this.filtro.campo === 'CODIGO_BARRAS') parametros['codigoBarras'] = termo;
      else if (this.filtro.campo === 'CODIGO_INTERNO') parametros['codigoInterno'] = termo;
      else parametros['search'] = termo;
    }

    this.adicionarFiltroTexto(parametros, 'codigoBarras', this.filtro.barra);
    this.adicionarFiltroTexto(parametros, 'codigoInterno', this.filtro.interno);
    this.adicionarFiltroTexto(parametros, 'codigoFabricante', this.filtro.fabricanteCodigo);
    this.adicionarFiltroTexto(parametros, 'codigoEmpresa', this.filtro.empresaCodigo);
    this.adicionarFiltroTexto(parametros, 'descricao', this.filtro.descricao);
    this.adicionarFiltroTexto(parametros, 'fabricante', this.filtro.fabricante);
    this.adicionarFiltroTexto(parametros, 'localizacao', this.filtro.localizacao);
    if (this.filtro.situacao !== 'Todos') parametros['ativo'] = this.filtro.situacao === 'Ativado';
    if (this.filtro.estoque) parametros['comEstoque'] = true;
    if (this.filtro.substitutas) parametros['somenteSubstitutas'] = true;

    const paginaSolicitada = this.pagina;
    try {
      this.consultaLista = this.produtos.list(parametros).subscribe({
        next: resposta => {
          const paginas = Number(resposta.totalPages) || 0;
          if (paginaSolicitada > 0 && paginaSolicitada >= paginas) {
            this.pagina = Math.max(0, paginas - 1);
            this.buscar();
            return;
          }
          this.itens = resposta.content || [];
          this.totalElementos = Number(resposta.totalElements) || 0;
          this.totalPaginas = paginas;
          this.carregando = false;
        },
        error: erro => {
          this.erroLista = this.mensagemErro(erro, 'Não foi possível consultar as peças.');
          this.carregando = false;
        },
      });
    } catch (erro) {
      this.erroLista = this.mensagemErro(erro, 'Não foi possível consultar as peças.');
      this.carregando = false;
    }
  }

  pesquisar(): void {
    this.atualizarQuantidadeFiltros();
    this.pagina = 0;
    this.buscar();
  }

  mudarPagina(delta: number): void {
    const destino = this.pagina + delta;
    if (destino < 0 || destino >= this.totalPaginas || this.carregando) return;
    this.pagina = destino;
    this.buscar();
  }

  abrirFiltros(): void {
    if (this.painelFiltro || !this.portalFiltros) return;
    this.focoAnterior = this.botaoFiltros?.nativeElement;
    this.filtroAberto = true;
    this.painelFiltro = this.overlay.create({
      hasBackdrop: true,
      backdropClass: 'nt-consulta-pecas-backdrop',
      panelClass: 'nt-consulta-pecas-filtro-panel',
      scrollStrategy: this.overlay.scrollStrategies.block(),
      positionStrategy: this.overlay.position().global().right('0').top('0'),
      width: 'min(650px, 100vw)',
      height: '100dvh',
      disposeOnNavigation: true,
    });
    this.painelFiltro.backdropClick().subscribe(() => this.fecharFiltros());
    this.painelFiltro.keydownEvents().subscribe(event => {
      if (event.key === 'Escape') this.fecharFiltros();
    });
    this.painelFiltro.attach(new TemplatePortal(this.portalFiltros, this.view));
  }

  fecharFiltros(restaurarFoco = true): void {
    this.painelFiltro?.dispose();
    this.painelFiltro = undefined;
    this.filtroAberto = false;
    if (restaurarFoco) this.focoAnterior?.focus();
    this.focoAnterior = undefined;
  }

  filtrar(): void {
    this.atualizarQuantidadeFiltros();
    this.fecharFiltros();
    this.pagina = 0;
    this.buscar();
  }

  resetar(): void {
    this.filtro = this.filtrosIniciais();
    this.termo = '';
    this.atualizarQuantidadeFiltros();
    this.fecharFiltros();
    this.pagina = 0;
    this.buscar();
  }

  abrir(p: ProdutoResponse, aba: AbaConsulta = 'Estoque'): void {
    const param = this.parametroAba(aba);
    this.estadoConsulta = this.capturarEstadoConsulta();
    void this.router.navigate(['/produtos-servicos/consulta-pecas', p.id], {
      queryParams: param ? { aba: param } : {},
      state: { consultaPecas: this.estadoConsulta },
    });
  }

  voltar(): void {
    this.estadoConsulta ??= this.capturarEstadoConsulta();
    void this.router.navigate(['/produtos-servicos/consulta-pecas'], {
      state: { consultaPecas: this.estadoConsulta },
    });
  }

  selecionarAba(aba: AbaConsulta): void {
    if (this.aba === aba) return;
    this.selecionarAbaLocal(aba);
    const param = this.parametroAba(aba);
    void this.router.navigate([], {
      relativeTo: this.rota,
      queryParams: param ? { aba: param } : { aba: null },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  navegarAbaTeclado(evento: KeyboardEvent, abaAtual: AbaConsulta): void {
    const indice = this.abas.indexOf(abaAtual);
    let proximo = indice;
    if (evento.key === 'ArrowRight') proximo = (indice + 1) % this.abas.length;
    else if (evento.key === 'ArrowLeft') proximo = (indice - 1 + this.abas.length) % this.abas.length;
    else if (evento.key === 'Home') proximo = 0;
    else if (evento.key === 'End') proximo = this.abas.length - 1;
    else return;
    evento.preventDefault();
    const aba = this.abas[proximo];
    this.selecionarAba(aba);
    document.getElementById(this.abaId(aba))?.focus();
  }

  retentarDetalhe(): void {
    if (this.idAtual && this.idAtual > 0) this.carregarDetalhe(this.idAtual);
  }

  retentarEstoque(): void {
    if (this.produto) this.carregarEstoques(this.produto.id, true);
  }

  retentarCompras(): void {
    if (this.produto) this.carregarCompras(this.produto.id, true);
  }

  retentarSubstitutas(): void {
    if (this.produto) this.carregarSubstitutas(this.produto.id, true);
  }

  abrirDetalhes(p: ProdutoResponse): void {
    this.abrir(p);
  }

  alternarColunas(): void {
    this.colunasAberto = !this.colunasAberto;
  }

  alternarTelaCheia(): void {
    const elemento = this.cartaoResultados?.nativeElement;
    if (!elemento || !document.fullscreenEnabled) {
      this.mensagens.add({ severity: 'warn', summary: 'Tela cheia indisponível', detail: 'Este navegador não permite expandir os resultados.' });
      return;
    }
    const operacao = document.fullscreenElement === elemento
      ? document.exitFullscreen()
      : elemento.requestFullscreen();
    void operacao.catch(() => this.mensagens.add({
      severity: 'error',
      summary: 'Não foi possível expandir os resultados',
      detail: 'Tente novamente pelo botão de tela cheia.',
    }));
  }

  @HostListener('document:fullscreenchange')
  atualizarTelaCheia(): void {
    this.telaCheia = document.fullscreenElement === this.cartaoResultados?.nativeElement;
  }

  titulo(p: ProdutoResponse): string {
    return p.nome || p.descricao || '';
  }

  rastrearProduto(_indice: number, produto: ProdutoResponse): number {
    return produto.id;
  }

  rastrearEstoque(_indice: number, estoque: EstoqueProduto): number {
    return estoque.id;
  }

  rastrearMovimento(_indice: number, movimento: MovimentoEstoqueProduto): number {
    return movimento.id;
  }

  abaId(aba: AbaConsulta): string {
    const ids: Record<AbaConsulta, string> = {
      Estoque: 'estoque',
      Aplicações: 'aplicacoes',
      'Peças substitutas': 'substitutas',
      'Últimas compras': 'compras',
    };
    return `aba-${ids[aba]}`;
  }

  private carregarDetalhe(id: number): void {
    this.carregandoDetalhe = true;
    this.erroDetalhe = '';
    this.consultaDetalhe?.unsubscribe();
    try {
      this.consultaDetalhe = this.produtos.get(id).subscribe({
        next: produto => {
          this.produto = produto;
          this.aplicacoes = this.lerAplicacoes(produto.aplicacao);
          this.carregandoDetalhe = false;
          this.carregarDadosAba(this.aba);
        },
        error: erro => {
          this.erroDetalhe = this.mensagemErro(erro, 'Não foi possível carregar os dados da peça.');
          this.carregandoDetalhe = false;
        },
      });
    } catch (erro) {
      this.erroDetalhe = this.mensagemErro(erro, 'Não foi possível carregar os dados da peça.');
      this.carregandoDetalhe = false;
    }
  }

  private selecionarAbaLocal(aba: AbaConsulta): void {
    this.aba = aba;
    this.carregarDadosAba(aba);
  }

  private carregarDadosAba(aba: AbaConsulta): void {
    if (!this.produto) return;
    if (aba === 'Estoque') this.carregarEstoques(this.produto.id);
    if (aba === 'Peças substitutas') this.carregarSubstitutas(this.produto.id);
    if (aba === 'Últimas compras') this.carregarCompras(this.produto.id);
  }

  private carregarEstoques(id: number, forcar = false): void {
    if (this.carregandoEstoque || (!forcar && this.estoqueCarregadoId === id)) return;
    this.consultaEstoque?.unsubscribe();
    this.carregandoEstoque = true;
    this.erroEstoque = '';
    try {
      this.consultaEstoque = this.dadosDetalhe.buscarEstoques(id).subscribe({
        next: resposta => {
          if (this.idAtual !== id) return;
          this.estoques = resposta.content || [];
          this.estoqueCarregadoId = id;
          this.carregandoEstoque = false;
        },
        error: erro => {
          this.erroEstoque = this.mensagemErro(erro, 'Não foi possível consultar o estoque desta peça.');
          this.carregandoEstoque = false;
        },
      });
    } catch (erro) {
      this.erroEstoque = this.mensagemErro(erro, 'Não foi possível consultar o estoque desta peça.');
      this.carregandoEstoque = false;
    }
  }

  private carregarCompras(id: number, forcar = false): void {
    if (this.carregandoCompras || (!forcar && this.comprasCarregadasId === id)) return;
    this.consultaCompras?.unsubscribe();
    this.carregandoCompras = true;
    this.erroCompras = '';
    try {
      this.consultaCompras = this.dadosDetalhe.buscarMovimentacoes(id).subscribe({
        next: resposta => {
          if (this.idAtual !== id) return;
          this.movimentacoesCompra = resposta.content || [];
          this.comprasCarregadasId = id;
          this.carregandoCompras = false;
        },
        error: erro => {
          this.erroCompras = this.mensagemErro(erro, 'Não foi possível consultar as últimas compras.');
          this.carregandoCompras = false;
        },
      });
    } catch (erro) {
      this.erroCompras = this.mensagemErro(erro, 'Não foi possível consultar as últimas compras.');
      this.carregandoCompras = false;
    }
  }

  private carregarSubstitutas(id: number, forcar = false): void {
    if (this.carregandoSubstitutas || (!forcar && this.substitutasCarregadasId === id)) return;
    const codigos = [...new Set([this.produto?.codigoSubstituto1, this.produto?.codigoSubstituto2]
      .filter((codigo): codigo is string => !!codigo?.trim()))];
    this.consultaSubstitutas?.unsubscribe();
    this.erroSubstitutas = '';
    if (!codigos.length) {
      this.pecasSubstitutas = [];
      this.substitutasCarregadasId = id;
      return;
    }
    this.carregandoSubstitutas = true;
    const consultas = codigos.map(codigo => this.produtos.list({
      tipoProduto: 'PECA', page: 0, size: 25, search: codigo,
    }).pipe(
      map(resposta => ({ codigo, resposta, falha: false as const })),
      catchError(() => of({ codigo, resposta: { content: [] as ProdutoResponse[] }, falha: true as const })),
    ));
    this.consultaSubstitutas = forkJoin(consultas).subscribe({
      next: resultados => {
        if (this.idAtual !== id) return;
        this.erroSubstitutas = resultados.some(resultado => resultado.falha)
          ? 'Não foi possível carregar todas as referências de peças substitutas.'
          : '';
        this.pecasSubstitutas = resultados.map(resultado => ({
          codigo: resultado.codigo,
          produto: resultado.resposta.content?.find(item =>
            item.codigoInterno === resultado.codigo || item.codigoBarras === resultado.codigo
              || item.codigoFabricante === resultado.codigo,
          ),
        }));
        this.substitutasCarregadasId = id;
        this.carregandoSubstitutas = false;
      },
      error: erro => {
        this.erroSubstitutas = this.mensagemErro(erro, 'Não foi possível consultar as peças substitutas.');
        this.carregandoSubstitutas = false;
      },
    });
  }

  private lerAplicacoes(valor?: string | null): AplicacaoPeca[] {
    if (!valor?.trim()) return [];
    if (!valor.startsWith(APLICACOES_MARCADOR)) {
      return [{ descricao: valor.trim(), anoInicial: null, anoFinal: null }];
    }
    try {
      const resultado: unknown = JSON.parse(valor.slice(APLICACOES_MARCADOR.length));
      if (!Array.isArray(resultado)) return [];
      return resultado.filter(item => item && typeof item.descricao === 'string')
        .map(item => ({
          descricao: item.descricao,
          anoInicial: Number.isInteger(item.anoInicial) ? item.anoInicial : null,
          anoFinal: Number.isInteger(item.anoFinal) ? item.anoFinal : null,
        }));
    } catch {
      return [];
    }
  }

  private limparEstadoDetalhe(): void {
    this.consultaEstoque?.unsubscribe();
    this.consultaCompras?.unsubscribe();
    this.consultaSubstitutas?.unsubscribe();
    this.produto = undefined;
    this.aplicacoes = [];
    this.estoques = [];
    this.movimentacoesCompra = [];
    this.pecasSubstitutas = [];
    this.carregandoDetalhe = false;
    this.erroDetalhe = '';
    this.carregandoEstoque = false;
    this.erroEstoque = '';
    this.carregandoCompras = false;
    this.erroCompras = '';
    this.carregandoSubstitutas = false;
    this.erroSubstitutas = '';
    this.estoqueCarregadoId = null;
    this.comprasCarregadasId = null;
    this.substitutasCarregadasId = null;
    this.aba = 'Estoque';
  }

  private lerAba(valor: string | null): AbaConsulta {
    const abas: Record<string, AbaConsulta> = {
      estoque: 'Estoque',
      aplicacoes: 'Aplicações',
      substitutas: 'Peças substitutas',
      compras: 'Últimas compras',
    };
    return valor ? abas[valor] || 'Estoque' : 'Estoque';
  }

  private parametroAba(aba: AbaConsulta): string | null {
    const parametros: Record<AbaConsulta, string> = {
      Estoque: 'estoque',
      Aplicações: 'aplicacoes',
      'Peças substitutas': 'substitutas',
      'Últimas compras': 'compras',
    };
    return aba === 'Estoque' ? null : parametros[aba];
  }

  private filtrosIniciais(): FiltrosConsulta {
    return {
      campo: 'LIVRE',
      situacao: 'Ativado',
      barra: '',
      interno: '',
      fabricanteCodigo: '',
      empresaCodigo: '',
      descricao: '',
      fabricante: '',
      localizacao: '',
      substitutas: false,
      estoque: false,
      ordem: 'ASC',
    };
  }

  private capturarEstadoConsulta(): EstadoConsulta {
    return {
      termo: this.termo,
      pagina: this.pagina,
      filtro: { ...this.filtro },
      mostrarUltimasCompras: this.mostrarUltimasCompras,
      mostrarCodigoFabricante: this.mostrarCodigoFabricante,
      mostrarCodigoInterno: this.mostrarCodigoInterno,
      mostrarCodigoBarras: this.mostrarCodigoBarras,
    };
  }

  private restaurarEstadoConsulta(valor: unknown): void {
    if (!valor || typeof valor !== 'object') return;
    const estado = valor as Partial<EstadoConsulta>;
    this.termo = typeof estado.termo === 'string' ? estado.termo : '';
    this.pagina = Number.isInteger(estado.pagina) && Number(estado.pagina) >= 0 ? Number(estado.pagina) : 0;
    this.filtro = {
      ...this.filtrosIniciais(),
      ...(estado.filtro && typeof estado.filtro === 'object' ? estado.filtro : {}),
    };
    if (typeof estado.mostrarUltimasCompras === 'boolean') this.mostrarUltimasCompras = estado.mostrarUltimasCompras;
    if (typeof estado.mostrarCodigoFabricante === 'boolean') this.mostrarCodigoFabricante = estado.mostrarCodigoFabricante;
    if (typeof estado.mostrarCodigoInterno === 'boolean') this.mostrarCodigoInterno = estado.mostrarCodigoInterno;
    if (typeof estado.mostrarCodigoBarras === 'boolean') this.mostrarCodigoBarras = estado.mostrarCodigoBarras;
    this.estadoConsulta = this.capturarEstadoConsulta();
    this.atualizarQuantidadeFiltros();
  }

  private adicionarFiltroTexto(
    parametros: Record<string, string | number | boolean>,
    chave: string,
    valor: string,
  ): void {
    const texto = valor.trim();
    if (texto) parametros[chave] = texto;
  }

  private atualizarQuantidadeFiltros(): void {
    this.filtrosAplicados = [
      this.termo.trim(),
      this.filtro.barra.trim(),
      this.filtro.interno.trim(),
      this.filtro.fabricanteCodigo.trim(),
      this.filtro.empresaCodigo.trim(),
      this.filtro.descricao.trim(),
      this.filtro.fabricante.trim(),
      this.filtro.localizacao.trim(),
      this.filtro.substitutas,
      this.filtro.estoque,
      this.filtro.situacao !== 'Todos',
      this.filtro.ordem !== 'ASC',
    ].filter(Boolean).length;
  }

  private mensagemErro(erro: any, generica: string): string {
    if (erro?.status === 403) return 'Seu perfil não tem permissão para consultar estas peças.';
    if (erro?.status === 401) return 'Sua sessão expirou. Entre novamente para consultar as peças.';
    if (erro?.status === 404) return 'Peça não encontrada ou indisponível para esta empresa.';
    if (erro?.status === 0) return 'Sem resposta do servidor. Verifique a conexão e tente novamente.';
    if (erro?.message === 'Contexto da empresa não encontrado.') return erro.message;
    return erro?.status ? `${generica} (HTTP ${erro.status}).` : generica;
  }
}
