import { Component, inject, OnDestroy, OnInit } from '@angular/core';
import { DatePipe, Location } from '@angular/common';
import { ComponentPortal } from '@angular/cdk/portal';
import { Overlay, OverlayRef } from '@angular/cdk/overlay';
import { ViewContainerRef } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MessageService } from 'primeng/api';
import { InputMaskModule } from 'primeng/inputmask';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { DatePickerModule } from 'primeng/datepicker';
import { CheckboxModule } from 'primeng/checkbox';
import { InputNumberModule } from 'primeng/inputnumber';
import { ButtonModule } from 'primeng/button';
import { ToggleSwitchModule } from 'primeng/toggleswitch';
import { TabsModule } from 'primeng/tabs';
import { PanelModule } from 'primeng/panel';
import { DividerModule } from 'primeng/divider';
import { MessageModule } from 'primeng/message';
import { PasswordModule } from 'primeng/password';
import { InputGroupModule } from 'primeng/inputgroup';
import { InputGroupAddonModule } from 'primeng/inputgroupaddon';
import { RadioButtonModule } from 'primeng/radiobutton';
import { TextareaModule } from 'primeng/textarea';
import { TooltipModule } from 'primeng/tooltip';
import { AccordionModule } from 'primeng/accordion';
import { FieldsetModule } from 'primeng/fieldset';
import { ConfiguracoesEmpresaComponent } from './configuracoes-empresa';
import { EmpresaService } from './services/empresa.service';
import { SettingsService } from '@core/bootstrap/settings.service';
import {
  Empresa, EmpresaAlteracao, EnderecoEmpresa, ConfiguracaoEmpresa,
  ConfiguracaoFiscal, ConfiguracaoOficina,
  ConfiguracaoEmail, ConfiguracaoWhatsapp, ConfiguracaoSms
} from './models/empresa.models';
import { LocalStorageService } from '@shared/services/storage.service';
import { isValidCpf, isValidCnpj } from '@shared/utils/validators';
import { UtilService } from '@shared/services/util.service';
import { ConfirmationService } from '@shared/services/confirmation.service';
import {
  emailEmpresaValido, formatarCepBrasil, formatarTelefoneBrasil,
  normalizarCepBrasil, normalizarEmailEmpresa, normalizarTelefoneBrasil, siteHttpValido
} from './empresa-validation';
import { Observable, catchError, concatMap, finalize, forkJoin, from, map, of, tap, throwError, toArray } from 'rxjs';

@Component({
  selector: 'empresa-config',
  standalone: true,
  templateUrl: './empresa.html',
  styleUrl: './empresa.scss',
  imports: [
    FormsModule,
    DatePipe,
    InputMaskModule,
    InputTextModule,
    SelectModule,
    DatePickerModule,
    CheckboxModule,
    InputNumberModule,
    ButtonModule,
    ToggleSwitchModule,
    TabsModule,
    PanelModule,
    DividerModule,
    MessageModule,
    PasswordModule,
    InputGroupModule,
    InputGroupAddonModule,
    RadioButtonModule,
    TextareaModule,
    TooltipModule,
    AccordionModule,
    FieldsetModule,
  ]
})
export class EmpresaConfig implements OnInit, OnDestroy {
  private readonly sobreposicao = inject(Overlay);
  private readonly localVisualizacao = inject(ViewContainerRef);
  private painelConfiguracoes?: OverlayRef;
  private service             = inject(EmpresaService);
  private settings            = inject(SettingsService);
  private toast               = inject(MessageService);
  private storage             = inject(LocalStorageService);
  private utilService         = inject(UtilService);
  private confirmationService = inject(ConfirmationService);
  private localizacao = inject(Location);

  loading   = false;
  empresaCarregada = false;
  emailConfigWritable = false;
  erroCarregamento = '';
  private estadoOriginal: Record<string, string> = {};
  private ultimoCepVerificado = '';
  empresaId = this.getTenantId();
  activeTab = 'dados';
  configuracoesAbertas = false;
  historico: EmpresaAlteracao[] = [];
  historicoLoading = false;
  historicoError = '';
  historicoPage = 0;
  historicoSize = 20;
  historicoTotal = 0;

  abrirConfiguracoes(): void {
    if (this.painelConfiguracoes?.hasAttached()) return;

    this.configuracoesAbertas = true;
    this.painelConfiguracoes = this.sobreposicao.create({
      hasBackdrop: false,
      panelClass: 'nt-configuracoes-empresa-painel',
      positionStrategy: this.sobreposicao.position().global().top('0').left('0'),
      scrollStrategy: this.sobreposicao.scrollStrategies.block()
    });

    const referencia = this.painelConfiguracoes.attach(
      new ComponentPortal(ConfiguracoesEmpresaComponent, this.localVisualizacao)
    );
    referencia.setInput('nomeEmpresa', this.empresa.nomeFantasia || this.empresa.razaoSocial || '');
    referencia.setInput('cnpjEmpresa', this.empresa.cnpj || '');
    referencia.instance.fechar.subscribe(() => this.fecharConfiguracoes());
  }

  private fecharConfiguracoes(): void {
    this.painelConfiguracoes?.dispose();
    this.painelConfiguracoes = undefined;
    this.configuracoesAbertas = false;
  }

  // ── Models ──────────────────────────────────────────────────────
  empresa: Empresa = { nomeFantasia: '', razaoSocial: '', cnpj: '' };
  readonly tiposEmpresa = [
    { label: 'Mecânica geral', value: 'MECANICA' },
    { label: 'Centro automotivo', value: 'CENTRO AUTOMOTIVO' },
    { label: 'Ar-condicionado e refrigeração automotiva', value: 'REFRIGERACAO AUTOMOTIVA' },
    { label: 'Suspensão e direção', value: 'SUSPENSAO E DIRECAO' },
    { label: 'Freios', value: 'FREIOS' },
    { label: 'Alinhamento e balanceamento', value: 'ALINHAMENTO E BALANCEAMENTO' },
    { label: 'Borracharia e pneus', value: 'BORRACHARIA' },
    { label: 'Autoelétrica', value: 'AUTO ELETRICA' },
    { label: 'Injeção eletrônica e diagnóstico', value: 'INJECAO ELETRONICA E DIAGNOSTICO' },
    { label: 'Motor e retífica', value: 'MOTOR E RETIFICA' },
    { label: 'Câmbio e transmissão', value: 'CAMBIO E TRANSMISSAO' },
    { label: 'Sistema de arrefecimento', value: 'SISTEMA DE ARREFECIMENTO' },
    { label: 'Escapamentos', value: 'ESCAPAMENTOS' },
    { label: 'Oficina diesel', value: 'OFICINA DIESEL' },
    { label: 'Oficina de motocicletas', value: 'OFICINA DE MOTOCICLETAS' },
    { label: 'Oficina de híbridos e elétricos', value: 'OFICINA DE HIBRIDOS E ELETRICOS' },
    { label: 'Instalação e manutenção de GNV', value: 'INSTALACAO E MANUTENCAO DE GNV' },
    { label: 'Funilaria e pintura', value: 'FUNILARIA E PINTURA' },
    { label: 'Vidros automotivos', value: 'VIDROS AUTOMOTIVOS' },
    { label: 'Instalação de acessórios', value: 'INSTALACAO DE ACESSORIOS' },
    { label: 'Autopeças', value: 'AUTOPECAS' },
    { label: 'Estética automotiva', value: 'ESTETICA AUTOMOTIVA' },
    { label: 'Lava-rápido', value: 'LAVA RAPIDO' },
  ];
  contatosEmpresa: Array<{ tipoContato: 'EMAIL' | 'TELEFONE'; contato: string }> = [];
  tipoPessoa: 'Física' | 'Jurídica' = 'Jurídica';

  endereco: EnderecoEmpresa = {
    empresaId: this.empresaId, cep: '', logradouro: '', numero: '',
    bairro: '', cidade: '', estado: '', tipoEndereco: 'MATRIZ', principal: true, ativo: true
  };

  configEmpresa: ConfiguracaoEmpresa = {
    empresaId: this.empresaId,
    regimeTributario: 'SIMPLES_NACIONAL'
  };

  configFiscal: ConfiguracaoFiscal = {
    empresaId: this.empresaId, regimeTributario: 'SIMPLES_NACIONAL', ambienteNfe: 'HOMOLOGACAO'
  };

  configOficina: ConfiguracaoOficina = {
    empresaId: this.empresaId, funcionaDomingo: false,
    possuiIntervalo: false, inicioIntervalo: '', fimIntervalo: '',
    permiteAgendamentoOnline: false, emailAgendamento: '', enviaLembreteAgendamento: true,
    margemLucroPadrao: 30, diasGarantiaPadrao: 90,
    tempoAgendamentoPadrao: 60, antecedenciaMinimaAgendamento: 24,
    tempoLembreteHoras: 24, timezone: 'America/Sao_Paulo',
    moeda: 'BRL', formatoData: 'dd/MM/yyyy', formatoHora: 'HH:mm', corTema: 'light',
    mostrarLogoCupom: false,
    mostrarAssinaturaOs: 'FUNCIONARIO',
    termoGarantiaPadrao: '',
    mensagemEnvioOsPadrao: '',
    mostrarExclusivoMensagemOs: false,
    mostrarRelatorios: 'NOME_FANTASIA',
    receberEmailRespostaQuestionario: true,
    descontoIncideComissao: false,
    atualizarPrecoCustoVendaAutomaticamente: false
  };

  configEmail: ConfiguracaoEmail = {
    empresaId: this.empresaId, provedorServico: 'SMTP_CUSTOMIZADO',
    criptografia: 'TLS', portaSmtp: 587, servidorSmtp: 'smtp.gmail.com', ativo: true
  };

  emailTeste    = '';
  testingEmail  = false;
  uploadingLogo = false;
  logoPreviewUrl = '';
  private logoObjectUrl: string | null = null;

  configWhatsapp: ConfiguracaoWhatsapp = {
    empresaId: this.empresaId, numeroWhatsapp: '',
    tipoIntegracao: 'WHATSAPP_BUSINESS_API', integracaoAtiva: false, chatbotAtivo: false, ambiente: 'HOMOLOGACAO'
  };

  configSms: ConfiguracaoSms = {
    empresaId: this.empresaId, provedorServico: 'TWILIO',
    limiteCaracteres: 160, ativo: false, ambiente: 'HOMOLOGACAO'
  };

  // ── Options ─────────────────────────────────────────────────────
  tiposEndereco        = ['MATRIZ','DEPOSITO','ADMINISTRATIVO'];
  estadosBr            = [
    { label: 'Acre', value: 'AC' }, { label: 'Alagoas', value: 'AL' }, { label: 'Amapá', value: 'AP' },
    { label: 'Amazonas', value: 'AM' }, { label: 'Bahia', value: 'BA' }, { label: 'Ceará', value: 'CE' },
    { label: 'Distrito Federal', value: 'DF' }, { label: 'Espírito Santo', value: 'ES' }, { label: 'Goiás', value: 'GO' },
    { label: 'Maranhão', value: 'MA' }, { label: 'Mato Grosso', value: 'MT' }, { label: 'Mato Grosso do Sul', value: 'MS' },
    { label: 'Minas Gerais', value: 'MG' }, { label: 'Pará', value: 'PA' }, { label: 'Paraíba', value: 'PB' },
    { label: 'Paraná', value: 'PR' }, { label: 'Pernambuco', value: 'PE' }, { label: 'Piauí', value: 'PI' },
    { label: 'Rio de Janeiro', value: 'RJ' }, { label: 'Rio Grande do Norte', value: 'RN' }, { label: 'Rio Grande do Sul', value: 'RS' },
    { label: 'Rondônia', value: 'RO' }, { label: 'Roraima', value: 'RR' }, { label: 'Santa Catarina', value: 'SC' },
    { label: 'São Paulo', value: 'SP' }, { label: 'Sergipe', value: 'SE' }, { label: 'Tocantins', value: 'TO' }
  ];
  regimesTributariosTela = [
    { label: 'Simples Nacional', value: 'SIMPLES_NACIONAL' },
    { label: 'Lucro presumido', value: 'LUCRO_PRESUMIDO' },
    { label: 'Lucro real', value: 'LUCRO_REAL' }
  ];
  regimesTributarios   = ['SIMPLES_NACIONAL','LUCRO_PRESUMIDO','LUCRO_REAL'];
  portesEmpresa        = ['MEI','ME','EPP','MEDIO','GRANDE'];
  tiposEstabelecimento = ['MATRIZ'];
  situacoesCadastrais  = ['ATIVA','SUSPENSA','INAPTA','BAIXADA','NULA'];
  anexosSimples        = ['I','II','III','IV','V'];
  ambientesNfe         = ['HOMOLOGACAO','PRODUCAO'];
  provedoresEmail      = ['SMTP_CUSTOMIZADO','AWS_SES','SENDGRID','MAILGUN'];
  criptografias        = ['NONE','SSL','TLS'];
  tiposIntegracao      = ['WHATSAPP_BUSINESS_API','WEBHOOK','CHATBOT','TERCEIROS'];
  provedoresSms        = ['TWILIO','ZENVIA','INFOBIP','SINCH','NEXMO','TOTALVOICE'];

  // Opções Fiscais
  situacoesTributariasIcms = ['102 - Simples Nacional', '101 - Simples Nacional (Com crédito)', '00 - Tributada integralmente'];
  situacoesTributariasPis = ['01 - Operação Tributável', '04 - Operação Tributável (Monofásica)', '07 - Operação Isenta da Contribuição', '49 - Outras Operações de Saída', '99 - Outras Operações'];
  situacoesTributariasCofins = ['01 - Operação Tributável', '04 - Operação Tributável (Monofásica)', '07 - Operação Isenta da Contribuição', '49 - Outras Operações de Saída', '99 - Outras Operações'];
  regimesEspeciaisTributacao = ['Nenhum', 'Microempresa Municipal', 'Estimativa', 'Sociedade de Profissionais', 'Cooperativa', 'Microempresário Individual (MEI)', 'Microempresário e Empresa de Pequeno Porte (ME EPP)'];

  // ── Lifecycle ───────────────────────────────────────────────────
  ngOnInit(): void {
    this.empresaId = this.getTenantId();
    this.configFiscal.empresaId = this.configOficina.empresaId =
      this.configEmail.empresaId = this.configWhatsapp.empresaId =
      this.configSms.empresaId   = this.configEmpresa.empresaId =
      this.endereco.empresaId    = this.empresaId;
    if (this.empresaId > 0) {
      this.loadData();
    } else {
      this.toast.add({ severity: 'error', summary: 'Empresa não identificada', detail: 'Entre novamente para carregar as configurações da empresa.' });
    }
  }

  // ── Helpers ─────────────────────────────────────────────────────
  private pick<T>(raw: any): T | null {
    if (!raw) return null;
    if (Array.isArray(raw) && raw.length > 0) return raw[0];
    if (raw?.content?.length > 0) return raw.content[0];
    return Array.isArray(raw) ? null : raw as T;
  }

  private getTenantId(): number {
    try {
      let id = this.storage.has('tenantId') ? this.storage.get('tenantId') : null;
      if (id && typeof id === 'object') id = id.id || id.tenantId || id.empresaId || null;
      const n = Number(id);
      return Number.isSafeInteger(n) && n > 0 ? n : 0;
    } catch { return 0; }
  }

  // ── Data ────────────────────────────────────────────────────────
  loadData(): void {
    if (!this.empresaId) {
      this.toast.add({ severity: 'error', summary: 'Acesso indisponível', detail: 'Não foi possível identificar a empresa autenticada.' });
      return;
    }
    this.loading = true;
    this.empresaCarregada = false;
    this.emailConfigWritable = false;
    this.erroCarregamento = '';
    forkJoin({
      empresa:   this.service.getEmpresa(this.empresaId),
      enderecos: this.service.getEnderecos(this.empresaId)        .pipe(catchError(error => error.status === 404 ? of(null) : throwError(() => error))),
      configEmp: this.service.getConfigEmpresa(this.empresaId)    .pipe(catchError(error => error.status === 404 ? of(null) : throwError(() => error))),
      fiscal:    this.service.getConfigFiscal(this.empresaId)     .pipe(catchError(error => error.status === 404 ? of(null) : throwError(() => error))),
      oficina:   this.service.getConfigOficina(this.empresaId)    .pipe(catchError(error => error.status === 404 ? of(null) : throwError(() => error))),
      email:     this.service.getConfigEmail(this.empresaId).pipe(
        tap(() => this.emailConfigWritable = true),
        catchError(error => {
          // Ausência de configuração (404) permite criação; falhas de rede/permissão não.
          this.emailConfigWritable = error.status === 404;
          return of(null);
        })
      ),
      whatsapp:  this.service.getConfigWhatsapp(this.empresaId)   .pipe(catchError(() => of(null))),
      sms:       this.service.getConfigSms(this.empresaId)        .pipe(catchError(() => of(null))),
    }).pipe(finalize(() => this.loading = false))
      .subscribe({
        next: ({ empresa, enderecos, configEmp, fiscal, oficina, email, whatsapp, sms }) => {
        if (!empresa?.id || empresa.id !== this.empresaId) {
          this.erroCarregamento = 'Não foi possível carregar os dados da empresa autenticada. Tente novamente.';
          this.toast.add({ severity: 'error', summary: 'Erro ao carregar empresa', detail: this.erroCarregamento });
          return;
        }
        this.empresaCarregada = true;
        if (empresa) {
          const clean = (empresa.cnpj || '').replace(/[^a-zA-Z0-9]/g, '');
          this.tipoPessoa = clean.length > 11 ? 'Jurídica' : 'Física';
          this.empresa = empresa;
          this.contatosEmpresa = empresa.contatos
            ? empresa.contatos.map(contato => ({ tipoContato: contato.tipoContato, contato: contato.contato }))
            : [
                ...(empresa.email ? [{ tipoContato: 'EMAIL' as const, contato: empresa.email }] : []),
                ...(empresa.telefone ? [{ tipoContato: 'TELEFONE' as const, contato: empresa.telefone }] : [])
              ];
          this.carregarLogo();
        }
        if (this.pick(enderecos))   this.endereco      = { ...this.endereco,      ...this.pick<EnderecoEmpresa>(enderecos) };
        if (this.pick(configEmp))   this.configEmpresa = { ...this.configEmpresa,  ...this.pick<ConfiguracaoEmpresa>(configEmp) };
        if (this.pick(fiscal))      this.configFiscal  = { ...this.configFiscal,   ...this.pick<ConfiguracaoFiscal>(fiscal) };
        if (this.pick(oficina)) {
          this.configOficina = { ...this.configOficina, ...this.pick<ConfiguracaoOficina>(oficina) };
          if (this.configOficina.corTema) this.settings.setTheme(this.configOficina.corTema);
        }
        if (this.pick<ConfiguracaoEmail>(email))       this.configEmail    = { ...this.configEmail,    ...this.pick<ConfiguracaoEmail>(email) };
        if (this.pick<ConfiguracaoWhatsapp>(whatsapp)) this.configWhatsapp = { ...this.configWhatsapp, ...this.pick<ConfiguracaoWhatsapp>(whatsapp) };
        if (this.pick<ConfiguracaoSms>(sms))           this.configSms      = { ...this.configSms,      ...this.pick<ConfiguracaoSms>(sms) };
        this.endereco.empresaId = this.empresaId;
        this.registrarEstadoOriginal();
      },
      error: (error: any) => {
        this.empresaCarregada = false;
        this.erroCarregamento = error?.status === 403
          ? 'Sem permissão para carregar as configurações desta empresa.'
          : error?.status === 401
            ? 'Sessão expirada. Entre novamente para continuar.'
            : error?.status === 0
              ? 'Sem conexão com o servidor. Confira sua rede e tente novamente.'
              : 'Não foi possível carregar todas as configurações da empresa. Nenhuma alteração foi enviada.';
        this.toast.add({ severity: 'error', summary: 'Falha ao carregar empresa', detail: this.erroCarregamento });
      }
    });
  }

  carregarHistorico(page = 0): void {
    if (!this.empresaCarregada || this.historicoLoading || !this.empresaId) return;
    this.historicoLoading = true;
    this.historicoError = '';
    this.service.getHistorico(this.empresaId, page, this.historicoSize)
      .pipe(finalize(() => this.historicoLoading = false))
      .subscribe({
        next: result => {
          this.historicoPage = page;
          this.historico = result.content || [];
          this.historicoTotal = result.totalElements ?? 0;
        },
        error: (err: any) => {
          this.historico = [];
          this.historicoError = err?.status === 403
            ? 'Você não tem permissão para consultar o histórico desta empresa.'
            : err?.status === 0
              ? 'Sem conexão. Verifique sua rede e tente novamente.'
              : 'Não foi possível consultar o histórico. Tente novamente.';
        }
      });
  }

  // ── Events ──────────────────────────────────────────────────────
  onBlurCnpj(): void {
    const value = (this.empresa.cnpj || '').replace(/[^A-Z0-9]/gi, '');
    if (!value) return;
    const isCpf = value.length <= 11 && /^\d+$/.test(value);
    const isValid = isCpf ? isValidCpf(this.empresa.cnpj) : isValidCnpj(this.empresa.cnpj);
    if (!isValid) {
      this.toast.add({
        severity: 'warn',
        summary: 'Documento Inválido',
        detail: `O ${isCpf ? 'CPF' : 'CNPJ'} informado não é válido.`
      });
    }
  }

  adicionarContatoEmpresa(): void {
    this.contatosEmpresa = [...this.contatosEmpresa, { tipoContato: 'EMAIL', contato: '' }];
  }

  removerContatoEmpresa(indice: number): void {
    const contato = this.contatosEmpresa[indice];
    if (!contato) return;

    const remover = () => this.contatosEmpresa = this.contatosEmpresa.filter(atual => atual !== contato);
    if (!contato.contato.trim()) {
      remover();
      return;
    }
    this.confirmationService.confirm({
      title: 'Remover contato?',
      message: `O contato ${contato.contato} será removido da empresa ao salvar o cadastro.`,
      confirmText: 'Remover contato',
      cancelText: 'Manter contato',
      type: 'warning',
      icon: 'warning'
    }).subscribe(confirmado => { if (confirmado) remover(); });
  }

  /** Formata dinamicamente o documento como CPF (se numérico com <=11 dígitos) ou CNPJ alfanumérico */
  formatarDocumento(event: Event): void {
    const input = event.target as HTMLInputElement;
    const caracteresAntesDoCursor = input.value.slice(0, input.selectionStart ?? input.value.length)
      .replace(/[^A-Z0-9]/gi, '').length;
    let raw = input.value.replace(/[^A-Z0-9]/gi, '').toUpperCase();
    if (raw.length > 14) raw = raw.substring(0, 14);

    let fmt = raw;
    const apenasNumeros = /^\d+$/.test(raw);

    if (apenasNumeros && raw.length <= 11) {
      // CPF: 999.999.999-99
      if (raw.length > 3)  fmt = raw.substring(0, 3) + '.' + raw.substring(3);
      if (raw.length > 6)  fmt = fmt.substring(0, 7) + '.' + raw.substring(6);
      if (raw.length > 9)  fmt = fmt.substring(0, 11) + '-' + raw.substring(9);
      this.tipoPessoa = 'Física';
    } else {
      // CNPJ: AA.AAA.AAA/AAAA-DD. A base aceita letras e números;
      // os dígitos verificadores permanecem numéricos.
      const base = raw.slice(0, 12);
      const digitosVerificadores = raw.slice(12).replace(/\D/g, '').slice(0, 2);
      raw = base + digitosVerificadores;
      fmt = raw.slice(0, 2);
      if (raw.length > 2) fmt += `.${raw.slice(2, 5)}`;
      if (raw.length > 5) fmt += `.${raw.slice(5, 8)}`;
      if (raw.length > 8) fmt += `/${raw.slice(8, 12)}`;
      if (raw.length > 12) fmt += `-${raw.slice(12)}`
      this.tipoPessoa = 'Jurídica';
    }

    this.empresa.cnpj = fmt;
    input.value = fmt;
    let cursor = 0;
    let contagem = 0;
    while (cursor < fmt.length && contagem < Math.min(caracteresAntesDoCursor, raw.length)) {
      if (/[A-Z0-9]/i.test(fmt[cursor])) contagem++;
      cursor++;
    }
    input.setSelectionRange(cursor, cursor);
  }

  formatarCep(event: Event): void {
    const input = event.target as HTMLInputElement;
    const cursor = input.selectionStart ?? input.value.length;
    const digitosAntesDoCursor = input.value.slice(0, cursor).replace(/\D/g, '').length;
    const valor = formatarCepBrasil(input.value);
    this.endereco.cep = valor;
    input.value = valor;
    const novoCursor = digitosAntesDoCursor > 5 ? digitosAntesDoCursor + 1 : digitosAntesDoCursor;
    input.setSelectionRange(Math.min(novoCursor, valor.length), Math.min(novoCursor, valor.length));
  }

  formatarTelefoneContato(contato: typeof this.contatosEmpresa[number], event: Event): void {
    const input = event.target as HTMLInputElement;
    if (contato.tipoContato !== 'TELEFONE') return;
    const cursor = input.selectionStart ?? input.value.length;
    const digitosAntesDoCursor = input.value.slice(0, cursor).replace(/\D/g, '').length;
    const valor = formatarTelefoneBrasil(input.value);
    contato.contato = valor;
    input.value = valor;
    let novoCursor = 0;
    let contagem = 0;
    while (novoCursor < valor.length && contagem < digitosAntesDoCursor) {
      if (/\d/.test(valor[novoCursor])) contagem++;
      novoCursor++;
    }
    input.setSelectionRange(novoCursor, novoCursor);
  }

  buscarCep(): void {
    const cep = formatarCepBrasil(this.endereco.cep);
    const temDados = !!(this.endereco.logradouro || this.endereco.bairro || this.endereco.cidade || this.endereco.estado);
    if (temDados && cep === this.ultimoCepVerificado) return;
    this.ultimoCepVerificado = cep;

    if (!normalizarCepBrasil(cep)) {
      if (cep) {
        this.toast.add({ severity: 'warn', summary: 'CEP inválido', detail: 'O CEP deve conter 8 dígitos.' });
      }
      return;
    }

    if (temDados) {
      this.confirmationService.confirm({
        title: 'Alterar Endereço?',
        message: 'Os campos já estão preenchidos. Deseja sobrescrevê-los com os dados deste CEP?',
        confirmText: 'Sim, sobrescrever',
        cancelText: 'Não, manter atual',
        type: 'warning', icon: 'warning'
      }).subscribe(ok => { if (ok) this.executarBuscaCep(cep); });
    } else {
      this.executarBuscaCep(cep);
    }
  }

  private executarBuscaCep(cep: string): void {
    const endereco = this.endereco;
    const cepContinuaAtual = () => this.endereco === endereco && formatarCepBrasil(endereco.cep) === cep;
    if (!cepContinuaAtual()) return;

    this.utilService.buscarCep(cep).subscribe({
      next: (data) => {
        if (!cepContinuaAtual()) return;
        if (data.erro) { this.toast.add({ severity: 'error', summary: 'Erro', detail: 'CEP não encontrado.' }); return; }
        this.endereco.logradouro = data.logradouro || '';
        this.endereco.bairro     = data.bairro     || '';
        this.endereco.cidade     = data.localidade  || '';
        this.endereco.estado     = data.uf          || '';
        this.toast.add({ severity: 'success', summary: 'Sucesso', detail: 'Endereço preenchido automaticamente.' });
      },
      error: () => {
        if (cepContinuaAtual()) this.toast.add({
          severity: 'warn', summary: 'Consulta indisponível',
          detail: 'Não foi possível consultar o CEP agora. Você pode preencher o endereço manualmente.'
        });
      }
    });
  }

  // ── Validações ──────────────────────────────────────────────────

  /**
   * Valida todos os dados do formulário antes de salvar.
   * Retorna true se válido, false se inválido (já exibe o toast de erro).
   */
  private validarFormulario(alteracoes: {
    empresa: boolean; contatos: boolean; endereco: boolean; oficina: boolean; fiscal: boolean;
  }): boolean {

    // ───── BLOCO 1: IDENTIFICAÇÃO DA EMPRESA ─────
    if (alteracoes.empresa) {
    if (!this.empresa.nomeFantasia?.trim()) {
      this.toast.add({ severity: 'error', summary: 'Campo obrigatório', detail: 'O Nome Fantasia da oficina é obrigatório.' });
      this.activeTab = 'dados';
      return false;
    }
    if (this.empresa.nomeFantasia.trim().length < 2) {
      this.toast.add({ severity: 'error', summary: 'Nome inválido', detail: 'O Nome Fantasia deve ter pelo menos 2 caracteres.' });
      this.activeTab = 'dados';
      return false;
    }
    if (!this.empresa.razaoSocial?.trim()) {
      this.toast.add({ severity: 'error', summary: 'Campo obrigatório', detail: 'A Razão Social é obrigatória.' });
      this.activeTab = 'dados';
      return false;
    }
    if (this.empresa.razaoSocial.trim().length < 2) {
      this.toast.add({ severity: 'error', summary: 'Nome inválido', detail: 'A Razão Social deve ter pelo menos 2 caracteres.' });
      this.activeTab = 'dados';
      return false;
    }
    if (!this.empresa.tipoEmpresa?.trim()) {
      this.toast.add({ severity: 'error', summary: 'Campo obrigatório', detail: 'Selecione ou informe o tipo da empresa.' });
      return false;
    }

    // ───── BLOCO 2: CPF / CNPJ ─────
    const docRaw = (this.empresa.cnpj || '').replace(/[^A-Z0-9]/gi, '').toUpperCase();
    if (!docRaw) {
      this.toast.add({ severity: 'error', summary: 'Campo obrigatório', detail: 'Informe o CPF (para autônomo) ou CNPJ da empresa.' });
      this.activeTab = 'dados';
      return false;
    }
    const isCpfDoc = docRaw.length <= 11 && /^\d+$/.test(docRaw);
    if (isCpfDoc) {
      if (docRaw.length !== 11) {
        this.toast.add({ severity: 'error', summary: 'CPF inválido', detail: 'O CPF deve conter 11 dígitos.' });
        this.activeTab = 'dados';
        return false;
      }
      if (!isValidCpf(this.empresa.cnpj)) {
        this.toast.add({ severity: 'error', summary: 'CPF inválido', detail: 'O CPF informado não é válido. Verifique os dígitos.' });
        this.activeTab = 'dados';
        return false;
      }
    } else {
      if (docRaw.length !== 14) {
        this.toast.add({ severity: 'error', summary: 'CNPJ inválido', detail: 'O CNPJ deve conter 14 caracteres.' });
        this.activeTab = 'dados';
        return false;
      }
      if (!isValidCnpj(this.empresa.cnpj)) {
        this.toast.add({ severity: 'error', summary: 'CNPJ inválido', detail: 'O CNPJ informado não é válido. Verifique os dígitos verificadores.' });
        this.activeTab = 'dados';
        return false;
      }
    }

    }

    // Valida somente contatos editados. Contatos legados sem alteração não
    // podem impedir a gravação de outros campos da empresa.
    if (alteracoes.contatos) {
      for (const contato of this.contatosEmpresa) {
        if (!contato.contato.trim()) {
          this.toast.add({ severity: 'error', summary: 'Contato obrigatório', detail: 'Preencha ou remova cada linha de contato antes de salvar.' });
          return false;
        }
        if (contato.tipoContato === 'EMAIL' && !emailEmpresaValido(contato.contato)) {
          this.toast.add({ severity: 'error', summary: 'E-mail inválido', detail: `O contato ${contato.contato} não é um e-mail válido.` });
          return false;
        }
        if (contato.tipoContato === 'TELEFONE' && !normalizarTelefoneBrasil(contato.contato)) {
          this.toast.add({ severity: 'error', summary: 'Telefone inválido', detail: `O contato ${contato.contato} não é um telefone brasileiro válido.` });
          return false;
        }
      }
    }

    if (alteracoes.oficina && this.configOficina.emailAgendamento?.trim() && !emailEmpresaValido(this.configOficina.emailAgendamento, 120)) {
      this.toast.add({ severity: 'error', summary: 'E-mail inválido', detail: 'O e-mail para recebimento de agendamentos não é válido.' });
      this.activeTab = 'dados';
      return false;
    }
    if (alteracoes.oficina && this.configOficina.permiteAgendamentoOnline && !this.configOficina.emailAgendamento?.trim()) {
      this.toast.add({ severity: 'error', summary: 'Campo obrigatório', detail: 'Informe o e-mail para recebimento de agendamentos.' });
      return false;
    }
    if (alteracoes.empresa && this.empresa.site?.trim()) {
      if (!siteHttpValido(this.empresa.site)) {
        this.toast.add({ severity: 'warn', summary: 'Site inválido', detail: 'O site deve começar com http:// ou https:// (ex: https://www.oficina.com.br).' });
        this.activeTab = 'dados';
        return false;
      }
    }

    // ───── BLOCO 4: ENDEREÇO ─────
    if (alteracoes.endereco) {
    const cepLimpo = normalizarCepBrasil(this.endereco.cep);
    if (!cepLimpo) {
      this.toast.add({ severity: 'error', summary: 'Campo obrigatório', detail: 'O CEP do endereço é obrigatório.' });
      this.activeTab = 'dados';
      return false;
    }
    if (!this.endereco.logradouro?.trim()) {
      this.toast.add({ severity: 'error', summary: 'Campo obrigatório', detail: 'O Logradouro (rua/avenida) é obrigatório.' });
      this.activeTab = 'dados';
      return false;
    }
    if (!this.endereco.bairro?.trim()) {
      this.toast.add({ severity: 'error', summary: 'Campo obrigatório', detail: 'O Bairro é obrigatório.' });
      this.activeTab = 'dados';
      return false;
    }
    if (!this.endereco.cidade?.trim()) {
      this.toast.add({ severity: 'error', summary: 'Campo obrigatório', detail: 'A Cidade é obrigatória.' });
      this.activeTab = 'dados';
      return false;
    }
    if (!this.endereco.estado?.trim() || !this.endereco.numero?.trim()) {
      this.toast.add({ severity: 'error', summary: 'Campo obrigatório', detail: 'Informe o estado e o número do endereço.' });
      return false;
    }
    if (!/^(AC|AL|AP|AM|BA|CE|DF|ES|GO|MA|MT|MS|MG|PA|PB|PR|PE|PI|RJ|RN|RS|RO|RR|SC|SP|SE|TO)$/i.test(this.endereco.estado.trim())) {
      this.toast.add({ severity: 'error', summary: 'UF inválida', detail: 'Informe uma sigla de estado brasileiro válida.' });
      this.activeTab = 'dados';
      return false;
    }
    const limitesEndereco = [
      [this.endereco.logradouro, 255, 'Logradouro'], [this.endereco.numero, 20, 'Número'],
      [this.endereco.complemento, 100, 'Complemento'], [this.endereco.bairro, 100, 'Bairro'],
      [this.endereco.cidade, 100, 'Cidade']
    ] as const;
    for (const [valor, limite, campo] of limitesEndereco) {
      if ((valor ?? '').trim().length > limite) {
        this.toast.add({ severity: 'error', summary: 'Campo muito longo', detail: `${campo} excede ${limite} caracteres.` });
        this.activeTab = 'dados';
        return false;
      }
    }

    }

    // ───── BLOCO 5: HORÁRIOS E REGRAS OPERACIONAIS ─────
    if (alteracoes.oficina) {
    // Seg–Sex: se um campo preenchido, o outro é obrigatório
    const abrSegSex = this.configOficina.horarioAberturaSegSex;
    const fchSegSex = this.configOficina.horarioFechamentoSegSex;
    if (abrSegSex && !fchSegSex) {
      this.toast.add({ severity: 'error', summary: 'Horário incompleto', detail: 'Informe o horário de fechamento de Segunda a Sexta.' });
      this.activeTab = 'horarios';
      return false;
    }
    if (!abrSegSex && fchSegSex) {
      this.toast.add({ severity: 'error', summary: 'Horário incompleto', detail: 'Informe o horário de abertura de Segunda a Sexta.' });
      this.activeTab = 'horarios';
      return false;
    }
    if (abrSegSex && fchSegSex) {
      if (this.compararHorarios(abrSegSex, fchSegSex) >= 0) {
        this.toast.add({ severity: 'error', summary: 'Horário inválido', detail: 'O horário de fechamento (Seg–Sex) deve ser após a abertura.' });
        this.activeTab = 'horarios';
        return false;
      }
    }

    // Sábado: consistência
    const abrSab = this.configOficina.horarioAberturaSabado;
    const fchSab = this.configOficina.horarioFechamentoSabado;
    if (abrSab && !fchSab) {
      this.toast.add({ severity: 'error', summary: 'Horário incompleto', detail: 'Informe o horário de fechamento do Sábado.' });
      this.activeTab = 'horarios';
      return false;
    }
    if (!abrSab && fchSab) {
      this.toast.add({ severity: 'error', summary: 'Horário incompleto', detail: 'Informe o horário de abertura do Sábado.' });
      this.activeTab = 'horarios';
      return false;
    }
    if (abrSab && fchSab) {
      if (this.compararHorarios(abrSab, fchSab) >= 0) {
        this.toast.add({ severity: 'error', summary: 'Horário inválido', detail: 'O horário de fechamento do Sábado deve ser após a abertura.' });
        this.activeTab = 'horarios';
        return false;
      }
    }

    // Domingo: se funcionaDomingo, horários são obrigatórios
    if (this.configOficina.funcionaDomingo) {
      const abrDom = this.configOficina.horarioAberturaDomingo;
      const fchDom = this.configOficina.horarioFechamentoDomingo;
      if (!abrDom || !fchDom) {
        this.toast.add({ severity: 'error', summary: 'Horário obrigatório', detail: 'Informe os horários de abertura e fechamento do Domingo.' });
        this.activeTab = 'horarios';
        return false;
      }
      if (this.compararHorarios(abrDom, fchDom) >= 0) {
        this.toast.add({ severity: 'error', summary: 'Horário inválido', detail: 'O horário de fechamento do Domingo deve ser após a abertura.' });
        this.activeTab = 'horarios';
        return false;
      }
    }

    // Intervalo: se possuiIntervalo, início e fim são obrigatórios
    if (this.configOficina.possuiIntervalo) {
      if (!this.configOficina.inicioIntervalo || !this.configOficina.fimIntervalo) {
        this.toast.add({ severity: 'error', summary: 'Intervalo incompleto', detail: 'Informe o início e o fim do intervalo (almoço/pausa).' });
        this.activeTab = 'horarios';
        return false;
      }
      if (this.compararHorarios(this.configOficina.inicioIntervalo, this.configOficina.fimIntervalo) >= 0) {
        this.toast.add({ severity: 'error', summary: 'Intervalo inválido', detail: 'O fim do intervalo deve ser após o início.' });
        this.activeTab = 'horarios';
        return false;
      }
    }

    // ───── BLOCO 6: CONFIGURAÇÕES OPERACIONAIS ─────
    // Margem de lucro: 0–100%
    if (this.configOficina.margemLucroPadrao !== undefined &&
        this.configOficina.margemLucroPadrao !== null &&
        (this.configOficina.margemLucroPadrao < 0 || this.configOficina.margemLucroPadrao > 100)) {
      this.toast.add({ severity: 'error', summary: 'Margem inválida', detail: 'A margem de lucro padrão deve estar entre 0% e 100%.' });
      this.activeTab = 'configuracoes';
      return false;
    }

    // Garantia padrão: mínimo 0 dias
    if (this.configOficina.diasGarantiaPadrao !== undefined &&
        this.configOficina.diasGarantiaPadrao !== null &&
        this.configOficina.diasGarantiaPadrao < 0) {
      this.toast.add({ severity: 'error', summary: 'Garantia inválida', detail: 'Os dias de garantia padrão não podem ser negativos.' });
      this.activeTab = 'configuracoes';
      return false;
    }

    // Tempo de agendamento: mínimo 5 minutos
    if (this.configOficina.tempoAgendamentoPadrao !== undefined &&
        this.configOficina.tempoAgendamentoPadrao !== null &&
        this.configOficina.tempoAgendamentoPadrao < 5) {
      this.toast.add({ severity: 'error', summary: 'Duração inválida', detail: 'A duração mínima de agendamento deve ser de pelo menos 5 minutos.' });
      this.activeTab = 'configuracoes';
      return false;
    }

    // Moeda: deve ter exatamente 3 caracteres
    if (this.configOficina.moeda?.trim() && this.configOficina.moeda.trim().length !== 3) {
      this.toast.add({ severity: 'error', summary: 'Moeda inválida', detail: 'O código da moeda deve ter exatamente 3 caracteres (ex: BRL, USD).' });
      this.activeTab = 'configuracoes';
      return false;
    }

    }

    // ───── BLOCO 7: E-MAIL SMTP ─────
    // (Sem validações obrigatórias — campos opcionais)


    // ───── BLOCO 8: DADOS FISCAIS ─────
    if (alteracoes.fiscal) {
    // CFOP: deve ser numérico de 4 dígitos quando preenchido
    const cfopRegex = /^\d{4}$/;
    if (this.configFiscal.cfopVendaDentroEstado?.trim() && !cfopRegex.test(this.configFiscal.cfopVendaDentroEstado.trim())) {
      this.toast.add({ severity: 'error', summary: 'CFOP inválido', detail: 'O CFOP Dentro do Estado deve conter exatamente 4 dígitos (ex: 5102).' });
      this.activeTab = 'fiscal';
      return false;
    }
    if (this.configFiscal.cfopVendaForaEstado?.trim() && !cfopRegex.test(this.configFiscal.cfopVendaForaEstado.trim())) {
      this.toast.add({ severity: 'error', summary: 'CFOP inválido', detail: 'O CFOP Fora do Estado deve conter exatamente 4 dígitos (ex: 6102).' });
      this.activeTab = 'fiscal';
      return false;
    }
    if (this.configFiscal.cfopServico?.trim() && !cfopRegex.test(this.configFiscal.cfopServico.trim())) {
      this.toast.add({ severity: 'error', summary: 'CFOP inválido', detail: 'O CFOP de Serviço deve conter exatamente 4 dígitos (ex: 5933).' });
      this.activeTab = 'fiscal';
      return false;
    }
    if (this.configFiscal.cfopPadraoNfce?.trim() && !cfopRegex.test(this.configFiscal.cfopPadraoNfce.trim())) {
      this.toast.add({ severity: 'error', summary: 'CFOP inválido', detail: 'O CFOP padrão da NFC-e deve conter exatamente 4 dígitos.' });
      this.activeTab = 'fiscal';
      return false;
    }

    // Alíquotas: devem estar entre 0% e 100%
    const aliquotas: { valor: number | undefined, nome: string }[] = [
      { valor: this.configFiscal.aliquotaIcms,   nome: 'ICMS' },
      { valor: this.configFiscal.aliquotaPis,    nome: 'PIS' },
      { valor: this.configFiscal.aliquotaCofins, nome: 'COFINS' },
      { valor: this.configFiscal.aliquotaCsll,   nome: 'CSLL' },
      { valor: this.configFiscal.aliquotaIrpj,   nome: 'IRPJ' },
      { valor: this.configFiscal.aliquotaIss,    nome: 'ISS' },
      { valor: this.configFiscal.aliquotaIbs, nome: 'IBS' },
      { valor: this.configFiscal.percentualDiferimentoIbs, nome: 'diferimento do IBS' },
      { valor: this.configFiscal.percentualReducaoIbs, nome: 'redução do IBS' },
      { valor: this.configFiscal.aliquotaCbs, nome: 'CBS' },
      { valor: this.configFiscal.percentualDiferimentoCbs, nome: 'diferimento da CBS' },
      { valor: this.configFiscal.percentualReducaoCbs, nome: 'redução da CBS' },
    ];
    for (const aq of aliquotas) {
      if (aq.valor !== undefined && aq.valor !== null && (aq.valor < 0 || aq.valor > 100)) {
        this.toast.add({ severity: 'error', summary: 'Alíquota inválida', detail: `A alíquota de ${aq.nome} deve estar entre 0% e 100%.` });
        this.activeTab = 'fiscal';
        return false;
      }
    }

    // Código do município: deve ter 7 dígitos se preenchido
    const codMunicipio = this.configFiscal.codigoMunicipioPrestacao?.trim();
    if (codMunicipio && !/^\d{7}$/.test(codMunicipio)) {
      this.toast.add({ severity: 'error', summary: 'Código inválido', detail: 'O código do município deve conter exatamente 7 dígitos (ex: 3550308 para São Paulo).' });
      this.activeTab = 'fiscal';
      return false;
    }

    // Alerta: Ambiente de produção — NF-e
    if (this.configFiscal.ambienteNfe === 'PRODUCAO') {
      // Não bloqueia, mas alerta
      this.toast.add({
        severity: 'warn',
        summary: 'Ambiente de Produção',
        detail: 'Atenção: você está configurando a emissão de NF-e em ambiente de PRODUÇÃO. As notas emitidas serão fiscalmente válidas.'
      });
    }

    // Certificado digital: se preenchido, a senha é obrigatória
    if (this.configFiscal.certificadoDigitalA1?.trim() && !this.configFiscal.senhaCertificado?.trim()) {
      this.toast.add({ severity: 'error', summary: 'Senha obrigatória', detail: 'Informe a senha do certificado digital A1.' });
      this.activeTab = 'fiscal';
      return false;
    }

    // Validade do certificado: não pode estar expirado
    if (this.configFiscal.validadeCertificado) {
      const validade = new Date(this.configFiscal.validadeCertificado);
      const hoje = new Date();
      hoje.setHours(0, 0, 0, 0);
      if (validade < hoje) {
        this.toast.add({ severity: 'warn', summary: 'Certificado expirado', detail: 'A validade do certificado digital já passou. Renove o certificado para continuar emitindo notas.' });
        // Não bloqueia o salvamento mas alerta
      }
    }

    }
    return true;
  }

  /**
   * Converte um valor de horário (Date ou string) para o formato HH:mm
   * exigido pelo backend Spring Boot (LocalTime).
   */
  private toHHmm(v: any): string | undefined {
    if (!v) return undefined;
    if (v instanceof Date) {
      const hh = String(v.getHours()).padStart(2, '0');
      const mm = String(v.getMinutes()).padStart(2, '0');
      return `${hh}:${mm}`;
    }
    // Se já for string no formato HH:mm ou HH:mm:ss, retorna apenas HH:mm
    const s = String(v);
    if (/^\d{2}:\d{2}/.test(s)) return s.substring(0, 5);
    return undefined;
  }

  /**
   * Compara dois horários (string HH:mm ou Date).
   * Retorna negativo se a < b, 0 se igual, positivo se a > b.
   */
  private compararHorarios(a: any, b: any): number {
    const toMinutos = (v: any): number => {
      if (!v) return 0;
      if (v instanceof Date) return v.getHours() * 60 + v.getMinutes();
      const parts = String(v).split(':');
      return parseInt(parts[0], 10) * 60 + parseInt(parts[1] || '0', 10);
    };
    return toMinutos(a) - toMinutos(b);
  }

  // ── Salvar ──────────────────────────────────────────────────────
  salvar(): void {
    if (this.loading) return;
    if (this.activeTab === 'email' && !this.emailConfigWritable) {
      this.toast.add({ severity: 'error', summary: 'E-mail indisponível', detail: 'Recarregue a configuração de e-mail antes de salvar.' });
      return;
    }
    if (!this.empresaCarregada || this.erroCarregamento) {
      this.toast.add({ severity: 'error', summary: 'Empresa não carregada', detail: 'Recarregue os dados da empresa antes de salvar alterações.' });
      return;
    }
    if (!this.empresaId) {
      this.toast.add({ severity: 'error', summary: 'Acesso indisponível', detail: 'Não foi possível identificar a empresa autenticada.' });
      return;
    }
    const alteracoes = {
      empresa: this.alterado('empresa', this.empresa),
      contatos: this.alterado('contatos', this.contatosEmpresa),
      endereco: this.alterado('endereco', this.endereco),
      configEmp: this.alterado('configEmp', this.configEmpresa),
      fiscal: this.alterado('fiscal', this.configFiscal),
      oficina: this.alterado('oficina', this.configOficina),
      email: this.emailConfigWritable && this.alterado('email', this.configEmail)
    };
    if (!this.validarFormulario(alteracoes)) return;
    if (!Object.values(alteracoes).some(Boolean)) {
      this.toast.add({ severity: 'info', summary: 'Sem alterações', detail: 'Não há alterações para salvar.' });
      return;
    }

    this.loading = true;
    const tarefas: Array<{
      chaves: Array<keyof typeof alteracoes>;
      nome: string;
      executar: () => Observable<any>;
      aplicar: (resultado: any) => void;
    }> = [];

    // Converte todos os campos de horário (Date → HH:mm) antes de enviar ao backend.
    // O p-datepicker retorna objetos Date completos; o Spring Boot espera LocalTime em HH:mm.
    const oficinaPayload = {
      ...this.configOficina,
      horarioAberturaSegSex:    this.toHHmm(this.configOficina.horarioAberturaSegSex),
      horarioFechamentoSegSex:  this.toHHmm(this.configOficina.horarioFechamentoSegSex),
      horarioAberturaSabado:    this.toHHmm(this.configOficina.horarioAberturaSabado),
      horarioFechamentoSabado:  this.toHHmm(this.configOficina.horarioFechamentoSabado),
      horarioAberturaDomingo:   this.toHHmm(this.configOficina.horarioAberturaDomingo),
      horarioFechamentoDomingo: this.toHHmm(this.configOficina.horarioFechamentoDomingo),
      inicioIntervalo:          this.toHHmm(this.configOficina.inicioIntervalo),
      fimIntervalo:             this.toHHmm(this.configOficina.fimIntervalo),
    };
    const chavesGerais: Array<'empresa' | 'endereco' | 'configEmp' | 'oficina'> =
      (['endereco', 'configEmp', 'oficina'] as const).filter(chave => alteracoes[chave]);
    const salvarEmpresa = alteracoes.empresa || alteracoes.contatos;
    if (salvarEmpresa) chavesGerais.unshift('empresa');
    if (chavesGerais.length) tarefas.push({
      chaves: ['empresa', ...(alteracoes.contatos ? ['contatos' as const] : []), ...chavesGerais.filter(chave => chave !== 'empresa')],
      nome: 'Dados gerais',
      executar: () => this.service.salvarDadosGerais(this.empresaId, this.empresa.versao, {
        empresa: salvarEmpresa ? {
          ...this.empresa,
          contatos: alteracoes.contatos ? this.contatosNormalizados() : undefined
        } : undefined,
        endereco: alteracoes.endereco ? this.endereco : undefined,
        configEmp: alteracoes.configEmp ? this.configEmpresa : undefined,
        oficina: alteracoes.oficina ? oficinaPayload : undefined
      }),
      aplicar: resultado => {
        if (resultado.empresa) {
          this.empresa = resultado.empresa;
          if (alteracoes.contatos) this.empresa.contatos = this.contatosNormalizados();
          this.contatosEmpresa = (this.empresa.contatos ?? []).map(contato => ({ ...contato }));
        }
        if (resultado.endereco) this.endereco = resultado.endereco;
        if (resultado.configEmp) this.configEmpresa = resultado.configEmp;
        if (resultado.oficina) {
          this.configOficina = resultado.oficina;
          if (this.configOficina.corTema) this.settings.setTheme(this.configOficina.corTema);
        }
      }
    });
    if (alteracoes.fiscal) tarefas.push({
      chaves: ['fiscal'], nome: 'Configuração fiscal', executar: () => this.service.saveConfigFiscal(this.configFiscal),
      aplicar: resultado => this.configFiscal = resultado
    });

    if (alteracoes.email) {
      if (this.configEmail?.ativo && !this.configEmail.usuarioSmtp) this.configEmail.usuarioSmtp = this.configEmail.remetenteEmail;
      tarefas.push({
        chaves: ['email'], nome: 'Configuração de e-mail', executar: () => this.service.saveConfigEmail(this.configEmail),
        aplicar: resultado => this.configEmail = resultado
      });
    }

    const concluidas: string[] = [];
    from(tarefas).pipe(
      concatMap(tarefa => tarefa.executar().pipe(tap(resultado => {
        tarefa.aplicar(resultado);
        concluidas.push(tarefa.nome);
        this.registrarEstadoOriginal(tarefa.chaves);
      }))),
      toArray(),
      finalize(() => this.loading = false)
    ).subscribe({
      next: () => {
        this.toast.add({ severity: 'success', summary: 'Sucesso', detail: 'Configurações salvas com sucesso!' });
        if (this.activeTab === 'historico') this.carregarHistorico();
      },
      error: (err: any) => {
        const tipo   = err?.error?.type;
        const msg    = err?.error?.message || err?.message || 'Erro ao salvar. Verifique os dados e tente novamente.';
        const status = err?.status;

        const parcial = concluidas.length > 0;
        const detalhe = parcial
          ? `Salvo: ${concluidas.join(', ')}. A gravação parou em uma falha; as demais alterações continuam pendentes. ${msg}`
          : msg;
        if (tipo === 'VALIDATION') {
          this.toast.add({ severity: 'error', summary: parcial ? 'Salvamento parcial' : 'Erro de validação', detail: detalhe });
        } else if (tipo === 'BUSINESS_RULE') {
          this.toast.add({ severity: 'warn', summary: parcial ? 'Salvamento parcial' : 'Regra de negócio', detail: detalhe });
        } else if (status === 409) {
          this.toast.add({ severity: 'warn', summary: parcial ? 'Salvamento parcial' : 'Conflito de dados', detail: detalhe });
        } else if (status === 401 || status === 403) {
          this.toast.add({ severity: 'error', summary: parcial ? 'Salvamento parcial' : 'Sem permissão', detail: parcial ? `${detalhe} Você não tem permissão para concluir a próxima alteração.` : 'Você não tem permissão para alterar as configurações da empresa.' });
        } else {
          this.toast.add({ severity: 'error', summary: parcial ? 'Salvamento parcial' : 'Erro ao salvar', detail: detalhe });
        }
      }
    });
  }

  private alterado(chave: string, valor: unknown): boolean {
    if (chave === 'empresa') {
      return this.estadoOriginal[chave] !== this.serializarEmpresa();
    }
    if (chave === 'contatos') return this.estadoOriginal[chave] !== this.serializarContatos(valor as typeof this.contatosEmpresa);
    return this.estadoOriginal[chave] !== JSON.stringify(valor ?? null);
  }

  private serializarEmpresa(): string {
    const empresa = { ...this.empresa };
    delete empresa.contatos;
    return JSON.stringify(empresa ?? null);
  }

  private serializarContatos(contatos: typeof this.contatosEmpresa): string {
    return JSON.stringify((contatos ?? []).filter(item => item.contato.trim()).map(item => ({
      tipoContato: item.tipoContato,
      contato: item.tipoContato === 'EMAIL'
        ? normalizarEmailEmpresa(item.contato)
        : (item.contato.replace(/\D/g, '') || null)
    })));
  }

  private contatosNormalizados(): typeof this.contatosEmpresa {
    return this.contatosEmpresa.filter(item => item.contato.trim()).map(item => ({
      tipoContato: item.tipoContato,
      contato: item.tipoContato === 'EMAIL'
        ? (normalizarEmailEmpresa(item.contato) ?? '')
        : (normalizarTelefoneBrasil(item.contato) ?? item.contato.replace(/\D/g, ''))
    }));
  }

  private registrarEstadoOriginal(chaves?: Array<keyof typeof this.estadoOriginal>): void {
    const estados: typeof this.estadoOriginal = {
      empresa: this.serializarEmpresa(),
      contatos: this.serializarContatos(this.contatosEmpresa),
      endereco: JSON.stringify(this.endereco),
      configEmp: JSON.stringify(this.configEmpresa),
      fiscal: JSON.stringify(this.configFiscal),
      oficina: JSON.stringify(this.configOficina),
      email: JSON.stringify(this.configEmail ?? null)
    };
    for (const chave of chaves ?? Object.keys(estados) as Array<keyof typeof estados>) {
      this.estadoOriginal[chave] = estados[chave];
      if (chave === 'endereco') this.ultimoCepVerificado = formatarCepBrasil(this.endereco.cep);
    }
  }

  resetar(): void {
    if (this.loading || !this.empresaCarregada) return;
    if (!this.temAlteracoesPendentes()) {
      this.toast.add({ severity: 'info', summary: 'Sem alterações', detail: 'Não há alterações para descartar.' });
      return;
    }
    this.confirmationService.confirm({
      title: 'Descartar alterações?',
      message: 'As alterações ainda não salvas serão descartadas.',
      confirmText: 'Descartar alterações',
      cancelText: 'Continuar editando',
      type: 'warning',
      icon: 'warning'
    }).subscribe(confirmado => { if (confirmado) this.restaurarEstadoOriginal(); });
  }

  private restaurarEstadoOriginal(): void {
    this.empresa = this.lerEstadoOriginal<Empresa>('empresa', this.empresa);
    this.endereco = this.lerEstadoOriginal<EnderecoEmpresa>('endereco', this.endereco);
    this.ultimoCepVerificado = formatarCepBrasil(this.endereco.cep);
    this.configEmpresa = this.lerEstadoOriginal<ConfiguracaoEmpresa>('configEmp', this.configEmpresa);
    this.configFiscal = this.lerEstadoOriginal<ConfiguracaoFiscal>('fiscal', this.configFiscal);
    this.configOficina = this.lerEstadoOriginal<ConfiguracaoOficina>('oficina', this.configOficina);
    this.configEmail = this.lerEstadoOriginal<ConfiguracaoEmail>('email', this.configEmail);
    this.contatosEmpresa = this.lerEstadoOriginal<typeof this.contatosEmpresa>('contatos', this.contatosEmpresa);
    this.empresa.contatos = this.contatosNormalizados();
  }

  cancelar(): void {
    if (this.loading) return;
    if (!this.empresaCarregada || !this.temAlteracoesPendentes()) {
      this.localizacao.back();
      return;
    }
    this.confirmationService.confirm({
      title: 'Sair sem salvar?',
      message: 'As alterações ainda não salvas serão perdidas.',
      confirmText: 'Sair sem salvar',
      cancelText: 'Continuar editando',
      type: 'warning',
      icon: 'warning'
    }).subscribe(confirmado => { if (confirmado) this.localizacao.back(); });
  }

  private temAlteracoesPendentes(): boolean {
    return this.alterado('empresa', this.empresa)
      || this.alterado('contatos', this.contatosEmpresa)
      || this.alterado('endereco', this.endereco)
      || this.alterado('configEmp', this.configEmpresa)
      || this.alterado('fiscal', this.configFiscal)
      || this.alterado('oficina', this.configOficina)
      || (this.emailConfigWritable && this.alterado('email', this.configEmail));
  }

  private lerEstadoOriginal<T>(chave: string, valorAtual: T): T {
    const original = this.estadoOriginal[chave];
    if (!original) return valorAtual;
    try { return JSON.parse(original) as T; }
    catch { return valorAtual; }
  }

  testarEmail(): void {
    if (!this.emailConfigWritable) {
      this.toast.add({ severity: 'error', summary: 'E-mail indisponível', detail: 'Recarregue a configuração de e-mail antes de testar.' });
      return;
    }
    if (!this.emailTeste?.trim()) {
      this.toast.add({ severity: 'warn', summary: 'Atenção', detail: 'Informe o e-mail de destino para o teste.' });
      return;
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(this.emailTeste.trim())) {
      this.toast.add({ severity: 'error', summary: 'E-mail inválido', detail: 'Informe um endereço de e-mail válido para o teste.' });
      return;
    }
    if (!this.configEmail.servidorSmtp?.trim()) {
      this.toast.add({ severity: 'warn', summary: 'SMTP não configurado', detail: 'Configure o servidor SMTP antes de testar o envio.' });
      return;
    }

    this.testingEmail = true;
    if (!this.configEmail.usuarioSmtp) this.configEmail.usuarioSmtp = this.configEmail.remetenteEmail;

    this.service.testEmail(this.emailTeste, this.configEmail)
      .pipe(finalize(() => this.testingEmail = false))
      .subscribe({
        next: () => this.toast.add({ severity: 'success', summary: 'Sucesso', detail: 'E-mail de teste enviado com sucesso! Verifique a caixa de entrada.' }),
        error: (err) => {
          const msg = err.error?.message || err.message || 'Erro ao enviar e-mail de teste.';
          this.toast.add({ severity: 'error', summary: 'Falha no Teste', detail: msg });
        }
      });
  }

  getLogoUrl(): string {
    return this.logoPreviewUrl;
  }

  private carregarLogo(): void {
    if (this.logoObjectUrl) URL.revokeObjectURL(this.logoObjectUrl);
    this.logoObjectUrl = null;
    this.logoPreviewUrl = '';
    if (!this.empresa.logoPath || !this.empresaId) return;
    this.service.getLogo(this.empresaId).subscribe({
      next: blob => {
        if (!['image/png', 'image/jpeg', 'image/webp'].includes(blob.type)) return;
        if (this.logoObjectUrl) URL.revokeObjectURL(this.logoObjectUrl);
        this.logoObjectUrl = URL.createObjectURL(blob);
        this.logoPreviewUrl = this.logoObjectUrl;
      },
      error: () => {
        // Cadastro permanece utilizável se a imagem estiver indisponível.
        this.logoPreviewUrl = '';
      }
    });
  }

  ngOnDestroy(): void {
    this.painelConfiguracoes?.dispose();
    if (this.logoObjectUrl) URL.revokeObjectURL(this.logoObjectUrl);
  }

  onLogoSelected(event: any): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    const limparSelecao = () => { input.value = ''; };

    // Validação de formato
    const tiposPermitidos = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'];
    if (!tiposPermitidos.includes(file.type)) {
      this.toast.add({ severity: 'error', summary: 'Formato inválido', detail: 'Somente imagens PNG, JPG ou WebP são aceitas.' });
      limparSelecao();
      return;
    }

    // Validação de tamanho (2MB)
    if (file.size > 2 * 1024 * 1024) {
      this.toast.add({ severity: 'error', summary: 'Arquivo muito grande', detail: 'A imagem deve ter no máximo 2MB.' });
      limparSelecao();
      return;
    }
    if (this.uploadingLogo) { limparSelecao(); return; }

    this.uploadingLogo = true;
    this.service.uploadLogo(this.empresaId, file)
      .pipe(finalize(() => { this.uploadingLogo = false; limparSelecao(); }))
      .subscribe({
        next: (res) => {
          this.empresa.logoPath = res.logoPath;
          this.carregarLogo();
          this.toast.add({ severity: 'success', summary: 'Sucesso', detail: 'Logomarca atualizada com sucesso!' });
        },
        error: (err) => {
          const detalhe = err?.status === 403
            ? 'Você não tem permissão para alterar a logomarca desta empresa.'
            : err?.status === 413 || err?.status === 422
              ? 'A imagem não foi aceita. Confira o formato, tamanho e conteúdo do arquivo.'
              : err?.status === 0
                ? 'Sem conexão com o servidor. Tente novamente.'
                : 'Falha ao validar ou salvar a logomarca.';
          this.toast.add({ severity: 'error', summary: 'Erro no upload', detail: detalhe });
        }
      });
  }

  removerLogo(): void {
    this.confirmationService.confirm({
      title: 'Remover Logomarca?',
      message: 'Tem certeza que deseja remover a logomarca da sua empresa?',
      confirmText: 'Sim, remover',
      cancelText: 'Não, manter',
      type: 'danger', icon: 'danger'
    }).subscribe(ok => {
      if (!ok || this.uploadingLogo) return;
      this.uploadingLogo = true;
      this.service.removeLogo(this.empresaId)
        .pipe(finalize(() => this.uploadingLogo = false))
        .subscribe({
          next: () => {
            this.empresa.logoPath = '';
            if (this.logoObjectUrl) URL.revokeObjectURL(this.logoObjectUrl);
            this.logoObjectUrl = null;
            this.logoPreviewUrl = '';
            this.toast.add({ severity: 'success', summary: 'Sucesso', detail: 'Logomarca removida com sucesso!' });
          },
          error: () => this.toast.add({
            severity: 'error', summary: 'Erro', detail: 'Não foi possível remover a logomarca.'
          })
        });
    });
  }
}
