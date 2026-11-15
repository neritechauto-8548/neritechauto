import { Component, EventEmitter, Input, OnDestroy, OnInit, Output, TemplateRef, ViewChild, ViewContainerRef, inject } from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { Overlay, OverlayModule, OverlayRef } from '@angular/cdk/overlay';
import { TemplatePortal } from '@angular/cdk/portal';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { A11yModule } from '@angular/cdk/a11y';
import { MatIconModule } from '@angular/material/icon';
import { HotToastService } from '@ngxpert/hot-toast';
import { MessageService } from 'primeng/api';
import { ConfirmationService } from '@shared/services/confirmation.service';
import { LocalStorageService } from '@shared/services/storage.service';
import { empresaIdAtual } from '@shared/utils/empresa-context';
import { FuncionarioRequest, FuncionarioResponse, FuncionarioService } from '../funcionario.service';
import { CargoRequest, CargoResponse, CargoService } from '../../cargos/cargo.service';
import { Epi, EpiEntrega, EpiService } from '../../epis/epi.service';
import { ContatoFuncionario, ContatoFuncionarioService, ContatoPayload, MeioContato, TipoMeio } from '../contato-funcionario.service';
import { PermissaoService, FuncaoResponse } from '../../permissoes/permissao.service';
import { UsuarioService } from '../../usuario.service';
import { EmpresaService } from '../../empresa/services/empresa.service';
import { AreaRecurso, RecursosApi } from '../../../produtos-servicos/servicos/recursos-api.service';

type AbaFuncionario = 'geral' | 'profissional' | 'epis' | 'contatos';

@Component({
  selector: 'cadastro-colaborador',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule, A11yModule, MatIconModule, OverlayModule],
  templateUrl: './cadastro-colaborador.html',
  styleUrls: ['./cadastro-colaborador.scss']
})
export class CadastroColaborador implements OnInit, OnDestroy {
  @ViewChild('epiPortal') private epiPortal?: TemplateRef<unknown>;
  @ViewChild('contatoPortal') private contatoPortal?: TemplateRef<unknown>;
  @Input() drawerMode = false;
  @Input() drawerFuncionarioId?: number;
  @Output() drawerClosed = new EventEmitter<boolean>();
  private readonly funcionarios = inject(FuncionarioService);
  private readonly cargosService = inject(CargoService);
  private readonly episService = inject(EpiService);
  private readonly contatosService = inject(ContatoFuncionarioService);
  private readonly permissoes = inject(PermissaoService);
  private readonly usuarios = inject(UsuarioService);
  private readonly empresas = inject(EmpresaService);
  private readonly recursos = inject(RecursosApi);
  private readonly storage = inject(LocalStorageService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly location = inject(Location);
  private readonly toast = inject(HotToastService);
  private readonly mensagens = inject(MessageService);
  private readonly confirmation = inject(ConfirmationService);
  private readonly overlay = inject(Overlay);
  private readonly viewContainer = inject(ViewContainerRef);
  private epiOverlayRef?: OverlayRef;
  private contatoOverlayRef?: OverlayRef;

  funcionarioId?: number;
  usuarioId?: number;
  aba: AbaFuncionario = 'geral';
  formulario: FuncionarioRequest = { empresaId: 0, nomeCompleto: '', cpf: '', status: 'ATIVO' };
  salvando = false;
  carregando = false;
  cargos: CargoResponse[] = [];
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
  buscaEmpresa = '';
  fotoSelecionada: File | null = null;
  urlFoto: string | null = null;
  fotoTelaCheia = false;
  get empresaId(): number { return Number(empresaIdAtual(this.storage) ?? 0); }
  get edicao(): boolean { return !!this.funcionarioId; }
  get formularioValido(): boolean {
    return this.formulario.nomeCompleto.trim().length >= 2
      && (this.formulario.cpf || '').replace(/\D/g, '').length === 11;
  }
  get empresaAtualCorrespondente(): boolean {
    const termo = this.buscaEmpresa.trim().toLocaleLowerCase('pt-BR');
    return !termo || `${this.empresaNome} ${this.empresaCnpj}`.toLocaleLowerCase('pt-BR').includes(termo);
  }
  get cargosFiltrados(): CargoResponse[] {
    const termo = this.buscaCargo.trim().toLocaleLowerCase('pt-BR');
    return this.cargos.filter(cargo => cargo.ativo !== false && (!termo || cargo.nome.toLocaleLowerCase('pt-BR').includes(termo)));
  }
  get nomeCargoSelecionado(): string {
    return this.cargos.find(cargo => Number(cargo.id) === Number(this.formulario.cargoId))?.nome || '';
  }
  get tiposProfissionais(): string[] {
    const tipos = this.cargos.map(cargo => cargo.tipo?.trim()).filter((tipo): tipo is string => !!tipo);
    const tipoAtual = this.formulario.tipoProfissional?.trim();
    return [...new Set(tipoAtual && !tipos.includes(tipoAtual) ? [...tipos, tipoAtual] : tipos)];
  }
  get areasAtuacaoDisponiveis(): AreaRecurso[] {
    const atual = this.formulario.areaAtuacao?.trim();
    if (!atual || this.areasAtuacao.some(area => area.descricao === atual)) return this.areasAtuacao;
    return [...this.areasAtuacao, { id: -1, descricao: atual, ativo: false, versao: 0 }];
  }

  ngOnDestroy(): void { this.liberarUrlFoto(); this.epiOverlayRef?.dispose(); this.contatoOverlayRef?.dispose(); }

  epis: Epi[] = [];
  entregas: EpiEntrega[] = [];
  epiAberto = false;
  epiItens = [{ epiId: null as number | null, dataEntrega: '', dataValidade: '' }];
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

  private cpfValido(valor: string): boolean {
    const cpf = (valor || '').replace(/\D/g, '');
    if (cpf.length !== 11 || /^(\d)\1{10}$/.test(cpf)) return false;
    const digito = (tam: number) => ((cpf.slice(0, tam).split('').reduce((acc, n, i) => acc + Number(n) * (tam + 1 - i), 0) * 10) % 11) % 10;
    return digito(9) === Number(cpf[9]) && digito(10) === Number(cpf[10]);
  }
  formatarCpf(): void {
    const v = (this.formulario.cpf || '').replace(/\D/g, '').slice(0, 11);
    this.formulario.cpf = v.replace(/^(\d{3})(\d)/, '$1.$2').replace(/^(\d{3})\.(\d{3})(\d)/, '$1.$2.$3').replace(/\.(\d{3})(\d)/, '.$1-$2');
  }
  formatarCep(): void {
    const cep = (this.formulario.cep || '').replace(/\D/g, '').slice(0, 8);
    this.formulario.cep = cep.replace(/^(\d{5})(\d)/, '$1-$2');
  }
  carregar(): void {
    if (!this.funcionarioId) return;
    this.carregando = true;
    this.funcionarios.getById(this.funcionarioId).subscribe({
      next: dados => {
        this.formulario = { ...dados, empresaId: this.empresaId };
        this.usuarioId = dados.usuarioId;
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
              this.toast.error('Não foi possível carregar a foto do funcionário.');
            }
          });
        } else {
          this.liberarUrlFoto();
          this.urlFoto = null;
        }
        if (this.aba === 'epis') this.carregarEpis();
        if (this.aba === 'contatos') this.carregarContatos();
      },
      error: () => { this.carregando = false; this.toast.error('Não foi possível carregar o cadastro de funcionário.'); }
    });
  }
  abrirFotoTelaCheia(): void { this.fotoTelaCheia = true; }
  fecharFotoTelaCheia(): void { this.fotoTelaCheia = false; }
  private liberarUrlFoto(): void {
    if (this.urlFoto?.startsWith('blob:')) URL.revokeObjectURL(this.urlFoto);
  }
  selecionarFoto(evento: Event): void {
    const arquivo = (evento.target as HTMLInputElement).files?.[0];
    if (!arquivo) return;
    if (!['image/png', 'image/jpeg'].includes(arquivo.type) || arquivo.size > 3 * 1024 * 1024) {
      this.toast.error('A foto deve ser PNG ou JPG e ter no máximo 3 MB.'); return;
    }
    this.fotoSelecionada = arquivo;
    this.liberarUrlFoto();
    this.urlFoto = URL.createObjectURL(arquivo);
  }
  salvar(): void {
    if (this.salvando) return;
    if (!this.formularioValido) { this.mensagens.add({ severity: 'warn', summary: 'Confira os campos', detail: 'Informe o nome completo e os 11 dígitos do CPF.' }); return; }
    if (!this.cpfValido(this.formulario.cpf)) { this.mensagens.add({ severity: 'warn', summary: 'Confira o CPF', detail: 'Informe um CPF válido.' }); return; }
    if (!this.empresaId) { this.mensagens.add({ severity: 'error', summary: 'Empresa não identificada', detail: 'Entre novamente e tente salvar o funcionário.' }); return; }
    if (this.formulario.dataNascimento && this.formulario.dataNascimento > new Date().toISOString().slice(0, 10)) {
      this.mensagens.add({ severity: 'warn', summary: 'Confira a data', detail: 'Data de nascimento não pode ser futura.' }); return;
    }
    this.salvando = true;
    const payload = this.montarRequisicaoFuncionario();
    const requisicao = this.funcionarioId
      ? this.funcionarios.update(this.funcionarioId, payload, true)
      : this.funcionarios.create(payload, true);
    requisicao.subscribe({
      next: salvo => {
        this.funcionarioId = salvo.id; this.formulario = { ...salvo };
        const finalizar = () => {
          this.salvando = false;
          if (!this.drawerMode) this.mensagens.add({ severity: 'success', summary: 'Funcionário salvo', detail: 'Funcionário salvo com sucesso.' });
          this.encerrar(true);
        };
        if (!this.fotoSelecionada) { finalizar(); return; }
        this.funcionarios.uploadFoto(salvo.id, this.fotoSelecionada, true).subscribe({
          next: () => finalizar(),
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
    const funcionario = this.formulario;
    return {
      empresaId: this.empresaId,
      usuarioId: funcionario.usuarioId,
      matricula: funcionario.matricula,
      nomeCompleto: funcionario.nomeCompleto.trim(),
      cpf: funcionario.cpf.trim(),
      rg: funcionario.rg,
      dataNascimento: funcionario.dataNascimento || undefined,
      sexo: funcionario.sexo,
      escolaridade: funcionario.escolaridade,
      cargoId: funcionario.cargoId,
      departamentoId: funcionario.departamentoId,
      dataAdmissao: funcionario.dataAdmissao || undefined,
      dataDemissao: funcionario.dataDemissao || undefined,
      tipoContrato: funcionario.tipoContrato,
      salarioBase: funcionario.salarioBase,
      registroProfissional: funcionario.registroProfissional,
      tipoProfissional: funcionario.tipoProfissional,
      areaAtuacao: funcionario.areaAtuacao,
      comissaoPecas: funcionario.comissaoPecas,
      comissaoServicos: funcionario.comissaoServicos,
      linhasTransporte: funcionario.linhasTransporte,
      perfilProfissional: funcionario.perfilProfissional,
      valeTransporte: funcionario.valeTransporte,
      status: funcionario.status,
      motivoInativacao: funcionario.motivoInativacao,
      cep: funcionario.cep,
      logradouro: funcionario.logradouro,
      numero: funcionario.numero,
      complemento: funcionario.complemento,
      bairro: funcionario.bairro,
      cidade: funcionario.cidade,
      estado: funcionario.estado,
      pisPasep: funcionario.pisPasep,
      carteiraTrabalho: funcionario.carteiraTrabalho,
      fotoFuncionarioUrl: funcionario.fotoFuncionarioUrl,
      observacoes: funcionario.observacoes,
      versao: funcionario.versao
    };
  }

  encerrar(salvo: boolean): void {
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
    this.formulario.cargoId = cargo.id;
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
        this.formulario.cargoId = cargo.id;
        this.listaCargosAberta = false;
        this.cadastroCargoAberto = false;
        this.salvandoCargoNovo = false;
        this.toast.success('Cargo cadastrado.');
      },
      error: falha => {
        this.salvandoCargoNovo = false;
        this.toast.error(falha.status === 409 ? 'Já existe um cargo com esse nome.' : 'Não foi possível cadastrar o cargo.');
      }
    });
  }
  alternarSituacao(): void {
    if (!this.funcionarioId) return;
    if (this.formulario.status !== 'ATIVO') {
      this.formulario.status = 'ATIVO'; this.salvar(); return;
    }
    this.confirmation.confirm({
      title: 'Inativar funcionário',
      message: 'Inativar este funcionário? O histórico permanecerá preservado.',
      confirmText: 'Inativar',
      cancelText: 'Cancelar',
      type: 'warning',
      icon: 'warning'
    }).subscribe(confirmado => {
      if (!confirmado || !this.funcionarioId) return;
      this.funcionarios.update(this.funcionarioId, { ...this.formulario, empresaId: this.empresaId, status: 'INATIVO' }).subscribe({
        next: dados => { this.formulario = { ...dados }; this.toast.success('Funcionário inativado'); this.carregar(); },
        error: () => this.toast.error('Não foi possível inativar este funcionário.')
      });
    });
  }

  excluirFuncionario(): void {
    if (!this.funcionarioId) return;
    const nome = this.formulario.nomeCompleto || 'este funcionário';
    this.confirmation.confirm({
      title: 'Excluir funcionário',
      message: `Deseja excluir permanentemente ${nome}? Os registros operacionais serão preservados sem o vínculo com o funcionário.`,
      confirmText: 'Excluir',
      cancelText: 'Cancelar',
      type: 'danger',
      icon: 'delete'
    }).subscribe(confirmado => {
      if (!confirmado || !this.funcionarioId) return;
      this.funcionarios.delete(this.funcionarioId).subscribe({
        next: () => {
          this.toast.success('Funcionário excluído com sucesso.');
          if (this.drawerMode) this.encerrar(true);
          else this.router.navigate(['/configuracoes/colaboradores']);
        },
        error: falha => this.toast.error(falha.status === 409
          ? 'Não foi possível excluir: existem vínculos que precisam ser resolvidos.'
          : 'Não foi possível excluir este funcionário.')
      });
    });
  }

  carregarEpis(): void {
    if (!this.funcionarioId) return;
    this.carregandoEpi = true;
    this.episService.entregas(this.funcionarioId).subscribe({
      next: itens => { this.entregas = itens; this.carregandoEpi = false; },
      error: () => { this.toast.error('Não foi possível consultar as entregas.'); this.carregandoEpi = false; }
    });
    this.episService.listar('', 0, 100).subscribe({
      next: pagina => this.epis = pagina.content || [],
      error: () => this.toast.error('Não foi possível consultar o catálogo de EPIs.')
    });
  }
  abrirEpi(): void {
    this.epiItens = [{ epiId: null, dataEntrega: '', dataValidade: '' }];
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
  fecharEpi(): void { this.epiAberto = false; this.epiOverlayRef?.detach(); }
  adicionarOutroEpi(): void { this.epiItens.push({ epiId: null, dataEntrega: '', dataValidade: '' }); }
  removerEpi(indice: number): void { if (this.epiItens.length > 1) this.epiItens.splice(indice, 1); }
  registrarEpis(): void {
    if (!this.funcionarioId || this.salvandoEpi) return;
    if (this.epiItens.some(x => !x.epiId || !x.dataEntrega || (x.dataValidade && x.dataValidade < x.dataEntrega))) {
      this.toast.error('Informe EPI, entrega e validade coerentes.'); return;
    }
    this.salvandoEpi = true;
    // A API persiste cada entrega. Falhas parciais são explicitadas; o botão não simula lote atômico.
    const itens = [...this.epiItens];
    const proximo = (indice: number) => {
      if (indice === itens.length) {
        this.salvandoEpi = false; this.fecharEpi(); this.toast.success('Entregas registradas.'); this.carregarEpis(); return;
      }
      const item = itens[indice];
      this.episService.entregar(this.funcionarioId!, { epiId: item.epiId!, dataEntrega: item.dataEntrega, dataValidade: item.dataValidade || undefined }).subscribe({
        next: () => proximo(indice + 1),
        error: () => { this.salvandoEpi = false; this.toast.error('Falha no item ' + (indice + 1) + '. Entregas anteriores foram gravadas. Confira o histórico.'); this.carregarEpis(); }
      });
    };
    proximo(0);
  }
  carregarContatos(): void {
    if (!this.funcionarioId) return;
    this.carregandoContato = true;
    this.contatosService.listar(this.funcionarioId).subscribe({
      next: dados => { this.contatos = dados; this.carregandoContato = false; },
      error: () => { this.carregandoContato = false; this.toast.error('Falha ao consultar contatos.'); }
    });
  }
  abrirContato(contato?: ContatoFuncionario): void {
    this.contatoAberto = true; this.contatoId = contato?.id || null;
    this.contato = contato ? { nome: contato.nome, sexo: contato.sexo, dataNascimento: contato.dataNascimento,
      principal: contato.principal, meios: contato.meios.map(m => ({ tipo: m.tipo, valor: m.valor })) }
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
  novoMeio(): void { this.contato.meios.push({ tipo: 'CELULAR', valor: '' }); }
  excluirMeio(indice: number): void { this.contato.meios.splice(indice, 1); }
  valorMeio(contato: ContatoFuncionario, tipo: TipoMeio): string {
    return contato.meios.filter(m => m.tipo === tipo).map(m => m.valor).join(', ') || '—';
  }
  salvarContato(): void {
    if (!this.funcionarioId || this.salvandoContato) return;
    if (this.contato.nome.trim().length < 2) { this.toast.error('Nome é obrigatório.'); return; }
    this.salvandoContato = true;
    const req = this.contatoId
      ? this.contatosService.atualizar(this.funcionarioId, this.contatoId, this.contato)
      : this.contatosService.criar(this.funcionarioId, this.contato);
    req.subscribe({
      next: () => { this.salvandoContato = false; this.fecharContato(); this.toast.success('Contato salvo.'); this.carregarContatos(); },
      error: erro => { this.salvandoContato = false; this.toast.error(erro.status === 409 ? 'Contato já alterado.' : 'Não foi possível salvar o contato.'); }
    });
  }
  excluirContato(contato: ContatoFuncionario): void {
    if (!this.funcionarioId || !confirm('Excluir este contato?')) return;
    this.contatosService.excluir(this.funcionarioId, contato.id).subscribe({
      next: () => this.carregarContatos(), error: () => this.toast.error('Não foi possível excluir o contato.')
    });
  }
  criarUsuario(): void {
    if (!this.funcionarioId || this.usuarioId) return;
    this.usuarioFormulario = { login: '', email: '', senha: '', confirmar: '', grupoId: null };
    this.permissoes.listFuncoes().subscribe({
      next: grupos => this.funcoes = grupos.filter(g => g.ativo),
      error: () => this.toast.error('Não foi possível consultar os grupos.')
    });
    this.usuarioAberto = true;
  }
  salvarUsuario(): void {
    if (!this.funcionarioId || this.usuarioSalvando || this.usuarioId) return;
    const u = this.usuarioFormulario;
    if (!u.login.trim() || !u.email.includes('@') || u.senha.length < 8 || u.senha !== u.confirmar || !u.grupoId) {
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
