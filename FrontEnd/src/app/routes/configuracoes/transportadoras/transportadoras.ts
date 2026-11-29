import { CommonModule } from '@angular/common';
import { A11yModule } from '@angular/cdk/a11y';
import { Overlay, OverlayModule, OverlayRef } from '@angular/cdk/overlay';
import { TemplatePortal } from '@angular/cdk/portal';
import { Component, DestroyRef, OnDestroy, OnInit, TemplateRef, ViewChild, ViewContainerRef, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { MessageService } from 'primeng/api';
import { debounceTime, distinctUntilChanged, finalize, Subject } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ConfirmationService } from '@shared/services/confirmation.service';
import { UtilService } from '@shared/services/util.service';
import { isValidCnpj, isValidCpf } from '@shared/utils/validators';
import { Transportadora, TransportadoraForm, TransportadoraService, TipoPessoa } from './transportadora.service';

@Component({
  selector: 'nt-transportadoras',
  standalone: true,
  imports: [CommonModule, FormsModule, A11yModule, OverlayModule],
  templateUrl: './transportadoras.html',
  styleUrls: ['./transportadoras.scss']
})
export class TransportadorasComponent implements OnInit, OnDestroy {
  @ViewChild('transportadoraDialog', { static: true }) private transportadoraDialog!: TemplateRef<unknown>;
  private readonly overlay = inject(Overlay);
  private readonly view = inject(ViewContainerRef);
  private painel?: OverlayRef;
  private readonly api = inject(TransportadoraService);
  private readonly confirmation = inject(ConfirmationService);
  private readonly mensagens = inject(MessageService);
  private readonly http = inject(HttpClient);
  private readonly util = inject(UtilService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly searchChanged = new Subject<string>();
  private requestNumber = 0;
  private cityRequest = 0;
  private cepRequest = 0;
  private cepPendente = false;

  rows: Transportadora[] = [];
  total = 0;
  page = 0;
  readonly size = 20;
  busca = '';
  regiao = '';
  status: 'todas' | 'ativas' | 'inativas' = 'todas';
  filtroRascunho = { regiao: '', status: this.status };
  ordem = 'id,desc';
  loading = false;
  error = '';
  drawer: 'cadastro' | 'filtro' | null = null;
  selected: Transportadora | null = null;
  saving = false;
  formError = '';
  form: TransportadoraForm = this.blank();
  cidades: string[] = [];
  buscandoCidades = false;
  cidadesErro = '';
  cidadeManual = false;
  avisoCep = '';

  readonly estados = [
    ['AC','Acre'],['AL','Alagoas'],['AP','Amapá'],['AM','Amazonas'],
    ['BA','Bahia'],['CE','Ceará'],['DF','Distrito Federal'],['ES','Espírito Santo'],
    ['GO','Goiás'],['MA','Maranhão'],['MT','Mato Grosso'],['MS','Mato Grosso do Sul'],
    ['MG','Minas Gerais'],['PA','Pará'],['PB','Paraíba'],['PR','Paraná'],
    ['PE','Pernambuco'],['PI','Piauí'],['RJ','Rio de Janeiro'],['RN','Rio Grande do Norte'],
    ['RS','Rio Grande do Sul'],['RO','Rondônia'],['RR','Roraima'],
    ['SC','Santa Catarina'],['SP','São Paulo'],['SE','Sergipe'],['TO','Tocantins']
  ];

  ngOnInit(): void {
    this.searchChanged.pipe(debounceTime(280), distinctUntilChanged(),
      takeUntilDestroyed(this.destroyRef)).subscribe(() => this.filtrar());
    this.listar();
  }

  ngOnDestroy(): void { this.painel?.dispose(); }

  private abrirPainel(tipo: 'cadastro' | 'filtro'): void {
    this.drawer = tipo;
    if (!this.painel) {
      this.painel = this.overlay.create({
        panelClass: 'nt-transportadora-painel',
        backdropClass: 'nt-fornecedor-backdrop',
        hasBackdrop: true,
        positionStrategy: this.overlay.position().global().top('0').right('0'),
        scrollStrategy: this.overlay.scrollStrategies.block()
      });
      this.painel.backdropClick().subscribe(() => this.fechar());
      this.painel.keydownEvents().subscribe(evento => {
        if (evento.key !== 'Escape' || this.saving) return;
        evento.preventDefault();
        this.fechar();
      });
    }
    if (!this.painel.hasAttached()) {
      this.painel.attach(new TemplatePortal(this.transportadoraDialog, this.view));
    }
  }

  private blank(): TransportadoraForm {
    return {
      tipoPessoa: 'FISICA', nomeFantasia: '', razaoSocial: '', cpf: '', cnpj: '',
      inscricaoEstadual: '', observacoes: '', cep: '', estado: '', cidade: '',
      logradouro: '', numero: '', bairro: '', complemento: '',
      modalidade: 'RODOVIARIO', ativo: true
    };
  }

  get isJuridica(): boolean { return this.form.tipoPessoa === 'JURIDICA'; }
  get documentoLimpo(): string {
    return this.isJuridica ? (this.form.cnpj ?? '').replace(/[^\da-z]/gi, '').toUpperCase() :
      (this.form.cpf ?? '').replace(/\D/g, '');
  }
  get documentoValido(): boolean {
    return this.isJuridica ? isValidCnpj(this.form.cnpj ?? '') : isValidCpf(this.form.cpf ?? '');
  }
  get formularioValido(): boolean {
    return this.documentoValido &&
      !!(this.isJuridica ? this.form.razaoSocial?.trim() : this.form.nomeFantasia.trim()) &&
      (!this.form.telefone || this.telefoneValido(this.form.telefone)) &&
      !!this.form.cep?.replace(/\D/g, '').match(/^\d{8}$/) &&
      this.estados.some(([uf]) => uf === this.form.estado) && !!this.form.cidade?.trim() &&
      !!this.form.logradouro?.trim() && !!this.form.numero?.trim() &&
      !!this.form.bairro?.trim() &&
      (!this.form.inscricaoEstadual || this.form.inscricaoEstadual.length <= 20) &&
      (!this.form.observacoes || this.form.observacoes.length <= 4000);
  }

  formatarDocumento(value: string | null | undefined, tipo: TipoPessoa): string {
    const fisica = tipo === 'FISICA';
    const texto = (value ?? '').toUpperCase().replace(fisica ? /\D/g : /[^A-Z0-9]/g, '');
    const grupos = fisica ? [3, 3, 3, 2] : [2, 3, 3, 4, 2];
    const separadores = fisica ? ['', '.', '.', '-'] : ['', '.', '.', '/', '-'];
    let inicio = 0;
    return grupos.map((tamanho, i) => {
      const parte = texto.slice(inicio, inicio + tamanho);
      inicio += tamanho;
      return parte ? separadores[i] + parte : '';
    }).join('');
  }

  documentoItem(item: Transportadora): string {
    return this.formatarDocumento(item.tipoPessoa === 'JURIDICA' ? item.cnpj : item.cpf, item.tipoPessoa);
  }
  alterarDocumento(value: string): void {
    const formatted = this.formatarDocumento(value, this.form.tipoPessoa);
    if (this.isJuridica) this.form.cnpj = formatted;
    else this.form.cpf = formatted;
  }
  alterarCep(value: string): void {
    const digits = (value ?? '').replace(/\D/g, '').slice(0, 8);
    const cep = digits.length > 5 ? digits.slice(0, 5) + '-' + digits.slice(5) : digits;
    if (cep === this.form.cep) return;
    this.form.cep = cep;
    this.cepPendente = true;
    this.cepRequest++;
    this.avisoCep = '';
  }
  buscarCep(): void {
    const form = this.form;
    const cep = form.cep ?? '';
    if (!this.cepPendente || !/^\d{5}-?\d{3}$/.test(cep)) return;
    this.cepPendente = false;
    const request = ++this.cepRequest;
    const atual = () => this.drawer === 'cadastro' && this.form === form && this.cepRequest === request;
    this.avisoCep = 'Consultando CEP…';
    this.util.buscarCep(cep).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: endereco => {
        if (!atual()) return;
        this.avisoCep = endereco.erro ? 'CEP não encontrado. Preencha o endereço manualmente.' : '';
        if (endereco.erro) return;
        if (!form.logradouro?.trim()) form.logradouro = endereco.logradouro ?? '';
        if (!form.bairro?.trim()) form.bairro = endereco.bairro ?? '';
        if (endereco.uf && !form.estado) this.mudarEstado(endereco.uf);
        if (form.estado === endereco.uf && !form.cidade?.trim()) form.cidade = endereco.localidade ?? '';
      },
      error: () => {
        if (atual()) this.avisoCep = 'Consulta de CEP indisponível. Preencha o endereço manualmente.';
      }
    });
  }
  alterarTelefone(valor: string): void {
    const digits = valor.replace(/\D/g, '');
    if (valor.startsWith('+')) {
      this.form.telefone = '+' + digits.slice(0, 15);
      return;
    }
    const corpo = digits.slice(2, 11);
    this.form.telefone = digits.length <= 2 ? digits :
      `(${digits.slice(0, 2)}) ${corpo.length > 4 ? corpo.slice(0, -4) + '-' + corpo.slice(-4) : corpo}`;
  }
  private telefoneValido(valor: string): boolean {
    const digits = valor.replace(/\D/g, '');
    return valor.startsWith('+') ? /^[1-9]\d{7,14}$/.test(digits) : /^[1-9]\d{9,10}$/.test(digits);
  }
  mudarTipo(tipo: TipoPessoa): void {
    if (this.selected) return;
    this.form.tipoPessoa = tipo;
    this.form.cpf = '';
    this.form.cnpj = '';
    this.form.inscricaoEstadual = '';
  }
  regiaoItem(item: Transportadora): string {
    return [item.cidade, item.estado].filter(Boolean).join(' - ') || '—';
  }
  digitouBusca(): void { this.searchChanged.next(this.busca); }
  listar(): void {
    const request = ++this.requestNumber;
    const ativo = this.status === 'todas' ? undefined : this.status === 'ativas';
    this.loading = true;
    this.error = '';
    this.api.listar(this.page, this.size, this.busca, this.regiao, ativo, this.ordem)
      .pipe(finalize(() => { if (request === this.requestNumber) this.loading = false; }))
      .subscribe({
        next: result => {
          if (request !== this.requestNumber) return;
          this.rows = result.content ?? [];
          this.total = result.totalElements ?? 0;
        },
        error: err => {
          if (request !== this.requestNumber) return;
          this.rows = []; this.total = 0;
          this.error = this.describe(err);
        }
      });
  }
  filtrar(): void { this.page = 0; this.listar(); }
  abrirFiltro(): void {
    this.filtroRascunho = { regiao: this.regiao, status: this.status };
    this.abrirPainel('filtro');
  }
  aplicarFiltro(): void {
    this.regiao = this.filtroRascunho.regiao;
    this.status = this.filtroRascunho.status;
    this.fechar();
    this.filtrar();
  }
  resetarFiltros(): void {
    this.filtroRascunho = { regiao: '', status: 'todas' };
    this.aplicarFiltro();
  }
  pagina(delta: number): void {
    const next = this.page + delta;
    if (next < 0 || next * this.size >= this.total || this.loading) return;
    this.page = next; this.listar();
  }

  nova(): void {
    this.selected = null; this.form = this.blank();
    this.prepararCadastro();
  }

  editar(item: Transportadora): void {
    this.api.obter(item.id).subscribe({
      next: loaded => {
        this.selected = loaded;
        this.form = {
          fornecedorId: loaded.fornecedorId,
          tipoPessoa: loaded.tipoPessoa,
          nomeFantasia: loaded.nomeFantasia,
          razaoSocial: loaded.razaoSocial || loaded.nomeFantasia,
          contato: loaded.contato ?? '',
          telefone: loaded.telefone ?? '',
          email: loaded.email ?? '',
          cpf: this.formatarDocumento(loaded.cpf, 'FISICA'),
          cnpj: this.formatarDocumento(loaded.cnpj, 'JURIDICA'),
          inscricaoEstadual: loaded.inscricaoEstadual ?? '',
          observacoes: loaded.observacoes ?? '',
          cep: loaded.cep ?? '', estado: loaded.estado ?? '', cidade: loaded.cidade ?? '',
          logradouro: loaded.logradouro ?? loaded.endereco ?? '',
          numero: loaded.numero ?? '', bairro: loaded.bairro ?? '',
          complemento: loaded.complemento ?? '',
          modalidade: loaded.modalidade ?? 'RODOVIARIO',
          ativo: loaded.ativo
        };
        this.prepararCadastro();
      },
      error: err => this.error = this.describe(err)
    });
  }

  private prepararCadastro(): void {
    this.avisoCep = '';
    this.cepPendente = false;
    this.formError = '';
    this.cidadeManual = false;
    this.carregarCidades(this.form.estado ?? '');
    this.abrirPainel('cadastro');
  }

  mudarEstado(estado: string): void {
    if (estado === this.form.estado) return;
    this.form.estado = estado; this.form.cidade = '';
    this.cidadeManual = false;
    this.carregarCidades(estado);
  }

  digitarCidade(): void {
    this.cidadeManual = true;
    this.cepRequest++;
    this.avisoCep = '';
  }
  carregarCidades(uf: string): void {
    const request = ++this.cityRequest;
    this.cidades = []; this.cidadesErro = ''; this.buscandoCidades = false;
    if (!this.estados.some(([sigla]) => sigla === uf)) return;
    this.buscandoCidades = true;
    this.http.get<Array<{ id: number; nome: string }>>(
      'https://servicodados.ibge.gov.br/api/v1/localidades/estados/' + encodeURIComponent(uf) + '/municipios'
    ).pipe(takeUntilDestroyed(this.destroyRef),
      finalize(() => { if (request === this.cityRequest) this.buscandoCidades = false; }))
      .subscribe({
        next: items => {
          if (request !== this.cityRequest) return;
          this.cidades = items.map(x => x.nome).sort((a, b) => a.localeCompare(b, 'pt-BR'));
        },
        error: () => {
          if (request !== this.cityRequest) return;
          this.cidadesErro = 'Não foi possível carregar cidades. Digite a cidade para continuar.';
        }
      });
  }

  fechar(): void {
    if (this.saving) return;
    this.drawer = null; this.formError = '';
    this.painel?.detach();
  }

  salvar(): void {
    if (this.saving) return;
    if (!this.formularioValido) {
      this.formError = 'Informe documento válido, nome, CEP, estado, cidade, logradouro, número e bairro.';
      return;
    }
    this.saving = true; this.formError = '';
    const payload: TransportadoraForm = {
      ...this.form,
      nomeFantasia: this.form.nomeFantasia.trim() || this.form.razaoSocial?.trim() || '',
      razaoSocial: this.isJuridica ? this.form.razaoSocial?.trim() : this.form.nomeFantasia.trim(),
      telefone: this.form.telefone?.trim(),
      email: this.form.email?.trim(),
      cpf: this.isJuridica ? null : this.documentoLimpo,
      cnpj: this.isJuridica ? this.documentoLimpo : null,
      cep: (this.form.cep ?? '').replace(/\D/g, ''),
      estado: this.form.estado?.trim(),
      cidade: this.form.cidade?.trim(),
      logradouro: this.form.logradouro?.trim(),
      numero: this.form.numero?.trim(),
      bairro: this.form.bairro?.trim(),
      complemento: this.form.complemento?.trim(),
      inscricaoEstadual: this.isJuridica ? this.form.inscricaoEstadual?.trim() : null,
      observacoes: this.form.observacoes?.trim(),
      modalidade: this.form.modalidade ?? 'RODOVIARIO'
    };
    if (this.selected?.ativo && !payload.ativo) {
      this.confirmation.confirm({
        title: 'Desativar transportadora',
        message: `Deseja desativar “${this.selected.nomeFantasia}”? Os pedidos vinculados continuam disponíveis.`,
        confirmText: 'Desativar transportadora',
        cancelText: 'Cancelar',
        type: 'warning'
      }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(confirmado => {
        if (confirmado) this.gravar(payload);
        else this.saving = false;
      });
      return;
    }
    this.gravar(payload);
  }

  private gravar(payload: TransportadoraForm): void {
    const req = this.selected
      ? this.api.editar(this.selected.id, payload, this.selected.versao)
      : this.api.criar(payload);
    req.pipe(finalize(() => this.saving = false)).subscribe({
      next: () => {
        this.saving = false;
        this.fechar();
        this.selected = null;
        this.mensagens.add({ severity: 'success', summary: 'Transportadora salva',
          detail: 'Cadastro salvo com sucesso.' });
        this.filtrar();
      },
      error: err => this.formError = this.describe(err)
    });
  }

  remover(item: Transportadora): void {
    if (this.saving) return;
    this.confirmation.confirm({
      title: 'Excluir transportadora',
      message: `Deseja remover “${item.nomeFantasia}” de Transportadoras? O cadastro de Fornecedores será preservado. Pedidos vinculados impedem a remoção.`,
      confirmText: 'Excluir transportadora',
      cancelText: 'Cancelar',
      type: 'danger',
      icon: 'delete'
    }).subscribe(confirmado => {
      if (!confirmado || this.saving) return;
      this.saving = true; this.error = '';
      this.api.excluir(item.id).pipe(finalize(() => this.saving = false)).subscribe({
        next: () => {
          this.mensagens.add({ severity: 'success', summary: 'Transportadora excluída',
            detail: 'Cadastro removido com sucesso.' });
          this.filtrar();
        },
        error: err => this.error = err?.status === 409
          ? 'A transportadora tem pedidos vinculados. Desative-a para preservar o histórico.'
          : this.describe(err)
      });
    });
  }

  private describe(err: any): string {
    if (err?.status === 403) return 'Acesso negado ou dados de outra empresa (403).';
    if (err?.status === 409) return 'Documento duplicado, vínculo existente ou cadastro alterado por outra sessão (409).';
    if (err?.status === 400 || err?.status === 422) return err.error?.message ?? 'Confira documento e endereço informados.';
    if (err?.status === 0) return 'Sem conexão com o servidor. Confira a rede e tente novamente.';
    if (err?.status === 404) return 'Transportadora não encontrada.';
    return 'Não foi possível concluir a operação. Tente novamente.';
  }
}
