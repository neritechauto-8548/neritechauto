import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Subject, takeUntil } from 'rxjs';
import { MessageService } from 'primeng/api';
import { ConfirmationService } from '@shared/services/confirmation.service';
import { LocalStorageService } from '@shared/services/storage.service';
import { empresaIdAtual } from '@shared/utils/empresa-context';
import { NeriTechIcon } from '@shared/components';
import { EmpresaService } from '../../../configuracoes/empresa/services/empresa.service';
import { TemplateEmailCrm, TemplateEmailCrmService, PublicoCrmTemplate } from '../templates-email/template-email-crm.service';
import { CampanhaCrm, CampanhaCrmRequest, CampanhaCrmService } from './campanha-crm.service';

@Component({
  selector: 'app-campanhas-crm',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, NeriTechIcon],
  templateUrl: './campanhas.html',
  styleUrl: './campanhas.scss',
})
export class CampanhasCrm implements OnInit, OnDestroy {
  private readonly campanhasApi = inject(CampanhaCrmService);
  private readonly templatesApi = inject(TemplateEmailCrmService);
  private readonly empresaApi = inject(EmpresaService);
  private readonly storage = inject(LocalStorageService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly messages = inject(MessageService);
  private readonly confirmations = inject(ConfirmationService);
  private readonly destroy$ = new Subject<void>();

  publico: PublicoCrmTemplate = 'ANIVERSARIANTES';
  readonly pageSize = 20;
  readonly colunas = [
    { id: 'numero', nome: 'Nº', visivel: true },
    { id: 'assunto', nome: 'Assunto', visivel: true },
    { id: 'publico', nome: 'Público', visivel: true },
    { id: 'canal', nome: 'Canal de envio', visivel: true },
    { id: 'status', nome: 'Status', visivel: true },
    { id: 'destinatarios', nome: 'Destinatários', visivel: true },
    { id: 'criadaEm', nome: 'Criada em', visivel: true },
    { id: 'criadaPor', nome: 'Criada por', visivel: true },
  ];

  modo: 'lista' | 'formulario' = 'lista';
  campanhas: CampanhaCrm[] = [];
  templates: TemplateEmailCrm[] = [];
  campanha?: CampanhaCrm;
  templateEmailId: number | null = null;
  empresaNome = 'Carregando empresa…';
  quantidadeDestinatarios = 0;
  publicoAberto = false;
  colunasAbertas = false;
  publicoFiltro: PublicoCrmTemplate | '' = '';
  templateFiltro: number | null = null;
  page = 0;
  total = 0;
  carregando = false;
  carregandoDetalhe = false;
  detalheInvalido = false;
  carregandoTemplates = false;
  salvando = false;
  publicando = false;
  erro = '';
  erroFormulario = '';
  templatesErro = '';

  ngOnInit(): void {
    this.carregarEmpresa();
    this.carregarTemplates();
    this.route.queryParamMap.pipe(takeUntil(this.destroy$)).subscribe(params => {
      const id = Number(params.get('id'));
      if (params.get('novo') === '1') this.prepararNova(this.publicoValido(params.get('publico')));
      else if (Number.isSafeInteger(id) && id > 0) this.carregarDetalhe(id);
      else { this.modo = 'lista'; this.carregarLista(); }
    });
  }

  ngOnDestroy(): void { this.destroy$.next(); this.destroy$.complete(); }

  get totalPages(): number { return Math.max(1, Math.ceil(this.total / this.pageSize)); }
  get publicoLabel(): string { return this.nomePublico(this.publico); }
  get quantidadeColunasVisiveis(): number { return this.colunas.filter(coluna => coluna.visivel).length; }
  get templatesDoPublico(): TemplateEmailCrm[] { return this.templates.filter(t => t.publico === this.publico && t.ativo); }
  get templateSelecionado(): TemplateEmailCrm | undefined {
    return this.templates.find(template => template.id === this.templateEmailId);
  }

  colunaVisivel(id: string): boolean { return !!this.colunas.find(coluna => coluna.id === id)?.visivel; }
  alternarColuna(id: string): void {
    const coluna = this.colunas.find(item => item.id === id);
    if (coluna && (this.colunas.filter(item => item.visivel).length > 1 || !coluna.visivel)) coluna.visivel = !coluna.visivel;
  }

  aplicarFiltros(): void { this.page = 0; this.carregarLista(); }
  limparFiltros(): void { this.publicoFiltro = ''; this.templateFiltro = null; this.aplicarFiltros(); }
  irParaPagina(page: number): void {
    if (page < 0 || page >= this.totalPages || page === this.page) return;
    this.page = page;
    this.carregarLista();
  }

  carregarLista(): void {
    if (this.modo !== 'lista') return;
    this.carregando = true;
    this.erro = '';
    this.campanhasApi.listar(this.page, this.pageSize, this.publicoFiltro || undefined, this.templateFiltro || undefined).subscribe({
      next: pagina => { this.campanhas = pagina.content || []; this.total = pagina.totalElements || 0; this.carregando = false; },
      error: err => { this.campanhas = []; this.total = 0; this.carregando = false; this.erro = this.mensagemErro(err, 'Não foi possível carregar as campanhas.'); },
    });
  }

  criarNova(): void {
    void this.router.navigate([], { relativeTo: this.route, queryParams: { id: null, novo: 1 }, queryParamsHandling: 'merge' });
  }

  voltarLista(): void {
    this.erroFormulario = '';
    void this.router.navigate([], { relativeTo: this.route, queryParams: { id: null, novo: null }, queryParamsHandling: 'merge' });
  }

  private prepararNova(publico?: PublicoCrmTemplate): void {
    this.modo = 'formulario';
    this.detalheInvalido = false;
    this.campanha = undefined;
    this.templateEmailId = null;
    this.erroFormulario = '';
    this.publicoAberto = false;
    this.publico = publico || 'ANIVERSARIANTES';
    this.consultarDestinatarios();
  }

  abrirEditar(campanha: CampanhaCrm): void {
    void this.router.navigate([], { relativeTo: this.route, queryParams: { id: campanha.id, novo: null }, queryParamsHandling: 'merge' });
  }

  private carregarDetalhe(id: number): void {
    this.modo = 'formulario';
    this.carregandoDetalhe = true;
    this.detalheInvalido = false;
    this.campanha = undefined;
    this.erroFormulario = '';
    this.campanhasApi.buscar(id).subscribe({
      next: campanha => {
        this.campanha = campanha;
        this.publico = campanha.publico;
        this.templateEmailId = campanha.templateEmailId;
        this.carregandoDetalhe = false;
        this.consultarDestinatarios();
      },
      error: err => { this.carregandoDetalhe = false; this.detalheInvalido = true; this.erroFormulario = this.mensagemErro(err, 'Não foi possível carregar a campanha.'); },
    });
  }

  trocarPublico(): void { this.publicoAberto = !this.publicoAberto; }
  selecionarPublico(publico: PublicoCrmTemplate): void { this.publico = publico; this.templateEmailId = null; this.publicoAberto = false; this.consultarDestinatarios(); }

  private consultarDestinatarios(): void {
    this.campanhasApi.contarDestinatarios(this.publico).subscribe({
      next: total => this.quantidadeDestinatarios = total,
      error: err => { this.quantidadeDestinatarios = 0; this.erroFormulario = this.mensagemErro(err, 'Não foi possível calcular os destinatários.'); },
    });
  }

  aoSelecionarTemplate(): void { this.erroFormulario = ''; }

  salvar(): void {
    if (this.salvando) return;
    if (!this.templateEmailId || !this.templateSelecionado) {
      this.erroFormulario = this.templatesErro || 'Selecione um template de e-mail ativo para o público escolhido.';
      return;
    }
    const request: CampanhaCrmRequest = { publico: this.publico, templateEmailId: this.templateEmailId };
    this.salvando = true;
    const chamada = this.campanha
      ? this.campanhasApi.atualizar(this.campanha.id, request)
      : this.campanhasApi.criar(request);
    chamada.subscribe({
      next: campanha => {
        this.salvando = false;
        this.messages.add({ severity: 'success', summary: 'Campanha salva', detail: 'O rascunho foi gravado.' });
        if (this.campanha) { this.campanha = campanha; this.consultarDestinatarios(); }
        else void this.router.navigate([], { relativeTo: this.route, queryParams: { id: campanha.id, novo: null }, queryParamsHandling: 'merge' });
      },
      error: err => { this.salvando = false; this.erroFormulario = this.mensagemErro(err, 'Não foi possível salvar a campanha.'); },
    });
  }

  publicar(): void {
    if (!this.campanha || this.publicando || this.quantidadeDestinatarios < 1) return;
    this.confirmations.confirm({
      title: 'Publicar campanha',
      message: `A campanha enviará o e-mail “${this.campanha.assunto}” para ${this.quantidadeDestinatarios} destinatários do segmento ${this.publicoLabel} com e-mail cadastrado. O envio será real e não poderá ser desfeito. Deseja continuar?`,
      confirmText: 'Publicar e enviar', cancelText: 'Cancelar', type: 'danger', icon: 'send',
    }).subscribe(confirmado => {
      if (!confirmado) return;
      this.publicando = true;
      this.campanhasApi.publicar(this.campanha!.id).subscribe({
        next: campanha => {
          this.publicando = false;
          this.messages.add({ severity: 'success', summary: 'Campanha processada', detail: `${campanha.destinatarios} destinatários foram considerados para envio. Consulte E-mails para verificar cada resultado.` });
          void this.router.navigate([], { relativeTo: this.route, queryParams: { id: campanha.id, novo: null }, queryParamsHandling: 'merge' });
        },
        error: err => { this.publicando = false; this.erroFormulario = this.mensagemErro(err, 'Não foi possível publicar a campanha.'); },
      });
    });
  }

  excluir(campanha: CampanhaCrm): void {
    if (campanha.status !== 'RASCUNHO') return;
    this.confirmations.confirm({
      title: 'Excluir campanha', message: `Excluir o rascunho “${campanha.assunto}”? Esta ação removerá a campanha sem envios vinculados.`,
      confirmText: 'Excluir', cancelText: 'Cancelar', type: 'danger', icon: 'delete',
    }).subscribe(confirmado => {
      if (!confirmado) return;
      this.campanhasApi.excluir(campanha.id).subscribe({
        next: () => { this.messages.add({ severity: 'success', summary: 'Campanha excluída', detail: 'O rascunho foi removido.' }); this.carregarLista(); },
        error: err => this.messages.add({ severity: 'error', summary: 'Falha ao excluir campanha', detail: this.mensagemErro(err, 'Não foi possível excluir a campanha.') }),
      });
    });
  }

  statusLabel(status: CampanhaCrm['status']): string {
    return ({ RASCUNHO: 'Rascunho', AGENDADA: 'Agendada', EM_ANDAMENTO: 'Em andamento', PAUSADA: 'Pausada', CONCLUIDA: 'Concluída', CANCELADA: 'Cancelada' })[status];
  }

  nomePublico(publico: PublicoCrmTemplate): string {
    return ({ ANIVERSARIANTES: 'Aniversariantes', VENDAS_SEM_MOVIMENTO: 'Vendas sem movimento',
      OS_SEM_MOVIMENTO: 'O.S. sem movimento', PROXIMAS_REVISOES: 'Próximas revisões',
      SERVICOS_FUTUROS: 'Serviços futuros', PESQUISA_SATISFACAO: 'Pesquisa de satisfação' } as Record<PublicoCrmTemplate, string>)[publico];
  }

  private publicoValido(value: string | null): PublicoCrmTemplate | undefined {
    const publicos: PublicoCrmTemplate[] = ['ANIVERSARIANTES', 'VENDAS_SEM_MOVIMENTO', 'OS_SEM_MOVIMENTO', 'PROXIMAS_REVISOES', 'SERVICOS_FUTUROS'];
    return publicos.includes(value as PublicoCrmTemplate) ? value as PublicoCrmTemplate : undefined;
  }

  dataLabel(data?: string): string { return data ? new Date(data).toLocaleDateString('pt-BR') : '—'; }

  private carregarEmpresa(): void {
    const id = empresaIdAtual(this.storage);
    if (!id) { this.empresaNome = 'Empresa não identificada'; return; }
    this.empresaApi.getEmpresa(id).subscribe({
      next: empresa => this.empresaNome = empresa.nomeFantasia || empresa.razaoSocial || `Empresa ${empresa.id}`,
      error: () => this.empresaNome = `Empresa ${id}`,
    });
  }

  private carregarTemplates(): void {
    this.carregandoTemplates = true;
    this.templatesApi.listar(0, 100).subscribe({
      next: pagina => { this.templates = pagina.content || []; this.templatesErro = ''; this.carregandoTemplates = false; },
      error: err => { this.templates = []; this.templatesErro = this.mensagemErro(err, 'Não foi possível consultar os templates de e-mail.'); this.carregandoTemplates = false; },
    });
  }

  private mensagemErro(err: any, fallback: string): string {
    return err?.error?.message || err?.error?.detail || (err?.status === 403 ? 'Seu perfil não tem permissão para esta operação.' : fallback);
  }
}
