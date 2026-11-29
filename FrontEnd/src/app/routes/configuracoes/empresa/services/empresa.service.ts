import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, of, switchMap, throwError } from 'rxjs';
import {
  ConfiguracaoEmail,
  ConfiguracaoEmpresa,
  ConfiguracaoFiscal,
  ConfiguracaoOficina,
  ConfiguracaoSms,
  ConfiguracaoWhatsapp,
  Empresa,
  EmpresaHistoricoPage,
  EnderecoEmpresa
} from '../models/empresa.models';

export interface DadosGeraisEmpresa {
  empresa?: Empresa;
  endereco?: EnderecoEmpresa;
  configEmp?: ConfiguracaoEmpresa;
  oficina?: ConfiguracaoOficina;
}

@Injectable({ providedIn: 'root' })
export class EmpresaService {
  private http = inject(HttpClient);

  /** Remove 'id' from the request body — it goes only in the URL path param */
  private body<T extends { id?: any }>(data: T): Omit<T, 'id'> {
    const { id, ...payload } = data as any;
    return payload;
  }

  // --- Empresa ---
  /** Lista somente as empresas autorizadas pela sessão autenticada. */
  listarEmpresas(): Observable<{ content: Empresa[]; totalElements: number }> {
    return this.http.get<{ content: Empresa[]; totalElements: number }>('/api/v1/empresas', {
      headers: { 'X-Skip-Toast': 'true' }
    });
  }

  getEmpresa(id: number): Observable<Empresa> {
    return this.http.get<Empresa>(`/api/v1/empresas/${id}`, { headers: { 'X-Skip-Toast': 'true' } });
  }
  updateEmpresa(id: number, data: Empresa): Observable<Empresa> {
    return this.http.put<Empresa>(`/api/v1/empresas/${id}`, this.dadosCadastro(data));
  }

  salvarDadosGerais(id: number, versao: number | undefined, dados: DadosGeraisEmpresa): Observable<DadosGeraisEmpresa> {
    const { empresa, endereco, configEmp, oficina } = dados;
    return this.http.put<DadosGeraisEmpresa>(`/api/v1/empresas/${id}/dados-gerais`, {
      versao,
      empresa: empresa ? this.dadosCadastro(empresa) : undefined,
      endereco: endereco ? { id: endereco.id, dados: this.dadosEndereco(endereco) } : undefined,
      configEmp: configEmp ? { id: configEmp.id, dados: this.dadosConfigEmpresa(configEmp) } : undefined,
      oficina: oficina ? { id: oficina.id, dados: this.dadosOficina(oficina) } : undefined,
    });
  }

  private dadosCadastro(data: Empresa) {
    const documento = data.cnpj?.replace(/[^a-z0-9]/gi, '');
    return {
      nomeFantasia: data.nomeFantasia,
      razaoSocial: data.razaoSocial,
      cnpj: data.cnpj,
      tipoPessoa: documento ? (/^\d{11}$/.test(documento) ? 'PF' : 'PJ') : undefined,
      inscricaoEstadual: data.inscricaoEstadual,
      inscricaoMunicipal: data.inscricaoMunicipal,
      site: data.site,
      dataAbertura: data.dataAbertura,
      observacoes: data.observacoes,
      ativo: data.ativo,
      versao: data.versao,
      // O seletor apresenta o rótulo traduzido, mas a API armazena o código estável.
      tipoEmpresa: data.tipoEmpresa?.trim().toLocaleUpperCase('pt-BR'),
      empresaPrincipal: data.empresaPrincipal,
      contatos: data.contatos
    };
  }

  uploadLogo(id: number, file: File): Observable<Empresa> {
    const formData = new FormData();
    formData.append('file', file);
    return this.http.post<Empresa>(`/api/v1/empresas/${id}/logo`, formData);
  }

  getLogo(id: number): Observable<Blob> {
    return this.http.get(`/api/v1/empresas/${id}/logo`, {
      responseType: 'blob', headers: { 'X-Skip-Toast': 'true' }
    });
  }

  removeLogo(id: number): Observable<void> {
    return this.http.delete<void>(`/api/v1/empresas/${id}/logo`);
  }

  getHistorico(id: number, page = 0, size = 20): Observable<EmpresaHistoricoPage> {
    return this.http.get<EmpresaHistoricoPage>(`/api/v1/empresas/${id}/historico`, {
      params: { page, size }, headers: { 'X-Skip-Toast': 'true' }
    });
  }

  // --- Endereço Empresa ---
  getEnderecos(empresaId: number): Observable<EnderecoEmpresa[]> {
    return this.http.get<EnderecoEmpresa[]>(`/api/v1/enderecos-empresa/empresa/${empresaId}`, { headers: { 'X-Skip-Toast': 'true' } });
  }
  saveEndereco(data: EnderecoEmpresa): Observable<EnderecoEmpresa> {
    const payload = this.dadosEndereco(data);
    return data.id
      ? this.http.put<EnderecoEmpresa>(`/api/v1/enderecos-empresa/${data.id}`, payload)
      : this.http.post<EnderecoEmpresa>(`/api/v1/enderecos-empresa`, payload);
  }

  private dadosEndereco(data: EnderecoEmpresa) {
    return {
      empresaId: data.empresaId,
      versao: data.versao,
      tipoEndereco: data.tipoEndereco,
      cep: data.cep,
      logradouro: data.logradouro,
      numero: data.numero,
      complemento: data.complemento,
      bairro: data.bairro,
      cidade: data.cidade,
      estado: data.estado,
      pais: data.pais,
      principal: data.principal,
      ativo: data.ativo
    };
  }

  // --- Configuração Empresa (dados cadastrais) ---
  getConfigEmpresa(empresaId: number): Observable<ConfiguracaoEmpresa> {
    return this.http.get<ConfiguracaoEmpresa>(`/api/v1/configuracoes-empresa/empresa/${empresaId}`, { headers: { 'X-Skip-Toast': 'true' } });
  }
  saveConfigEmpresa(data: ConfiguracaoEmpresa): Observable<ConfiguracaoEmpresa> {
    const payload = this.dadosConfigEmpresa(data);
    return data.id
      ? this.http.put<ConfiguracaoEmpresa>(`/api/v1/configuracoes-empresa/${data.id}`, payload)
      : this.http.post<ConfiguracaoEmpresa>(`/api/v1/configuracoes-empresa`, payload);
  }

  private dadosConfigEmpresa(data: ConfiguracaoEmpresa) {
    return {
      empresaId: data.empresaId,
      regimeTributario: data.regimeTributario,
      codigoCnaePrincipal: data.codigoCnaePrincipal
    };
  }

  // --- Configuração Fiscal ---
  getConfigFiscal(empresaId: number): Observable<ConfiguracaoFiscal> {
    return this.http.get<ConfiguracaoFiscal>(`/api/v1/configuracoes-fiscais/empresa/${empresaId}`, { headers: { 'X-Skip-Toast': 'true' } });
  }
  saveConfigFiscal(data: ConfiguracaoFiscal): Observable<ConfiguracaoFiscal> {
    const payload = {
      empresaId: data.empresaId,
      versao: data.versao,
      regimeTributario: data.regimeTributario,
      anexoSimples: data.anexoSimples,
      aliquotaIss: data.aliquotaIss,
      aliquotaIcms: data.aliquotaIcms,
      aliquotaPis: data.aliquotaPis,
      aliquotaCofins: data.aliquotaCofins,
      aliquotaCsll: data.aliquotaCsll,
      aliquotaIrpj: data.aliquotaIrpj,
      codigoMunicipioPrestacao: data.codigoMunicipioPrestacao,
      cfopVendaDentroEstado: data.cfopVendaDentroEstado,
      cfopVendaForaEstado: data.cfopVendaForaEstado,
      cfopServico: data.cfopServico,
      serieNfe: data.serieNfe,
      numeracaoNfe: data.numeracaoNfe,
      ambienteNfe: data.ambienteNfe,
      // Segredos fiscais exigem configuração segura fora do cadastro comum.
      validadeCertificado: data.validadeCertificado
    };
    return data.id
      ? this.http.put<ConfiguracaoFiscal>(`/api/v1/configuracoes-fiscais/${data.id}`, payload)
      : this.http.post<ConfiguracaoFiscal>(`/api/v1/configuracoes-fiscais`, payload);
  }

  // --- Configuração Oficina ---
  getConfigOficina(empresaId: number): Observable<ConfiguracaoOficina> {
    return this.http.get<ConfiguracaoOficina>(`/api/v1/configuracoes-oficina/empresa/${empresaId}`, { headers: { 'X-Skip-Toast': 'true' } });
  }
  saveConfigOficina(data: ConfiguracaoOficina): Observable<ConfiguracaoOficina> {
    const payload = this.dadosOficina(data);
    if (data.id) {
      return this.http.put<ConfiguracaoOficina>(`/api/v1/configuracoes-oficina/${data.id}`, payload);
    }

    return this.getConfigOficina(data.empresaId).pipe(
      catchError(erro => erro?.status === 404 ? of(null) : throwError(() => erro)),
      switchMap(existente => existente?.id
        ? this.http.put<ConfiguracaoOficina>(`/api/v1/configuracoes-oficina/${existente.id}`, payload)
        : this.http.post<ConfiguracaoOficina>('/api/v1/configuracoes-oficina', payload))
    );
  }

  private dadosOficina(data: ConfiguracaoOficina) {
    return {
      empresaId: data.empresaId,
      horarioAberturaSegSex: data.horarioAberturaSegSex,
      horarioFechamentoSegSex: data.horarioFechamentoSegSex,
      horarioAberturaSabado: data.horarioAberturaSabado,
      horarioFechamentoSabado: data.horarioFechamentoSabado,
      funcionaDomingo: data.funcionaDomingo,
      horarioAberturaDomingo: data.horarioAberturaDomingo,
      horarioFechamentoDomingo: data.horarioFechamentoDomingo,
      tempoAgendamentoPadrao: data.tempoAgendamentoPadrao,
      antecedenciaMinimaAgendamento: data.antecedenciaMinimaAgendamento,
      permiteAgendamentoOnline: data.permiteAgendamentoOnline,
      // Campo opcional: omitir quando vazio mantém compatibilidade com servidores
      // que ainda não receberam a migração/DTO de agendamento por e-mail.
      ...(data.emailAgendamento?.trim() ? { emailAgendamento: data.emailAgendamento.trim() } : {}),
      enviaLembreteAgendamento: data.enviaLembreteAgendamento,
      tempoLembreteHoras: data.tempoLembreteHoras,
      margemLucroPadrao: data.margemLucroPadrao,
      diasGarantiaPadrao: data.diasGarantiaPadrao,
      moeda: data.moeda,
      formatoData: data.formatoData,
      formatoHora: data.formatoHora,
      timezone: data.timezone,
      corTema: data.corTema,
      possuiIntervalo: data.possuiIntervalo,
      inicioIntervalo: data.inicioIntervalo,
      fimIntervalo: data.fimIntervalo
    };
  }

  // --- Configuração Email ---
  getConfigEmail(empresaId: number): Observable<any> {
    return this.http.get<any>(`/api/v1/comunicacao/config/email?empresaId=${empresaId}`, { headers: { 'X-Skip-Toast': 'true' } });
  }
  saveConfigEmail(data: ConfiguracaoEmail): Observable<ConfiguracaoEmail> {
    const payload = {
      empresaId: data.empresaId,
      provedorServico: data.provedorServico,
      servidorSmtp: data.servidorSmtp,
      portaSmtp: data.portaSmtp,
      usuarioSmtp: data.usuarioSmtp,
      senhaSmtp: data.senhaSmtp,
      criptografia: data.criptografia,
      remetenteNome: data.remetenteNome,
      remetenteEmail: data.remetenteEmail,
      emailResposta: data.emailResposta,
      emailCopiaOculta: data.emailCopiaOculta,
      apiKey: data.apiKey,
      apiSecret: data.apiSecret,
      dominioAutorizado: data.dominioAutorizado,
      limiteEnviosDia: data.limiteEnviosDia,
      webhookEntrega: data.webhookEntrega,
      webhookAbertura: data.webhookAbertura,
      webhookClique: data.webhookClique,
      assinaturaPadrao: data.assinaturaPadrao,
      templateCabecalho: data.templateCabecalho,
      templateRodape: data.templateRodape,
      ativo: data.ativo,
      observacoes: data.observacoes
    };
    return data.id
      ? this.http.put<ConfiguracaoEmail>(`/api/v1/comunicacao/config/email/${data.id}`, payload)
      : this.http.post<ConfiguracaoEmail>(`/api/v1/comunicacao/config/email`, payload);
  }

  // --- Configuração WhatsApp ---
  getConfigWhatsapp(empresaId: number): Observable<any> {
    return this.http.get<any>(`/api/v1/comunicacao/config/whatsapp?empresaId=${empresaId}`, { headers: { 'X-Skip-Toast': 'true' } });
  }
  saveConfigWhatsapp(data: ConfiguracaoWhatsapp): Observable<ConfiguracaoWhatsapp> {
    const payload = {
      empresaId: data.empresaId,
      tipoIntegracao: data.tipoIntegracao,
      provedorServico: data.provedorServico,
      numeroWhatsapp: data.numeroWhatsapp,
      tokenAcesso: data.tokenAcesso,
      webhookUrl: data.webhookUrl,
      webhookToken: data.webhookToken,
      phoneNumberId: data.phoneNumberId,
      businessAccountId: data.businessAccountId,
      appId: data.appId,
      appSecret: data.appSecret,
      horarioAtendimentoInicio: data.horarioAtendimentoInicio,
      horarioAtendimentoFim: data.horarioAtendimentoFim,
      mensagemForaHorario: data.mensagemForaHorario,
      mensagemBoasVindas: data.mensagemBoasVindas,
      chatbotAtivo: data.chatbotAtivo,
      integracaoAtiva: data.integracaoAtiva,
      ambiente: data.ambiente,
      observacoes: data.observacoes
    };
    return data.id
      ? this.http.put<ConfiguracaoWhatsapp>(`/api/v1/comunicacao/config/whatsapp/${data.id}`, payload)
      : this.http.post<ConfiguracaoWhatsapp>(`/api/v1/comunicacao/config/whatsapp`, payload);
  }

  // --- Configuração SMS ---
  getConfigSms(empresaId: number): Observable<any> {
    return this.http.get<any>(`/api/v1/comunicacao/config/sms?empresaId=${empresaId}`, { headers: { 'X-Skip-Toast': 'true' } });
  }
  saveConfigSms(data: ConfiguracaoSms): Observable<ConfiguracaoSms> {
    const payload = {
      empresaId: data.empresaId,
      provedorServico: data.provedorServico,
      apiEndpoint: data.apiEndpoint,
      apiKey: data.apiKey,
      apiSecret: data.apiSecret,
      usuarioApi: data.usuarioApi,
      senhaApi: data.senhaApi,
      remetentePadrao: data.remetentePadrao,
      limiteCaracteres: data.limiteCaracteres,
      custoPorSms: data.custoPorSms,
      webhookEntrega: data.webhookEntrega,
      webhookResposta: data.webhookResposta,
      ativo: data.ativo,
      ambiente: data.ambiente,
      observacoes: data.observacoes
    };
    return data.id
      ? this.http.put<ConfiguracaoSms>(`/api/v1/comunicacao/config/sms/${data.id}`, payload)
      : this.http.post<ConfiguracaoSms>(`/api/v1/comunicacao/config/sms`, payload);
  }

  testEmail(destinatario: string, data: ConfiguracaoEmail): Observable<void> {
    const payload = {
      empresaId: data.empresaId,
      provedorServico: data.provedorServico || 'SMTP_CUSTOMIZADO',
      servidorSmtp: data.servidorSmtp,
      portaSmtp: data.portaSmtp,
      usuarioSmtp: data.usuarioSmtp || data.remetenteEmail,
      senhaSmtp: data.senhaSmtp,
      criptografia: data.criptografia || 'TLS',
      remetenteNome: data.remetenteNome,
      remetenteEmail: data.remetenteEmail,
      emailResposta: data.emailResposta,
      emailCopiaOculta: data.emailCopiaOculta,
      apiKey: data.apiKey,
      apiSecret: data.apiSecret,
      dominioAutorizado: data.dominioAutorizado,
      limiteEnviosDia: data.limiteEnviosDia,
      webhookEntrega: data.webhookEntrega,
      webhookAbertura: data.webhookAbertura,
      webhookClique: data.webhookClique,
      assinaturaPadrao: data.assinaturaPadrao,
      templateCabecalho: data.templateCabecalho,
      templateRodape: data.templateRodape,
      ativo: data.ativo,
      observacoes: data.observacoes
    };
    return this.http.post<void>(`/api/v1/comunicacao/config/email/test?destinatario=${encodeURIComponent(destinatario)}`, payload);
  }
}
