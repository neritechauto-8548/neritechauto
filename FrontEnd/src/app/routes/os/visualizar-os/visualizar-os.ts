import { CommonModule } from '@angular/common';
import { Component, DestroyRef, inject, OnInit, OnDestroy, TemplateRef, ViewChild, ViewContainerRef } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';

// PrimeNG
import { ButtonModule } from 'primeng/button';
import { SplitButtonModule } from 'primeng/splitbutton';
import { PanelModule } from 'primeng/panel';
import { TagModule } from 'primeng/tag';
import { CheckboxModule } from 'primeng/checkbox';
import { RadioButtonModule } from 'primeng/radiobutton';
import { SelectModule } from 'primeng/select';
import { DatePickerModule } from 'primeng/datepicker';
import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';
import { TableModule } from 'primeng/table';
import { BadgeModule } from 'primeng/badge';
import { TooltipModule } from 'primeng/tooltip';
import { DialogModule } from 'primeng/dialog';
import { FileUploadModule } from 'primeng/fileupload';
import { MessageService, MenuItem } from 'primeng/api';
// PrimeNG v20 tabs (standalone components)
import { Tabs, TabList, Tab, TabPanels, TabPanel } from 'primeng/tabs';
import { MenuModule } from 'primeng/menu';
import { ToolbarModule } from 'primeng/toolbar';
import { CardModule } from 'primeng/card';
import { AvatarModule } from 'primeng/avatar';

// Shared
import { OrdemServicoService } from '../ordem-servico.service';
import { StatusOSService } from '../status-os.service';
import { SetorService } from '../../configuracoes/setores/setor.service';
import { SituacaoService } from '../../configuracoes/situacao/situacao.service';
import { LocalizacaoService } from '../../configuracoes/localizacao/localizacao.service';
import { InputNumberModule } from 'primeng/inputnumber';
import { CdkTrapFocus } from '@angular/cdk/a11y';
import { Overlay, OverlayModule, OverlayRef } from '@angular/cdk/overlay';
import { TemplatePortal } from '@angular/cdk/portal';
import { EMPTY, expand, filter, finalize, Observable, reduce, take } from 'rxjs';
import { OrdemServicoResponse, OrdemServicoRequest, ItemOSProdutoRequest, ItemOSServicoRequest, DiagnosticoRequest, MetodoAprovacao, TipoOS, StatusOSResponse } from '../models/os.models';
import { ConfirmationService as ConfirmacaoGlobal } from '@shared/services/confirmation.service';
import { ClientesService, ClienteResponseDTO } from '../../cliente/cliente/cliente.service';
import { CadastroCliente } from '../../cliente/cadastro-cliente/cadastro-cliente';
import { CadastroVeiculo } from '../../veiculo/cadastro-veiculo/cadastro-veiculo';
import { VeiculoService } from '../../veiculo/veiculo/veiculo.service';
import { VeiculoResponse } from '../../veiculo/models/veiculo.models';
import { NgxPermissionsService } from 'ngx-permissions';
import { HistoricoVeiculoDetalhe } from '../../cliente/historico-veiculos/historico-veiculo-detalhe';
import { Diagnostico, DiagnosticoApi } from '../../diagnostico/diagnostico.service';

interface ViewItem {
  id: number;
  descricao: string;
  qtd: number;
  preco: number;
  total: number;
  tipo: 'servico' | 'produto';
  status: 'aprovado' | 'aguardando' | 'negado';
  original?: any;
}

@Component({
  selector: 'visualizar-os',
  standalone: true,
  templateUrl: './visualizar-os.html',
  styleUrls: ['./visualizar-os.scss'],
  host: { '[class.gerais-os]': "secaoAtual === 'gerais'" },
  imports: [
    CommonModule,
    FormsModule,
    RouterModule,
    ButtonModule,
    SplitButtonModule,
    PanelModule,
    TagModule,
    CheckboxModule,
    RadioButtonModule,
    SelectModule,
    DatePickerModule,
    InputTextModule,
    TextareaModule,
    TableModule,
    BadgeModule,
    TooltipModule,
    ToolbarModule,
    CardModule,
    AvatarModule,
    // Tabs API
    Tabs,
    TabList,
    Tab,
    TabPanels,
    TabPanel,
    DialogModule,
    MenuModule,
    FileUploadModule,
    InputNumberModule,
    OverlayModule,
    CdkTrapFocus,
    CadastroCliente,
    CadastroVeiculo,
    HistoricoVeiculoDetalhe,
  ],
})
export class VisualizarOS implements OnInit, OnDestroy {
  private readonly clientesService = inject(ClientesService);
  private readonly veiculosService = inject(VeiculoService);
  private readonly permissoes = inject(NgxPermissionsService);
  private readonly destroyRef = inject(DestroyRef);
  @ViewChild('edicaoClienteOS') private edicaoClienteOS?: TemplateRef<unknown>;
  @ViewChild('edicaoVeiculoOS') private edicaoVeiculoOS?: TemplateRef<unknown>;
  @ViewChild('historicoVeiculoOS') private historicoVeiculoOS?: TemplateRef<unknown>;
  private readonly diagnosticosApi = inject(DiagnosticoApi);
  diagnosticosVisiveis = false;
  carregandoDiagnosticos = false;
  erroDiagnosticos = '';
  buscaDiagnosticos = '';
  diagnosticosVeiculo: Diagnostico[] = [];
  private sequenciaDiagnosticos = 0;
  private painelEdicao?: OverlayRef;
  clienteDetalhado?: ClienteResponseDTO;
  veiculoDetalhado?: VeiculoResponse;
  fotoVeiculoUrl?: string;
  carregandoCliente = false;
  carregandoVeiculo = false;
  erroCliente = false;
  erroVeiculo = false;
  enderecoCliente = '';
  contatosCliente = '';
  dadosVinculadosExpandidos = true;

  get podeEditarCliente(): boolean { return !!this.permissoes.getPermission('CLIENTE_EDITAR'); }
  get podeEditarVeiculo(): boolean { return !!this.permissoes.getPermission('VEICULO_EDITAR'); }
  get podeVerDiagnosticos(): boolean { return !!this.permissoes.getPermission('perm_diagnostico_visualizar_diagnostico'); }

  get diagnosticosFiltrados(): Diagnostico[] {
    const termo = this.buscaDiagnosticos.trim().toLocaleLowerCase('pt-BR');
    return this.diagnosticosVeiculo.filter(item => !termo || [item.relatoCliente, item.problemaIdentificado, String(item.id), this.placa].some(valor => valor?.toLocaleLowerCase('pt-BR').includes(termo)));
  }

  abrirHistoricoDiagnosticos(): void {
    const veiculoId = this.currentOS?.veiculoId;
    if (!veiculoId || !this.podeVerDiagnosticos) return;
    this.diagnosticosVisiveis = !this.diagnosticosVisiveis;
    if (!this.diagnosticosVisiveis) return;
    this.carregandoDiagnosticos = true; this.erroDiagnosticos = '';
    const sequencia = ++this.sequenciaDiagnosticos;
    this.buscaDiagnosticos = ''; this.diagnosticosVeiculo = [];
    this.diagnosticosApi.listar(0, 100).pipe(
      expand(pagina => pagina.number + 1 < pagina.totalPages ? this.diagnosticosApi.listar(pagina.number + 1, 100) : EMPTY),
      reduce((itens, pagina) => itens.concat(pagina.content.filter(item => item.veiculoId === veiculoId)), [] as Diagnostico[]),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe({
      next: itens => { if (sequencia === this.sequenciaDiagnosticos && this.currentOS?.veiculoId === veiculoId) { this.diagnosticosVeiculo = itens; this.carregandoDiagnosticos = false; } },
      error: () => { if (sequencia === this.sequenciaDiagnosticos) { this.carregandoDiagnosticos = false; this.erroDiagnosticos = 'Não foi possível carregar o histórico de diagnósticos.'; } },
    });
  }

  abrirHistoricoVeiculo(): void {
    if (!this.currentOS?.veiculoId || !this.historicoVeiculoOS) return;
    this.anexarPainelVinculado(this.historicoVeiculoOS, 'historico', '1000px');
  }

  abrirEdicaoVinculada(tipo: 'cliente' | 'veiculo'): void {
    const permitido = tipo === 'cliente' ? this.podeEditarCliente : this.podeEditarVeiculo;
    const id = tipo === 'cliente' ? this.currentOS?.clienteId : this.currentOS?.veiculoId;
    const template = tipo === 'cliente' ? this.edicaoClienteOS : this.edicaoVeiculoOS;
    if (!permitido || !id || !template) return;
    this.anexarPainelVinculado(template, tipo, '780px');
  }

  private anexarPainelVinculado(template: TemplateRef<unknown>, tipo: string, largura: string): void {
    if (this.painelEdicao) return;
    this.diagnosticosVisiveis = false;
    const foco = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const painel = this.overlay.create({
      width: largura, maxWidth: '100vw', height: '100dvh',
      panelClass: ['nt-os-edicao-painel', `nt-os-edicao-${tipo}`],
      hasBackdrop: true, backdropClass: tipo === 'historico' ? 'nt-os-historico-fundo' : 'nt-os-edicao-fundo',
      positionStrategy: this.overlay.position().global().right('0').top('0'),
      scrollStrategy: this.overlay.scrollStrategies.block(), disposeOnNavigation: true,
    });
    this.painelEdicao = painel;
    painel.attach(new TemplatePortal(template, this.viewContainer));
    painel.backdropClick().subscribe(() => this.fecharEdicaoVinculada());
    painel.keydownEvents().subscribe(evento => {
      if (evento.key === 'Escape' && !(evento.target as HTMLElement)?.closest('.p-select-overlay, .p-datepicker-panel, .p-autocomplete-overlay')) {
        evento.preventDefault(); this.fecharEdicaoVinculada();
      }
    });
    painel.detachments().pipe(take(1)).subscribe(() => {
      if (this.painelEdicao === painel) this.painelEdicao = undefined;
      foco?.focus();
    });
  }

  fecharEdicaoVinculada(): void { this.painelEdicao?.dispose(); }

  atualizarDadosVinculados(): void {
    const clienteId = this.currentOS?.clienteId;
    const veiculoId = this.currentOS?.veiculoId;
    this.clienteDetalhado = undefined; this.veiculoDetalhado = undefined;
    if (this.fotoVeiculoUrl) URL.revokeObjectURL(this.fotoVeiculoUrl);
    this.fotoVeiculoUrl = undefined;
    this.erroCliente = false; this.erroVeiculo = false;
    this.enderecoCliente = ''; this.contatosCliente = '';
    this.carregandoCliente = !!clienteId; this.carregandoVeiculo = !!veiculoId;
    if (clienteId) this.clientesService.getById(clienteId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: cliente => { if (this.currentOS?.clienteId === clienteId) { this.clienteDetalhado = cliente; this.carregandoCliente = false; } },
      error: () => { if (this.currentOS?.clienteId === clienteId) { this.carregandoCliente = false; this.erroCliente = true; this.messageService.add({ severity: 'error', summary: 'Dados do cliente', detail: 'Não foi possível carregar o cliente vinculado à OS.' }); } },
    });
    if (veiculoId) this.veiculosService.getById(veiculoId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: veiculo => {
        if (this.currentOS?.veiculoId !== veiculoId) return;
        this.veiculoDetalhado = veiculo; this.carregandoVeiculo = false;
        this.veiculosService.obterFotoVeiculo(veiculoId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
          next: arquivo => {
            if (this.currentOS?.veiculoId !== veiculoId || !arquivo?.size) return;
            if (this.fotoVeiculoUrl) URL.revokeObjectURL(this.fotoVeiculoUrl);
            this.fotoVeiculoUrl = URL.createObjectURL(arquivo);
          },
          error: erro => {
            if (erro.status !== 404 && this.currentOS?.veiculoId === veiculoId) this.messageService.add({ severity: 'error', summary: 'Foto do veículo', detail: 'Não foi possível carregar a foto cadastrada.' });
          },
        });
      },
      error: () => { if (this.currentOS?.veiculoId === veiculoId) { this.carregandoVeiculo = false; this.erroVeiculo = true; this.messageService.add({ severity: 'error', summary: 'Dados do veículo', detail: 'Não foi possível carregar o veículo vinculado à OS.' }); } },
    });
    if (clienteId) {
      this.enderecoCliente = 'Carregando…'; this.contatosCliente = 'Carregando…';
      this.clientesService.listarEnderecos(clienteId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: pagina => {
          if (this.currentOS?.clienteId !== clienteId) return;
          const endereco = pagina.content.find(item => item.principal) ?? pagina.content[0];
          this.enderecoCliente = endereco ? [endereco.logradouro, endereco.numero, endereco.bairro, endereco.cidade, endereco.estado].filter(Boolean).join(', ') : '';
        },
        error: () => { if (this.currentOS?.clienteId === clienteId) this.enderecoCliente = 'Não foi possível carregar o endereço'; },
      });
      this.clientesService.listarContatos(clienteId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: pagina => { if (this.currentOS?.clienteId === clienteId) this.contatosCliente = pagina.content.map(item => item.valor).filter(Boolean).join(' · '); },
        error: () => { if (this.currentOS?.clienteId === clienteId) this.contatosCliente = 'Não foi possível carregar os contatos'; },
      });
    }
  }
  secaoAtual: 'gerais' | 'itens' | 'observacoes' | 'financeiro' = 'gerais';
  readonly itensSelecionadosVisuais = new Set<string>();
  private itemVisualEmAcao: ViewItem | null = null;
  readonly acoesItemVisual: MenuItem[] = [
    { label: 'Editar item', icon: 'pi pi-pencil', command: () => { if (this.itemVisualEmAcao) this.editarItem(this.itemVisualEmAcao); } },
    { label: 'Excluir item', icon: 'pi pi-trash', command: () => { if (this.itemVisualEmAcao) this.removerItem(this.itemVisualEmAcao); } },
  ];
  readonly opcoesAdicionarItens: MenuItem[] = [
    { label: 'Adicionar peças', icon: 'pi pi-box', command: () => { this.abrirIncluirDialog(); this.incluirTabIndex = 3; } },
    { label: 'Adicionar serviços', icon: 'pi pi-wrench', command: () => { this.abrirIncluirDialog(); this.incluirTabIndex = 1; } },
    { label: 'Adicionar kits', icon: 'pi pi-objects-column', disabled: true },
  ];
  chaveItemVisual(item: ViewItem): string { return `${item.tipo}:${item.id}`; }
  alternarItemVisual(item: ViewItem): void {
    const chave = this.chaveItemVisual(item);
    if (this.itensSelecionadosVisuais.has(chave)) this.itensSelecionadosVisuais.delete(chave);
    else this.itensSelecionadosVisuais.add(chave);
  }
  get todosItensVisuaisSelecionados(): boolean {
    return this.filteredItens.length > 0 && this.filteredItens.every(item => this.itensSelecionadosVisuais.has(this.chaveItemVisual(item)));
  }
  alternarTodosItensVisuais(): void {
    const limpar = this.todosItensVisuaisSelecionados;
    this.filteredItens.forEach(item => limpar ? this.itensSelecionadosVisuais.delete(this.chaveItemVisual(item)) : this.itensSelecionadosVisuais.add(this.chaveItemVisual(item)));
  }
  prepararAcoesItemVisual(item: ViewItem): void {
    this.itemVisualEmAcao = item;
  }
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly osService = inject(OrdemServicoService);
  private readonly messageService = inject(MessageService);
  private readonly confirmacaoGlobal = inject(ConfirmacaoGlobal);
  salvandoOrdem = false;
  dialogoAutorizacao = false;
  metodoAutorizacao = MetodoAprovacao.PRESENCIAL;
  readonly metodosAutorizacao = [
    { value: MetodoAprovacao.PRESENCIAL, label: 'Presencial' },
    { value: MetodoAprovacao.TELEFONE, label: 'Telefone' },
    { value: MetodoAprovacao.WHATSAPP, label: 'WhatsApp' },
    { value: MetodoAprovacao.EMAIL, label: 'E-mail' },
    { value: MetodoAprovacao.APP, label: 'Aplicativo' },
  ];

  get podeEditarOrdem(): boolean {
    return !!this.currentOS && !!this.permissoes.getPermission('OS_EDITAR') && !this.ordemEncerrada;
  }

  get ordemEncerrada(): boolean {
    const status = this.statusLista.find(s => s.id === this.currentOS?.statusId);
    return Boolean(status?.finalizaOS || status?.cancelaOS);
  }

  get statusCancelar(): StatusOSResponse | undefined {
    return this.statusLista.find(s => s.ativo !== false && s.cancelaOS);
  }

  get statusFechar(): StatusOSResponse | undefined {
    const ativos = this.statusLista.filter(s => s.ativo !== false && s.finalizaOS);
    return ativos.find(s => s.codigo === 'CONCLUIDA') ?? ativos[0];
  }

  confirmarAutorizacao(): void {
    const ordem = this.currentOS;
    if (!ordem || ordem.versao == null || this.salvandoOrdem || !this.podeEditarOrdem) return;
    this.salvandoOrdem = true;
    this.osService.autorizar(ordem.id, this.metodoAutorizacao, ordem.versao)
      .pipe(takeUntilDestroyed(this.destroyRef), finalize(() => this.salvandoOrdem = false))
      .subscribe({
        next: atualizada => {
          this.dialogoAutorizacao = false;
          this.applyOS(atualizada);
          this.messageService.add({ severity: 'success', summary: 'Autorização registrada' });
        },
        error: erro => this.messageService.add({ severity: 'error', summary: 'Falha ao autorizar a OS', detail: erro?.error?.message }),
      });
  }

  confirmarEncerramento(status: StatusOSResponse, cancelar: boolean): void {
    const ordem = this.currentOS;
    const versao = ordem?.versao;
    if (!ordem || versao == null || this.salvandoOrdem || !this.podeEditarOrdem) return;
    this.confirmacaoGlobal.confirm({
      title: cancelar ? 'Cancelar ordem de serviço' : 'Fechar ordem de serviço',
      message: cancelar
        ? 'A OS ' + ordem.numeroOS + ' será cancelada e ficará disponível no histórico.'
        : 'A OS ' + ordem.numeroOS + ' será fechada. A operação poderá gerar fatura e baixa de estoque conforme a configuração.',
      type: cancelar ? 'danger' : 'warning',
      confirmText: cancelar ? 'Cancelar OS' : 'Fechar OS',
      cancelText: 'Voltar',
    }).pipe(filter(Boolean), takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.salvandoOrdem = true;
      this.osService.alterarStatus(ordem.id, status.id, versao)
        .pipe(takeUntilDestroyed(this.destroyRef), finalize(() => this.salvandoOrdem = false))
        .subscribe({
          next: atualizada => {
            this.applyOS(atualizada);
            this.carregarPagamentosOS(ordem.id);
            this.messageService.add({ severity: 'success', summary: cancelar ? 'Ordem cancelada' : 'Ordem fechada' });
          },
          error: erro => this.messageService.add({ severity: 'error', summary: 'Falha ao alterar situação da OS', detail: erro?.error?.message }),
        });
    });
  }
  private readonly statusService = inject(StatusOSService);
  private readonly setorService = inject(SetorService);
  private readonly situacaoOficinaService = inject(SituacaoService);
  private readonly localizacaoPatioService = inject(LocalizacaoService);
  private readonly overlay = inject(Overlay);
  private readonly viewContainer = inject(ViewContainerRef);
  @ViewChild('checkOutDialog') private checkOutDialog?: TemplateRef<unknown>;
  private checkOutOverlay?: OverlayRef;
  private focoAnterior?: HTMLElement;

  orcamentoNumero = 0;
  currentOS?: OrdemServicoResponse;
  isOrcamento = false;
  isGeneratingPdf = false;
  isSendingEmail = false;

  // Modal: Enviar por WhatsApp / E-mail
  enviarDialogVisible = false;
  enviarCanal: 'whatsapp' | 'email' = 'whatsapp';
  enviarEmail = '';

  abrirEnviarDialog() {
    this.enviarCanal = 'whatsapp';
    this.enviarEmail = '';
    this.enviarDialogVisible = true;
  }

  confirmarEnvio() {
    if (this.enviarCanal === 'whatsapp') {
      // Lógica WhatsApp original
      const tipo = this.isOrcamento ? 'Orçamento' : 'OS';
      const num = this.orcamentoNumero;
      const cliente = this.cliente;
      const total = this.total;
      const veiculo = this.veiculo;
      const placa = this.placa;
      const msg = encodeURIComponent(
        `Olá ${cliente}! Segue o detalhamento do seu ${tipo} #${num}:\n` +
        `Veículo: ${veiculo} (${placa})\n` +
        `Total: R$ ${total.toFixed(2).replace('.', ',')}\n` +
        `Para aprovar ou tirar dúvidas, entre em contato conosco.`
      );
      window.open(`https://wa.me/?text=${msg}`, '_blank');
      this.enviarDialogVisible = false;
    } else {
      // Envio por e-mail via backend
      if (!this.orcamentoNumero) return;
      this.isSendingEmail = true;
      this.osService.enviarPorEmail(this.orcamentoNumero, this.enviarEmail || undefined).subscribe({
        next: () => {
          this.isSendingEmail = false;
          this.enviarDialogVisible = false;
          this.messageService.add({ severity: 'success', summary: 'Enviado!', detail: 'E-mail enviado com sucesso para o cliente.' });
        },
        error: (err) => {
          this.isSendingEmail = false;
          const detail = err?.error?.message || 'Não foi possível enviar o e-mail. Verifique o e-mail do cliente ou o SMTP.';
          this.messageService.add({ severity: 'error', summary: 'Erro', detail });
        }
      });
    }
  }

  menuPS: MenuItem[] = [];
  menuSolic: MenuItem[] = [];
  menuChecklist: MenuItem[] = [];

  constructor() {}

  ngOnInit() {
    this.menuPS = [{ label: 'Incluir Item', icon: 'pi pi-plus', command: () => this.abrirIncluirDialog() }];
    this.menuSolic = [{ label: 'Nova Solicitação', icon: 'pi pi-plus', command: () => this.abrirSolicitacaoDialog() }];
    this.menuChecklist = [
      { label: 'Selecionar Checklist', icon: 'pi pi-list-check', command: () => this.abrirChecklistDialog() },
      { label: 'Ver itens do modelo', icon: 'pi pi-eye', command: () => this.checklistSelecionado ? this.verItensChecklist(this.checklistSelecionado) : null }
    ];

    const id = this.route.snapshot.paramMap.get('id') || this.route.snapshot.paramMap.get('numero');
    const n = id ? Number(id) : undefined;
    if (n && !Number.isNaN(n)) {
      this.orcamentoNumero = n;
      this.carregarOS(n);
    }

    // Carrega lista de status para mapear nome -> id
    this.statusService.list({ ativo: true }).subscribe({
      next: (page) => this.statusLista = page?.content || [],
      error: () => this.statusLista = []
    });

    // Carrega lista de setores
    this.setorService.list({ size: 1000, sort: 'nome,asc' }).subscribe({
      next: (resp) => {
        const list = resp?.content || [];
        this.setorOptions = [
          { label: 'Sem escolher', value: 'NONE' },
          ...list.map((s: any) => ({ label: s.nome, value: s.nome }))
        ];
      },
      error: () => {
        this.setorOptions = [{ label: 'Sem escolher', value: 'NONE' }];
      }
    });

    this.osService.opcoesAbertura().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: ({ responsaveis }) => {
        this.funcionarioOptions = responsaveis.map(f => ({ label: f.nome, value: f.nome }));
        this.responsavelOptions = responsaveis.map(f => ({
          label: f.nome, value: `${f.id} - ${f.nome}`
        }));
        if (this.currentOS?.consultorResponsavelId) {
          this.atualizarResponsavelNome(this.currentOS.consultorResponsavelId);
        }
      },
      error: () => {}
    });
    // Carrega Situações da Oficina
    this.situacaoOficinaService.list({ size: 1000 }).subscribe({
      next: (resp) => {
        const list = resp?.content || [];
        this.situacaoOptions = list.map((s: any) => ({
          label: s.nmSituacao,
          value: s.nmSituacao
        }));
        if (this.situacaoOptions.length > 0 && !this.situacaoOptions.some(o => o.value === this.situacao)) {
          this.situacao = this.situacaoOptions[0].value;
        }
      },
      error: () => {
        this.situacaoOptions = [{ label: 'ALINHAMENTO', value: 'ALINHAMENTO' }];
      }
    });

    // Carrega Localizações do Pátio
    this.localizacaoPatioService.list({ size: 1000 }).subscribe({
      next: (resp) => {
        const list = resp?.content || [];
        this.localizacaoOptions = list.map((l: any) => ({
          label: l.descricao,
          value: l.descricao
        }));
        if (this.localizacaoOptions.length > 0 && !this.localizacaoOptions.some(o => o.value === this.localizacao)) {
          this.localizacao = this.localizacaoOptions[0].value;
        }
      },
      error: () => {
        this.localizacaoOptions = [{ label: 'ALINHAMENTO', value: 'ALINHAMENTO' }];
      }
    });
  }

  ngOnDestroy(): void {
    if (this.fotoVeiculoUrl) URL.revokeObjectURL(this.fotoVeiculoUrl);
    this.painelEdicao?.dispose();
    this.checkOutOverlay?.dispose();
  }

  abrirCheckOut(): void {
    if (this.checkOutOverlay || !this.checkOutDialog) return;
    if (document.activeElement instanceof HTMLElement) this.focoAnterior = document.activeElement;
    const position = this.overlay.position().global().centerHorizontally().centerVertically();
    this.checkOutOverlay = this.overlay.create({
      hasBackdrop: true,
      backdropClass: 'nt-checkout-backdrop',
      panelClass: 'nt-checkout-dialog-panel',
      width: 'min(496px, calc(100vw - 24px))',
      maxHeight: 'calc(100dvh - 8px)',
      scrollStrategy: this.overlay.scrollStrategies.block(),
      positionStrategy: position,
    });
    this.checkOutOverlay.backdropClick().pipe(take(1)).subscribe(() => this.fecharCheckOut());
    this.checkOutOverlay.keydownEvents().subscribe(event => {
      if (event.key === 'Escape') this.fecharCheckOut();
    });
    this.checkOutOverlay.attach(new TemplatePortal(this.checkOutDialog, this.viewContainer));
  }

  fecharCheckOut(): void {
    this.checkOutOverlay?.dispose();
    this.checkOutOverlay = undefined;
    this.focoAnterior?.focus();
    this.focoAnterior = undefined;
  }

  selecionarCheckOut(acao: 'financeiro' | 'nota-fiscal'): void {
    this.fecharCheckOut();
    if (acao === 'financeiro') this.onAction('pagamento');
    else this.onAction('emitir-nfe');
  }

  carregarOS(id: number) {
    this.osService.getById(id).subscribe({
      next: (os) => {
        this.applyOS(os);
        this.carregarSolicitacoes(id);
        this.carregarChecklistsOS(id);
        this.carregarPagamentosOS(id);
        this.carregarFotosOS(id);
      },
      error: () => {
        this.messageService.add({ severity: 'error', summary: 'Erro', detail: 'Não foi possível carregar a OS' });
      },
    });
  }

  carregarItens(osId: number) {
    this.osService.getById(osId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: ordem => {
        this.currentOS = ordem;
        this.preencherItens(ordem);
      },
      error: erro => this.messageService.add({ severity: 'error', summary: 'Falha ao atualizar itens', detail: erro?.error?.message }),
    });
  }

  private preencherItens(ordem: OrdemServicoResponse): void {
    this.itens = [
      ...(ordem.produtos ?? []).map(p => ({
        id: p.id,
        descricao: p.descricao || p.nomeProduto || 'Produto',
        qtd: p.quantidade,
        preco: p.valorUnitario,
        total: p.valorFinal,
        tipo: 'produto' as const,
        status: p.aprovadoCliente ? 'aprovado' as const : 'aguardando' as const,
        original: p
      })),
      ...(ordem.servicos ?? []).map(s => ({
        id: s.id,
        descricao: s.descricao || s.nomeServico || 'Serviço',
        qtd: s.quantidade || 1,
        preco: s.valorUnitario,
        total: s.valorFinal,
        tipo: 'servico' as const,
        status: s.aprovadoCliente ? 'aprovado' as const : 'aguardando' as const,
        original: s
      })),
    ];
    this.calculateTotals();
  }

  calculateTotals() {
    this.totalProdutos = this.itens.filter(i => i.tipo === 'produto').reduce((acc, cur) => acc + cur.total, 0);
    this.totalServicos = this.itens.filter(i => i.tipo === 'servico').reduce((acc, cur) => acc + cur.total, 0);
    
    this.totalAprovado = this.itens.filter(i => i.status === 'aprovado').reduce((acc, cur) => acc + cur.total, 0);
    this.totalAguardando = this.itens.filter(i => i.status === 'aguardando').reduce((acc, cur) => acc + cur.total, 0);
    this.totalNegado = this.itens.filter(i => i.status === 'negado').reduce((acc, cur) => acc + cur.total, 0);
    
    this.total = this.currentOS?.valorTotal ?? this.totalServicos + this.totalProdutos;
  }

  carregarSolicitacoes(osId: number) {
    this.osService.getDiagnosticos(osId).subscribe(diags => {
      this.solicitacoes = diags.map(d => ({
        id: d.id,
        quantidade: 1,
        descricao: d.problemaIdentificado || d.observacoes || 'Sem descrição',
        codigoOriginal: '',
        codigo: d.codigoErro || '',
        idSolicitacao: d.id
      }));
    });
  }

  // Cabeçalho
  placa = '';
  veiculo = '';
  cliente = '';
  dataEntrada = { data: '', hora: '' };
  status = 'Aguardando';
  statusId?: number;
  statusLista: StatusOSResponse[] = [];
  quilometragem = '';
  previsaoSaidaDate = '';
  previsaoSaidaHora = '';
  editing = true;
  statusDialogVisible = false;

  isOSFinalizada(): boolean {
    if (!this.status || !this.statusLista || this.statusLista.length === 0) return false;
    const key = this.status.toLowerCase();
    const found = this.statusLista.find(st => 
      (st.nome || '').toLowerCase() === key || 
      (st.codigo || '').toLowerCase() === key
    );
    return found ? !!found.finalizaOS : false;
  }

  getStatusSeverity(s: string) {
    /* if (this.isOrcamento) {
      return 'info'; // Orçamentos em tons de azul/info
    } */
    const map: Record<string, 'success' | 'secondary' | 'info' | 'warn' | 'danger' | 'contrast' | null | undefined> = {
      Aguardando: 'warn',
      Aprovado: 'success',
      Negado: 'danger',
      Entregue: 'success',
    };
    return map[s] || 'info';
  }

  getStatusIcon(s: string) {
    const map: Record<string, string> = {
      Aguardando: 'pi pi-clock',
      Aprovado: 'pi pi-check',
      Negado: 'pi pi-times',
      Entregue: 'pi pi-send',
    };
    return map[s] || 'pi pi-info-circle';
  }
  abrirStatusDialog() { this.statusDialogVisible = true; }
  fecharStatusDialog() { this.statusDialogVisible = false; }
  setStatus(s: string) {
    const key = (s || '').toLowerCase();
    let found = this.statusLista.find(st => (st.nome || '').toLowerCase() === key);
    if (!found) {
      const codeMap: Record<string, string> = {
        aguardando: 'AGUARDANDO_APROVACAO',
        aprovado: 'APROVADA',
        negar: 'CANCELADA',
        negado: 'CANCELADA',
        entregue: 'ENTREGUE',
        aberta: 'ABERTA'
      };
      const codigo = codeMap[key];
      if (codigo) {
        found = this.statusLista.find(st => (st.codigo || '').toUpperCase() === codigo);
      }
    }
    if (found) {
      this.statusId = found.id;
      this.status = found.nome || s;
    } else {
      this.status = s;
    }
    this.fecharStatusDialog();
  }

  situacao = '';
  localizacao = '';
  responsavel = '';
  situacaoOptions: any[] = [];
  localizacaoOptions: any[] = [];
  responsavelOptions: any[] = [];

  // Produtos e serviços
  prodServBusca = '';
  itens: ViewItem[] = [];
  
  get filteredItens() {
    if (!this.prodServBusca?.trim()) return this.itens;
    const query = this.prodServBusca.toLowerCase().trim();
    return this.itens.filter(i => 
      i.descricao?.toLowerCase().includes(query) || 
      i.tipo?.toLowerCase().includes(query)
    );
  }

  alternarStatusItem(item: ViewItem) {
    if (!this.podeEditarOrdem || this.salvandoOrdem || !this.currentOS || !item.original) return;
    const id = this.currentOS.id;
    const registro = {
      ...item.original, ordemServicoId: id,
      aprovadoCliente: item.status !== 'aprovado',
    };
    const atualizar: Observable<unknown> = item.tipo === 'produto'
      ? this.osService.updateProduto(item.id, registro)
      : this.osService.updateServico(item.id, registro);
    this.salvandoOrdem = true;
    atualizar.pipe(takeUntilDestroyed(this.destroyRef), finalize(() => this.salvandoOrdem = false)).subscribe({
      next: () => {
        this.carregarItens(id);
        this.messageService.add({ severity: 'success', summary: 'Aprovação do item atualizada' });
      },
      error: erro => this.messageService.add({ severity: 'error', summary: 'Falha ao alterar aprovação do item', detail: erro?.error?.message }),
    });
  }

  totalServicos = 0.0;
  totalProdutos = 0.0;
  totalAprovado = 0.0;
  totalAguardando = 0.0;
  totalNegado = 0.0;
  total = 0.0;

  // Solicitações
  solicitacoes: { quantidade: number; descricao: string; codigoOriginal: string; codigo: string; idSolicitacao?: number; id?: number }[] = [];
  solicitacaoDialogVisible = false;
  solicitacao = { descricao: '', quantidade: 1, codigoOriginal: '', codigo: '', duvida: false };

  // Pagamentos Lógica
  faturaOS?: any;
  pagamentosExistentes: any[] = [];
  osFotos: any[] = [];
  showFotoDialog = false;
  showFotoViewDialog = false;
  selectedFotoUrl = '';

  get dataPagamentoRealizado(): string {
    if (this.pagamentosExistentes && this.pagamentosExistentes.length > 0) {
      const p = this.pagamentosExistentes[0];
      if (p.dataPagamento) {
        return new Date(p.dataPagamento).toLocaleDateString('pt-BR');
      }
    }
    return '';
  }

  isPagamentoPago(): boolean {
    if (!this.pagamentosExistentes || this.pagamentosExistentes.length === 0) return false;
    return this.pagamentosExistentes.some(p => 
      p.status === 'CONFIRMADO' || 
      p.status === 'PAGO' || 
      p.status === 'PAGA' || 
      p.status === 'QUITADO' || 
      (p.valorTotal && p.valorTotal > 0)
    );
  }
  selectedFotoDesc = '';
  fotoDescricao = '';
  fotoFile: File | null = null;

  carregarPagamentosOS(osId: number) {
    this.faturaOS = undefined;
    this.pagamentosExistentes = [];
    this.osService.getFaturaPorOS(osId).subscribe({
      next: (fat) => {
        this.faturaOS = fat;
      },
      error: () => {
        this.faturaOS = undefined;
      }
    });

    this.osService.listPagamentosPorOS(osId).subscribe({
      next: (page) => this.pagamentosExistentes = page?.content || [],
      error: () => this.pagamentosExistentes = []
    });
  }

  editandoSolicitacaoId: number | null = null;

  abrirSolicitacaoDialog() {
    this.solicitacaoDialogVisible = true;
    this.solicitacao = { descricao: '', quantidade: 1, codigoOriginal: '', codigo: '', duvida: false };
    this.editandoSolicitacaoId = null;
  }
  fecharSolicitacaoDialog() { this.solicitacaoDialogVisible = false; }

  incluirSolicitacao() {
    if (!this.orcamentoNumero) return;
    const req: DiagnosticoRequest = {
      ordemServicoId: this.orcamentoNumero,
      problemaIdentificado: this.solicitacao.descricao,
      codigoErro: this.solicitacao.codigo,
      observacoes: this.solicitacao.codigoOriginal || '',
    };
    const op$ = this.editandoSolicitacaoId
      ? this.osService.updateDiagnostico(this.editandoSolicitacaoId, req)
      : this.osService.addDiagnostico(req);
    op$.subscribe({
      next: () => {
        this.messageService.add({ severity: 'success', summary: 'Sucesso', detail: this.editandoSolicitacaoId ? 'Solicitação atualizada' : 'Solicitação adicionada' });
        this.fecharSolicitacaoDialog();
        this.carregarSolicitacoes(this.orcamentoNumero);
        this.editandoSolicitacaoId = null;
      },
      error: () => this.messageService.add({ severity: 'error', summary: 'Erro', detail: 'Não foi possível salvar a solicitação' })
    });
  }

  editarSolicitacao(s: { quantidade: number; descricao: string; codigoOriginal: string; codigo: string; idSolicitacao?: number; id?: number }) {
    this.solicitacaoDialogVisible = true;
    this.solicitacao = {
      descricao: s.descricao,
      quantidade: s.quantidade || 1,
      codigoOriginal: s.codigoOriginal || '',
      codigo: s.codigo || '',
      duvida: false
    };
    this.editandoSolicitacaoId = s.idSolicitacao || s.id || null;
  }

  excluirSolicitacao(s: { idSolicitacao?: number; id?: number; descricao: string }) {
    const id = s.idSolicitacao || s.id;
    if (!id) return;
    this.confirmacaoGlobal.confirm({
      message: `Deseja excluir a solicitação "${s.descricao}"?`,
      title: 'Excluir solicitação', type: 'danger', confirmText: 'Excluir',
    }).pipe(filter(Boolean), takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.osService.deleteDiagnostico(id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: () => {
          this.messageService.add({ severity: 'success', summary: 'Solicitação excluída' });
          this.carregarSolicitacoes(this.orcamentoNumero);
        },
        error: erro => this.messageService.add({ severity: 'error', summary: 'Falha ao excluir solicitação', detail: erro?.error?.message }),
      });
    });
  }

  // Checklist
  checklistMsg = 'Nenhum checklist cadastrada.';
  checklistDialogVisible = false;
  checklistLista: any[] = [];
  checklistSelecionado: any | null = null;
  checklistsOS: any[] = [];
  checklistPreview: any[] = [];
  checklistPreviewNome = '';

  abrirChecklistDialog() {
    this.checklistDialogVisible = true;
    this.checklistSelecionado = null;
    this.buscarChecklists('');
  }
  fecharChecklistDialog() { this.checklistDialogVisible = false; }

  buscarChecklists(texto: string) {
    this.osService.listChecklists(texto).subscribe({
      next: (page) => this.checklistLista = page?.content || [],
      error: () => this.checklistLista = [],
    });
  }

  selecionarChecklist(c: any) {
    this.checklistSelecionado = c;
  }

  verItensChecklist(c: any) {
    this.checklistPreview = [];
    this.checklistPreviewNome = c?.dsChecklist || c?.nome || ('Checklist #' + c?.id);
    if (!c?.id) return;
    this.osService.getChecklistModeloItens(c.id).subscribe({
      next: (list) => this.checklistPreview = list || [],
      error: () => this.checklistPreview = []
    });
  }

  adicionarChecklist() {
    if (!this.orcamentoNumero || !this.checklistSelecionado?.id) return;
    this.osService.addOSChecklist(this.orcamentoNumero, this.checklistSelecionado.id).subscribe({
      next: () => {
        this.messageService.add({ severity: 'success', summary: 'Sucesso', detail: 'Checklist adicionada à OS' });
        this.fecharChecklistDialog();
        this.carregarChecklistsOS(this.orcamentoNumero);
      },
      error: () => this.messageService.add({ severity: 'error', summary: 'Erro', detail: 'Falha ao adicionar checklist' }),
    });
  }

  carregarChecklistsOS(osId: number) {
    this.osService.getOSChecklists(osId).subscribe({
      next: (list) => {
        this.checklistsOS = list || [];
        this.checklistMsg = this.checklistsOS.length ? '' : 'Nenhum checklist cadastrada.';
      },
      error: () => {
        this.checklistsOS = [];
        this.checklistMsg = 'Nenhum checklist cadastrada.';
      }
    });
  }

  toggleChecklistItem(item: any) {
    if (!item?.id) return;
    const original = !!item.feito;
    this.osService.updateOSChecklistItem(item.id, { feito: !!item.feito }).subscribe({
      next: () => {},
      error: () => {
        item.feito = original;
        this.messageService.add({ severity: 'error', summary: 'Erro', detail: 'Falha ao atualizar item' });
      }
    });
  }

  // Observações
  observacaoInterna = '';
  descricaoCliente = '';

  // Comentários
  comentarios: any[] = [];
  novoComentario = '';
  adicionarComentario() {
    if (!this.novoComentario.trim()) return;
    const dataHora = new Date().toLocaleDateString('pt-BR') + ' ' + new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    this.comentarios.push({ autor: 'Você', data: dataHora, texto: this.novoComentario });
    this.novoComentario = '';
    this.salvarComentarios();
  }

  salvarComentarios() {
    if (!this.orcamentoNumero) return;
    
    let idParaSalvar = this.statusId;
    const std = this.status;
    if (std) {
       const found = this.statusLista.find(st => st.nome?.toLowerCase() === std.toLowerCase() || st.codigo?.toUpperCase() === std.toUpperCase());
       if (found) idParaSalvar = found.id;
    }

    const tipo = this.currentOS?.tipoOS || TipoOS.MANUTENCAO;
    const dto: Omit<OrdemServicoRequest, 'empresaId'> = {
      numeroOS: this.currentOS?.numeroOS || String(this.orcamentoNumero),
      tipoOS: tipo,
      valorTotal: this.currentOS?.valorTotal ?? this.total ?? 0,
      quilometragemEntrada: Number(this.quilometragem) || this.currentOS?.quilometragemEntrada,
      consultorResponsavelId: this.parseResponsavelId() || this.currentOS?.consultorResponsavelId,
      observacoesInternas: this.observacaoInterna,
      observacoesCliente: this.descricaoCliente,
      comentarios: JSON.stringify(this.comentarios),
      dataPromessa: this.composeDateTime(this.previsaoSaidaDate, this.previsaoSaidaHora),
      statusId: idParaSalvar,
    };

    this.osService.update(this.orcamentoNumero, dto).subscribe({
      next: () => {
         this.messageService.add({ severity: 'success', summary: 'Sucesso', detail: 'Diário atualizado' });
      },
      error: () => this.messageService.add({ severity: 'error', summary: 'Erro', detail: 'Não foi possível salvar no diário' }),
    });
  }

  // Popup "Incluir" (Produtos e Serviços)
  incluirDialogVisible = false;
  incluirTabIndex = 0;
  funcionarioOptions: { label: string; value: string }[] = [];
  setorOptions = [{ label: 'Sem escolher', value: 'NONE' }];

  incluir = {
    funcionario: '',
    setor: 'NONE',
    descricao: '',
    quantidade: 1,
    valor: 0,
    valorCusto: 0,
    total: 0,
    descontoTipo: 'PERCENTUAL' as 'PERCENTUAL' | 'VALOR',
    descontoEntrada: 0,
    fornecedor: '',
    buscaTipo: 'BUSCA GERAL',
    buscaTexto: '',
    produtoId: undefined as number | undefined,
    servicoId: undefined as number | undefined,
  };

  readonly opcoesTipoDesconto = [
    { label: 'Percentual', value: 'PERCENTUAL' },
    { label: 'Valor fixo', value: 'VALOR' },
  ];

  listaProdutos: any[] = [];
  listaServicos: any[] = [];
  servicosCadastrados: any[] = []; // Mantido para compatibilidade se algo usar
  estoqueLista: any[] = []; // Mantido para compatibilidade se algo usar

  abrirIncluirDialog() {
    this.incluirDialogVisible = true;
    this.incluirTabIndex = 0;
    this.incluir.buscaTexto = '';
    this.listaProdutos = [];
    this.listaServicos = [];
    this.incluir.descricao = '';
    this.incluir.quantidade = 1;
    this.incluir.valor = 0;
    this.incluir.valorCusto = 0;
    this.incluir.total = 0;
    this.incluir.descontoTipo = 'PERCENTUAL';
    this.incluir.descontoEntrada = 0;
    this.incluir.produtoId = undefined;
    this.incluir.servicoId = undefined;
    this.editandoItem = null;
    this.buscarProdutos('');
    this.buscarServicos('');
  }
  fecharIncluirDialog() { this.incluirDialogVisible = false; }

  get subtotalItem(): number {
    return this.arredondarCentavos((Number(this.incluir.quantidade) || 0) * (Number(this.incluir.valor) || 0));
  }

  get descontoItem(): number {
    const entrada = Number(this.incluir.descontoEntrada) || 0;
    return this.incluir.descontoTipo === 'PERCENTUAL'
      ? this.arredondarCentavos(this.subtotalItem * entrada / 100)
      : this.arredondarCentavos(entrada);
  }

  get descontoValido(): boolean {
    const entrada = Number(this.incluir.descontoEntrada);
    return Number.isFinite(entrada) && entrada >= 0
      && (this.incluir.descontoTipo === 'PERCENTUAL' ? entrada <= 100 : entrada <= this.subtotalItem);
  }

  calcularTotal() {
    this.incluir.total = this.arredondarCentavos(Math.max(0, this.subtotalItem - this.descontoItem));
  }

  private arredondarCentavos(valor: number): number {
    return Math.round((valor + Number.EPSILON) * 100) / 100;
  }

  onSearchInput(event: any) {
    this.incluir.buscaTexto = event.target?.value || '';
  }

  buscarProdutos(texto?: string) {
    const query = texto || this.incluir.buscaTexto;
    this.osService.searchProdutos(query).subscribe({
      next: (page) => this.listaProdutos = page.content || [],
      error: () => this.listaProdutos = []
    });
  }

  buscarServicos(texto?: string) {
    const query = texto || this.incluir.buscaTexto;
    this.osService.searchServicos(query).subscribe({
      next: (page) => this.listaServicos = page.content || [],
      error: () => this.listaServicos = []
    });
  }

  selecionarProduto(p: any) {
    this.incluir.descricao = p.nome;
    this.incluir.valor = p.precoVenda || 0;
    this.incluir.valorCusto = p.precoCusto || 0;
    this.incluir.quantidade = 1;
    this.incluir.produtoId = p.id;
    this.calcularTotal();
    this.incluirTabIndex = 2; // Aba Produto
  }

  selecionarServico(s: any) {
    this.incluir.descricao = s.nome;
    this.incluir.valor = s.precoBase || 0;
    this.incluir.valorCusto = s.custo || 0;
    this.incluir.quantidade = 1;
    this.incluir.servicoId = s.id;
    this.calcularTotal();
    this.incluirTabIndex = 0; // Aba Serviço
  }

  editandoItem: { id: number; tipo: 'produto' | 'servico' } | null = null;

  incluirItem() {
    if (!this.orcamentoNumero || !this.descontoValido) return;

    if (this.incluirTabIndex === 0 || this.incluirTabIndex === 1) {
      // Serviço
      const req: ItemOSServicoRequest = {
        ordemServicoId: this.orcamentoNumero,
        servicoId: this.incluir.servicoId,
        descricao: this.incluir.descricao,
        quantidade: Number(this.incluir.quantidade),
        valorUnitario: Number(this.incluir.valor),
        valorTotal: this.subtotalItem,
        descontoPercentual: this.incluir.descontoTipo === 'PERCENTUAL' ? Number(this.incluir.descontoEntrada) : undefined,
        descontoValor: this.incluir.descontoTipo === 'VALOR' ? Number(this.incluir.descontoEntrada) : undefined,
        valorFinal: Number(this.incluir.total)
      };
      if (this.editandoItem?.tipo === 'servico') {
        this.osService.updateServico(this.editandoItem.id, req).subscribe({
          next: () => {
            this.messageService.add({ severity: 'success', summary: 'Sucesso', detail: 'Serviço atualizado' });
            this.carregarItens(this.orcamentoNumero);
            this.fecharIncluirDialog();
            this.editandoItem = null;
          },
          error: () => this.messageService.add({ severity: 'error', summary: 'Erro', detail: 'Falha ao atualizar serviço' }),
        });
      } else {
        this.osService.addServico(req).subscribe({
          next: () => {
            this.messageService.add({ severity: 'success', summary: 'Sucesso', detail: 'Serviço adicionado' });
            this.carregarItens(this.orcamentoNumero);
            this.fecharIncluirDialog();
          },
          error: () => this.messageService.add({ severity: 'error', summary: 'Erro', detail: 'Falha ao adicionar serviço' }),
        });
      }
    } else {
      // Produto
      const req: ItemOSProdutoRequest = {
        ordemServicoId: this.orcamentoNumero,
        produtoId: this.incluir.produtoId,
        descricao: this.incluir.descricao,
        quantidade: Number(this.incluir.quantidade),
        valorUnitario: Number(this.incluir.valor),
        valorTotal: this.subtotalItem,
        descontoPercentual: this.incluir.descontoTipo === 'PERCENTUAL' ? Number(this.incluir.descontoEntrada) : undefined,
        descontoValor: this.incluir.descontoTipo === 'VALOR' ? Number(this.incluir.descontoEntrada) : undefined,
        valorFinal: Number(this.incluir.total),
        precoCusto: Number(this.incluir.valorCusto)
      };
      if (this.editandoItem?.tipo === 'produto') {
        this.osService.updateProduto(this.editandoItem.id, req).subscribe({
          next: () => {
            this.messageService.add({ severity: 'success', summary: 'Sucesso', detail: 'Produto atualizado' });
            this.carregarItens(this.orcamentoNumero);
            this.fecharIncluirDialog();
            this.editandoItem = null;
          },
          error: () => this.messageService.add({ severity: 'error', summary: 'Erro', detail: 'Falha ao atualizar produto' }),
        });
      } else {
        this.osService.addProduto(req).subscribe({
          next: () => {
            this.messageService.add({ severity: 'success', summary: 'Sucesso', detail: 'Produto adicionado' });
            this.carregarItens(this.orcamentoNumero);
            this.fecharIncluirDialog();
          },
          error: () => this.messageService.add({ severity: 'error', summary: 'Erro', detail: 'Falha ao adicionar produto' }),
        });
      }
    }
  }

  removerItem(item: ViewItem) {
    if (this.salvandoOrdem || this.ordemEncerrada) return;
    this.confirmacaoGlobal.confirm({
      message: `Deseja remover o item "${item.descricao}"?`,
      title: 'Remover item', type: 'danger', confirmText: 'Remover item',
    }).pipe(filter(Boolean), takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.salvandoOrdem = true;
      const excluir = item.tipo === 'produto' ? this.osService.deleteProduto(item.id) : this.osService.deleteServico(item.id);
      excluir.pipe(takeUntilDestroyed(this.destroyRef), finalize(() => this.salvandoOrdem = false)).subscribe({
        next: () => {
          this.messageService.add({ severity: 'success', summary: 'Item removido' });
          this.carregarItens(this.orcamentoNumero);
        },
        error: erro => this.messageService.add({ severity: 'error', summary: 'Falha ao remover item', detail: erro?.error?.message }),
      });
    });
  }

  editarItem(item: ViewItem) {
    this.editandoItem = { id: item.id, tipo: item.tipo };
    this.incluir.descricao = item.descricao;
    this.incluir.quantidade = Number(item.qtd || 1);
    this.incluir.valor = Number(item.preco || 0);
    this.incluir.valorCusto = Number(item.original?.precoCusto || item.original?.custo || 0);
    const descontoPercentual = Number(item.original?.descontoPercentual || 0);
    const descontoValor = Number(item.original?.descontoValor || 0);
    this.incluir.descontoTipo = descontoPercentual > 0 ? 'PERCENTUAL' : 'VALOR';
    this.incluir.descontoEntrada = descontoPercentual > 0 ? descontoPercentual : descontoValor;
    this.calcularTotal();
    if (item.tipo === 'produto') {
      this.incluirTabIndex = 2;
      this.incluir.produtoId = item.original?.produtoId || item.original?.id || undefined;
    } else {
      this.incluirTabIndex = 0;
      this.incluir.servicoId = item.original?.servicoId || item.original?.id || undefined;
    }
    this.incluirDialogVisible = true;
  }

  // Pagamento / Negociação
  pagamentoDialogVisible = false;
  reciboDialogVisible = false;
  ultimoPagamentoId?: number;
  pagamento = {
    desconto: 0,
    valorPagar: 0,
    juros: 0,
    forma: 1, // Usando number para consistência
    parcelas: 1,
    contaDestino: 1,
    parcelasList: [] as any[],
    totalNegociado: 0,
  };

  parcelasOptions = Array.from({ length: 12 }, (_, i) => ({ label: `${i + 1} Parcela${i + 1 > 1 ? 's' : ''}`, value: i + 1 }));
  hoje = new Date();
  formaPagamentoOptions: { label: string; value: number }[] = [];
  contaDestinoOptions: { label: string; value: number }[] = [];

  abrirPagamentoDialog() {
    this.pagamentoDialogVisible = true;
    this.pagamento.desconto = 0;
    this.pagamento.juros = 0;
    this.pagamento.forma = 1;
    this.pagamento.parcelas = 1;
    this.pagamento.parcelasList = [];
    this.pagamento.totalNegociado = 0;
    this.pagamento.valorPagar = Number((this.total || 0).toFixed(2));

    this.calcularPagamento();

    this.osService.listFormasPagamento().subscribe({
      next: (page) => {
        this.formaPagamentoOptions = (page?.content || []).map((f: any) => ({ label: f.nome, value: f.id }));
        if (this.formaPagamentoOptions.length > 0) {
          this.pagamento.forma = this.formaPagamentoOptions[0].value;
        }
        this.calcularPagamento();
      },
      error: () => this.formaPagamentoOptions = []
    });
    this.osService.listContasBancarias().subscribe({
      next: (page) => {
        this.contaDestinoOptions = (page?.content || []).map((c: any) => ({ label: `${c.bancoNome} • ${c.agencia}/${c.conta}`, value: c.id }));
        if (this.contaDestinoOptions.length > 0) {
          this.pagamento.contaDestino = this.contaDestinoOptions[0].value;
        }
        this.calcularPagamento();
      },
      error: () => this.contaDestinoOptions = []
    });

    // Verificar pagamentos existentes para esta OS
    if (this.orcamentoNumero) {
      this.osService.listPagamentosPorOS(this.orcamentoNumero).subscribe({
        next: (page) => {
          const pagos = page?.content || [];
          if (pagos.length) {
            this.messageService.add({ severity: 'info', summary: 'Pagamento', detail: 'Já existe pagamento registrado para esta OS' });
          }
        }
      });
    }
  }

  carregarFotosOS(osId: number) {
    this.osService.listOsFotos(osId).subscribe({
      next: (list) => this.osFotos = list || [],
      error: () => this.osFotos = []
    });
  }

  abrirDialogFoto() {
    this.fotoDescricao = '';
    this.fotoFile = null;
    this.showFotoDialog = true;
  }

  onFotoSelected(event: any) {
    if (event.files && event.files.length > 0) this.fotoFile = event.files[0];
  }

  salvarFotoOS() {
    if (!this.orcamentoNumero || !this.fotoFile) {
      this.messageService.add({ severity: 'warn', summary: 'Atenção', detail: 'Selecione uma imagem' });
      return;
    }
    this.osService.uploadOsFoto(this.orcamentoNumero, this.fotoFile, this.fotoDescricao).subscribe({
      next: (res) => {
        this.messageService.add({ severity: 'success', summary: 'Sucesso', detail: 'Foto adicionada' });
        this.showFotoDialog = false;
        this.carregarFotosOS(this.orcamentoNumero);
      },
      error: () => this.messageService.add({ severity: 'error', summary: 'Erro', detail: 'Falha ao enviar foto' })
    });
  }

  private scrollToFotos() {
    this.secaoAtual = 'gerais';
    requestAnimationFrame(() => {
      const el = document.getElementById('os-fotos-panel');
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }

  visualizarFotoOS(f: any) {
    this.selectedFotoUrl = f?.arquivoUrl || '';
    this.selectedFotoDesc = f?.descricao || '';
    this.showFotoViewDialog = true;
  }

  excluirFotoOS(f: any) {
    if (!f?.id) return;
    this.confirmacaoGlobal.confirm({
      title: 'Excluir foto', type: 'danger', confirmText: 'Excluir foto',
      message: 'A foto selecionada será removida desta ordem de serviço.',
    }).pipe(filter(Boolean), takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.osService.deleteOsFoto(f.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: () => {
          this.messageService.add({ severity: 'success', summary: 'Foto excluída' });
          this.carregarFotosOS(this.orcamentoNumero);
        },
        error: erro => this.messageService.add({ severity: 'error', summary: 'Falha ao excluir foto', detail: erro?.error?.message }),
      });
    });
  }
  fecharPagamentoDialog() { this.pagamentoDialogVisible = false; }

  private localDate(d: Date = new Date()): string {
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  }

  isPagamentoValido(): boolean {
    if (!this.pagamento.parcelasList || this.pagamento.parcelasList.length === 0) return false;
    const p = Number(this.pagamento.valorPagar || 0);
    const n = Number(this.pagamento.totalNegociado || 0);
    return Math.abs(p - n) < 0.05 && p > 0;
  }

  calcularPagamento() {
    const desc = Number(this.pagamento.desconto) || 0;
    const juros = Number(this.pagamento.juros) || 0;
    const base = Number(this.total) || 0;
    const valorComDesconto = base * (1 - desc / 100);
    const valorFinal = valorComDesconto * (1 + juros / 100);
    this.pagamento.valorPagar = Number(valorFinal.toFixed(2));

    const parcelas = Math.max(1, Number(this.pagamento.parcelas) || 1);
    const valorParcelaBase = Math.floor((valorFinal / parcelas) * 100) / 100;
    let somaParcelas = 0;
    const lista: any[] = [];
    const hoje = new Date();
    for (let i = 0; i < parcelas; i++) {
      const venc = new Date(hoje.getTime());
      venc.setDate(hoje.getDate() + i * 30);
      let valorDaParcela = valorParcelaBase;
      if (i === parcelas - 1) {
        valorDaParcela = Number((this.pagamento.valorPagar - somaParcelas).toFixed(2));
      }
      somaParcelas += valorDaParcela;
      
      lista.push({
        parcela: i + 1,
        contaDestino: this.pagamento.contaDestino,
        formaPagamento: this.pagamento.forma,
        vencimento: this.localDate(venc),
        pagamento: this.localDate(),
        valor: valorDaParcela,
        situacao: 'Quitado',
        pago: true,
      });
    }
    this.pagamento.parcelasList = lista;
    this.pagamento.totalNegociado = Number(lista.reduce((s, p) => s + Number(p.valor || 0), 0).toFixed(2));
  }

  marcarParcelaQuitada(idx: number) {
    const p = this.pagamento.parcelasList[idx];
    if (!p) return;
    p.pago = !p.pago;
    p.situacao = p.pago ? 'Quitado' : 'Pendente';
    p.pagamento = p.pago ? this.localDate() : '';
  }

  removerParcela(idx: number) {
    this.pagamento.parcelasList.splice(idx, 1);
    this.pagamento.totalNegociado = Number(this.pagamento.parcelasList.reduce((s, p) => s + Number(p.valor || 0), 0).toFixed(2));
  }

  salvarPagamento() {
    if (!this.isPagamentoValido()) {
      this.messageService.add({ severity: 'warn', summary: 'Atenção', detail: 'Valores negociados divergem do valor a pagar!' });
      return;
    }
    const formaId = typeof this.pagamento.forma === 'number' ? this.pagamento.forma : this.formaPagamentoOptions[0]?.value;
    const contaId = typeof this.pagamento.contaDestino === 'number' ? this.pagamento.contaDestino : this.contaDestinoOptions[0]?.value;
    const total = Number(this.total || 0);
    const req: any = {
      faturaId: (this as any).faturaOS?.id,
      osId: this.orcamentoNumero,
      clienteId: this.currentOS?.clienteId,
      formaPagamentoId: formaId,
      contaBancariaId: contaId,
      dataPagamento: this.localDate(),
      valorOriginal: total,
      valorDesconto: Number(this.pagamento.desconto) || 0,
      valorJuros: Number(this.pagamento.juros) || 0,
      valorMulta: 0,
      valorTotal: Number(this.pagamento.valorPagar) || total,
      status: 'CONFIRMADO',
      observacoes: '',
      parcelas: (this.pagamento.parcelasList || []).map((p: any) => ({
        numeroParcela: Number(p.parcela),
        dataVencimento: String(p.vencimento || this.localDate()),
        valorParcela: Number(p.valor || 0),
        valorJuros: 0,
        valorMulta: 0,
        valorDesconto: 0,
        valorPago: p.pago ? Number(p.valor || 0) : 0,
        dataPagamento: p.pago ? this.localDate() : null,
        status: p.pago ? 'CONFIRMADO' : 'PENDENTE',
        observacoes: ''
      }))
    };

    this.osService.createPagamento(req).subscribe({
      next: (resp) => {
        this.messageService.add({ severity: 'success', summary: 'Sucesso', detail: 'Financeiro registrado com sucesso!' });
        this.ultimoPagamentoId = resp?.id;
        this.pagamentoDialogVisible = false;
        this.reciboDialogVisible = true;
        if (this.orcamentoNumero) {
          this.carregarPagamentosOS(this.orcamentoNumero);
        }
      },
      error: () => this.messageService.add({ severity: 'error', summary: 'Erro', detail: 'Falha ao registrar financeiro' })
    });
  }
  abrirRecibo() { this.reciboDialogVisible = true; }

  mostrarRecibo() {
    if (this.pagamentosExistentes && this.pagamentosExistentes.length > 0) {
      const p = this.pagamentosExistentes.find(x => x.status === 'CONFIRMADO' || x.status === 'PAGO') || this.pagamentosExistentes[0];
      this.ultimoPagamentoId = p.id;
    }
    this.reciboDialogVisible = true;
  }

  imprimirComprovante(pagamentoId?: number) {
    const id = pagamentoId || this.ultimoPagamentoId;
    if (!id) {
      this.messageService.add({ severity: 'warn', summary: 'Atenção', detail: 'Nenhum pagamento identificado para impressão' });
      return;
    }
    this.isGeneratingPdf = true;
    this.messageService.add({ severity: 'info', summary: 'Aguarde', detail: 'Gerando comprovante...', sticky: true });
    this.osService.imprimirComprovante(id).subscribe({
      next: (blob) => {
        const url = window.URL.createObjectURL(blob);
        window.open(url);
        this.isGeneratingPdf = false;
        this.messageService.clear();
        this.messageService.add({ severity: 'success', summary: 'Sucesso', detail: 'Comprovante gerado com sucesso!' });
      },
      error: () => {
        this.isGeneratingPdf = false;
        this.messageService.clear();
        this.messageService.add({ severity: 'error', summary: 'Erro', detail: 'Não foi possível gerar o comprovante' });
      }
    });
  }

  onAction(key: string) {
    switch (key) {
      case 'imprimir':
        if (this.orcamentoNumero) {
          this.isGeneratingPdf = true;
          this.messageService.add({ severity: 'info', summary: 'Aguarde', detail: 'Gerando PDF...', sticky: true });
          const print$ = this.isOrcamento
            ? this.osService.imprimirOrcamento(this.orcamentoNumero)
            : this.osService.imprimir(this.orcamentoNumero);
          print$.subscribe({
            next: (blob) => {
              const url = window.URL.createObjectURL(blob);
              window.open(url);
              this.isGeneratingPdf = false;
              this.messageService.clear();
              this.messageService.add({ severity: 'success', summary: 'Sucesso', detail: 'PDF gerado com sucesso!' });
            },
            error: () => {
              this.isGeneratingPdf = false;
              this.messageService.clear();
              this.messageService.add({ severity: 'error', summary: 'Erro', detail: 'Não foi possível gerar o PDF' });
            }
          });
        }
        break;
      case 'editar': this.editing = !this.editing; break;
      case 'salvar': this.salvarCabecalho(); break;
      case 'prodserv': this.abrirIncluirDialog(); break;
      case 'pagamento': this.abrirPagamentoDialog(); break;
      case 'solicitacao': this.abrirSolicitacaoDialog(); break;
      case 'checklist': this.abrirChecklistDialog(); break;
      case 'fotos':
        if (this.orcamentoNumero) {
          this.carregarFotosOS(this.orcamentoNumero);
        }
        this.scrollToFotos();
        break;
      case 'emitir-nfe':
        if (!this.orcamentoNumero) return;
        if (this.isOrcamento) {
          this.messageService.add({ severity: 'warn', summary: 'Atenção', detail: 'Converta o orçamento para OS antes de emitir NFe' });
          return;
        }
        this.osService.criarNotaFiscal(this.orcamentoNumero).subscribe({
          next: () => this.osService.emitirNFePdf(this.orcamentoNumero).subscribe({
            next: (blob) => {
              const url = window.URL.createObjectURL(blob);
              window.open(url, '_blank', 'noopener');
              this.messageService.add({ severity: 'success', summary: 'Sucesso', detail: 'Nota Fiscal gerada' });
            },
            error: () => this.messageService.add({ severity: 'error', summary: 'Erro', detail: 'Nota criada, mas o PDF não pôde ser gerado.' })
          }),
          error: () => this.messageService.add({ severity: 'error', summary: 'Erro', detail: 'Falha ao emitir Nota Fiscal' })
        });
        break;
      case 'converter-orcamento':
        this.converterOrcamento();
        break;
    }
  }

  private applyOS(os: OrdemServicoResponse) {
    this.currentOS = os;
    this.preencherItens(os);
    this.atualizarDadosVinculados();
    this.isOrcamento = os?.tipoOS === TipoOS.ORCAMENTO;
    this.placa = os?.placaVeiculo || '';
    this.veiculo = os?.nomeVeiculo || '';
    this.cliente = os?.nomeCliente || '';
    const abertura = os?.dataAbertura || '';
    this.dataEntrada = {
      data: abertura ? abertura.slice(0, 10) : '',
      hora: abertura ? abertura.slice(11, 16) : '',
    };
    this.status = os?.statusNome || this.status;
    this.statusId = os?.statusId ?? this.statusId;
    this.quilometragem = os?.quilometragemEntrada ? String(os.quilometragemEntrada) : this.quilometragem;
    
    // Configura o dropdown responsável
    if (os?.consultorResponsavelId) {
      this.atualizarResponsavelNome(os.consultorResponsavelId);
    } else {
      this.responsavel = '';
    }

    const promessa = os?.dataPromessa || '';
    this.previsaoSaidaDate = promessa ? promessa.slice(0, 10) : this.previsaoSaidaDate;
    this.previsaoSaidaHora = promessa ? promessa.slice(11, 16) : this.previsaoSaidaHora;

    // Configura as observações
    this.observacaoInterna = os?.observacoesInternas || '';
    this.descricaoCliente = os?.observacoesCliente || '';

    // Configura comentários
    if (os?.comentarios) {
      try {
        this.comentarios = JSON.parse(os.comentarios);
      } catch (e) {
        console.error('Erro ao ler comentarios:', e);
        this.comentarios = [];
      }
    } else {
      this.comentarios = [];
    }
  }

  atualizarResponsavelNome(id: number) {
    if (!id) return;
    const found = this.responsavelOptions.find(o => {
      const match = o.value.match(/^\s*(\d+)/);
      return match && Number(match[1]) === id;
    });
    if (found) {
      this.responsavel = found.value;
    } else {
      this.responsavel = `${id} - Responsável indisponível`;
    }
  }

  private findStatusIdAberta(): number | undefined {
    const byNome = this.statusLista.find(st => (st.nome || '').toLowerCase() === 'aberta');
    if (byNome?.id) return byNome.id;
    const byCodigo = this.statusLista.find(st => (st.codigo || '').toUpperCase() === 'ABERTA');
    return byCodigo?.id || undefined;
  }

  private converterOrcamento() {
    if (!this.isOrcamento || !this.orcamentoNumero) return;
    const dto: Omit<OrdemServicoRequest, 'empresaId'> = {
      numeroOS: this.currentOS?.numeroOS || String(this.orcamentoNumero),
      tipoOS: TipoOS.MANUTENCAO,
      valorTotal: this.currentOS?.valorTotal ?? this.total ?? 0,
      statusId: this.findStatusIdAberta(),
    };
    this.osService.update(this.orcamentoNumero, dto).subscribe({
      next: () => {
        this.messageService.add({ severity: 'success', summary: 'Sucesso', detail: 'Orçamento convertido em OS' });
        this.router.navigate(['/os/visualizar-os', this.orcamentoNumero]);
      },
      error: () => this.messageService.add({ severity: 'error', summary: 'Erro', detail: 'Falha ao converter orçamento' }),
    });
  }

  private parseResponsavelId(): number | undefined {
    // formato "1 - NOME" => extrai 1
    const match = String(this.responsavel || '').trim().match(/^\s*(\d+)/);
    return match ? Number(match[1]) : undefined;
  }

  salvarCabecalho() {
    if (!this.orcamentoNumero || !this.podeEditarOrdem || this.salvandoOrdem) return;
    
    // Sempre re-resolve o statusId baseado no status selecionado (evitar usar o cached se tiver mudado)
    let idParaSalvar = this.statusId;
    const std = this.status;
    if (std) {
       const found = this.statusLista.find(st => st.nome?.toLowerCase() === std.toLowerCase() || st.codigo?.toUpperCase() === std.toUpperCase());
       if (found) idParaSalvar = found.id;
    }

    const tipo = this.currentOS?.tipoOS || TipoOS.MANUTENCAO;
    const dto: Omit<OrdemServicoRequest, 'empresaId'> = {
      numeroOS: this.currentOS?.numeroOS || String(this.orcamentoNumero),
      tipoOS: tipo,
      valorTotal: this.currentOS?.valorTotal ?? this.total ?? 0,
      quilometragemEntrada: Number(this.quilometragem) || this.currentOS?.quilometragemEntrada,
      consultorResponsavelId: this.parseResponsavelId() || this.currentOS?.consultorResponsavelId,
      observacoesInternas: this.observacaoInterna,
      observacoesCliente: this.descricaoCliente,
      comentarios: JSON.stringify(this.comentarios),
      dataPromessa: this.composeDateTime(this.previsaoSaidaDate, this.previsaoSaidaHora),
      statusId: idParaSalvar,
    };
    
    this.salvandoOrdem = true;
    this.osService.update(this.orcamentoNumero, dto, this.currentOS?.versao)
      .pipe(takeUntilDestroyed(this.destroyRef), finalize(() => this.salvandoOrdem = false))
      .subscribe({
        next: atualizada => {
          this.applyOS(atualizada);
          this.editing = false;
          this.messageService.add({ severity: 'success', summary: 'Alterações salvas' });
        },
        error: erro => this.messageService.add({ severity: 'error', summary: 'Não foi possível salvar', detail: erro?.error?.message }),
      });
  }

  private composeDateTime(date: string, time: string): string | undefined {
    const d = (date || '').trim();
    const t = (time || '').trim();
    if (!d || !t) return undefined;
    // Expect YYYY-MM-DD and HH:mm
    return `${d}T${t}:00`;
  }
}
