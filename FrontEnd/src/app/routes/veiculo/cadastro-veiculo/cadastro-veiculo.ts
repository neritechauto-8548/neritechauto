import { Component, DestroyRef, inject, OnInit, Input, Output, EventEmitter, forwardRef } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { environment } from '@env/environment';
import { CommonModule, Location } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, ActivatedRoute } from '@angular/router';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { ButtonModule } from 'primeng/button';
import { TextareaModule } from 'primeng/textarea';
import { AutoCompleteModule } from 'primeng/autocomplete';
import { TabsModule } from 'primeng/tabs'; // Importando TabsModule completo para garantir compatibilidade
import { TableModule } from 'primeng/table';
import { DialogModule } from 'primeng/dialog';
import { FileUploadModule } from 'primeng/fileupload';
import { TagModule } from 'primeng/tag';
import { MessageService } from 'primeng/api';
import { ConfirmationService } from '@shared/services/confirmation.service';
import { NgxPermissionsService } from 'ngx-permissions';
import { SkeletonModule } from 'primeng/skeleton';
import { timer } from 'rxjs';
import { switchMap, take, takeWhile } from 'rxjs/operators';

import { VeiculoService } from '../veiculo/veiculo.service';
import { AdminService } from '../../configuracoes/administrador/admin.service';
import { RecursosApi, type AcessorioChecklist } from '../../produtos-servicos/servicos/recursos-api.service';
import { ClientesService } from '../../cliente/cliente/cliente.service';
import { CadastroCliente } from '../../cliente/cadastro-cliente/cadastro-cliente';
import {
  VeiculoRequest,
  VeiculoResponse,
  DadosManuaisVeiculo,
  MovimentoVeiculo,
  StatusVeiculo,
  MarcaVeiculoResponse,
  ModeloVeiculoResponse,
  AnoModeloResponse,
  TipoCombustivelResponse,
  getStatusVeiculoOptions
} from '../models/veiculo.models';

@Component({
  selector: 'cadastro-veiculo',
  standalone: true,
  templateUrl: './cadastro-veiculo.html',
  styleUrls: ['./cadastro-veiculo.scss'],
  imports: [
    CommonModule,
    FormsModule,
    InputTextModule,
    SelectModule,
    ButtonModule,
    TextareaModule,
    AutoCompleteModule,
    TagModule,
    SkeletonModule,
    forwardRef(() => CadastroCliente)
  ],
})
export class CadastroVeiculo implements OnInit {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly location = inject(Location);
  private readonly veiculoService = inject(VeiculoService);
  private readonly adminService = inject(AdminService);
  private readonly clientesService = inject(ClientesService);
  private readonly messageService = inject(MessageService);
  private readonly catalogoRecursos = inject(RecursosApi);
  private readonly destroyRef = inject(DestroyRef);
  conferenciaAberta = false;
  buscandoAcessorios = false;
  erroAcessorios = '';
  itensConferencia: Array<AcessorioChecklist & { presente: boolean }> = [];

  abrirConferenciaAcessorios(): void {
    if (this.buscandoAcessorios) return;
    this.conferenciaAberta = true;
    this.buscandoAcessorios = true;
    this.erroAcessorios = '';
    this.itensConferencia = [];
    this.catalogoRecursos.checklistAcessorios().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: itens => {
        this.itensConferencia = itens.map(item => ({ ...item, presente: item.padrao && !this.form.acessorios?.trim() }));
        this.buscandoAcessorios = false;
      },
      error: () => {
        this.buscandoAcessorios = false;
        this.erroAcessorios = 'Não foi possível carregar o checklist de acessórios.';
      },
    });
  }

  aplicarConferenciaAcessorios(): void {
    const anterior = this.form.acessorios ?? '';
    const existentes = new Set(anterior.split(';').map(item => item.trim()));
    const presentes = this.itensConferencia.filter(item => item.presente).map(item => {
      const comentario = item.comentario?.trim();
      return comentario ? `${item.descricao} — ${comentario}` : item.descricao;
    });
    const novos = presentes.filter(item => !existentes.has(item));
    const historico = [anterior, ...novos].filter(Boolean).join('; ');
    if (historico.length > 2000) {
      this.erroAcessorios = 'A conferência e as anotações do veículo devem somar até 2.000 caracteres.';
      return;
    }
    this.form.acessorios = historico;
    this.conferenciaAberta = false;
  }
  private readonly confirmationService = inject(ConfirmationService);
  private readonly permissionsService = inject(NgxPermissionsService);

  @Input() modalMode = false;
  @Input() emPainelOS = false;
  @Input() veiculoId: number | null = null;
  @Input() clienteInicial: any | null = null;
  @Output() saved = new EventEmitter<VeiculoResponse>();
  @Output() canceled = new EventEmitter<void>();

  readonly isUxPreview = environment.uxPreview;
  buscaAssistidaExpandida = false;
  searchMode: 'placa' | 'chassi' = 'placa';
  lookupState: 'idle' | 'loading' | 'found' | 'none' | 'error' | 'unavailable' = 'idle';
  lookupMessage = '';
  selectedFabricationYear:number|null=null;
  get availableFabricationYears():number[] {
    return [...new Set(this.anosModelos.map(x=>x.anoFabricacao))].sort((a,b)=>b-a);
  }
  get availableYearModels():AnoModeloResponse[] {
    return this.anosModelos.filter(x=>this.selectedFabricationYear===null || x.anoFabricacao===this.selectedFabricationYear);
  }
  onFabricationYearChange():void {
    const selected=this.anosModelos.find(x=>x.id===this.form.anoModeloId);
    if(selected && selected.anoFabricacao!==this.selectedFabricationYear) this.form.anoModeloId=undefined;
  }
  customerLookupOpen = false;
  customerQuery = '';
  customerLookupError = '';
  customerLoading = false;
  clientCreationOpen = false;
  foundVehicle: VeiculoResponse | null = null;
  openCustomerLookup(): void {
    this.customerLookupOpen = true;
    this.searchCliente({query:this.customerQuery});
  }
  searchCustomerText(value:string): void {
    this.customerQuery=value;
    this.searchCliente({query:value});
  }
  chooseCustomer(customer:any): void {
    this.selectedCliente=customer;
    this.form.clienteId=customer.id;
    this.customerQuery=customer.nome;
    this.customerLookupOpen=false;
  }
  clearCustomer(): void {
    this.selectedCliente=null;this.form.clienteId=0;this.customerQuery='';this.customerLookupOpen=false;
  }
  onClientCreationSaved(value:any):void {
    if(!value?.id)return;
    this.chooseCustomer({...value,nome:value.nomeCompleto||value.nomeFantasia||value.razaoSocial||'',cpfCnpj:value.cpf||value.cnpj||''});
    this.clientCreationOpen=false;
  }
  existingVehicleId: number | null = null;

  modoManual = false;
  dadosManuais: DadosManuaisVeiculo = { marca: '', modelo: '' };
  versao?: number;
  kmOriginal?: number;
  private proprietarioOriginal?: number;
  private statusOriginal?: StatusVeiculo;
  movimentosAbertos = false;
  movimentos: MovimentoVeiculo[] = [];
  carregandoMovimentos = false;
  erroMovimentos = false;

  get quilometragemReduzida(): boolean {
    return this.kmOriginal != null && this.form.quilometragemAtual != null
      && this.form.quilometragemAtual < this.kmOriginal;
  }

  consultarMovimentos(): void {
    if (!this.id) return;
    this.movimentosAbertos = !this.movimentosAbertos;
    if (!this.movimentosAbertos || this.carregandoMovimentos) return;
    this.erroMovimentos = false;
    this.carregandoMovimentos = true;
    this.veiculoService.movimentos(this.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: movimentos => {
        this.movimentos = movimentos;
        this.carregandoMovimentos = false;
      },
      error: () => {
        this.erroMovimentos = true;
        this.carregandoMovimentos = false;
      },
    });
  }
  fotoArquivo: File | null = null;
  fotoPreviaUrl: string | null = null;

  selecionarFoto(evento: Event): void {
    const arquivo = (evento.target as HTMLInputElement).files?.[0];
    if (arquivo) this.prepararFoto(arquivo);
  }

  soltarFoto(evento: DragEvent): void {
    evento.preventDefault();
    const arquivo = evento.dataTransfer?.files[0];
    if (arquivo) this.prepararFoto(arquivo);
  }

  private prepararFoto(arquivo: File): void {
    if (!['image/png', 'image/jpeg'].includes(arquivo.type) || arquivo.size > 5 * 1024 * 1024) {
      this.messageService.add({ severity: 'warn', summary: 'Imagem inválida', detail: 'Selecione PNG ou JPG de até 5 MB.' });
      return;
    }
    if (this.fotoPreviaUrl) URL.revokeObjectURL(this.fotoPreviaUrl);
    this.fotoArquivo = arquivo;
    this.fotoPreviaUrl = URL.createObjectURL(arquivo);
  }

  get canSaveModal(): boolean {
    return !!this.selectedCliente?.id
      && this.camposObrigatoriosPreenchidos() && !this.existingVehicleId && !this.saving && !this.isUxPreview;
  }

  private camposObrigatoriosPreenchidos(): boolean {
    const identificacao = this.modoManual
      ? !!this.dadosManuais.marca.trim() && !!this.dadosManuais.modelo.trim()
      : !!this.form.marcaId && !!this.form.modeloId;
    const dentroDoLimite = (valor: number | null | undefined, minimo: number, maximo = Number.POSITIVE_INFINITY) =>
      valor == null || (Number.isFinite(valor) && valor >= minimo && valor <= maximo);
    const numerosValidos = dentroDoLimite(this.form.quilometragemAtual, 0)
      && dentroDoLimite(this.form.quilometragemCadastro, 0)
      && dentroDoLimite(this.form.cilindrada, 0, 99.99)
      && dentroDoLimite(this.form.quantidadeValvulas, 0, 99)
      && dentroDoLimite(this.form.quantidadeCilindros, 0, 99);
    return /^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$/.test(this.placaNormalizada())
      && identificacao && numerosValidos
      && (!this.quilometragemReduzida || !!this.form.justificativaQuilometragem?.trim());
  }

  private placaNormalizada(): string {
    return (this.form.placa ?? '').replace(/[\s-]/g, '').toUpperCase();
  }

  // Estado Geral
  loading = false;
  saving = false;
  error: string | null = null;

  // Dados do Veículo
  id: number | null = null; // ID do veículo se estiver editando ou após salvar
  form: VeiculoRequest = {
    clienteId: 0,
    placa: '',
    marcaId: undefined,
    modeloId: undefined,
    anoModeloId: undefined,
    combustivelId: undefined,
    chassi: '',
    renavam: '',
    numeroMotor: '',
    corExterna: '',
    quilometragemAtual: undefined,
    quilometragemCadastro: undefined,
    proximaRevisaoKm: undefined,
    proximaRevisaoData: undefined,
    observacoes: '',
    status: undefined
  };

  // Listas de apoio
  marcas: MarcaVeiculoResponse[] = [];
  modelos: ModeloVeiculoResponse[] = [];
  anosModelos: AnoModeloResponse[] = [];
  combustiveis: TipoCombustivelResponse[] = [];
  loadingMarcas = false;
  loadingModelos = false;
  loadingAnosModelos = false;
  loadingCombustiveis = false;
  erroMarcas = '';
  solicitandoCargaFipe = false;
  mensagemCargaFipe = '';
  erroModelos = '';
  erroAnosModelos = '';
  erroCombustiveis = '';
  readonly coresVeiculo = ['Branco', 'Prata', 'Preto', 'Cinza', 'Vermelho', 'Azul', 'Verde', 'Amarelo', 'Bege', 'Marrom', 'Dourado', 'Laranja', 'Roxo'];
  private sequenciaCarregamentoModelos = 0;
  private sequenciaCarregamentoAnos = 0;
  statusOptions = getStatusVeiculoOptions();

  // Busca de Cliente
  filteredClientes: any[] = [];
  selectedCliente: any | null = null;

  ngOnInit() {
    this.loadMarcas();
    this.loadCombustiveis();

    if (this.clienteInicial?.id && !this.veiculoId) {
      const cliente = this.clienteInicial;
      this.chooseCustomer({
        ...cliente,
        nome: cliente.nome || cliente.nomeCompleto || cliente.nomeFantasia || cliente.razaoSocial || '',
        cpfCnpj: cliente.cpfCnpj || cliente.cpf || cliente.cnpj || ''
      });
    }

    if (this.modalMode && this.veiculoId) {
      this.id = this.veiculoId;
      this.loadVeiculo(this.id);
      return;
    }

    if (this.modalMode) {
      const clienteId = this.route.snapshot.queryParamMap.get('clienteId');
      if (!this.selectedCliente && clienteId) {
        this.form.clienteId = Number(clienteId);
        this.clientesService.getById(Number(clienteId)).subscribe(cliente => {
          this.chooseCustomer({
            ...cliente,
            nome: cliente.nomeCompleto || cliente.nomeFantasia || cliente.razaoSocial || '',
            cpfCnpj: cliente.cpf || cliente.cnpj || ''
          });
        });
      }
      return;
    }

    // Verificar se é edição (tem ID na rota)
    this.route.paramMap.subscribe(params => {
      const idStr = params.get('id');
      if (idStr) {
        this.id = Number(idStr);
        this.loadVeiculo(this.id);
      } else {
        // Modo criação: verifica se há um cliente pré-selecionado na URL (via listagem de clientes)
        this.route.queryParamMap.subscribe(qParams => {
          const cId = qParams.get('clienteId');
          if (cId) {
            this.form.clienteId = Number(cId);
            this.clientesService.getById(Number(cId)).subscribe(c => {
               this.selectedCliente = {
                   ...c,
                   nome: c.nomeCompleto || c.nomeFantasia || c.razaoSocial || '',
                   cpfCnpj: c.cpf || c.cnpj || ''
               };
               this.customerQuery = this.selectedCliente.nome;
            });
          }
        });
      }
    });
  }

  // ========== CARREGAMENTO DADOS ==========

  loadVeiculo(id: number) {
    this.loading = true;
    this.veiculoService.getById(id).subscribe({
      next: (res) => {
        this.form = { ...res };
        this.versao = res.versao;
        this.statusOriginal = res.status;
        this.proprietarioOriginal = res.clienteId;
        this.kmOriginal = res.quilometragemAtual;
        this.modoManual = !res.marcaId && !res.modeloId && !!(res.marcaNome || res.modeloNome);
        if (this.modoManual) {
          this.dadosManuais = {
            marca: res.marcaNome ?? '',
            modelo: res.modeloNome ?? '',
            versaoModelo: res.versaoModelo,
            anoFabricacao: res.anoFabricacao,
            anoModelo: res.anoModelo,
          };
        }
        this.selectedFabricationYear = res.anoFabricacao ?? null;
        this.veiculoService.obterFotoVeiculo(id).subscribe({
          next: arquivo => {
            if (!arquivo?.size) return;
            if (this.fotoPreviaUrl) URL.revokeObjectURL(this.fotoPreviaUrl);
            this.fotoPreviaUrl = URL.createObjectURL(arquivo);
          },
          error: () => { /* Veículos antigos podem não ter foto. */ },
        });
        if (res.clienteId) {
          const clienteVinculado = { id: res.clienteId, nome: res.clienteNome || 'Cliente vinculado' };
          this.selectedCliente = clienteVinculado;
          this.customerQuery = clienteVinculado.nome;
          this.clientesService.getById(res.clienteId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
            next: cliente => {
              if (this.selectedCliente !== clienteVinculado) return;
              this.selectedCliente = { ...clienteVinculado, cpfCnpj: cliente.cpf || cliente.cnpj || '' };
            },
            error: () => { /* A edição usa o vínculo autorizado entregue no próprio cadastro. */ },
          });
        }
        // Carregar modelos se houver marca
        if (res.marcaId) {
            this.loadModelos(res.marcaId);
        }
        if (res.modeloId) {
            this.loadAnosModelos(res.modeloId);
        }

        this.loading = false;
      },
      error: (err) => {
        console.error('Erro ao carregar veículo', err);
        this.messageService.add({ severity: 'error', summary: 'Erro', detail: 'Erro ao carregar veículo.' });
        this.loading = false;
      }
    });
  }

  loadMarcas() {
    this.loadingMarcas = true;
    this.erroMarcas = '';
    this.veiculoService.listMarcas({ ativo: true, size: 1000 }).subscribe({
      next: (page) => {
        this.marcas = page.content;
        this.loadingMarcas = false;
      },
      error: (err) => {
        console.error('Erro ao carregar marcas:', err);
        this.erroMarcas = 'Não foi possível carregar as marcas. Tente novamente.';
        this.loadingMarcas = false;
      }
    });
  }

  iniciarCargaFipe(): void {
    if (this.solicitandoCargaFipe) return;
    this.solicitandoCargaFipe = true;
    this.mensagemCargaFipe = '';
    this.erroMarcas = '';
    this.loadingMarcas = true;

    this.adminService.carregarFipe().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => this.aguardarMarcasFipe(),
      error: (err) => {
        // HTTP 409 means another request already started the same background load.
        if (err.status === 409) {
          this.aguardarMarcasFipe();
          return;
        }
        this.solicitandoCargaFipe = false;
        this.loadingMarcas = false;
        this.erroMarcas = err.error?.mensagem || 'Não foi possível iniciar a carga FIPE.';
      },
    });
  }

  private aguardarMarcasFipe(): void {
    timer(3000, 5000).pipe(
      switchMap(() => this.veiculoService.listMarcas({ size: 1000 })),
      take(36),
      takeWhile(page => !page.content?.length, true),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe({
      next: page => {
        if (page.content?.length) {
          this.marcas = page.content;
          this.mensagemCargaFipe = '';
          this.loadingMarcas = false;
          this.solicitandoCargaFipe = false;
        }
      },
      error: () => {
        this.loadingMarcas = false;
        this.solicitandoCargaFipe = false;
        this.erroMarcas = 'A carga FIPE foi iniciada, mas não foi possível atualizar as marcas agora.';
      },
      complete: () => {
        if (this.solicitandoCargaFipe) {
          this.solicitandoCargaFipe = false;
          this.loadingMarcas = false;
          this.mensagemCargaFipe = 'A carga continua em segundo plano. Atualize as marcas em alguns minutos.';
        }
      },
    });
  }

  loadCombustiveis() {
    this.loadingCombustiveis = true;
    this.erroCombustiveis = '';
    this.veiculoService.listTiposCombustivel().subscribe({
      next: (res) => {
        this.combustiveis = res;
        this.loadingCombustiveis = false;
      },
      error: (err) => {
        console.error('Erro ao carregar tipos de combustível:', err);
        this.erroCombustiveis = 'Não foi possível carregar os combustíveis.';
        this.loadingCombustiveis = false;
      }
    });
  }

  onMarcaChange() {
    ++this.sequenciaCarregamentoModelos;
    ++this.sequenciaCarregamentoAnos;
    this.loadingModelos = false;
    this.loadingAnosModelos = false;
    this.form.modeloId = undefined;
    this.modelos = [];
    this.anosModelos = [];
    this.form.anoModeloId = undefined;
    this.selectedFabricationYear = null;
    if (this.form.marcaId) {
      this.loadModelos(this.form.marcaId);
    } else {
      this.loadingModelos = false;
    }
  }

  alterarBuscaInterna(): void {
    this.lookupState = 'idle';
    this.lookupMessage = '';
    this.foundVehicle = null;
    this.existingVehicleId = null;
  }

  consultarCadastroInterno(): void {
    this.alterarBuscaInterna();
    const modo = this.searchMode;
    const placa = this.form.placa.trim().replace(/[\s-]/g, '').toUpperCase();
    const chassi = (this.form.chassi ?? '').trim().toUpperCase();
    if (modo === 'placa' ? !/^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$/.test(placa) :
        !/^(?:[A-Z0-9]{5,16}|[A-HJ-NPR-Z0-9]{17})$/.test(chassi)) {
      this.lookupState = 'error';
      this.lookupMessage = modo === 'placa' ? 'Informe uma placa brasileira válida.' : 'Informe um chassi válido.';
      return;
    }
    if (this.isUxPreview) {
      this.lookupState = 'unavailable';
      this.lookupMessage = 'Consulta indisponível na demonstração sem login.';
      return;
    }
    if (modo === 'placa') this.form.placa = placa;
    else this.form.chassi = chassi;
    const valor = modo === 'placa' ? placa : chassi;
    const atual = () => modo === this.searchMode && this.lookupState === 'loading' &&
      valor === (modo === 'placa' ? this.form.placa : this.form.chassi);
    const consulta = modo === 'placa'
      ? this.veiculoService.getByPlacaInterna(placa)
      : this.veiculoService.getByChassiInterno(chassi);
    this.lookupState = 'loading';
    consulta.subscribe({
      next: vehicle => {
        if (!atual()) return;
        this.lookupState = 'found';
        this.foundVehicle = vehicle;
        this.existingVehicleId = vehicle.id === this.id ? null : vehicle.id;
        this.lookupMessage = 'Veículo encontrado no cadastro da oficina.';
      },
      error: err => {
        if (!atual()) return;
        this.lookupState = err.status === 404 ? 'none' : 'error';
        this.lookupMessage = err.status === 404
          ? 'Veículo não encontrado. Continue o cadastro manual.'
          : err.status === 409
            ? 'Há mais de um cadastro para este chassi. Consulte pela placa.'
            : 'Não foi possível consultar os veículos da oficina. Tente novamente.';
      }
    });
  }

  loadModelos(marcaId: number) {
    const sequencia = ++this.sequenciaCarregamentoModelos;
    this.loadingModelos = true;
    this.erroModelos = '';
    this.modelos = [];
    this.veiculoService.listModelos(marcaId).subscribe({
      next: (data) => {
        if (sequencia !== this.sequenciaCarregamentoModelos || marcaId !== this.form.marcaId) return;
        this.modelos = data;
        this.loadingModelos = false;
      },
      error: (err) => {
        if (sequencia !== this.sequenciaCarregamentoModelos || marcaId !== this.form.marcaId) return;
        console.error('Erro ao carregar modelos:', err);
        this.erroModelos = 'Não foi possível carregar os modelos desta marca.';
        this.loadingModelos = false;
      }
    });
  }

  onModeloChange() {
    ++this.sequenciaCarregamentoAnos;
    this.loadingAnosModelos = false;
    if (this.form.modeloId) {
      this.loadAnosModelos(this.form.modeloId);
    } else {
      this.anosModelos = [];
      this.form.anoModeloId = undefined;
    }
  }

  loadAnosModelos(modeloId: number) {
    const sequencia = ++this.sequenciaCarregamentoAnos;
    this.loadingAnosModelos = true;
    this.erroAnosModelos = '';
    this.anosModelos = [];
    this.veiculoService.listAnosModelo(modeloId).subscribe({
      next: (data) => {
        if (sequencia !== this.sequenciaCarregamentoAnos || modeloId !== this.form.modeloId) return;
        this.anosModelos = data;
        const current=data.find(x=>x.id===this.form.anoModeloId);
        this.selectedFabricationYear=current?.anoFabricacao ?? null;
        this.loadingAnosModelos = false;
      },
      error: (err) => {
        if (sequencia !== this.sequenciaCarregamentoAnos || modeloId !== this.form.modeloId) return;
        console.error('Erro ao carregar anos modelo:', err);
        this.erroAnosModelos = 'Não foi possível carregar os anos deste modelo.';
        this.loadingAnosModelos = false;
      }
    });
  }

  searchCliente(event: {query:string}) {
    const query=(event.query||'').trim();
    this.customerLoading=true;this.customerLookupError='';
    const filter:any={page:0,size:10,sort:'nomeCompleto,asc'};
    // A busca do backend é OR em nome/razão social/nome fantasia/documento.
    if(query)filter.busca=query;
    this.clientesService.list(filter).subscribe({
      next: page => {
        this.filteredClientes=(page.content||[]).map(c=>({...c,
          nome:c.nomeCompleto||c.nomeFantasia||c.razaoSocial||'',cpfCnpj:c.cpf||c.cnpj||''}));
        this.customerLoading=false;
      },
      error: () => {
        this.filteredClientes=[];this.customerLoading=false;
        this.customerLookupError='Não foi possível consultar os clientes desta empresa.';
      }
    });
  }

  get marcaOptions() {
    return this.marcas.map(m => ({ label: m.nome, value: m.id }));
  }

  get modeloOptions() {
    return this.modelos.map(m => ({ label: m.nome, value: m.id }));
  }

  get anoModeloOptions() {
    return this.anosModelos.map(a => ({ label: `${a.anoModelo} / ${a.anoFabricacao} ${a.descricao ? '- '+a.descricao : ''}`, value: a.id }));
  }

  get combustivelOptions() {
    return this.combustiveis.map(c => ({ label: c.nome, value: c.id }));
  }

  get corOptions() {
    return this.coresVeiculo.map(cor => ({ label: cor, value: cor }));
  }

  // ========== SALVAR VEÍCULO ==========

  salvar(confirmado = false): void {
    if (this.saving || this.isUxPreview) return;
    if (this.modalMode && !this.canSaveModal) {
      this.messageService.add({ severity: 'warn', summary: 'Confira o cadastro', detail: 'Informe cliente, placa, marca e modelo. Justifique uma redução de quilometragem.' });
      return;
    }
    if (!this.modalMode && !this.camposObrigatoriosPreenchidos()) {
      this.messageService.add({ severity: 'warn', summary: 'Confira o cadastro', detail: 'Informe placa, marca e modelo. Justifique uma redução de quilometragem.' });
      return;
    }
    const isNew = !this.id;
    const reqPerm = isNew ? 'VEICULO_CRIAR' : 'VEICULO_EDITAR';
    if (!this.permissionsService.getPermission(reqPerm) && !environment.uxPreview) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Atenção',
        detail: 'Seu perfil não possui permissão para realizar esta operação.'
      });
      return;
    }

    if (!this.selectedCliente) {
      this.messageService.add({ severity: 'warn', summary: 'Atenção', detail: 'Selecione um cliente.' });
      return;
    }
    const transferencia = !!this.id && this.proprietarioOriginal !== this.selectedCliente.id;
    const inativacao = !!this.id && this.statusOriginal !== StatusVeiculo.INATIVO && this.form.status === StatusVeiculo.INATIVO;
    if (!confirmado && (transferencia || inativacao)) {
      this.saving = true;
      this.confirmationService.confirm({
        title: 'Confirmar alteração do veículo',
        message: `Confirme a alteração em ${this.form.placa}. O histórico dos atendimentos será preservado.`,
        confirmText: transferencia ? 'Confirmar transferência' : 'Inativar veículo',
        cancelText: 'Cancelar',
        type: 'warning',
      }).subscribe(aceito => {
        this.saving = false;
        if (aceito) this.salvar(true);
      });
      return;
    }

    this.form.clienteId = this.selectedCliente.id;
    this.saving = true;

    const requestBody: VeiculoRequest = {
      placa: this.placaNormalizada(),
      chassi: this.form.chassi,
      renavam: this.form.renavam,
      corExterna: this.form.corExterna,
      numeroMotor: this.form.numeroMotor,
      quilometragemAtual: this.form.quilometragemAtual,
      status: this.form.status,
      clienteId: this.form.clienteId,
      marcaId: this.modoManual ? undefined : this.form.marcaId,
      modeloId: this.modoManual ? undefined : this.form.modeloId,
      anoModeloId: this.modoManual ? undefined : this.form.anoModeloId,
      dadosManuais: this.modoManual ? this.dadosManuais : undefined,
      justificativaQuilometragem: this.quilometragemReduzida ? this.form.justificativaQuilometragem : undefined,
      combustivelId: this.form.combustivelId,
      quilometragemCadastro: this.form.quilometragemCadastro,
      dataUltimaRevisao: this.form.dataUltimaRevisao,
      proximaRevisaoData: this.form.proximaRevisaoData,
      proximaRevisaoKm: this.form.proximaRevisaoKm,
      observacoes: this.form.observacoes,
      geracao: this.form.geracao,
      frota: this.form.frota,
      tipoVeiculo: this.form.tipoVeiculo,
      acessorios: this.form.acessorios,
      cilindrada: this.form.cilindrada,
      quantidadeValvulas: this.form.quantidadeValvulas,
      quantidadeCilindros: this.form.quantidadeCilindros,
      nomeMotor: this.form.nomeMotor,
      codigoMotor: this.form.codigoMotor,
      potenciasCv: this.form.potenciasCv,
      linha: this.form.linha,
      entradaAr: this.form.entradaAr,
      sistemaFreios: this.form.sistemaFreios,
      sistemaTracao: this.form.sistemaTracao,
      sistemaInjecao: this.form.sistemaInjecao,
      configuracaoMotor: this.form.configuracaoMotor,
      freioDianteiro: this.form.freioDianteiro,
      freioTraseiro: this.form.freioTraseiro,
      direcao: this.form.direcao,
      cambio: this.form.cambio,
      arCondicionado: this.form.arCondicionado,
      portas: this.form.portas
    };

    const request = this.id
        ? this.veiculoService.update(this.id, requestBody, this.versao)
        : this.veiculoService.create(requestBody);

    request.subscribe({
      next: (response) => {
        const eraNovo = !this.id;
        this.versao = response.versao;
        this.kmOriginal = response.quilometragemAtual;
        this.proprietarioOriginal = response.clienteId;
        this.statusOriginal = response.status;
        const concluir = () => {
          this.messageService.add({ severity: 'success', summary: 'Sucesso', detail: 'Veículo salvo com sucesso!' });
          if (this.modalMode) this.saved.emit(response);
          else if (eraNovo && response.id) this.router.navigate(['/veiculo/editar', response.id], { replaceUrl: true });
          this.id = response.id;
          this.saving = false;
        };
        if (this.fotoArquivo && response.id) {
          this.id = response.id;
          this.veiculoService.salvarFotoVeiculo(response.id, this.fotoArquivo).subscribe({
            next: () => { this.fotoArquivo = null; concluir(); },
            error: () => {
              this.messageService.add({ severity: 'error', summary: 'Foto não salva', detail: 'O veículo foi salvo. Tente enviar a foto novamente.' });
              this.saving = false;
            },
          });
        } else concluir();
      },
      error: (err) => {
        console.error('Erro ao salvar veículo:', err);
        const msg = err.error?.message || 'Erro ao salvar veículo.';
        this.messageService.add({ severity: 'error', summary: 'Erro', detail: msg });
        this.saving = false;
      }
    });
  }

  cancelar() {
    if (this.modalMode) this.canceled.emit();
    else this.location.back();
  }

  excluirVeiculo() {
    if (!this.id) return;
    if (!this.permissionsService.getPermission('VEICULO_EXCLUIR')) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Atenção',
        detail: 'Seu perfil não possui permissão para realizar esta operação.'
      });
      return;
    }

    this.confirmationService.confirm({
      title: 'Excluir Veículo',
      message: `Tem certeza que deseja excluir este veículo? Esta ação não pode ser desfeita.`,
      confirmText: 'Excluir Veículo',
      cancelText: 'Cancelar',
      type: 'danger',
      icon: 'warning'
    }).subscribe(confirmed => {
      if (confirmed) {
        this.veiculoService.delete(this.id!).subscribe({
            next: () => {
                this.messageService.add({ severity: 'success', summary: 'Sucesso', detail: 'Veículo excluído com sucesso!' });
                this.router.navigate(['/veiculo']);
            },
            error: (err) => {
                console.error(err);
                this.messageService.add({ severity: 'error', summary: 'Erro', detail: 'Erro ao excluir veículo.' });
            }
        });
      }
    });
  }
}
