import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit, TemplateRef, ViewChild, ViewContainerRef, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { CdkTrapFocus } from '@angular/cdk/a11y';
import { Overlay, OverlayModule, OverlayRef } from '@angular/cdk/overlay';
import { TemplatePortal } from '@angular/cdk/portal';
import { NgxPermissionsService } from 'ngx-permissions';
import { Subscription, concatMap, from, toArray } from 'rxjs';
import { ConfirmationDialogComponent } from '@shared/components';
import { ConfirmationService } from '@shared/services/confirmation.service';
import { HierarquiaPlanoConta, NaturezaPlanoConta, PlanoConta, PlanoContaRequest, PlanoContaService, TipoDespesaPlanoConta } from './plano-conta.service';

type ColunaPlano = 'codigo' | 'descricao' | 'hierarquia' | 'natureza';
type FiltrosPlano = { codigo: string; descricao: string; natureza: NaturezaPlanoConta | ''; hierarquia: HierarquiaPlanoConta | ''; tipoDespesa: TipoDespesaPlanoConta | ''; tipo: '' | 'GERAL'; ativo: '' | 'ATIVO' | 'INATIVO' };
type SugestaoPlano = Pick<PlanoContaRequest, 'codigo' | 'nome' | 'tipoConta' | 'naturezaSaldo' | 'nivel' | 'aceitaLancamento' | 'tipo' | 'ativo' | 'tipoDespesa'>;

@Component({
  selector: 'app-plano-contas',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule, OverlayModule, CdkTrapFocus, ConfirmationDialogComponent],
  templateUrl: './plano-contas.html',
  styleUrls: ['./plano-contas.scss'],
})
export class PlanoContas implements OnInit, OnDestroy {
  private readonly service = inject(PlanoContaService);
  private readonly confirmations = inject(ConfirmationService);
  private readonly overlay = inject(Overlay);
  private readonly view = inject(ViewContainerRef);
  private readonly permissions = inject(NgxPermissionsService);
  @ViewChild('painelTemplate') private painelTemplate?: TemplateRef<unknown>;
  private painelRef?: OverlayRef;
  private listaSub?: Subscription;

  readonly naturezas: { valor: NaturezaPlanoConta; rotulo: string }[] = [
    { valor: 'ATIVO', rotulo: 'Ativo' }, { valor: 'PASSIVO', rotulo: 'Passivo' },
    { valor: 'RECEITA', rotulo: 'Receita' }, { valor: 'DESPESA', rotulo: 'Despesa' },
    { valor: 'PATRIMONIO_LIQUIDO', rotulo: 'Patrimônio líquido' },
  ];
  readonly tiposDespesa: { valor: TipoDespesaPlanoConta; rotulo: string }[] = [
    { valor: 'SEM_CLASSIFICACAO', rotulo: 'Sem classificação' }, { valor: 'FIXA', rotulo: 'Fixa' }, { valor: 'VARIAVEL', rotulo: 'Variável' },
  ];
  readonly opcoesColunas: { chave: ColunaPlano; rotulo: string }[] = [
    { chave: 'codigo', rotulo: 'Código' }, { chave: 'descricao', rotulo: 'Descrição' },
    { chave: 'hierarquia', rotulo: 'Hierarquia' }, { chave: 'natureza', rotulo: 'Natureza' },
  ];
  readonly rotulosNatureza: Record<NaturezaPlanoConta, string> = {
    ATIVO: 'Ativo', PASSIVO: 'Passivo', RECEITA: 'Receita', DESPESA: 'Despesa', PATRIMONIO_LIQUIDO: 'Patrimônio líquido',
  };

  contas: PlanoConta[] = [];
  filtradas: PlanoConta[] = [];
  carregando = false;
  salvando = false;
  importando = false;
  erro = '';
  busca = '';
  painel: 'CADASTRO' | 'FILTRO' | 'SUGESTOES' | null = null;
  modo: 'CRIAR' | 'EDITAR' = 'CRIAR';
  editandoId?: number;
  mostrarColunas = false;
  filtros: FiltrosPlano = this.filtrosVazios();
  buscaSugestoes = '';
  readonly codigosSugestaoSelecionados = new Set<string>();
  colunas: Record<ColunaPlano, boolean> = { codigo: true, descricao: true, hierarquia: true, natureza: true };
  form: PlanoContaRequest = this.formVazio();
  readonly sugestoesBase: SugestaoPlano[] = [
    { codigo: '1.01', nome: 'Receitas de Serviços', tipoConta: 'RECEITA', naturezaSaldo: 'CREDORA', nivel: 1, aceitaLancamento: true, tipo: 'GERAL', ativo: true, tipoDespesa: null },
    { codigo: '1.02', nome: 'Receitas de Peças', tipoConta: 'RECEITA', naturezaSaldo: 'CREDORA', nivel: 1, aceitaLancamento: true, tipo: 'GERAL', ativo: true, tipoDespesa: null },
    { codigo: '2.01', nome: 'Despesas Operacionais', tipoConta: 'DESPESA', naturezaSaldo: 'DEVEDORA', nivel: 1, aceitaLancamento: true, tipo: 'GERAL', ativo: true, tipoDespesa: 'VARIAVEL' },
  ];

  get permissaoCriar(): boolean { return this.temPermissao('perm_plano_contas_adicionar_planos_contas') || this.temPermissao('perm_plano_contas_cadastro_planos_conta'); }
  get permissaoEditar(): boolean { return this.temPermissao('perm_plano_contas_editar_planos_contas'); }
  get permissaoExcluir(): boolean { return this.temPermissao('perm_plano_contas_excluir_planos_contas'); }
  get hierarquiaFormulario(): HierarquiaPlanoConta { return this.form.aceitaLancamento ? 'ANALITICA' : 'SINTETICA'; }

  ngOnInit(): void { this.carregar(); }
  ngOnDestroy(): void { this.listaSub?.unsubscribe(); this.painelRef?.dispose(); }

  private temPermissao(nome: string): boolean { return !!this.permissions.getPermission(nome) || !!this.permissions.getPermission('ADMIN'); }
  private filtrosVazios(): FiltrosPlano { return { codigo: '', descricao: '', natureza: '', hierarquia: '', tipoDespesa: '', tipo: '', ativo: '' }; }
  private formVazio(): PlanoContaRequest { return { codigo: '', nome: '', contaPaiId: null, nivel: 1, tipoConta: undefined, naturezaSaldo: undefined, tipo: 'GERAL', tipoDespesa: null, aceitaLancamento: false, ativo: true }; }

  carregar(): void {
    this.carregando = true;
    this.listaSub?.unsubscribe();
    this.listaSub = this.service.listar({ page: 0, size: 1000, sort: 'codigo,asc' }).subscribe({
      next: page => { this.contas = page?.content || []; this.aplicarBusca(); this.carregando = false; },
      error: e => { this.erro = e?.error?.message || 'Não foi possível carregar o plano de contas.'; this.contas = []; this.aplicarBusca(); this.carregando = false; },
    });
  }

  aplicarBusca(): void {
    const termo = this.busca.trim().toLocaleLowerCase('pt-BR');
    this.filtradas = this.contas.filter(conta => {
      const nomeNatureza = conta.tipoConta ? this.rotulosNatureza[conta.tipoConta] : '';
      const texto = `${conta.codigo} ${conta.nome} ${nomeNatureza}`.toLocaleLowerCase('pt-BR');
      return (!termo || texto.includes(termo))
        && (!this.filtros.codigo || conta.codigo.toLocaleLowerCase('pt-BR').includes(this.filtros.codigo.trim().toLocaleLowerCase('pt-BR')))
        && (!this.filtros.descricao || conta.nome.toLocaleLowerCase('pt-BR').includes(this.filtros.descricao.trim().toLocaleLowerCase('pt-BR')))
        && (!this.filtros.natureza || conta.tipoConta === this.filtros.natureza)
        && (!this.filtros.hierarquia || conta.hierarquia === this.filtros.hierarquia)
        && (!this.filtros.tipoDespesa || conta.tipoDespesa === this.filtros.tipoDespesa)
        && (!this.filtros.tipo || (conta.tipo || 'GERAL') === this.filtros.tipo)
        && (!this.filtros.ativo || (this.filtros.ativo === 'ATIVO' ? conta.ativo !== false : conta.ativo === false));
    });
  }

  abrirCadastro(): void {
    if (!this.permissaoCriar) return;
    this.modo = 'CRIAR'; this.editandoId = undefined; this.form = this.formVazio(); this.erro = '';
    this.abrirPainel('CADASTRO');
  }

  editar(conta: PlanoConta): void {
    if (!this.permissaoEditar) return;
    this.modo = 'EDITAR'; this.editandoId = conta.id;
    this.form = { codigo: conta.codigo, nome: conta.nome, contaPaiId: conta.contaPaiId ?? null, nivel: conta.nivel, tipoConta: conta.tipoConta ?? undefined, naturezaSaldo: conta.naturezaSaldo ?? undefined, tipo: conta.tipo || 'GERAL', tipoDespesa: conta.tipoDespesa ?? null, aceitaLancamento: conta.aceitaLancamento ?? conta.hierarquia === 'ANALITICA', ativo: conta.ativo !== false };
    this.erro = ''; this.abrirPainel('CADASTRO');
  }

  onNaturezaChange(): void {
    if (this.form.tipoConta !== 'DESPESA') this.form.tipoDespesa = null;
    else this.form.tipoDespesa ||= 'SEM_CLASSIFICACAO';
  }

  onCodigoChange(): void {
    const codigo = this.form.codigo.trim();
    const pai = this.contas.filter(c => c.codigo !== codigo && codigo.startsWith(c.codigo))
      .sort((a, b) => b.codigo.length - a.codigo.length)[0];
    this.form.contaPaiId = pai?.id ?? null;
    this.form.nivel = pai ? pai.nivel + 1 : 1;
    this.form.aceitaLancamento = !!pai;
  }

  salvar(): void {
    this.erro = '';
    if (!this.form.nome.trim() || !this.form.codigo.trim() || !this.form.tipoConta || (this.form.tipoConta === 'DESPESA' && !this.form.tipoDespesa)) {
      this.erro = 'Preencha descrição, código, natureza e os campos obrigatórios da despesa.';
      return;
    }
    const request: PlanoContaRequest = { ...this.form, codigo: this.form.codigo.trim(), nome: this.form.nome.trim(), tipo: this.form.tipo || 'GERAL', tipoDespesa: this.form.tipoConta === 'DESPESA' ? this.form.tipoDespesa : null };
    this.salvando = true;
    const operacao = this.modo === 'EDITAR' && this.editandoId ? this.service.atualizar(this.editandoId, request) : this.service.criar(request);
    operacao.subscribe({
      next: () => { this.salvando = false; this.fecharPainel(); this.carregar(); },
      error: e => { this.salvando = false; this.erro = e?.error?.message || 'Não foi possível salvar o plano de contas.'; },
    });
  }

  definirSituacao(ativo: boolean): void { this.form.ativo = ativo; }

  abrirFiltros(): void { this.abrirPainel('FILTRO'); }
  limparFiltros(): void { this.filtros = this.filtrosVazios(); this.aplicarBusca(); this.fecharPainel(); }
  filtrar(): void { this.aplicarBusca(); this.fecharPainel(); }
  alternarColuna(chave: ColunaPlano): void { this.colunas[chave] = !this.colunas[chave]; }
  quantidadeColunas(): number { return Object.values(this.colunas).filter(Boolean).length + (this.permissaoExcluir ? 1 : 0); }

  excluir(conta: PlanoConta): void {
    if (!this.permissaoExcluir) return;
    this.confirmations.confirm({ title: 'Excluir plano de contas', message: `Deseja excluir o plano ${conta.codigo} — ${conta.nome}?`, confirmText: 'Excluir', cancelText: 'Cancelar', type: 'danger', icon: 'warning' })
      .subscribe(confirmado => { if (confirmado) this.service.excluir(conta.id).subscribe({ next: () => this.carregar(), error: e => this.erro = e?.error?.message || 'Não foi possível excluir este plano de contas.' }); });
  }

  importarCsv(event: Event): void {
    const arquivo = (event.target as HTMLInputElement).files?.[0];
    if (!arquivo) return;
    this.importando = true; this.erro = '';
    arquivo.text().then(conteudo => {
      const linhas = conteudo.replace(/^\uFEFF/, '').split(/\r?\n/).filter(l => l.trim());
      if (linhas.length < 2) throw new Error('O CSV deve conter cabeçalho e ao menos uma linha.');
      const separador = linhas[0].includes(';') ? ';' : ',';
      const cabecalho = linhas[0].split(separador).map(x => x.trim().replace(/^"|"$/g, '').toLocaleLowerCase('pt-BR'));
      const idx = (nomes: string[]) => cabecalho.findIndex(x => nomes.includes(x));
      const iCodigo = idx(['codigo', 'código']); const iNome = idx(['descricao', 'descrição', 'nome']); const iNatureza = idx(['natureza', 'tipoconta', 'tipo conta']);
      if ([iCodigo, iNome, iNatureza].some(i => i < 0)) throw new Error('O CSV precisa ter colunas Código, Descrição e Natureza.');
      const itens = linhas.slice(1).map(l => {
        const valores = l.split(separador).map(x => x.trim().replace(/^"|"$/g, ''));
        const nat = valores[iNatureza].normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, '_').toUpperCase() as NaturezaPlanoConta;
        if (!this.naturezas.some(x => x.valor === nat)) throw new Error(`Natureza inválida na linha: ${valores[iCodigo] || '?'}`);
        return { ...this.formVazio(), codigo: valores[iCodigo], nome: valores[iNome], tipoConta: nat, tipoDespesa: nat === 'DESPESA' ? 'SEM_CLASSIFICACAO' as const : null, aceitaLancamento: true };
      });
      return from(itens).pipe(concatMap(item => this.service.criar(item)), toArray()).subscribe({
        next: () => { this.importando = false; this.carregar(); },
        error: e => { this.importando = false; this.erro = e?.error?.message || 'A importação CSV foi interrompida por uma linha inválida.'; },
      });
    }).catch(e => { this.importando = false; this.erro = e?.message || 'Não foi possível ler o arquivo CSV.'; });
    (event.target as HTMLInputElement).value = '';
  }

  exportarCsv(): void {
    const cabecalho = ['Código', 'Descrição', 'Hierarquia', 'Natureza', 'Tipo', 'Tipo de despesa', 'Situação'];
    const linhas = this.filtradas.map(c => [c.codigo, c.nome, c.hierarquia, c.tipoConta ? this.rotulosNatureza[c.tipoConta] : '', c.tipo, c.tipoDespesa || '', c.ativo === false ? 'Desativado' : 'Ativo']);
    const csv = [cabecalho, ...linhas].map(l => l.map(v => `"${String(v ?? '').replaceAll('"', '""')}"`).join(';')).join('\r\n');
    const url = URL.createObjectURL(new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a'); link.href = url; link.download = 'plano-de-contas.csv'; link.click(); URL.revokeObjectURL(url);
  }

  imprimirRelatorio(): void { window.print(); }

  abrirSugestoes(): void {
    if (!this.permissaoCriar) return;
    this.erro = ''; this.buscaSugestoes = '';
    this.codigosSugestaoSelecionados.clear();
    this.sugestoesPendentes.forEach(item => this.codigosSugestaoSelecionados.add(item.codigo));
    this.abrirPainel('SUGESTOES');
  }

  get sugestoesPendentes(): SugestaoPlano[] {
    const codigos = new Set(this.contas.map(conta => conta.codigo));
    return this.sugestoesBase.filter(sugestao => !codigos.has(sugestao.codigo));
  }

  get sugestoesVisiveis(): SugestaoPlano[] {
    const termo = this.buscaSugestoes.trim().toLocaleLowerCase('pt-BR');
    return this.sugestoesPendentes.filter(item => !termo || `${item.codigo} ${item.nome}`.toLocaleLowerCase('pt-BR').includes(termo));
  }

  get quantidadeSugestaoSelecionada(): number { return this.sugestoesPendentes.filter(item => this.codigosSugestaoSelecionados.has(item.codigo)).length; }

  get todasSugestoesSelecionadas(): boolean {
    return this.sugestoesPendentes.length > 0 && this.quantidadeSugestaoSelecionada === this.sugestoesPendentes.length;
  }

  alternarSugestao(codigo: string): void {
    if (this.codigosSugestaoSelecionados.has(codigo)) this.codigosSugestaoSelecionados.delete(codigo);
    else this.codigosSugestaoSelecionados.add(codigo);
  }

  alternarTodasSugestoes(): void {
    if (this.todasSugestoesSelecionadas) this.sugestoesPendentes.forEach(item => this.codigosSugestaoSelecionados.delete(item.codigo));
    else this.sugestoesPendentes.forEach(item => this.codigosSugestaoSelecionados.add(item.codigo));
  }

  aplicarSugestoes(): void {
    const pendentes = this.sugestoesPendentes.filter(item => this.codigosSugestaoSelecionados.has(item.codigo));
    if (!pendentes.length) { this.fecharPainel(); return; }
    this.salvando = true;
    from(pendentes).pipe(concatMap(sugestao => this.service.criar({ ...sugestao, contaPaiId: null })), toArray()).subscribe({
      next: () => { this.salvando = false; this.fecharPainel(); this.carregar(); },
      error: e => { this.salvando = false; this.erro = e?.error?.message || 'Não foi possível incluir as sugestões.'; },
    });
  }

  cancelar(): void { this.fecharPainel(); }
  fecharPainel(): void { this.painelRef?.dispose(); this.painelRef = undefined; this.painel = null; }

  private abrirPainel(tipo: 'CADASTRO' | 'FILTRO' | 'SUGESTOES'): void {
    this.fecharPainel(); this.painel = tipo;
    if (!this.painelTemplate) return;
    this.painelRef = this.overlay.create({ hasBackdrop: true, panelClass: 'nt-plano-contas-pane', width: 'min(1400px, 92vw)', height: '100dvh', scrollStrategy: this.overlay.scrollStrategies.block(), positionStrategy: this.overlay.position().global().right('0').top('0') });
    this.painelRef.backdropClick().subscribe(() => this.fecharPainel());
    this.painelRef.keydownEvents().subscribe(event => { if (event.key === 'Escape') this.fecharPainel(); });
    this.painelRef.attach(new TemplatePortal(this.painelTemplate, this.view));
  }
}
