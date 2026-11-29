import { CommonModule, formatDate } from '@angular/common';
import { Component, DestroyRef, EventEmitter, inject, Input, OnInit, Output } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { A11yModule } from '@angular/cdk/a11y';
import { FormsModule, ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { RouterModule, Router, ActivatedRoute } from '@angular/router';
import { finalize, Subscription } from 'rxjs';
import { Seguradora, SeguradoraService, VinculoOS } from '../../configuracoes/seguradoras/seguradora.service';

// Services
import { OrdemServicoService } from '../ordem-servico.service';
import { ClientesService } from '../../cliente/cliente/cliente.service';
import { VeiculoService } from '../../veiculo/veiculo/veiculo.service';
import { StatusOSService } from '../status-os.service';
import { ItemOSService } from '../item-os.service';
import { ProdutoService } from '../../produtos-servicos/produto.service';
import { ServicoService } from '../../produtos-servicos/servicos/servico.service';
import { OrcamentoService } from '../../orcamento/orcamento.service';
import { MessageService } from 'primeng/api';

// Models
import {
  OrdemServicoRequest, OrdemServicoResponse,
  TipoOS, getNivelCombustivelOptions,
  ItemOSProdutoResponse, ItemOSServicoResponse
} from '../models/os.models';
import { OrcamentoRequest, StatusOrcamento, TipoOrcamento } from '../../orcamento/models/orcamento.models';
import { NfeService } from '../../financeiro/nfe.service';
import { NfeRequest, TipoOperacaoNfe, StatusNfe, AmbienteNfe, TipoEmissaoNfe } from '../../financeiro/models/nfe.models';

// PrimeNG
import { PanelModule } from 'primeng/panel';
import { InputTextModule } from 'primeng/inputtext';
import { ButtonModule } from 'primeng/button';
import { SelectModule } from 'primeng/select';
import { CheckboxModule } from 'primeng/checkbox';
import { DatePickerModule } from 'primeng/datepicker';
import { TextareaModule } from 'primeng/textarea';
import { AutoCompleteModule } from 'primeng/autocomplete';
import { InputNumberModule } from 'primeng/inputnumber';
import { TabsModule } from 'primeng/tabs';
import { TableModule } from 'primeng/table';
import { DialogModule } from 'primeng/dialog';
import { TooltipModule } from 'primeng/tooltip';
import { TagModule } from 'primeng/tag';
import { ConfirmationService } from '@shared/services/confirmation.service';

@Component({
  selector: 'cadastro-os',
  standalone: true,
  templateUrl: './cadastro-os.html',
  styleUrls: ['./cadastro-os.scss'],
  imports: [
    CommonModule,
    A11yModule,
    FormsModule,
    ReactiveFormsModule,
    RouterModule,
    PanelModule,
    InputTextModule,
    ButtonModule,
    SelectModule,
    CheckboxModule,
    DatePickerModule,
    TextareaModule,
    AutoCompleteModule,
    InputNumberModule,
    TabsModule,
    TableModule,
    DialogModule,
    TooltipModule,
    TagModule
  ]
})
export class CadastroOS implements OnInit {
  @Input() emPainel = false;
  @Output() readonly fecharPainel = new EventEmitter<void>();
  etapaAbertura = 1;
  private osService = inject(OrdemServicoService);
  private seguradoraService = inject(SeguradoraService);
  private itemService = inject(ItemOSService);
  private clienteService = inject(ClientesService);
  private veiculoService = inject(VeiculoService);
  private statusService = inject(StatusOSService);
  private produtoService = inject(ProdutoService);
  private servicoService = inject(ServicoService);
  private orcamentoService = inject(OrcamentoService);
  private nfeService = inject(NfeService);
  private messageService = inject(MessageService);
  private readonly destroyRef = inject(DestroyRef);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private confirmationService = inject(ConfirmationService);
  private fb = inject(FormBuilder);

  // Estado
  loading = false;
  osId?: number;
  osData?: OrdemServicoResponse;
  seguradorasOpcoes: Seguradora[] = [];
  seguradoraId: number | null = null;
  seguradoraTipo: 'CONVENIO' | 'REEMBOLSO' = 'CONVENIO';
  seguradoraVinculo: VinculoOS | null = null;
  seguradoraBusy = false;
  seguradoraError = '';
  activeIndex = 0; // Tab index
  lockTipoOS = false;

  // Form OS Header
  osForm: FormGroup;

  // Listas Auxiliares
  clientesFiltrados: any[] = [];
  veiculos: any[] = [];
  statusOptions: { label: string; value: number }[] = [];
  tipoOSOptions = [
    { label: 'Manutenção', value: TipoOS.MANUTENCAO },
    { label: 'Reparo', value: TipoOS.REPARO },
    { label: 'Revisão', value: TipoOS.REVISAO },
    { label: 'Diagnóstico', value: TipoOS.DIAGNOSTICO },
    { label: 'Orçamento', value: TipoOS.ORCAMENTO },
    { label: 'Garantia', value: TipoOS.GARANTIA },
    { label: 'Recall', value: TipoOS.RECALL },
    { label: 'Cortesia', value: TipoOS.CORTESIA },
    { label: 'Perda total', value: TipoOS.PERDA_TOTAL }
  ];
  funcionarios: { id: number; nome: string }[] = [];
  empresa = '';
  opcoesCarregadas = false;
  quilometragemObrigatoria = false;
  nivelCombustivelObrigatorio = false;
  readonly niveisCombustivel = getNivelCombustivelOptions();
  readonly opcoesSobreposicao = { baseZIndex: 25000 };
  private buscaVeiculos?: Subscription;

  // Itens
  itensProduto: ItemOSProdutoResponse[] = [];
  itensServico: ItemOSServicoResponse[] = [];

  // Dialog Produto
  dialogProdutoVisible = false;
  produtoForm: FormGroup;
  produtosFiltrados: any[] = [];

  // Dialog Serviço
  dialogServicoVisible = false;
  servicoForm: FormGroup;
  servicosFiltrados: any[] = [];

  // Dialog Orçamento (Formalização)
  dialogOrcamentoVisible = false;
  orcamentoForm: FormGroup;

  constructor() {
    const agora = new Date();
    this.osForm = this.fb.group({
      numeroOS: [{ value: '', disabled: true }],
      cliente: [null, Validators.required],
      veiculoId: [null],
      statusId: [null],
      tipoOS: [null, Validators.required],
      funcionario: [null],
      km: [null, Validators.min(0)],
      nivelCombustivel: [null],
      gerarAtividade: [false],
      dataPrevisao: [''],
      horaPrevisao: [''],
      dataEntrada: [formatDate(agora, 'yyyy-MM-dd', 'en-US')],
      horaEntrada: [formatDate(agora, 'HH:mm', 'en-US')],
      observacaoInterna: [''],
      descricaoCliente: ['']
    });

    this.produtoForm = this.fb.group({
      produto: [null, Validators.required],
      quantidade: [1, [Validators.required, Validators.min(0.01)]],
      precoUnitario: [0, Validators.required],
      desconto: [0]
    });

    this.servicoForm = this.fb.group({
      servico: [null, Validators.required],
      quantidade: [1, [Validators.required, Validators.min(0.01)]],
      precoUnitario: [0, Validators.required],
      desconto: [0],
      mecanico: [null]
    });

    this.orcamentoForm = this.fb.group({
        prazoValidade: [null as number | null],
        dataVencimento: [null as Date | null],
        condicoesPagamento: ['À vista com 5% de desconto ou 3x no cartão sem juros.'],
        observacoes: ['Orçamento sujeito a análise de estoque na data da aprovação.']
    });
  }

  ngOnInit() {
    this.checkRouteParams();
    this.carregarStatus();
    this.carregarOpcoesAbertura();
  }

  carregarOpcoesAbertura(): void {
    this.osService.opcoesAbertura().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: opcoes => {
        this.empresa = opcoes.empresa ?? '';
        this.funcionarios = opcoes.responsaveis;
        this.quilometragemObrigatoria = opcoes.quilometragemObrigatoria;
        this.nivelCombustivelObrigatorio = opcoes.nivelCombustivelObrigatorio;
        this.opcoesCarregadas = true;
      },
      error: () => { this.opcoesCarregadas = false; }
    });
  }

  checkRouteParams() {
    // Verifica se veio ID na rota ou parametro
    const id = this.route.snapshot.params['id'] || this.route.snapshot.queryParams['id'];
    const tipo = this.route.snapshot.queryParams['tipo'];
    const queryVeiculoId = this.route.snapshot.queryParams['veiculoId'];
    const queryClienteId = this.route.snapshot.queryParams['clienteId'];

    if (id) {
        this.osId = Number(id);
        this.loadOS(this.osId);
        if (!this.isOrcamento) this.carregarSeguradorasDaOS();
    } else {
        this.gerarNumeroOS();
        // Se vier tipo na URL (ex: ?tipo=ORCAMENTO), pré-seleciona
        if (tipo && tipo === 'ORCAMENTO') {
             this.osForm.patchValue({ tipoOS: TipoOS.ORCAMENTO });
             this.lockTipoOS = true;
        }
        if (queryVeiculoId) {
             const vId = Number(queryVeiculoId);
             this.veiculoService.getById(vId).subscribe({
                 next: (veiculo) => {
                     if (veiculo && veiculo.clienteId) {
                         this.clienteService.getById(veiculo.clienteId).subscribe({
                             next: (c) => {
                                 const clienteObj = {
                                     ...c,
                                     displayName: c.nomeCompleto || c.nomeFantasia || c.razaoSocial || `Cliente #${c.id}`
                                 };
                                 this.osForm.patchValue({ cliente: clienteObj });
                                 this.carregarVeiculos(veiculo.clienteId);
                                 this.osForm.patchValue({ veiculoId: vId });
                             }
                         });
                     }
                 },
                 error: (err) => console.error('Erro ao pré-carregar veículo para OS:', err)
             });
        } else if (queryClienteId) {
             const cId = Number(queryClienteId);
             this.clienteService.getById(cId).subscribe({
                 next: (c) => {
                     const clienteObj = {
                         ...c,
                         displayName: c.nomeCompleto || c.nomeFantasia || c.razaoSocial || `Cliente #${c.id}`
                     };
                     this.osForm.patchValue({ cliente: clienteObj });
                     this.carregarVeiculos(cId);
                 },
                 error: (err) => console.error('Erro ao pré-carregar cliente para OS:', err)
             });
        }
    }
  }

  loadOS(id: number) {
    this.loading = true;
    this.osService.getById(id).pipe(finalize(() => this.loading = false)).subscribe(os => {
      this.osData = os;

      this.osForm.patchValue({
        numeroOS: os.numeroOS,
        tipoOS: os.tipoOS,
        statusId: os.statusId,
        funcionario: os.consultorResponsavelId ?? null,
        km: os.quilometragemEntrada,
        nivelCombustivel: os.nivelCombustivelEntrada,
        veiculoId: os.veiculoId,
        observacaoInterna: os.observacoesInternas,
        descricaoCliente: os.observacoesCliente,
        dataEntrada: os.dataAbertura?.slice(0, 10) ?? '',
        horaEntrada: os.dataAbertura?.slice(11, 16) ?? '',
        dataPrevisao: os.dataPromessa?.slice(0, 10) ?? '',
        horaPrevisao: os.dataPromessa?.slice(11, 16) ?? '',
      });

      // Carregar cliente para popular o p-autoComplete
      if (os.clienteId) {
        this.clienteService.getById(os.clienteId).subscribe(c => {
          const clienteObj = {
            ...c,
            displayName: c.nomeCompleto || c.nomeFantasia || c.razaoSocial || `Cliente #${c.id}`
          };
          this.osForm.patchValue({ cliente: clienteObj });
          // Carregar veículos do cliente
          this.carregarVeiculos(os.clienteId!);
        });
      }

      this.loadItens();
    });
  }

  carregarStatus() {
    this.statusService.list({ ativo: true, size: 100, sort: 'ordemExibicao,asc' }).subscribe({
      next: (page) => {
        const disponiveis = this.osId ? page.content : page.content.filter(s => !s.finalizaOS && !s.cancelaOS);
        this.statusOptions = disponiveis.map(s => ({ label: s.nome, value: s.id }));
        if (this.statusOptions.length > 0 && !this.osId) {
          const aberta = disponiveis.find(status => status.codigo === 'ABERTA');
          this.osForm.patchValue({ statusId: aberta?.id ?? this.statusOptions[0].value });
        }
      },
      error: () => { this.statusOptions = []; }
    });
  }

  gerarNumeroOS() {
    if (!this.osId) {
      const num = 'OS-' + crypto.randomUUID().replaceAll('-', '').slice(0, 12).toUpperCase();
      this.osForm.patchValue({ numeroOS: num });
    }
  }

  // === CLIENTE & VEICULO ===

  filtrarClientes(event: any) {
    this.clienteService.list({ nome: event.query, size: 10 }).subscribe(
      (page) => {
        this.clientesFiltrados = (page.content || []).map((c: any) => ({
          ...c,
          displayName: c.razaoSocial || c.nomeFantasia || c.nomeCompleto || (`Cliente #${c.id}`)
        }));
      }
    );
  }

  onClienteSelect(event: any) {
    const cliente = event.value;
    this.limparVeiculos();
    if (cliente?.id) {
       this.carregarVeiculos(cliente.id);
    }
  }

  limparVeiculos(): void {
    this.buscaVeiculos?.unsubscribe();
    this.veiculos = [];
    this.osForm.patchValue({ veiculoId: null, gerarAtividade: false });
  }

  continuarAbertura(complemento: HTMLElement, semVeiculo = false): void {
    if (!this.osForm.value.cliente?.id) {
      this.messageService.add({ severity: 'warn', summary: 'Selecione o cliente da ordem de serviço.' });
      return;
    }
    if (semVeiculo) this.osForm.patchValue({ veiculoId: null, gerarAtividade: false });
    this.etapaAbertura = 2;
    complemento.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }

  carregarVeiculos(clienteId: number) {
    this.buscaVeiculos?.unsubscribe();
    this.buscaVeiculos = this.veiculoService.list(clienteId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: lista => {
        this.veiculos = lista.map((v: any) => ({
            label: `${v.modelo?.nome || 'Veículo'} - ${v.placa}`,
            value: v.id
        }));
      },
      error: () => { this.veiculos = []; }
    });
  }

  carregarSeguradorasDaOS(): void {
    if (!this.osId) return;
    this.seguradoraBusy = true;
    this.seguradoraError = '';
    this.seguradoraService.listar(0, 100, '', true).subscribe({
      next: result => {
        this.seguradorasOpcoes = result.content || [];
        this.consultarSeguradoraDaOS();
      },
      error: err => {
        this.seguradoraBusy = false;
        this.seguradoraError = err?.status === 403
          ? 'Sem permissão para consultar seguradoras.'
          : 'Não foi possível carregar seguradoras. Verifique a conexão.';
      }
    });
  }

  consultarSeguradoraDaOS(): void {
    if (!this.osId) return;
    this.seguradoraService.vinculoOS(this.osId)
      .pipe(finalize(() => this.seguradoraBusy = false))
      .subscribe({
        next: vinculo => {
          this.seguradoraVinculo = vinculo;
          if (vinculo) {
            this.seguradoraId = vinculo.seguradoraId;
            this.seguradoraTipo = vinculo.tipoVinculo;
          }
        },
        error: err => {
          this.seguradoraError = err?.status === 403
            ? 'Você não tem permissão para visualizar o vínculo da OS.'
            : 'Não foi possível consultar o vínculo da OS.';
        }
      });
  }

  vincularSeguradora(): void {
    if (!this.osId || !this.seguradoraId || this.seguradoraBusy || this.seguradoraVinculo) return;
    this.seguradoraBusy = true; this.seguradoraError = '';
    this.seguradoraService.vincular(this.seguradoraId, this.osId, this.seguradoraTipo)
      .pipe(finalize(() => this.seguradoraBusy = false)).subscribe({
        next: vinculo => {
          this.seguradoraVinculo = vinculo;
          this.messageService.add({ severity: 'success', summary: 'Convênio salvo',
            detail: 'Vínculo com a OS confirmado no servidor.' });
        },
        error: err => {
          this.seguradoraError = err?.status === 409
            ? 'OS já vinculada ou seguradora inativa (409).'
            : err?.status === 403 ? 'Acesso negado (403).'
            : 'Falha ao vincular seguradora.';
        }
      });
  }

  removerSeguradora(): void {
    if (!this.osId || !this.seguradoraVinculo || this.seguradoraBusy) return;
    this.seguradoraBusy = true; this.seguradoraError = '';
    this.seguradoraService.desvincular(this.seguradoraVinculo.seguradoraId, this.osId)
      .pipe(finalize(() => this.seguradoraBusy = false)).subscribe({
        next: () => {
          this.seguradoraVinculo = null; this.seguradoraId = null;
          this.messageService.add({ severity: 'success', summary: 'Vínculo removido',
            detail: 'OS preservada; associação desfeita.' });
        },
        error: err => {
          this.seguradoraError = err?.status === 403
            ? 'Acesso negado (403).' : 'Não foi possível remover o vínculo.';
        }
      });
  }

  // === SALVAR CABEÇALHO ===

  salvarHeader() {
    if (this.loading || !this.opcoesCarregadas) return;
    const formVal = this.osForm.getRawValue();
    if (this.osForm.invalid || !formVal.cliente?.id
        || (!this.osId && (!formVal.funcionario || !formVal.statusId))
        || (this.quilometragemObrigatoria && formVal.km == null)
        || (this.nivelCombustivelObrigatorio && !formVal.nivelCombustivel)) {
      this.messageService.add({ severity: 'warn', summary: 'Atenção', detail: 'Preencha os campos obrigatórios.' });
      return;
    }

    const dtAbertura = this.combineDateAndTime(formVal.dataEntrada, formVal.horaEntrada);
    const dtPromessa = this.combineDateAndTime(formVal.dataPrevisao, formVal.horaPrevisao);
    if (!dtAbertura || ((formVal.dataPrevisao || formVal.horaPrevisao) && !dtPromessa)) {
      this.messageService.add({ severity: 'warn', summary: 'Informe uma data e um horário válidos.' });
      return;
    }
    if (dtPromessa && dtPromessa < dtAbertura) {
      this.messageService.add({ severity: 'warn', summary: 'A saída prevista deve ser igual ou posterior à entrada.' });
      return;
    }
    if (formVal.gerarAtividade && (!formVal.veiculoId || !dtPromessa)) {
      this.messageService.add({ severity: 'warn', summary: 'Para gerar a atividade, informe o veículo e a saída prevista.' });
      return;
    }

    this.loading = true;
    const payload: Omit<OrdemServicoRequest, 'empresaId'> = {
        numeroOS: formVal.numeroOS,
        clienteId: formVal.cliente.id,
        veiculoId: formVal.veiculoId ?? undefined,
        statusId: formVal.statusId,
        tipoOS: formVal.tipoOS,
        valorTotal: this.getTotalOS() || 0,
        quilometragemEntrada: formVal.km ?? undefined,
        nivelCombustivelEntrada: formVal.nivelCombustivel ?? undefined,
        dataAbertura: dtAbertura,
        dataPromessa: dtPromessa,
        observacoesInternas: formVal.observacaoInterna,
        observacoesCliente: formVal.descricaoCliente,
        consultorResponsavelId: formVal.funcionario ?? undefined
    };

    const req$ = this.osId
        ? this.osService.update(this.osId, payload, this.osData?.versao)
        : this.osService.abrir(payload, formVal.gerarAtividade);

    req$.pipe(takeUntilDestroyed(this.destroyRef), finalize(() => this.loading = false))
        .subscribe({
            next: (res) => {
              const msg = this.isOrcamento 
                ? (this.osId ? 'Orçamento atualizado!' : 'Orçamento criado! Adicione itens.') 
                : (this.osId ? 'OS atualizada!' : 'OS criada! Adicione itens.');
              this.messageService.add({ severity: 'success', summary: 'Sucesso', detail: msg });
                this.osId = res.id;
                this.osData = res;
                if (!this.osData) this.activeIndex = 1;
                if (this.osId) {
                  if (this.isOrcamento) {
                    this.router.navigate(['/orcamento/visualizar-orcamento', this.osId]);
                  } else {
                    this.router.navigate(['/os/visualizar-os', this.osId]);
                  }
                }
            },
            error: () => {}
        });
  }

  // === ITENS: PRODUTOS ===

  loadItens() {
    if (!this.osId) return;
    this.itemService.listProdutos(this.osId).subscribe(itens => this.itensProduto = itens);
    this.itemService.listServicos(this.osId).subscribe(itens => this.itensServico = itens);
  }

  onTabChange(event: any) {
    if (event.index > 0 && this.osId) {
        this.loadItens();
    }
  }

  abrirDialogProduto() {
    this.produtoForm.reset({ quantidade: 1, desconto: 0 });
    this.dialogProdutoVisible = true;
  }

  filtrarProdutos(event: any) {
    this.produtoService.list({ nome: event.query, size: 10 }).subscribe(
      (res: any) => this.produtosFiltrados = res.content
    );
  }

  onProdutoSelect(event: any) {
    const p = event.value;
    if (p) {
        this.produtoForm.patchValue({ precoUnitario: p.precoVenda });
    }
  }

  adicionarProduto() {
    if (this.produtoForm.invalid || !this.osId) return;
    const val = this.produtoForm.value;
    const total = (val.precoUnitario * val.quantidade) - (val.desconto || 0);

    const item: any = {
        ordemServicoId: this.osId,
        produtoId: val.produto.id,
        descricao: val.produto.nome,
        quantidade: val.quantidade,
        valorUnitario: val.precoUnitario,
        valorTotal: val.precoUnitario * val.quantidade,
        descontoValor: val.desconto,
        valorFinal: total
    };

    this.itemService.addProduto(item).subscribe({
        next: () => {
            this.messageService.add({ severity: 'success', summary: 'Sucesso', detail: 'Produto adicionado' });
            this.dialogProdutoVisible = false;
            this.loadItens();
        },
        error: () => this.messageService.add({ severity: 'error', summary: 'Erro', detail: 'Erro ao adicionar produto' })
    });
  }

  removerProduto(id: number) {
    this.itemService.deleteProduto(id).subscribe(() => {
        this.messageService.add({ severity: 'success', summary: 'Removido', detail: 'Produto removido' });
        this.loadItens();
    });
  }

  // === ITENS: SERVIÇOS ===

  abrirDialogServico() {
    this.servicoForm.reset({ quantidade: 1, desconto: 0 });
    this.dialogServicoVisible = true;
  }

  filtrarServicos(event: any) {
    this.servicoService.list({ search: event.query, size: 10 }).subscribe(
      (res: any) => this.servicosFiltrados = res.content
    );
  }

  onServicoSelect(event: any) {
    const s = event.value;
    if (s) {
        this.servicoForm.patchValue({ precoUnitario: s.precoBase });
    }
  }

  adicionarServico() {
    if (this.servicoForm.invalid || !this.osId) return;
    const val = this.servicoForm.value;
    const total = (val.precoUnitario * val.quantidade) - (val.desconto || 0);

    const item: any = {
        ordemServicoId: this.osId,
        servicoId: val.servico.id,
        descricao: val.servico.nome,
        quantidade: val.quantidade,
        valorUnitario: val.precoUnitario,
        valorTotal: val.precoUnitario * val.quantidade,
        descontoValor: val.desconto,
        valorFinal: total
    };

    this.itemService.addServico(item).subscribe({
        next: () => {
            this.messageService.add({ severity: 'success', summary: 'Sucesso', detail: 'Serviço adicionado' });
            this.dialogServicoVisible = false;
            this.loadItens();
        },
        error: () => this.messageService.add({ severity: 'error', summary: 'Erro', detail: 'Erro ao adicionar serviço' })
    });
  }

  removerServico(id: number) {
    this.itemService.deleteServico(id).subscribe(() => {
        this.messageService.add({ severity: 'success', summary: 'Removido', detail: 'Serviço removido' });
        this.loadItens();
    });
  }

  getTotalOS() {
    const totalProd = this.itensProduto.reduce((acc, i) => acc + i.valorFinal, 0);
    const totalServ = this.itensServico.reduce((acc, i) => acc + i.valorFinal, 0);
    return totalProd + totalServ;
  }

  // === ORÇAMENTO / PROPOSTA / FORMALIZAÇÃO ===

  get isOrcamento(): boolean {
    return this.osForm.get('tipoOS')?.value === TipoOS.ORCAMENTO;
  }

  get isCriarOrcamento(): boolean {
    return !this.osId && this.isOrcamento;
  }

  abrirDialogOrcamento() {
     if (!this.osId) {
         this.messageService.add({ severity: 'warn', summary: 'Salve a OS antes de gerar o orçamento.' });
         return;
     }
     this.dialogOrcamentoVisible = true;
  }

  gerarProposta() {
    if (!this.osId || this.orcamentoForm.invalid) return;

    const val = this.orcamentoForm.value;

    // Calcula totais baseados nos itens atuais
    const totalServ = this.itensServico.reduce((acc, i) => acc + i.valorFinal, 0);
    const totalProd = this.itensProduto.reduce((acc, i) => acc + i.valorFinal, 0);

    const req: OrcamentoRequest = {
        ordemServicoId: this.osId,
        tipoOrcamento: TipoOrcamento.FORMAL,
        status: StatusOrcamento.PENDENTE,
        valorTotal: totalServ + totalProd,
        valorServicos: totalServ,
        valorProdutos: totalProd,
        valorMaoObra: totalServ,
        valorDesconto: 0,
        valorAcrescimo: 0,
        prazoValidadeDias: val.prazoValidade ?? undefined,
        dataVencimento: val.dataVencimento ? formatDate(val.dataVencimento, 'yyyy-MM-dd', 'pt-BR') : undefined,
        condicoesPagamento: val.condicoesPagamento,
        observacoesComerciais: val.observacoes
    };

    this.orcamentoService.create(req).subscribe({
        next: (res) => {
            this.messageService.add({ severity: 'success', summary: 'Proposta gerada!', detail: `Nº: ${res.numeroOrcamento}` });
            this.dialogOrcamentoVisible = false;
        },
        error: (err) => {
            console.error(err);
            this.messageService.add({ severity: 'error', summary: 'Erro', detail: 'Erro ao gerar proposta de orçamento.' });
        }
    });

  }


  // === IMPRESSÃO & FISCAL ===
  imprimirOS() {
    if (!this.osId) return;
    this.loading = true;
    this.osService.imprimir(this.osId)
      .pipe(finalize(() => this.loading = false))
      .subscribe({
        next: (blob) => {
          const url = window.URL.createObjectURL(blob);
          window.open(url);
        },
      error: () => this.messageService.add({ severity: 'error', summary: 'Erro', detail: 'Erro ao gerar relatório.' })
      });
  }

  emitirNfe() {
      if (!this.osId || !this.osData) {
          this.messageService.add({ severity: 'warn', summary: 'Atenção', detail: 'Salve a OS antes de emitir nota.' });
          return;
      }

      this.loading = true;
      const totalProd = this.itensProduto.reduce((acc, i) => acc + i.valorFinal, 0);
      const totalServ = this.itensServico.reduce((acc, i) => acc + i.valorFinal, 0);

      const request: NfeRequest = {
          // faturaId: null, // Pode vincular a Fatura se houver
          tipoOperacao: TipoOperacaoNfe.SAIDA,
          status: StatusNfe.EM_DIGITACAO,
          ambiente: AmbienteNfe.HOMOLOGACAO,
          tipoEmissao: TipoEmissaoNfe.NORMAL,
          dataEmissao: new Date().toISOString(),
          valorTotalNota: totalProd + totalServ,
          valorTotalProdutos: totalProd,
          valorTotalServicos: totalServ,
          observacoes: `Referente a OS #${this.osData.numeroOS}`
      };

      this.nfeService.create(request).subscribe({
          next: (nfe) => {
              this.messageService.add({ severity: 'success', summary: 'NFe gerada!', detail: 'NFe gerada em rascunho.' });
              this.loading = false;
              this.router.navigate(['/financeiro/nfe']);
          },
          error: (err) => {
              console.error(err);
              this.messageService.add({ severity: 'error', summary: 'Erro', detail: 'Erro ao gerar NFe.' });
              this.loading = false;
          }
      });
  }

  private combineDateAndTime(date: string, time: string): string | undefined {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time)) return undefined;
    return `${date}T${time}:00`;
  }

  excluirOS() {
    const id = this.osId;
    if (!id || this.loading) return;
    const msgLabel = this.isOrcamento ? 'o Orçamento' : 'a OS';
    this.confirmationService.confirm({
      message: `Tem certeza que deseja excluir ${msgLabel} #${this.osData?.numeroOS || this.osId}? Esta ação não pode ser desfeita.`,
      title: this.isOrcamento ? 'Excluir orçamento' : 'Excluir ordem de serviço',
      confirmText: 'Excluir',
      type: 'danger'
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(confirmado => {
      if (confirmado && !this.loading) {
        this.loading = true;
        this.osService.delete(id).pipe(takeUntilDestroyed(this.destroyRef), finalize(() => this.loading = false)).subscribe({
          next: () => {
            this.messageService.add({ severity: 'success', summary: this.isOrcamento ? 'Orçamento excluído.' : 'OS excluída.' });
            this.router.navigate([this.isOrcamento ? '/orcamento' : '/os']);
          },
          error: () => {}
        });
      }
    });
  }

  voltar() {
     if (this.emPainel) { this.fecharPainel.emit(); return; }
     this.router.navigate([this.isOrcamento ? '/orcamento' : '/os']);
  }
}
