import { CommonModule } from '@angular/common';
import { Component, DestroyRef, inject, OnDestroy, OnInit, TemplateRef, ViewContainerRef } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Overlay, OverlayRef } from '@angular/cdk/overlay';
import { ComponentPortal } from '@angular/cdk/portal';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { MatMenuModule } from '@angular/material/menu';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MessageService } from 'primeng/api';
import { NgxPermissionsService } from 'ngx-permissions';
import { Subscription, concatMap, filter, finalize, from } from 'rxjs';
import { addDays, addMonths, addYears, endOfMonth, endOfYear, format, startOfMonth, startOfWeek, startOfYear } from 'date-fns';
import { ConfirmationService } from '@shared/services/confirmation.service';
import { NeriTechIcon } from '@shared/components/neritech-icon/neritech-icon';
import { CadastroOS } from '../cadastro-os/cadastro-os';
import { OrdemServicoService } from '../ordem-servico.service';
import { DataOrdem, FiltroConsultaOS, IndicadorOS, LinhaConsultaOS, OpcoesConsultaOS, OrdemServicoRequest, SituacaoOrdem, TipoOS } from '../models/os.models';

type Painel = 'lista' | 'acompanhamento' | 'indicadores' | 'importacao';
type Visualizacao = 'Dia' | 'Semana' | 'Mês' | 'Ano';

@Component({
  selector: 'ordem-servico',
  templateUrl: './ordem-servico.html',
  styleUrl: './ordem-servico.scss',
  imports: [CommonModule, FormsModule, RouterModule, MatMenuModule, MatDialogModule, MatIconModule, NeriTechIcon],
})
export class OrdemServico implements OnInit, OnDestroy {
  private readonly os = inject(OrdemServicoService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly overlay = inject(Overlay);
  private readonly dialogs = inject(MatDialog);
  private readonly contexto = inject(ViewContainerRef);
  private readonly destroyRef = inject(DestroyRef);
  private readonly permissoes = inject(NgxPermissionsService);
  private readonly mensagens = inject(MessageService);
  private readonly confirmacao = inject(ConfirmationService);
  private drawer?: OverlayRef;
  private consulta?: Subscription;

  readonly painel: Painel = this.route.snapshot.data['painel'] ?? 'lista';
  readonly situacoes: Record<SituacaoOrdem, string> = {
    ABERTA: 'Aberta', AUTORIZADA: 'Autorizada', FECHADA: 'Fechada', CANCELADA: 'Cancelada',
  };
  readonly tipos: Record<TipoOS, string> = {
    MANUTENCAO: 'Manutenção', REPARO: 'Reparo', REVISAO: 'Revisão', DIAGNOSTICO: 'Diagnóstico',
    ORCAMENTO: 'Orçamento', GARANTIA: 'Garantia', RECALL: 'Recall', CORTESIA: 'Cortesia', PERDA_TOTAL: 'Perda total',
  };
  readonly datas: Record<DataOrdem, string> = {
    ENTRADA: 'Entrada', AUTORIZACAO: 'Autorização', PREVISAO_ENTREGA: 'Saída prevista',
    FECHAMENTO: 'Fechamento', ENTREGA: 'Entrega',
  };
  readonly colunas = [
    { chave: 'numeroOS', titulo: 'Nº OS' }, { chave: 'veiculo', titulo: 'Veículo' },
    { chave: 'cliente', titulo: 'Cliente' }, { chave: 'valorTotal', titulo: 'Preço' },
    { chave: 'situacao', titulo: 'Situação' }, { chave: 'tipo', titulo: 'Tipo' },
    { chave: 'status', titulo: 'Status' }, { chave: 'etiqueta', titulo: 'Etiqueta' },
  ];
  readonly colunasOcultas = new Set<string>();
  readonly selecionadas = new Set<number>();
  readonly modos: Visualizacao[] = ['Dia', 'Semana', 'Mês', 'Ano'];
  readonly semana = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
  readonly situacoesChaves = Object.keys(this.situacoes) as SituacaoOrdem[];

  nomeSituacao(situacao: SituacaoOrdem): string { return this.situacoes[situacao]; }
  selecaoHabilitada = true;
  filtrosAbertos = false;
  filtro: FiltroConsultaOS = {};
  private aplicado: FiltroConsultaOS = {};
  opcoes: OpcoesConsultaOS = { status: [], etiquetas: [] };
  ordens: LinhaConsultaOS[] = [];
  indicadores: IndicadorOS[] = [];
  carregando = false;
  falhou = false;
  processando = false;
  pagina = 0;
  total = 0;
  chaveOrdenacao = 'numeroOS';
  direcao: 'asc' | 'desc' = 'desc';
  modo: Visualizacao = 'Mês';
  dataCalendario = new Date();
  dias: { data: Date; chave: string; eventos: LinhaConsultaOS[] }[] = [];
  arquivoImportacao?: File;
  importadas: { id: number; numeroOS: string }[] = [];

  get tamanho(): number { return this.painel === 'lista' ? 15 : 100; }
  get primeiraLinha(): number { return this.pagina * this.tamanho + 1; }
  get ultimaLinha(): number { return Math.min((this.pagina + 1) * this.tamanho, this.total); }
  get todasSelecionadas(): boolean {
    return this.ordens.length > 0 && this.ordens.every(row => this.selecionadas.has(row.id));
  }

  get rotuloPeriodo(): string {
    if (this.modo === 'Ano') return format(this.dataCalendario, 'yyyy');
    if (this.modo === 'Mês') return this.dataCalendario.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
    const [inicio, fim] = this.periodoCalendario();
    const rotulo = (data: Date) => data.toLocaleDateString('pt-BR');
    return this.modo === 'Dia' ? rotulo(inicio) : rotulo(inicio) + ' a ' + rotulo(fim);
  }

  get resumo() {
    const grupos = this.situacoesChaves.map(situacao => ({ situacao, quantidade: 0, valor: 0 }));
    let produtos = 0;
    let servicos = 0;
    for (const linha of this.indicadores) {
      const grupo = grupos.find(g => g.situacao === linha.situacao);
      if (grupo) {
        grupo.quantidade += linha.quantidade;
        grupo.valor += Math.round(linha.valorTotal * 100);
      }
      produtos += Math.round(linha.valorProdutos * 100);
      servicos += Math.round(linha.valorServicos * 100);
    }
    return {
      grupos: grupos.map(g => ({ ...g, valor: g.valor / 100 })),
      quantidade: grupos.reduce((soma, g) => soma + g.quantidade, 0),
      valor: grupos.reduce((soma, g) => soma + g.valor, 0) / 100,
      produtos: produtos / 100,
      servicos: servicos / 100,
    };
  }

  ngOnInit(): void {
    if (this.painel === 'importacao') return;
    if (this.painel !== 'lista') {
      this.filtro.dataReferencia = 'AUTORIZACAO';
      const hoje = new Date();
      this.filtro.de = format(startOfMonth(hoje), 'yyyy-MM-dd');
      this.filtro.ate = format(endOfMonth(hoje), 'yyyy-MM-dd');
    }
    const status = this.route.snapshot.queryParamMap.get('status');
    this.os.opcoesConsulta().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: opcoes => {
        this.opcoes = opcoes;
        const atual = status && opcoes.status.find(s => s.nome.toLowerCase() === status.toLowerCase());
        if (atual) {
          this.filtro.statusId = atual.id;
          this.filtrosAbertos = true;
          this.buscar();
        }
      },
      error: erro => this.erro('Falha ao carregar opções de filtro', erro),
    });
    this.buscar();
  }

  ngOnDestroy(): void { this.drawer?.dispose(); }

  pode(permissao: string): boolean {
    return !!this.permissoes.getPermission(permissao);
  }

  get podeImportar(): boolean {
    return this.pode('OS_INCLUIR') && this.pode('perm_orcamento_importar_orcamento');
  }

  async importar(): Promise<void> {
    const arquivo = this.arquivoImportacao;
    if (!this.podeImportar || !arquivo || this.processando) return;
    this.processando = true;
    this.importadas = [];
    try {
      if (!arquivo.name.toLowerCase().endsWith('.json') || arquivo.size > 512 * 1024) {
        throw new Error('Selecione um arquivo JSON de até 512 KB.');
      }
      const ordens: unknown = JSON.parse((await arquivo.text()).replace(/^\uFEFF/, ''));
      if (!Array.isArray(ordens) || !ordens.length || ordens.length > 50 ||
          ordens.some(ordem => !ordem || typeof ordem !== 'object' || Array.isArray(ordem)
            || typeof ordem.numeroOS !== 'string' || !ordem.numeroOS.trim() || ordem.numeroOS.trim().length > 20
            || !Object.hasOwn(this.tipos, ordem.tipoOS) || typeof ordem.valorTotal !== 'number' || ordem.valorTotal < 0)) {
        throw new Error('O arquivo deve conter de 1 a 50 ordens com número, tipo válido e valor total não negativo.');
      }
      this.os.importarOrdens(ordens as OrdemServicoRequest[])
        .pipe(takeUntilDestroyed(this.destroyRef), finalize(() => this.processando = false))
        .subscribe({
          next: resultado => {
            this.importadas = resultado.ordens;
            this.sucesso(resultado.ordens.length + ' ordem(ns) importada(s)');
          },
          error: erro => this.erro('Falha na importação de ordens', erro),
        });
    } catch (erro) {
      this.processando = false;
      this.erro('Arquivo de importação inválido', erro);
    }
  }

  buscar(): void {
    if (this.filtro.de && this.filtro.ate && this.filtro.de > this.filtro.ate) {
      this.erro('Confira o período', { message: 'A data final deve ser igual ou posterior à inicial.' });
      return;
    }
    this.aplicado = { ...this.filtro, busca: this.filtro.busca?.trim() };
    this.pagina = 0;
    this.carregar();
  }

  limpar(): void {
    this.filtro = {};
    this.buscar();
  }

  ordenar(chave: string): void {
    this.direcao = chave === this.chaveOrdenacao && this.direcao === 'asc' ? 'desc' : 'asc';
    this.chaveOrdenacao = chave;
    this.pagina = 0;
    this.carregar();
  }

  paginar(direcao: number): void {
    this.pagina += direcao;
    this.carregar();
  }

  mudarCalendario(direcao: number): void {
    if (direcao === 0) this.dataCalendario = new Date();
    else if (this.modo === 'Ano') this.dataCalendario = addYears(this.dataCalendario, direcao);
    else if (this.modo === 'Mês') this.dataCalendario = addMonths(this.dataCalendario, direcao);
    else this.dataCalendario = addDays(this.dataCalendario, direcao * (this.modo === 'Semana' ? 7 : 1));
    this.buscar();
  }

  private periodoCalendario(): [Date, Date] {
    const data = this.dataCalendario;
    if (this.modo === 'Ano') return [startOfYear(data), endOfYear(data)];
    if (this.modo === 'Mês') return [startOfMonth(data), endOfMonth(data)];
    if (this.modo === 'Semana') {
      const inicio = startOfWeek(data);
      return [inicio, addDays(inicio, 6)];
    }
    return [data, data];
  }

  private preencherCalendario(): void {
    const [inicio, fim] = this.periodoCalendario();
    const porDia = new Map<string, LinhaConsultaOS[]>();
    for (const ordem of this.ordens) {
      const dia = ordem.dataReferencia?.slice(0, 10);
      if (!dia) continue;
      const eventos = porDia.get(dia) ?? [];
      eventos.push(ordem);
      porDia.set(dia, eventos);
    }
    this.dias = [];
    if (this.modo === 'Ano') return;
    const inicioGrade = this.modo === 'Mês' ? startOfWeek(inicio) : inicio;
    const fimGrade = this.modo === 'Mês' ? addDays(startOfWeek(fim), 6) : fim;
    for (let data = inicioGrade; data <= fimGrade; data = addDays(data, 1)) {
      const chave = format(data, 'yyyy-MM-dd');
      this.dias.push({ data, chave, eventos: porDia.get(chave) ?? [] });
    }
  }

  private carregar(): void {
    this.consulta?.unsubscribe();
    this.carregando = true;
    this.falhou = false;
    this.selecionadas.clear();
    const filtro = { ...this.aplicado };
    if (this.painel === 'acompanhamento') {
      const [inicio, fim] = this.periodoCalendario();
      filtro.de = format(inicio, 'yyyy-MM-dd');
      filtro.ate = format(fim, 'yyyy-MM-dd');
    }
    const falha = (erro: unknown) => {
      this.falhou = true;
      this.carregando = false;
      this.erro('Falha ao consultar ordens de serviço', erro);
    };
    if (this.painel === 'indicadores') {
      this.consulta = this.os.indicadores(filtro).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: dados => { this.indicadores = dados; this.carregando = false; },
        error: falha,
      });
      return;
    }
    const ordenacao = this.painel === 'lista' ? this.chaveOrdenacao + ',' + this.direcao : 'data,asc';
    this.consulta = this.os.consultar(filtro, this.pagina, this.tamanho, ordenacao).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: resposta => {
        this.ordens = resposta.content;
        this.total = resposta.totalElements;
        if (this.pagina > 0 && this.primeiraLinha > this.total) {
          this.pagina = Math.max(0, resposta.totalPages - 1);
          this.carregar();
          return;
        }
        if (this.painel === 'acompanhamento') this.preencherCalendario();
        this.carregando = false;
      },
      error: falha,
    });
  }

  alternarColuna(chave: string): void {
    if (this.colunasOcultas.has(chave)) this.colunasOcultas.delete(chave);
    else this.colunasOcultas.add(chave);
  }

  alternarSelecao(id: number): void {
    if (this.selecionadas.has(id)) this.selecionadas.delete(id);
    else this.selecionadas.add(id);
  }

  selecionarPagina(): void {
    if (this.todasSelecionadas) this.selecionadas.clear();
    else this.ordens.forEach(row => this.selecionadas.add(row.id));
  }

  alternarModoSelecao(): void {
    this.selecaoHabilitada = !this.selecaoHabilitada;
    if (!this.selecaoHabilitada) this.selecionadas.clear();
  }

  async telaCheia(elemento: HTMLElement): Promise<void> {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await elemento.requestFullscreen();
    } catch {
      this.erro('Não foi possível ampliar a tabela');
    }
  }

  visualizar(ordem: LinhaConsultaOS): void {
    void this.router.navigate(['/os/visualizar-os', ordem.id]);
  }

  previsualizar(template: TemplateRef<unknown>, ordem: LinhaConsultaOS): void {
    this.dialogs.open(template, { data: ordem, width: '620px', maxWidth: 'calc(100vw - 24px)', autoFocus: 'dialog' });
  }

  editar(ordem: LinhaConsultaOS): void {
    void this.router.navigate(['/os/cadastro', ordem.id]);
  }

  excluir(ordem: LinhaConsultaOS): void {
    if (this.processando) return;
    this.confirmacao.confirm({
      title: 'Excluir ordem de serviço',
      message: 'A OS ' + ordem.numeroOS + ' e seus itens de rascunho serão removidos.',
      type: 'danger', confirmText: 'Excluir OS',
    }).pipe(filter(Boolean), takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.processando = true;
      this.os.delete(ordem.id).pipe(finalize(() => this.processando = false), takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: () => { this.sucesso('Ordem de serviço excluída'); this.carregar(); },
          error: erro => this.erro('Falha ao excluir ordem de serviço', erro),
        });
    });
  }

  trocarEtiqueta(ordem: LinhaConsultaOS, controle: HTMLSelectElement): void {
    const id = controle.value ? Number(controle.value) : null;
    this.processando = true;
    this.os.atualizarEtiqueta(ordem, id).pipe(finalize(() => this.processando = false), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => { this.sucesso('Etiqueta atualizada'); this.carregar(); },
        error: erro => {
          controle.value = ordem.etiquetaId ? String(ordem.etiquetaId) : '';
          this.erro('Falha ao atualizar etiqueta', erro);
        },
      });
  }

  enviarSelecionadas(): void {
    if (this.processando || !this.selecionadas.size) return;
    const ordens = this.ordens.filter(row => this.selecionadas.has(row.id));
    this.confirmacao.confirm({
      title: 'Enviar ordens por e-mail',
      message: 'Enviar para o e-mail cadastrado de cada cliente? Ordens selecionadas: ' + ordens.length + '.',
      confirmText: 'Enviar',
    }).pipe(filter(Boolean), takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.processando = true;
      let enviados = 0;
      from(ordens).pipe(
        concatMap(ordem => this.os.enviarPorEmail(ordem.id)),
        finalize(() => this.processando = false),
        takeUntilDestroyed(this.destroyRef),
      ).subscribe({
        next: () => enviados++,
        complete: () => this.sucesso(enviados + ' ordem(ns) enviada(s)'),
        error: erro => {
          this.erro('Envio interrompido após ' + enviados + ' ordem(ns)', erro);
          ordens.slice(0, enviados).forEach(ordem => this.selecionadas.delete(ordem.id));
        },
      });
    });
  }

  abrirCadastro(): void {
    if (this.drawer?.hasAttached()) return;
    const foco = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const drawer = this.overlay.create({
      hasBackdrop: true, backdropClass: 'nt-os-abertura-fundo', panelClass: 'nt-os-abertura-painel',
      width: '900px', maxWidth: '100vw', height: '100dvh',
      positionStrategy: this.overlay.position().global().right('0').top('0'),
      scrollStrategy: this.overlay.scrollStrategies.block(),
      disposeOnNavigation: true,
    });
    this.drawer = drawer;
    const cadastro = drawer.attach(new ComponentPortal(CadastroOS, this.contexto));
    cadastro.setInput('emPainel', true);
    const fechar = () => { drawer.dispose(); this.drawer = undefined; foco?.focus(); };
    cadastro.instance.fecharPainel.subscribe(fechar);
    drawer.backdropClick().subscribe(fechar);
    drawer.keydownEvents().pipe(filter(e => e.key === 'Escape')).subscribe(evento => {
      evento.preventDefault();
      fechar();
    });
  }

  private sucesso(summary: string): void { this.mensagens.add({ severity: 'success', summary }); }

  private erro(summary: string, erro?: unknown): void {
    const resposta = erro as { error?: { message?: string }; message?: string } | undefined;
    this.mensagens.add({ severity: 'error', summary, detail: resposta?.error?.message || resposta?.message });
  }
}
