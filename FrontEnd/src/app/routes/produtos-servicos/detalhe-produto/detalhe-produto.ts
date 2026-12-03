import { CommonModule, CurrencyPipe, DatePipe, DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { MessageService } from 'primeng/api';
import { MatIconModule } from '@angular/material/icon';
import { DialogModule } from 'primeng/dialog';
import { catchError, of } from 'rxjs';
import { ConfirmationService } from '../../../shared/services/confirmation.service';
import { ProdutoService } from '../produto.service';
import { ProdutoRequest, ProdutoResponse } from '../models/produto.models';
import { DetalheProdutoService, EstoqueProduto, MovimentoEstoqueProduto, OpcaoFiscalProduto } from './detalhe-produto.service';
import { IntegracoesService } from '../../configuracoes/integracoes/integracoes.service';
import { FabricantesPecasService } from '../fabricantes-pecas.service';

type AbaProduto = 'geral' | 'estoque' | 'aplicacoes' | 'substitutas' | 'compras';
type OrdenacaoCompra = 'lancamento' | 'emissao';
type OrdenacaoPecaSubstituta = 'nome' | 'codigoBarras' | 'codigoInterno' | 'codigoFabricante';
interface AplicacaoVeicular { descricao: string; anoInicial: number | null; anoFinal: number | null; }

@Component({
  selector: 'app-detalhe-produto',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule, MatIconModule, DialogModule, CurrencyPipe, DatePipe, DecimalPipe],
  templateUrl: './detalhe-produto.html',
  styleUrl: './detalhe-produto.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DetalheProduto implements OnInit {
  private readonly rota = inject(ActivatedRoute);
  private readonly roteador = inject(Router);
  private readonly produtos = inject(ProdutoService);
  private readonly estoques = inject(DetalheProdutoService);
  private readonly notificacoes = inject(MessageService);
  private readonly confirmacoes = inject(ConfirmationService);
  private readonly detector = inject(ChangeDetectorRef);
  private readonly empresaApi = inject(IntegracoesService);
  private readonly fabricantesApi = inject(FabricantesPecasService);

  produto: ProdutoResponse | null = null;
  private produtoOriginal: ProdutoResponse | null = null;
  abaAtiva: AbaProduto = 'geral';
  carregando = true;
  salvando = false;
  estoquesProduto: EstoqueProduto[] = [];
  movimentacoes: MovimentoEstoqueProduto[] = [];
  falhaEstoques = false;
  falhaMovimentacoes = false;
  estoqueEmEdicao: EstoqueProduto | null = null;
  carregandoEstoque = false;
  carregandoMovimentacoes = false;
  ordenacaoCompra: OrdenacaoCompra = 'lancamento';
  comprasExpandida = false;
  dialogoAplicacaoAberto = false;
  dialogoSubstitutasAberto = false;
  dialogoReplicacaoAberto = false;
  descricaoAplicacao = '';
  anoInicialAplicacao: number | null = null;
  anoFinalAplicacao: number | null = null;
  readonly anosAplicacao = Array.from(
    { length: new Date().getFullYear() - 1900 + 11 },
    (_, indice) => new Date().getFullYear() + 10 - indice,
  );
  aplicacoes: AplicacaoVeicular[] = [];
  buscaSubstituta = '';
  filtrosSeletorAberto = false;
  filtroMarcaSubstituta = '';
  filtroSituacaoSubstituta: boolean | null = null;
  colunaOrdenadaSubstituta: OrdenacaoPecaSubstituta = 'nome';
  direcaoOrdenadaSubstituta: 'asc' | 'desc' = 'asc';
  pecasDisponiveis: ProdutoResponse[] = [];
  pecasSubstitutas: ProdutoResponse[] = [];
  carregandoPecas = false;
  replicacao = { nome: '', marca: '', codigoFabricante: '', codigoBarras: '' };
  composicaoEstoqueAberta = false;
  ajudaCustoAberta = false;
  empresaNome = 'Comercial Ultracar';
  fabricantesOpcoes: string[] = [];
  categoriasOpcoes: Array<{ id: number; nome: string }> = [];
  unidadesOpcoes: Array<{ id: number; nome: string; sigla: string }> = [];
  cfopOpcoes: OpcaoFiscalProduto[] = [];
  ncmOpcoes: OpcaoFiscalProduto[] = [];

  get produtoInsumoAlterado(): boolean {
    if (!this.produto || !this.produtoOriginal) return false;
    const campos = (produto: ProdutoResponse) => ({
      nome: produto.nome, marca: produto.marca, cfop: produto.dadosFiscais?.cfop,
      ncm: produto.ncm, categoriaId: produto.categoriaId,
      codigoFabricante: produto.codigoFabricante, codigoBarras: produto.codigoBarras,
      unidadeMedidaId: produto.unidadeMedidaId, diasValidade: produto.diasValidade,
      observacoes: produto.observacoes,
    });
    return JSON.stringify(campos(this.produto)) !== JSON.stringify(campos(this.produtoOriginal));
  }

  descricaoCfop(codigo?: string | null): string {
    return this.cfopOpcoes.find(opcao => opcao.codigo === codigo)?.descricao || '';
  }

  descricaoNcm(codigo?: string | null): string {
    return this.ncmOpcoes.find(opcao => opcao.codigo === codigo)?.descricao || '';
  }

  possuiCfop(codigo?: string | null): boolean { return this.cfopOpcoes.some(opcao => opcao.codigo === codigo); }
  possuiNcm(codigo?: string | null): boolean { return this.ncmOpcoes.some(opcao => opcao.codigo === codigo); }

  get tituloProduto(): string {
    return this.produto?.nome || (this.produto?.tipoProduto === 'INSUMO' ? 'Insumo' : 'Peça');
  }

  get movimentosComFornecedor(): MovimentoEstoqueProduto[] {
    return this.movimentacoes.filter(movimento =>
      movimento.tipoMovimentacao === 'ENTRADA' && !!movimento.fornecedorId,
    ).sort((a, b) => new Date(b.dataMovimentacao || 0).getTime() - new Date(a.dataMovimentacao || 0).getTime());
  }

  get comprasOrdenadas(): MovimentoEstoqueProduto[] {
    const campo = this.ordenacaoCompra === 'emissao' ? 'dataEmissao' : 'dataMovimentacao';
    return [...this.movimentosComFornecedor].sort((a, b) => new Date(b[campo] || b.dataMovimentacao || 0).getTime() - new Date(a[campo] || a.dataMovimentacao || 0).getTime());
  }

  get totalComprado(): number {
    return this.movimentosComFornecedor.reduce((total, movimento) =>
      total + Number(movimento.valorTotal ?? (Number(movimento.quantidade) * Number(movimento.valorUnitario ?? 0))), 0,
    );
  }

  get quantidadeComprada(): number {
    return this.movimentosComFornecedor.reduce((total, movimento) => total + Number(movimento.quantidade || 0), 0);
  }

  get custoMedioCompra(): number | null {
    return this.quantidadeComprada ? this.totalComprado / this.quantidadeComprada : null;
  }

  get variacaoCustoCompra(): number | null {
    const compras = this.movimentosComFornecedor;
    if (compras.length < 2) return null;
    const atual = Number(compras[0].valorUnitario || 0);
    const anterior = Number(compras[1].valorUnitario || 0);
    return anterior > 0 ? ((atual - anterior) / anterior) * 100 : null;
  }

  get fornecedoresUnicosCompra(): number {
    return new Set(this.movimentosComFornecedor.map(movimento => movimento.fornecedorId ?? movimento.fornecedorNome).filter(Boolean)).size;
  }

  iniciaisFornecedor(nome?: string | null): string {
    return (nome || 'Fornecedor').trim().split(/\s+/).slice(0, 2).map(parte => parte.charAt(0)).join('').toLocaleUpperCase('pt-BR');
  }

  get ultimaCompra(): MovimentoEstoqueProduto | null {
    return this.movimentosComFornecedor[0] || null;
  }

  ngOnInit(): void {
    this.empresaApi.empresaAtual().subscribe({ next: empresa => { this.empresaNome = empresa.nome || 'Comercial Ultracar'; this.detector.markForCheck(); }, error: () => undefined });
    this.fabricantesApi.listar('', true).subscribe({ next: fabricantes => { this.fabricantesOpcoes = fabricantes.map(item => item.descricao); this.detector.markForCheck(); }, error: () => undefined });
    this.produtos.listCategorias().subscribe({ next: categorias => { const lista = (categorias as any)?.content ?? categorias; this.categoriasOpcoes = (lista || []).map((item: any) => ({ id: item.id, nome: item.nome })); this.detector.markForCheck(); }, error: () => undefined });
    this.produtos.listUnidades().subscribe({ next: unidades => { const lista = (unidades as any)?.content ?? unidades; this.unidadesOpcoes = (lista || []).map((item: any) => ({ id: item.id, nome: item.nome, sigla: item.sigla })); this.detector.markForCheck(); }, error: () => undefined });
    const id = Number(this.rota.snapshot.paramMap.get('id'));
    if (!Number.isInteger(id) || id <= 0) {
      this.carregando = false;
      this.notificar('error', 'Peça inválida', 'Não foi possível identificar a peça solicitada.');
      return;
    }
    this.buscarProduto(id);
  }

  selecionarAba(aba: AbaProduto): void {
    this.abaAtiva = aba;
    if (aba === 'estoque' && this.produto) this.buscarEstoques(this.produto.id);
    if (aba === 'compras' && this.produto) this.buscarMovimentacoes(this.produto.id);
    if (aba === 'substitutas' && this.produto) this.carregarPecasSubstitutas();
  }

  abrirEdicao(): void {
    if (this.produto) this.roteador.navigate(['/produtos-servicos/cadastro-produto', this.produto.id]);
  }

  alternarSituacao(ativo: boolean): void {
    if (!this.produto || this.produto.ativo === ativo || this.salvando) return;
    const titulo = ativo ? 'Ativar peça' : 'Desativar peça';
    const acao = ativo ? 'ativar' : 'desativar';
    this.confirmacoes.confirm({
      title: titulo,
      message: `Deseja ${acao} a peça “${this.produto.nome}”?`,
      confirmText: ativo ? 'Sim, ativar' : 'Sim, desativar',
      cancelText: 'Cancelar',
      type: ativo ? 'info' : 'warning',
    }).subscribe(confirmado => {
      if (!confirmado || !this.produto) return;
      const dados = this.montarRequisicao({ ativo });
      this.salvando = true;
      this.produtos.update(this.produto.id, dados).subscribe({
        next: produto => {
          this.produto = produto;
          this.salvando = false;
          this.notificar('success', 'Peça atualizada', ativo ? 'Peça ativada com sucesso.' : 'Peça desativada com sucesso.');
          this.detector.markForCheck();
        },
        error: () => {
          this.salvando = false;
          this.notificar('error', 'Não foi possível atualizar', 'Tente novamente.');
          this.detector.markForCheck();
        },
      });
    });
  }

  excluirProduto(): void {
    if (!this.produto || this.salvando) return;
    this.confirmacoes.confirm({
      title: 'Remover peça',
      message: `Deseja excluir a peça “${this.produto.nome}”?`,
      confirmText: 'Sim, remover',
      cancelText: 'Cancelar',
      type: 'danger',
    }).subscribe(confirmado => {
      if (!confirmado || !this.produto) return;
      const id = this.produto.id;
      this.salvando = true;
      this.produtos.delete(id).subscribe({
        next: () => {
          this.notificar('success', 'Peça removida', 'O cadastro da peça foi removido.');
      this.roteador.navigate([this.produto?.tipoProduto === 'INSUMO' ? '/produtos-servicos/insumos' : '/produtos-servicos/estoque']);
        },
        error: () => {
          this.salvando = false;
          this.notificar('error', 'Não foi possível remover', 'Verifique se a peça possui vínculos.');
          this.detector.markForCheck();
        },
      });
    });
  }

  duplicarProduto(): void {
    if (!this.produto || this.salvando) return;
    this.replicacao = { nome: `${this.produto.nome}`, marca: `${this.produto.marca || ''}`, codigoFabricante: `${this.produto.codigoFabricante || ''}`, codigoBarras: `${this.produto.codigoBarras || ''}` };
    this.dialogoReplicacaoAberto = true;
  }

  confirmarReplicacao(): void {
    if (!this.produto || this.salvando || !this.replicacao.nome.trim() || !this.replicacao.marca.trim() || !this.replicacao.codigoBarras.trim()) return;
    this.salvando = true;
    this.produtos.duplicate(this.produto.id, this.replicacao).subscribe({
      next: duplicado => {
        this.salvando = false;
        this.dialogoReplicacaoAberto = false;
        this.notificar('success', 'Peça replicada', 'Uma cópia foi criada com sucesso.');
        this.roteador.navigate(['/produtos-servicos/cadastro-produto', duplicado.id]);
      },
      error: erro => {
        this.salvando = false;
        const detalhe = erro?.status === 409 ? 'Já existe uma peça cadastrada com o código de barras informado, por favor, informe um código diferente para continuar.' : (erro?.error?.message || 'Não foi possível replicar a peça.');
        this.notificar('error', 'Replicação da peça', detalhe);
        this.detector.markForCheck();
      },
    });
  }

  abrirNovaAplicacao(): void { this.descricaoAplicacao = ''; this.anoInicialAplicacao = null; this.anoFinalAplicacao = null; this.dialogoAplicacaoAberto = true; }

  aoAlterarAnoInicial(ano: number | null): void {
    this.anoInicialAplicacao = ano;
    if (ano === null || (this.anoFinalAplicacao !== null && this.anoFinalAplicacao < ano)) this.anoFinalAplicacao = null;
    this.detector.markForCheck();
  }

  salvarAplicacao(): void {
    if (!this.produto || this.salvando) return;
    if (!this.descricaoAplicacao.trim()) {
      this.notificar('warn', 'Descrição obrigatória', 'Informe a descrição da aplicação.');
      return;
    }
    if (this.anoInicialAplicacao && this.anoFinalAplicacao && this.anoFinalAplicacao < this.anoInicialAplicacao) {
      this.notificar('warn', 'Ano inválido', 'O ano final deve ser igual ou posterior ao ano inicial.'); return;
    }
    const aplicacoes = [...this.aplicacoes, { descricao: this.descricaoAplicacao.trim(), anoInicial: this.anoInicialAplicacao, anoFinal: this.anoFinalAplicacao }];
    this.salvarAplicacoes(aplicacoes);
  }

  removerAplicacao(indice: number): void { this.salvarAplicacoes(this.aplicacoes.filter((_, posicao) => posicao !== indice)); }

  abrirSeletorSubstitutas(): void {
    this.buscaSubstituta = '';
    this.filtrosSeletorAberto = false;
    this.filtroMarcaSubstituta = '';
    this.filtroSituacaoSubstituta = null;
    this.dialogoSubstitutasAberto = true;
    if (this.pecasDisponiveis.length || this.carregandoPecas) return;
    this.carregandoPecas = true;
    this.produtos.list({ page: 0, size: 1000, sort: 'nome,asc', tipoProduto: 'PECA' }).subscribe({
      next: pagina => { this.pecasDisponiveis = pagina.content || []; this.carregandoPecas = false; this.carregarPecasSubstitutas(); this.detector.markForCheck(); },
      error: () => { this.carregandoPecas = false; this.notificar('error', 'Não foi possível carregar as peças', 'A consulta de peças substitutas falhou.'); this.detector.markForCheck(); },
    });
  }

  get pecasFiltradasSubstitutas(): ProdutoResponse[] {
    const termo = this.buscaSubstituta.trim().toLocaleLowerCase('pt-BR');
    return this.pecasDisponiveis.filter(peca => (!termo || [peca.nome, peca.codigoBarras, peca.codigoInterno, peca.codigoFabricante].some(valor => `${valor || ''}`.toLocaleLowerCase('pt-BR').includes(termo)))
      && (!this.filtroMarcaSubstituta || peca.marca === this.filtroMarcaSubstituta)
      && (this.filtroSituacaoSubstituta === null || (peca.ativo !== false) === this.filtroSituacaoSubstituta))
      .sort((a, b) => {
        const valorA = `${a[this.colunaOrdenadaSubstituta] ?? ''}`;
        const valorB = `${b[this.colunaOrdenadaSubstituta] ?? ''}`;
        const resultado = valorA.localeCompare(valorB, 'pt-BR', { numeric: true, sensitivity: 'base' });
        return this.direcaoOrdenadaSubstituta === 'asc' ? resultado : -resultado;
      });
  }

  ordenarPecasSubstitutas(coluna: OrdenacaoPecaSubstituta): void {
    if (this.colunaOrdenadaSubstituta === coluna) {
      this.direcaoOrdenadaSubstituta = this.direcaoOrdenadaSubstituta === 'asc' ? 'desc' : 'asc';
    } else {
      this.colunaOrdenadaSubstituta = coluna;
      this.direcaoOrdenadaSubstituta = 'asc';
    }
    this.detector.markForCheck();
  }

  iconeOrdenacaoSubstituta(coluna: OrdenacaoPecaSubstituta): string {
    if (this.colunaOrdenadaSubstituta !== coluna) return 'unfold_more';
    return this.direcaoOrdenadaSubstituta === 'asc' ? 'arrow_upward' : 'arrow_downward';
  }

  get marcasSubstitutas(): string[] { return [...new Set(this.pecasDisponiveis.map(peca => peca.marca).filter((marca): marca is string => !!marca))].sort((a, b) => a.localeCompare(b, 'pt-BR')); }

  podeSelecionarSubstituta(peca: ProdutoResponse): boolean {
    return peca.id !== this.produto?.id && !this.pecasSubstitutas.some(item => item.id === peca.id) && this.pecasSubstitutas.length < 2 && !this.salvando;
  }

  selecionarPecaSubstituta(peca: ProdutoResponse): void {
    if (!this.produto || !this.podeSelecionarSubstituta(peca)) return;
    const vinculadas = [...this.pecasSubstitutas, peca];
    this.persistirSubstitutas(vinculadas);
  }

  removerPecaSubstituta(peca: ProdutoResponse): void { this.persistirSubstitutas(this.pecasSubstitutas.filter(item => item.id !== peca.id)); }

  private carregarPecasSubstitutas(): void {
    if (!this.produto || !this.pecasDisponiveis.length) return;
    const codigos = [this.produto.codigoSubstituto1, this.produto.codigoSubstituto2].filter(Boolean);
    this.pecasSubstitutas = codigos.map(codigo => this.pecasDisponiveis.find(peca => peca.codigoInterno === codigo || peca.codigoBarras === codigo || peca.codigoFabricante === codigo)).filter((peca): peca is ProdutoResponse => !!peca);
  }

  private persistirSubstitutas(pecas: ProdutoResponse[]): void {
    if (!this.produto) return;
    this.salvando = true;
    this.produtos.update(this.produto.id, this.montarRequisicao({ codigoSubstituto1: pecas[0]?.codigoInterno || null, codigoSubstituto2: pecas[1]?.codigoInterno || null })).subscribe({
      next: produto => { this.produto = produto; this.pecasSubstitutas = pecas; this.salvando = false; this.dialogoSubstitutasAberto = false; this.detector.markForCheck(); },
      error: erro => { this.salvando = false; this.notificar('error', 'Não foi possível vincular a peça', erro?.error?.message || 'A alteração não foi salva.'); this.detector.markForCheck(); },
    });
  }

  private salvarAplicacoes(aplicacoes: AplicacaoVeicular[]): void {
    if (!this.produto) return;
    this.salvando = true;
    const serializado = `[[APLICACOES_V1]]${JSON.stringify(aplicacoes)}`;
    this.produtos.update(this.produto.id, this.montarRequisicao({ aplicacao: serializado })).subscribe({
      next: produto => { this.produto = produto; this.aplicacoes = aplicacoes; this.salvando = false; this.dialogoAplicacaoAberto = false; this.detector.markForCheck(); },
      error: erro => { this.salvando = false; this.notificar('error', 'Não foi possível salvar a aplicação', erro?.error?.message || 'A alteração não foi salva.'); this.detector.markForCheck(); },
    });
  }

  salvarProduto(): void {
    if (!this.produto || this.salvando) return;
    this.salvando = true;
    this.produtos.update(this.produto.id, this.montarRequisicao()).subscribe({
      next: produto => {
        this.produto = produto;
        this.produtoOriginal = structuredClone(produto);
        this.salvando = false;
        this.notificar('success', produto.tipoProduto === 'INSUMO' ? 'Insumo salvo' : 'Peça salva', 'As alterações foram salvas com sucesso.');
        this.detector.markForCheck();
      },
      error: () => {
        this.salvando = false;
        this.notificar('error', 'Não foi possível salvar', 'Revise os dados e tente novamente.');
        this.detector.markForCheck();
      },
    });
  }

  iniciarEdicaoEstoque(estoque: EstoqueProduto): void {
    this.estoqueEmEdicao = { ...estoque };
    this.composicaoEstoqueAberta = true;
    this.ajudaCustoAberta = false;
  }

  cancelarEdicaoEstoque(): void {
    this.estoqueEmEdicao = null;
    this.composicaoEstoqueAberta = false;
  }

  get custoRealCalculado(): number {
    const item = this.estoqueEmEdicao;
    if (!item) return 0;
    const custo = Number(item.precoCustoLote || 0);
    const percentualOperacional = this.produto?.tipoProduto === 'INSUMO' ? Number(item.despesasOperacionaisPercentual || 0) : 0;
    return custo * (1 + Number(item.ipiPercentual || 0) / 100 + Number(item.custoFixoPercentual || 0) / 100 + percentualOperacional / 100)
      + Number(item.substituicaoTributaria || 0) + (this.produto?.tipoProduto === 'INSUMO' ? 0 : Number(item.icmsDesonerado || 0)) + Number(item.valorFrete || 0) + Number(item.outrasDespesas || 0);
  }

  salvarEstoque(): void {
    if (!this.estoqueEmEdicao) return;
    this.estoqueEmEdicao.custoReal = this.custoRealCalculado;
    this.salvando = true;
    this.estoques.atualizarEstoque(this.estoqueEmEdicao).subscribe({
      next: estoque => {
        this.estoquesProduto = this.estoquesProduto.map(item => item.id === estoque.id ? estoque : item);
        this.estoqueEmEdicao = null;
        this.salvando = false;
        this.notificar('success', 'Estoque atualizado', 'Os dados de estoque foram salvos.');
        this.detector.markForCheck();
      },
      error: () => {
        this.salvando = false;
        this.notificar('error', 'Não foi possível atualizar o estoque', 'Tente novamente.');
        this.detector.markForCheck();
      },
    });
  }

  cancelar(): void {
    this.roteador.navigate([this.produto?.tipoProduto === 'INSUMO' ? '/produtos-servicos/insumos' : '/produtos-servicos/estoque']);
  }

  novoInsumo(): void {
    this.roteador.navigate(['/produtos-servicos/cadastro-produto']);
  }

  produtosFotoUrl(produtoId: number): string {
    return this.produtos.getFotoUrl(produtoId);
  }

  nomeSituacao(ativo?: boolean): string {
    return ativo === false ? 'Desativada' : 'Ativa';
  }

  private buscarProduto(id: number): void {
    this.carregando = true;
    this.produtos.get(id).subscribe({
      next: produto => {
        produto.dadosFiscais = produto.dadosFiscais || {};
        this.produto = produto;
        this.produtoOriginal = structuredClone(produto);
        this.aplicacoes = this.lerAplicacoes(produto.aplicacao);
        if (produto.tipoProduto === 'INSUMO') this.carregarOpcoesFiscais();
        this.carregando = false;
        this.detector.markForCheck();
      },
      error: () => {
        this.carregando = false;
        this.notificar('error', 'Peça não encontrada', 'Não foi possível carregar os dados do cadastro.');
        this.detector.markForCheck();
      },
    });
  }

  private buscarEstoques(produtoId: number): void {
    if (this.carregandoEstoque || this.estoquesProduto.length) return;
    this.carregandoEstoque = true;
    this.falhaEstoques = false;
    this.estoques.buscarEstoques(produtoId).pipe(catchError(() => {
      this.falhaEstoques = true;
      return of({ content: [] });
    })).subscribe(resposta => {
      this.estoquesProduto = resposta.content || [];
      this.carregandoEstoque = false;
      this.detector.markForCheck();
    });
  }

  private carregarOpcoesFiscais(): void {
    this.estoques.buscarCfops().pipe(catchError(() => of([]))).subscribe(opcoes => {
      this.cfopOpcoes = opcoes.filter(opcao => opcao.ativo !== false);
      this.detector.markForCheck();
    });
    this.estoques.buscarNcms().pipe(catchError(() => of([]))).subscribe(opcoes => {
      this.ncmOpcoes = opcoes.filter(opcao => opcao.ativo !== false);
      this.detector.markForCheck();
    });
  }

  private buscarMovimentacoes(produtoId: number): void {
    if (this.carregandoMovimentacoes || this.movimentacoes.length) return;
    this.carregandoMovimentacoes = true;
    this.falhaMovimentacoes = false;
    this.estoques.buscarMovimentacoes(produtoId).pipe(catchError(() => {
      this.falhaMovimentacoes = true;
      return of({ content: [] });
    })).subscribe(resposta => {
      this.movimentacoes = [...(resposta.content || [])].sort((a, b) =>
        String(b.dataMovimentacao || '').localeCompare(String(a.dataMovimentacao || '')),
      );
      this.carregandoMovimentacoes = false;
      this.detector.markForCheck();
    });
  }

  private montarRequisicao(alteracoes: Partial<ProdutoResponse> = {}): Omit<ProdutoRequest, 'empresaId'> {
    const { id, categoriaNome, unidadeMedidaSigla, ...dados } = { ...this.produto!, ...alteracoes };
    const ncm = dados.ncm ?? dados.dadosFiscais?.ncm;
    const cest = dados.cest ?? dados.dadosFiscais?.cest;
    const icmsOrigem = dados.origemProduto ?? dados.dadosFiscais?.icmsOrigem;
    const dadosFiscais = { ...(dados.dadosFiscais ?? {}) } as NonNullable<typeof dados.dadosFiscais> & { id?: number };
    delete dadosFiscais.id;
    return {
      ...dados,
      ncm,
      cest,
      dadosFiscais: { ...dadosFiscais, ncm, cest, icmsOrigem },
    } as Omit<ProdutoRequest, 'empresaId'>;
  }

  private lerAplicacoes(valor?: string | null): AplicacaoVeicular[] {
    if (!valor) return [];
    const marcador = '[[APLICACOES_V1]]';
    if (valor.startsWith(marcador)) {
      try { return JSON.parse(valor.slice(marcador.length)) as AplicacaoVeicular[]; } catch { return []; }
    }
    return [{ descricao: valor, anoInicial: null, anoFinal: null }];
  }

  private notificar(severidade: 'success' | 'error' | 'warn' | 'info', resumo: string, detalhe: string): void {
    this.notificacoes.add({ severity: severidade, summary: resumo, detail: detalhe });
  }
}
