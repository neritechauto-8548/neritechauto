import { Component, EventEmitter, Input, OnDestroy, OnInit, Output, TemplateRef, ViewChild, ViewContainerRef, inject } from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { Overlay, OverlayModule, OverlayRef } from '@angular/cdk/overlay';
import { TemplatePortal } from '@angular/cdk/portal';
import { AbstractControl, FormControl, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { A11yModule } from '@angular/cdk/a11y';
import { MatIconModule } from '@angular/material/icon';
import { MessageService } from 'primeng/api';
import { NgxPermissionsService } from 'ngx-permissions';
import { Subscription, finalize, timeout } from 'rxjs';
import { ConfirmationService } from '@shared/services/confirmation.service';
import { LocalStorageService } from '@shared/services/storage.service';
import { UtilService } from '@shared/services/util.service';
import { empresaIdAtual } from '@shared/utils/empresa-context';
import { isValidCpf } from '@shared/utils/validators';
import {
  emailEmpresaValido, formatarCepBrasil, formatarTelefoneBrasil, normalizarCepBrasil, normalizarTelefoneBrasil
} from '../../empresa/empresa-validation';
import { FuncionarioRequest, FuncionarioResponse, FuncionarioService } from '../funcionario.service';
import { CargoRequest, CargoResponse, CargoService } from '../../cargos/cargo.service';
import { Epi, EpiEntrega, EpiMovimento, EpiMovimentoRequest, EpiService, TipoMovimentoEpi } from '../../epis/epi.service';
import { ContatoFuncionario, ContatoFuncionarioService, ContatoPayload, MeioContato, TipoMeio } from '../contato-funcionario.service';
import { PermissaoService, FuncaoResponse } from '../../permissoes/permissao.service';
import { UsuarioService } from '../../usuario.service';
import { ACESSO_USUARIOS } from '../../usuarios/acesso-usuarios';
import { EmpresaService } from '../../empresa/services/empresa.service';
import { AreaRecurso, RecursosApi } from '../../../produtos-servicos/servicos/recursos-api.service';

type AbaFuncionario = 'geral' | 'profissional' | 'epis' | 'contatos';
type ItemEntregaEpi = { epiId: number | null; dataEntrega: string; dataValidade: string; quantidade: number; chaveRegistro: string };

const nomeValido = (campo: AbstractControl<string | null>) =>
  (campo.value?.trim().length ?? 0) >= 2 ? null : { nome: true };
const cpfValido = (campo: AbstractControl<string | null>) =>
  isValidCpf(campo.value ?? '') ? null : { cpf: true };
const decimal = (max: number) => [
  Validators.min(0), Validators.max(max),
  (campo: AbstractControl<number | null>) =>
    campo.value == null || /^\d+(\.\d{1,2})?$/.test(String(campo.value)) ? null : { decimal: true }
];

@Component({
  selector: 'cadastro-colaborador',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule, A11yModule, MatIconModule, OverlayModule],
  templateUrl: './cadastro-colaborador.html',
  styleUrls: ['./cadastro-colaborador.scss']
})
export class CadastroColaborador implements OnInit, OnDestroy {
  @ViewChild('epiPortal') private epiPortal?: TemplateRef<unknown>;
  @ViewChild('contatoPortal') private contatoPortal?: TemplateRef<unknown>;
  @ViewChild('fotoPortal') private fotoPortal?: TemplateRef<unknown>;
  @Input() drawerMode = false;
  @Input() drawerFuncionarioId?: number;
  @Output() drawerClosed = new EventEmitter<boolean>();
  private readonly funcionarios = inject(FuncionarioService);
  private readonly cargosService = inject(CargoService);
  private readonly episService = inject(EpiService);
  private readonly contatosService = inject(ContatoFuncionarioService);
  private readonly permissoes = inject(PermissaoService);
  private readonly acesso = inject(NgxPermissionsService);
  private readonly usuarios = inject(UsuarioService);
  private readonly empresas = inject(EmpresaService);
  private readonly recursos = inject(RecursosApi);
  private readonly storage = inject(LocalStorageService);
  private readonly util = inject(UtilService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly location = inject(Location);
  private readonly mensagens = inject(MessageService);
  private readonly confirmation = inject(ConfirmationService);
  private readonly overlay = inject(Overlay);
  private readonly viewContainer = inject(ViewContainerRef);
  private epiOverlayRef?: OverlayRef;
  private contatoOverlayRef?: OverlayRef;
  private fotoOverlayRef?: OverlayRef;
  private consultaCep?: Subscription;
  private ultimoCepConsultado: string | null = null;

  funcionarioId?: number;
  usuarioId?: number;
  buscandoCep = false;
  aba: AbaFuncionario = 'geral';
  formulario: FuncionarioRequest = { empresaId: 0, nomeCompleto: '', cpf: '', status: 'ATIVO' };
  readonly campos = new FormGroup({
    nomeCompleto: new FormControl('', [nomeValido, Validators.maxLength(255)]),
    cpf: new FormControl('', [cpfValido]),
    rg: new FormControl('', Validators.maxLength(20)),
    dataNascimento: new FormControl(''),
    sexo: new FormControl(''),
    observacoes: new FormControl('', Validators.maxLength(2000)),
    cep: new FormControl('', Validators.pattern(/^\d{5}-?\d{3}$/)),
    logradouro: new FormControl('', Validators.maxLength(255)),
    numero: new FormControl('', Validators.maxLength(20)),
    complemento: new FormControl('', Validators.maxLength(100)),
    bairro: new FormControl('', Validators.maxLength(100)),
    cidade: new FormControl('', Validators.maxLength(100)),
    estado: new FormControl(''),
    perfilProfissional: new FormControl(''),
    registroProfissional: new FormControl('', Validators.maxLength(80)),
    tipoProfissional: new FormControl(''),
    areaAtuacao: new FormControl(''),
    cargoId: new FormControl<number | null>(null),
    escolaridade: new FormControl(''),
    dataAdmissao: new FormControl(''),
    carteiraTrabalho: new FormControl('', Validators.maxLength(20)),
    pisPasep: new FormControl('', Validators.maxLength(15)),
    salarioBase: new FormControl<number | null>(null, decimal(99_999_999.99)),
    comissaoPecas: new FormControl<number | null>(null, decimal(100)),
    comissaoServicos: new FormControl<number | null>(null, decimal(100)),
    linhasTransporte: new FormControl('', Validators.maxLength(255)),
    valeTransporte: new FormControl<number | null>(null, decimal(999_999.99))
  });
  salvando = false;
  carregando = false;
  erroCadastro = '';
  alterandoSituacao = false;
  excluindo = false;
  get ocupado(): boolean { return this.salvando || this.alterandoSituacao || this.excluindo; }
  get situacaoEncerrada(): boolean {
    return this.formulario.status === 'DEMITIDO' || this.formulario.status === 'APOSENTADO';
  }
  get situacaoFuncionario(): string {
    return ({ ATIVO: 'Ativo', INATIVO: 'Inativo', AFASTADO: 'Afastado', DEMITIDO: 'Demitido',
      APOSENTADO: 'Aposentado' } as Record<string, string>)[this.formulario.status ?? ''] ?? 'Não informada';
  }
  get podeCriarUsuario(): boolean {
    return !this.usuarioId && this.formulario.status === 'ATIVO'
      && !!this.acesso.getPermission(ACESSO_USUARIOS.adicionar);
  }
  cargos: CargoResponse[] = [];
  private nomeCargoPersistido = '';
  carregandoCargos = false;
  erroCargos = '';
  areasAtuacao: AreaRecurso[] = [];
  carregandoAreasAtuacao = false;
  erroAreasAtuacao = '';
  listaCargosAberta = false;
  buscaCargo = '';
  cadastroCargoAberto = false;
  nomeCargoNovo = '';
  salvandoCargoNovo = false;
  empresaNome = '';
  empresaCnpj = '';
  fotoSelecionada: File | null = null;
  urlFoto: string | null = null;
  get empresaId(): number { return Number(empresaIdAtual(this.storage) ?? 0); }
  get edicao(): boolean { return !!this.funcionarioId; }
  get cargosFiltrados(): CargoResponse[] {
    const termo = this.buscaCargo.trim().toLocaleLowerCase('pt-BR');
    return this.cargos.filter(cargo => cargo.ativo !== false && (!termo || cargo.nome.toLocaleLowerCase('pt-BR').includes(termo)));
  }
  get nomeCargoSelecionado(): string {
    const id = this.campos.controls.cargoId.value;
    return this.cargos.find(cargo => cargo.id === id)?.nome
      || (id && this.formulario.cargoId === id ? this.nomeCargoPersistido : '');
  }
  get tiposProfissionais(): string[] {
    const tipos = this.cargos.map(cargo => cargo.tipo?.trim()).filter((tipo): tipo is string => !!tipo);
    const tipoAtual = this.campos.controls.tipoProfissional.value?.trim();
    return [...new Set(tipoAtual && !tipos.includes(tipoAtual) ? [...tipos, tipoAtual] : tipos)];
  }
  get areasAtuacaoDisponiveis(): AreaRecurso[] {
    const atual = this.campos.controls.areaAtuacao.value?.trim();
    if (!atual || this.areasAtuacao.some(area => area.descricao === atual)) return this.areasAtuacao;
    return [...this.areasAtuacao, { id: -1, descricao: atual, ativo: false, versao: 0 }];
  }

  ngOnDestroy(): void {
    this.consultaCep?.unsubscribe();
    this.fotoOverlayRef?.dispose();
    this.liberarUrlFoto();
    this.epiOverlayRef?.dispose();
    this.contatoOverlayRef?.dispose();
  }

  epis: Epi[] = [];
  entregas: EpiEntrega[] = [];
  epiAberto = false;
  epiItens: ItemEntregaEpi[] = [];
  entregaSelecionada?: EpiEntrega;
  movimentosEpi: EpiMovimento[] = [];
  movimentoEpi?: EpiMovimentoRequest;
  carregandoMovimentosEpi = false;
  erroMovimentosEpi = false;
  readonly tiposMovimentoEpi: Record<TipoMovimentoEpi, string> = {
    DEVOLUCAO: 'Devolução', PERDA: 'Perda', DESCARTE: 'Descarte', CANCELAMENTO: 'Cancelamento', ESTORNO: 'Estorno'
  };
  salvandoEpi = false;
  carregandoEpi = false;

  contatos: ContatoFuncionario[] = [];
  contatoAberto = false;
  contatoId: number | null = null;
  contato: ContatoPayload = { nome: '', sexo: '', principal: false, meios: [] };
  salvandoContato = false;
  carregandoContato = false;

  usuarioAberto = false;
  usuarioSalvando = false;
  usuarioFormulario = { login: '', email: '', senha: '', confirmar: '', grupoId: null as number | null };
  funcoes: FuncaoResponse[] = [];
  mostrarSenha = false;

  ngOnInit(): void {
    this.formulario.empresaId = this.empresaId;
    if (this.empresaId) this.empresas.getEmpresa(this.empresaId).subscribe({
      next: empresa => { this.empresaNome = empresa.nomeFantasia || empresa.razaoSocial || 'Empresa'; this.empresaCnpj = empresa.cnpj || ''; },
      error: () => { this.empresaNome = 'Empresa da sessão'; }
    });
    this.funcionarioId = this.drawerMode ? this.drawerFuncionarioId : (Number(this.route.snapshot.paramMap.get('id')) || undefined);
    this.carregarCargos();
    this.carregarAreasAtuacao();
    if (this.funcionarioId) this.carregar();
  }

  carregarCargos(): void {
    this.carregandoCargos = true;
    this.erroCargos = '';
    this.cargosService.list({ page: 0, size: 100, ativo: true }).subscribe({
      next: pagina => {
        this.cargos = (pagina.content || []).filter(cargo => cargo.ativo !== false);
        this.carregandoCargos = false;
      },
      error: erro => {
        this.cargos = [];
        this.carregandoCargos = false;
        this.erroCargos = erro.status === 403
          ? 'Você não tem permissão para consultar os cargos.'
          : 'Não foi possível carregar os cargos. Tente novamente.';
      }
    });
  }

  carregarAreasAtuacao(): void {
    if (!this.empresaId) {
      this.areasAtuacao = [];
      this.erroAreasAtuacao = 'Não foi possível identificar a empresa para carregar as áreas.';
      return;
    }
    this.carregandoAreasAtuacao = true;
    this.erroAreasAtuacao = '';
    this.recursos.areas({ ativo: true }).subscribe({
      next: areas => {
        this.areasAtuacao = (areas || []).filter(area => area.ativo !== false);
        this.carregandoAreasAtuacao = false;
      },
      error: erro => {
        this.areasAtuacao = [];
        this.carregandoAreasAtuacao = false;
        this.erroAreasAtuacao = erro.status === 403
          ? 'Você não tem permissão para consultar as áreas.'
          : 'Não foi possível carregar as áreas. Tente novamente.';
      }
    });
  }

  mensagemCampo(campo: keyof typeof this.campos.controls): string {
    const controle = this.campos.controls[campo];
    if (!controle.touched || !controle.errors) return '';
    if (controle.hasError('nome')) return 'Informe pelo menos dois caracteres.';
    if (controle.hasError('cpf')) return 'Informe um CPF válido.';
    if (controle.hasError('pattern')) return 'Informe um CEP com oito dígitos.';
    if (controle.hasError('data')) return 'Confira a data informada.';
    if (controle.hasError('idade')) return 'O funcionário deve ter pelo menos 16 anos.';
    if (controle.hasError('maxlength')) return 'O valor ultrapassa o tamanho permitido.';
    return 'Informe um valor dentro do limite, com até duas casas decimais.';
  }

  private mascaraCpf(valor: string): string {
    return valor.replace(/\D/g, '').slice(0, 11)
      .replace(/^(\d{3})(\d)/, '$1.$2')
      .replace(/^(\d{3}\.\d{3})(\d)/, '$1.$2')
      .replace(/^(\d{3}\.\d{3}\.\d{3})(\d)/, '$1-$2');
  }

  formatarCampo(evento: Event, campo: 'cpf' | 'cep'): void {
    const input = evento.target as HTMLInputElement;
    const bruto = input.value;
    const digitosAntes = bruto.slice(0, input.selectionStart ?? bruto.length).replace(/\D/g, '').length;
    const valor = campo === 'cpf' ? this.mascaraCpf(bruto) : formatarCepBrasil(bruto);
    this.campos.controls[campo].setValue(valor);
    this.campos.controls[campo].markAsDirty();
    if (campo === 'cep') this.buscarEnderecoPorCep(valor);
    if (bruto === valor) return;
    let cursor = 0;
    let restantes = digitosAntes;
    while (cursor < valor.length && restantes > 0) {
      if (/\d/.test(valor[cursor])) restantes--;
      cursor++;
    }
    input.setSelectionRange(cursor, cursor);
  }

  private buscarEnderecoPorCep(valor: string): void {
    const cep = normalizarCepBrasil(valor);
    if (cep === this.ultimoCepConsultado) return;

    this.consultaCep?.unsubscribe();
    this.ultimoCepConsultado = cep;
    if (!cep) return;

    const antesDaConsulta = this.campos.getRawValue();
    this.buscandoCep = true;
    this.consultaCep = this.util.buscarCep(cep).pipe(
      timeout(8000),
      finalize(() => this.buscandoCep = false)
    ).subscribe({
      next: dados => {
        if (normalizarCepBrasil(this.campos.controls.cep.value) !== cep) return;
        if (!dados || dados.erro) {
          this.mensagens.add({
            severity: 'warn', summary: 'CEP não encontrado',
            detail: 'Confira o CEP ou preencha o endereço manualmente.'
          });
          return;
        }

        const endereco = {
          logradouro: dados.logradouro?.trim(),
          bairro: dados.bairro?.trim(),
          cidade: dados.localidade?.trim(),
          estado: dados.uf?.trim()
        };
        for (const campo of ['logradouro', 'bairro', 'cidade', 'estado'] as const) {
          const controle = this.campos.controls[campo];
          const valorConsultado = endereco[campo];
          if (valorConsultado && controle.value === antesDaConsulta[campo]) controle.setValue(valorConsultado);
        }
        if (!endereco.logradouro || !endereco.bairro) {
          this.mensagens.add({
            severity: 'info', summary: 'Endereço parcial',
            detail: 'O CEP não informa todos os dados da rua. Confira o logradouro e o bairro.'
          });
        }
      },
      error: () => {
        this.ultimoCepConsultado = null;
        this.mensagens.add({
          severity: 'warn', summary: 'Consulta de CEP indisponível',
          detail: 'Você pode preencher o endereço manualmente ou tentar novamente.'
        });
      }
    });
  }

  private preencher(dados: FuncionarioResponse): void {
    this.consultaCep?.unsubscribe();
    this.ultimoCepConsultado = null;
    this.formulario = dados;
    this.nomeCargoPersistido = dados.cargoNome ?? '';
    this.usuarioId = dados.usuarioId;
    this.campos.reset({
      ...dados,
      cpf: dados.cpf ? this.mascaraCpf(dados.cpf) : '',
      cep: dados.cep?.replace(/^(\d{5})(\d{3})$/, '$1-$2')
    });
  }

  private mensagem(severity: 'success' | 'error' | 'warn', summary: string): void {
    this.mensagens.add({ severity, summary });
  }

  carregar(): void {
    if (!this.funcionarioId) return;
    this.carregando = true;
    this.erroCadastro = '';
    this.funcionarios.getById(this.funcionarioId).subscribe({
      next: dados => {
        this.preencher(dados);
        this.carregando = false;
        if (dados.fotoFuncionarioUrl) {
          this.funcionarios.getFoto(dados.id).subscribe({
            next: foto => {
              this.liberarUrlFoto();
              this.urlFoto = URL.createObjectURL(foto);
            },
            error: () => {
              this.liberarUrlFoto();
              this.urlFoto = null;
              this.mensagem('error', 'Não foi possível carregar a foto do funcionário.');
            }
          });
        } else {
          this.liberarUrlFoto();
          this.urlFoto = null;
        }
        if (this.aba === 'epis') this.carregarEpis();
        if (this.aba === 'contatos') this.carregarContatos();
      },
      error: erro => {
        this.carregando = false;
        this.erroCadastro = erro.status === 404 ? 'Funcionário não encontrado.'
          : erro.status === 403 ? 'Sem permissão para consultar o funcionário.'
          : 'Não foi possível carregar o cadastro de funcionário.';
      }
    });
  }
  abrirFotoTelaCheia(): void {
    if (!this.urlFoto || !this.fotoPortal || this.fotoOverlayRef?.hasAttached()) return;
    this.fotoOverlayRef ??= this.overlay.create({
      panelClass: 'nt-funcionario-foto-painel',
      positionStrategy: this.overlay.position().global().top('0').left('0'),
      scrollStrategy: this.overlay.scrollStrategies.block(),
      width: '100vw',
      height: '100dvh',
    });
    this.fotoOverlayRef.attach(new TemplatePortal(this.fotoPortal, this.viewContainer));
  }

  fecharFotoTelaCheia(): void { this.fotoOverlayRef?.detach(); }
  private liberarUrlFoto(): void {
    if (this.urlFoto?.startsWith('blob:')) URL.revokeObjectURL(this.urlFoto);
  }
  selecionarFoto(evento: Event): void {
    const arquivo = (evento.target as HTMLInputElement).files?.[0];
    if (!arquivo) return;
    if (!['image/png', 'image/jpeg'].includes(arquivo.type) || arquivo.size > 3 * 1024 * 1024) {
      this.mensagem('error', 'A foto deve ser PNG ou JPG e ter no máximo 3 MB.'); return;
    }
    this.fotoSelecionada = arquivo;
    this.liberarUrlFoto();
    this.urlFoto = URL.createObjectURL(arquivo);
  }
  salvar(): void {
    if (this.ocupado || this.carregando || this.buscandoCep || this.erroCadastro) return;
    this.campos.markAllAsTouched();
    const { dataNascimento, dataAdmissao } = this.campos.controls;
    dataNascimento.updateValueAndValidity();
    dataAdmissao.updateValueAndValidity();
    const hoje = new Date();
    const limiteNascimento = [hoje.getFullYear() - 16, String(hoje.getMonth() + 1).padStart(2, '0'),
      String(hoje.getDate()).padStart(2, '0')].join('-');
    if (dataNascimento.value && dataNascimento.value > limiteNascimento) dataNascimento.setErrors({ idade: true });
    if (dataAdmissao.value && dataNascimento.value && dataAdmissao.value <= dataNascimento.value) {
      dataAdmissao.setErrors({ data: true });
    }
    if (this.campos.invalid) {
      const camposGerais = ['nomeCompleto', 'cpf', 'rg', 'dataNascimento', 'cep',
        'logradouro', 'numero', 'complemento', 'bairro', 'cidade', 'estado', 'observacoes'];
      this.aba = camposGerais.some(campo => this.campos.get(campo)?.invalid) ? 'geral' : 'profissional';
      this.mensagem('warn', 'Confira os campos indicados antes de salvar.');
      return;
    }
    if (!this.empresaId) {
      this.mensagem('error', 'Empresa não identificada. Entre novamente para salvar.');
      return;
    }
    this.salvando = true;
    const payload = this.montarRequisicaoFuncionario();
    const requisicao = this.funcionarioId
      ? this.funcionarios.update(this.funcionarioId, payload, true)
      : this.funcionarios.create(payload, true);
    requisicao.subscribe({
      next: salvo => {
        this.funcionarioId = salvo.id; this.preencher(salvo);
        const finalizar = () => {
          this.salvando = false;
          if (!this.drawerMode) this.mensagens.add({ severity: 'success', summary: 'Funcionário salvo', detail: 'Funcionário salvo com sucesso.' });
          this.encerrar(true);
        };
        if (!this.fotoSelecionada) { finalizar(); return; }
        this.funcionarios.uploadFoto(salvo.id, this.fotoSelecionada, true).subscribe({
          next: comFoto => { this.fotoSelecionada = null; this.preencher(comFoto); finalizar(); },
          error: () => { this.salvando = false; this.mensagens.add({ severity: 'error', summary: 'Foto não enviada', detail: 'Cadastro salvo, mas não foi possível enviar a foto. Tente novamente.' }); }
        });
      },
      error: falha => {
        this.salvando = false;
        const detalhe = falha?.error?.message || (falha.status === 409 ? 'Cadastro alterado em outra sessão ou CPF duplicado.'
          : falha.status === 403 ? 'Sem permissão para salvar este funcionário.'
          : 'Não foi possível salvar. Confira os campos e tente novamente.');
        this.mensagens.add({ severity: 'error', summary: 'Erro ao salvar funcionário', detail: detalhe });
      }
    });
  }

  private montarRequisicaoFuncionario(): FuncionarioRequest {
    const campos = this.campos.getRawValue();
    const opcionais = Object.fromEntries(Object.entries(campos).map(([chave, valor]) => [
      chave, typeof valor === 'string' ? valor.trim() || null : valor
    ]));
    return {
      usuarioId: this.formulario.usuarioId,
      matricula: this.formulario.matricula,
      departamentoId: this.formulario.departamentoId,
      dataDemissao: this.formulario.dataDemissao,
      tipoContrato: this.formulario.tipoContrato,
      status: this.formulario.status,
      motivoInativacao: this.formulario.motivoInativacao,
      versao: this.formulario.versao,
      ...opcionais,
      empresaId: this.empresaId,
      nomeCompleto: campos.nomeCompleto!.trim(),
      cpf: campos.cpf!.replace(/\D/g, '')
    };
  }

  encerrar(salvo: boolean): void {
    if (!salvo && this.ocupado) return;
    if (this.drawerMode) { this.drawerClosed.emit(salvo); return; }
    if (salvo) this.router.navigate(['/configuracoes/colaboradores/cadastro', this.funcionarioId]);
    else this.location.back();
  }
  abaSelecionada(aba: AbaFuncionario): void {
    this.aba = aba;
    if (aba === 'epis') this.carregarEpis();
    if (aba === 'contatos') this.carregarContatos();
  }
  alternarListaCargos(): void {
    this.listaCargosAberta = !this.listaCargosAberta;
    this.buscaCargo = '';
  }
  selecionarCargo(cargo: CargoResponse): void {
    this.campos.controls.cargoId.setValue(cargo.id);
    this.listaCargosAberta = false;
  }
  abrirCadastroCargo(): void {
    this.nomeCargoNovo = '';
    this.cadastroCargoAberto = true;
  }
  salvarCargoNovo(): void {
    const nome = this.nomeCargoNovo.trim();
    if (!nome || this.salvandoCargoNovo) return;
    const pedido: CargoRequest = { nome, temComissao: false, ativo: true };
    this.salvandoCargoNovo = true;
    this.cargosService.criar(pedido).subscribe({
      next: cargo => {
        this.cargos = [...this.cargos.filter(item => Number(item.id) !== Number(cargo.id)), cargo];
        this.campos.controls.cargoId.setValue(cargo.id);
        this.listaCargosAberta = false;
        this.cadastroCargoAberto = false;
        this.salvandoCargoNovo = false;
        this.mensagem('success', 'Cargo cadastrado.');
      },
      error: falha => {
        this.salvandoCargoNovo = false;
        this.mensagem('error', falha.status === 409 ? 'Já existe um cargo com esse nome.' : 'Não foi possível cadastrar o cargo.');
      }
    });
  }
  alternarSituacao(): void {
    const id = this.funcionarioId;
    const versao = this.formulario.versao;
    if (!id || versao == null || this.ocupado || this.carregando || this.erroCadastro || this.situacaoEncerrada) return;
    const status = this.formulario.status === 'ATIVO' ? 'INATIVO' : 'ATIVO';
    const alterar = () => {
      if (this.ocupado) return;
      this.alterandoSituacao = true;
      this.funcionarios.alterarSituacao(id, status, versao).subscribe({
        next: dados => {
          this.formulario = dados;
          this.alterandoSituacao = false;
          this.mensagem('success', status === 'ATIVO' ? 'Funcionário ativado.' : 'Funcionário inativado.');
        },
        error: erro => {
          this.alterandoSituacao = false;
          this.mensagem('error', erro.error?.message || 'Não foi possível alterar a situação.');
        }
      });
    };
    if (status === 'ATIVO') { alterar(); return; }
    this.confirmation.confirm({
      title: 'Inativar funcionário',
      message: 'Inativar ' + this.formulario.nomeCompleto + '? O histórico e a conta de acesso vinculada serão preservados.',
      confirmText: 'Inativar',
      cancelText: 'Cancelar',
      type: 'warning',
      icon: 'warning'
    }).subscribe(confirmado => { if (confirmado) alterar(); });
  }

  excluirFuncionario(): void {
    const id = this.funcionarioId;
    if (!id || this.ocupado || this.carregando || this.erroCadastro) return;
    this.confirmation.confirm({
      title: 'Excluir funcionário',
      message: 'Excluir permanentemente ' + this.formulario.nomeCompleto + '? Cadastros com vínculos operacionais ou conta de acesso devem ser inativados.',
      confirmText: 'Excluir',
      cancelText: 'Cancelar',
      type: 'danger',
      icon: 'delete'
    }).subscribe(confirmado => {
      if (!confirmado || this.ocupado) return;
      this.excluindo = true;
      this.funcionarios.delete(id).subscribe({
        next: () => {
          this.excluindo = false;
          this.mensagem('success', 'Funcionário excluído com sucesso.');
          this.router.navigate(['/configuracoes/colaboradores']);
        },
        error: falha => {
          this.excluindo = false;
          this.mensagem('error', falha.error?.message || 'Não foi possível excluir este funcionário.');
        }
      });
    });
  }

  carregarEpis(): void {
    if (!this.funcionarioId) return;
    this.carregandoEpi = true;
    this.episService.entregas(this.funcionarioId).subscribe({
      next: itens => { this.entregas = itens; this.carregandoEpi = false; },
      error: () => { this.mensagem('error', 'Não foi possível consultar as entregas.'); this.carregandoEpi = false; }
    });
    this.episService.listar('', 0, 100).subscribe({
      next: pagina => this.epis = pagina.content || [],
      error: () => this.mensagem('error', 'Não foi possível consultar o catálogo de EPIs.')
    });
  }
  abrirEpi(): void {
    this.entregaSelecionada = undefined;
    this.epiItens = [];
    this.adicionarOutroEpi();
    this.abrirPainelEpi();
  }
  private abrirPainelEpi(): void {
    this.epiAberto = true;
    if (!this.epiPortal || this.epiOverlayRef?.hasAttached()) return;
    this.epiOverlayRef ??= this.overlay.create({
      hasBackdrop: false,
      panelClass: 'nt-epi-modal-painel',
      positionStrategy: this.overlay.position().global().top('0').left('0'),
      scrollStrategy: this.overlay.scrollStrategies.block()
    });
    this.epiOverlayRef.attach(new TemplatePortal(this.epiPortal, this.viewContainer));
  }
  fecharEpi(): void {
    if (this.salvandoEpi) return;
    this.epiAberto = false;
    this.entregaSelecionada = undefined;
    this.epiOverlayRef?.detach();
  }
  adicionarOutroEpi(): void {
    if (this.epiItens.length >= 50) return;
    this.epiItens.push({ epiId: null, dataEntrega: '', dataValidade: '', quantidade: 1, chaveRegistro: crypto.randomUUID() });
  }
  removerEpi(indice: number): void { if (this.epiItens.length > 1) this.epiItens.splice(indice, 1); }
  registrarEpis(): void {
    if (!this.funcionarioId || this.salvandoEpi) return;
    if (this.epiItens.some(x => !x.epiId || !x.dataEntrega || !Number.isInteger(x.quantidade)
        || x.quantidade < 1 || x.quantidade > 2147483647 || (x.dataValidade && x.dataValidade < x.dataEntrega))) {
      this.mensagem('error', 'Informe o EPI, uma quantidade inteira positiva e datas válidas.'); return;
    }
    this.salvandoEpi = true;
    const itens = this.epiItens.map(item => ({ ...item, epiId: item.epiId!, dataValidade: item.dataValidade || undefined }));
    this.episService.entregarLote(this.funcionarioId, itens).subscribe({
      next: () => {
        this.salvandoEpi = false;
        this.fecharEpi();
        this.mensagem('success', 'Entregas registradas.');
        this.carregarEpis();
      },
      error: falha => {
        this.salvandoEpi = false;
        this.mensagem('error', falha.error?.message || 'Não foi possível registrar as entregas. Tente novamente.');
      }
    });
  }
  abrirMovimentosEpi(entrega: EpiEntrega): void {
    if (!this.funcionarioId) return;
    this.entregaSelecionada = entrega;
    this.movimentosEpi = [];
    this.movimentoEpi = undefined;
    this.carregandoMovimentosEpi = true;
    this.erroMovimentosEpi = false;
    this.abrirPainelEpi();
    this.episService.movimentos(this.funcionarioId, entrega.id).subscribe({
      next: movimentos => {
        if (this.entregaSelecionada !== entrega) return;
        this.movimentosEpi = movimentos;
        this.carregandoMovimentosEpi = false;
      },
      error: () => {
        if (this.entregaSelecionada !== entrega) return;
        this.carregandoMovimentosEpi = false;
        this.erroMovimentosEpi = true;
        this.mensagem('error', 'Não foi possível consultar os movimentos da entrega.');
      }
    });
  }
  iniciarMovimentoEpi(tipo: TipoMovimentoEpi, original?: EpiMovimento): void {
    const entrega = this.entregaSelecionada;
    if (!entrega || this.salvandoEpi) return;
    this.movimentoEpi = {
      tipo, quantidade: original?.quantidade ?? (tipo === 'CANCELAMENTO' ? entrega.quantidade : 1),
      motivo: '', chaveRegistro: crypto.randomUUID(), movimentoEstornadoId: original?.id
    };
  }
  podeEstornarEpi(movimento: EpiMovimento): boolean {
    return movimento.tipo !== 'ESTORNO' && !this.movimentosEpi.some(item => item.movimentoEstornadoId === movimento.id);
  }
  salvarMovimentoEpi(): void {
    const entrega = this.entregaSelecionada;
    const pedido = this.movimentoEpi;
    const funcionarioId = this.funcionarioId;
    if (!entrega || !funcionarioId || !pedido || this.salvandoEpi) return;
    if (!pedido.motivo.trim() || !Number.isInteger(pedido.quantidade) || pedido.quantidade < 1
        || (pedido.tipo !== 'ESTORNO' && pedido.quantidade > entrega.quantidadePendente)) {
      this.mensagem('error', 'Informe o motivo e confira a quantidade pendente.');
      return;
    }
    const salvar = () => {
      this.salvandoEpi = true;
      this.episService.movimentar(funcionarioId, entrega.id, pedido).subscribe({
        next: () => {
          this.salvandoEpi = false;
          this.fecharEpi();
          this.carregarEpis();
          this.mensagem('success', 'Movimento de EPI registrado.');
        },
        error: falha => {
          this.salvandoEpi = false;
          this.mensagem('error', falha.error?.message || 'Não foi possível registrar o movimento.');
        }
      });
    };
    const acao = this.tiposMovimentoEpi[pedido.tipo];
    this.confirmation.confirm({
      title: acao + ' de EPI',
      message: `Registrar ${acao.toLowerCase()} de ${pedido.quantidade} unidade(s) de ${entrega.epiNome}?`,
      confirmText: 'Confirmar',
      cancelText: 'Cancelar'
    }).subscribe(confirmado => {
      if (confirmado && this.entregaSelecionada === entrega && !this.salvandoEpi) salvar();
    });
  }
  carregarContatos(): void {
    if (!this.funcionarioId) return;
    this.carregandoContato = true;
    this.contatosService.listar(this.funcionarioId).subscribe({
      next: dados => { this.contatos = dados; this.carregandoContato = false; },
      error: () => { this.carregandoContato = false; this.mensagem('error', 'Falha ao consultar contatos.'); }
    });
  }
  abrirContato(contato?: ContatoFuncionario): void {
    this.contatoAberto = true; this.contatoId = contato?.id || null;
    this.contato = contato ? { nome: contato.nome, sexo: contato.sexo, dataNascimento: contato.dataNascimento,
      principal: contato.principal, meios: contato.meios.map(m => ({ tipo: m.tipo, valor: this.apresentarMeio(m) })) }
      : { nome: '', sexo: '', principal: false, meios: [] };
    if (!this.contatoPortal || this.contatoOverlayRef?.hasAttached()) return;
    this.contatoOverlayRef ??= this.overlay.create({
      hasBackdrop: false,
      panelClass: 'nt-contatos-modal-painel',
      positionStrategy: this.overlay.position().global().top('0').left('0'),
      scrollStrategy: this.overlay.scrollStrategies.block()
    });
    this.contatoOverlayRef.attach(new TemplatePortal(this.contatoPortal, this.viewContainer));
  }
  fecharContato(): void { this.contatoAberto = false; this.contatoOverlayRef?.detach(); }
  formatarMeio(meio: MeioContato, evento: Event): void {
    if (meio.tipo === 'EMAIL') return;
    const input = evento.target as HTMLInputElement;
    meio.valor = input.value = formatarTelefoneBrasil(input.value);
  }
  novoMeio(): void { this.contato.meios.push({ tipo: 'CELULAR', valor: '' }); }
  excluirMeio(indice: number): void { this.contato.meios.splice(indice, 1); }
  valorMeio(contato: ContatoFuncionario, tipo: TipoMeio): string {
    return contato.meios.filter(m => m.tipo === tipo).map(m => this.apresentarMeio(m)).join(', ') || '—';
  }
  private apresentarMeio(meio: MeioContato): string {
    return meio.tipo !== 'EMAIL' && normalizarTelefoneBrasil(meio.valor)
      ? formatarTelefoneBrasil(meio.valor)
      : meio.valor;
  }
  salvarContato(): void {
    if (!this.funcionarioId || this.salvandoContato) return;
    if (this.contato.nome.trim().length < 2) { this.mensagem('error', 'Nome é obrigatório.'); return; }
    const valorInvalido = this.contato.meios.find(meio => meio.tipo === 'EMAIL'
      ? !emailEmpresaValido(meio.valor, 255) || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(meio.valor.trim())
      : !normalizarTelefoneBrasil(meio.valor) ||
        (meio.tipo === 'CELULAR' && normalizarTelefoneBrasil(meio.valor)?.length !== 11));
    if (valorInvalido) {
      this.mensagem('warn', 'Confira o e-mail ou telefone informado no contato.');
      return;
    }
    this.salvandoContato = true;
    const req = this.contatoId
      ? this.contatosService.atualizar(this.funcionarioId, this.contatoId, this.contato)
      : this.contatosService.criar(this.funcionarioId, this.contato);
    req.subscribe({
      next: () => { this.salvandoContato = false; this.fecharContato(); this.mensagem('success', 'Contato salvo.'); this.carregarContatos(); },
      error: erro => {
        this.salvandoContato = false;
        this.mensagem('error', erro.error?.message || 'Não foi possível salvar o contato.');
      }
    });
  }
  excluirContato(contato: ContatoFuncionario): void {
    const id = this.funcionarioId;
    if (!id || this.salvandoContato) return;
    this.confirmation.confirm({
      title: 'Excluir contato',
      message: 'Remover ' + contato.nome + ' dos contatos deste funcionário?',
      confirmText: 'Excluir',
      cancelText: 'Cancelar',
      type: 'danger',
      icon: 'delete'
    }).subscribe(confirmado => {
      if (!confirmado || this.salvandoContato) return;
      this.salvandoContato = true;
      this.contatosService.excluir(id, contato.id).subscribe({
        next: () => {
          this.salvandoContato = false;
          this.mensagem('success', 'Contato excluído.');
          this.carregarContatos();
        },
        error: () => {
          this.salvandoContato = false;
          this.mensagem('error', 'Não foi possível excluir o contato.');
        }
      });
    });
  }

  criarUsuario(): void {
    if (!this.funcionarioId || !this.podeCriarUsuario) return;
    this.usuarioFormulario = { login: '', email: '', senha: '', confirmar: '', grupoId: null };
    this.permissoes.listFuncoes().subscribe({
      next: grupos => this.funcoes = grupos.filter(g => g.ativo),
      error: () => this.mensagem('error', 'Não foi possível consultar os grupos.')
    });
    this.usuarioAberto = true;
  }
  salvarUsuario(): void {
    if (!this.funcionarioId || this.usuarioSalvando || !this.podeCriarUsuario) return;
    const u = this.usuarioFormulario;
    if (!u.login.trim() || !emailEmpresaValido(u.email, 160) || !u.email.trim() || u.senha.length < 8 || u.senha !== u.confirmar || !u.grupoId) {
      this.mensagens.add({ severity: 'warn', summary: 'Confira os campos', detail: 'Informe login, e-mail, senha forte (mínimo 8 caracteres), confirmação e grupo.' }); return;
    }
    const login = u.login.trim().toLowerCase();
    if (!/^[a-z0-9._-]{3,80}$/.test(login)) {
      this.mensagens.add({ severity: 'warn', summary: 'Confira o login', detail: 'Use de 3 a 80 caracteres: letras, números, ponto, hífen ou sublinhado.' }); return;
    }
    this.usuarioSalvando = true;
    this.usuarios.create({ nomeCompleto: this.formulario.nomeCompleto, login, email: u.email.trim().toLowerCase(),
      senha: u.senha, ativo: true, bloqueado: false, grupoId: u.grupoId, funcionarioId: this.funcionarioId }, true).subscribe({
      next: usuario => {
        this.usuarioId = usuario.id;
        this.usuarioSalvando = false;
        this.usuarioAberto = false;
        this.mensagens.add({ severity: 'success', summary: 'Usuário criado', detail: 'Usuário criado e vinculado ao funcionário.' });
        this.carregar();
      },
      error: falha => { this.usuarioSalvando = false; this.mensagens.add({ severity: 'error', summary: 'Erro ao criar usuário', detail: falha?.error?.message || 'Não foi possível criar o usuário.' }); }
    });
  }
}
