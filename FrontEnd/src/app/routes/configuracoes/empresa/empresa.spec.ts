import { HttpErrorResponse } from '@angular/common/http';
import { Location } from '@angular/common';
import { ViewContainerRef } from '@angular/core';
import { Overlay } from '@angular/cdk/overlay';
import { TestBed } from '@angular/core/testing';
import { MessageService } from 'primeng/api';
import { of, Subject, throwError } from 'rxjs';
import { EmpresaConfig } from './empresa';
import { EmpresaService } from './services/empresa.service';
import { SettingsService } from '@core/bootstrap/settings.service';
import { LocalStorageService } from '@shared/services/storage.service';
import { UtilService } from '@shared/services/util.service';
import { ConfirmationService } from '@shared/services/confirmation.service';

describe('ADM-001 — Empresa: carregamento seguro', () => {
  let api: jasmine.SpyObj<EmpresaService>;
  let confirmation: jasmine.SpyObj<ConfirmationService>;
  let util: jasmine.SpyObj<UtilService>;
  let page: EmpresaConfig;

  beforeEach(() => {
    api = jasmine.createSpyObj<EmpresaService>('EmpresaService', [
      'getEmpresa', 'getEnderecos', 'getConfigEmpresa', 'getConfigFiscal',
      'getConfigOficina', 'getConfigEmail', 'getConfigWhatsapp', 'getConfigSms',
      'updateEmpresa', 'salvarDadosGerais', 'saveConfigEmpresa', 'saveConfigFiscal', 'saveConfigOficina',
      'saveEndereco', 'saveConfigEmail', 'getLogo'
    ]);
    confirmation = jasmine.createSpyObj<ConfirmationService>('ConfirmationService', ['confirm']);
    confirmation.confirm.and.returnValue(of(false));
    util = jasmine.createSpyObj<UtilService>('UtilService', ['buscarCep']);
    util.buscarCep.and.returnValue(of({ logradouro: 'Rua B', bairro: 'Bairro B', localidade: 'Fortaleza', uf: 'CE' }));
    api.getEmpresa.and.returnValue(of({
      id: 12, nomeFantasia: 'Empresa A', razaoSocial: 'Empresa A Ltda',
      cnpj: '11222333000181'
    }));
    api.getEnderecos.and.returnValue(of([]));
    api.getConfigEmpresa.and.returnValue(of({ empresaId: 12 } as any));
    api.getConfigFiscal.and.returnValue(of({ empresaId: 12 } as any));
    api.getConfigOficina.and.returnValue(of({ empresaId: 12, corTema: 'light' } as any));
    api.getConfigEmail.and.returnValue(of({ empresaId: 12, ativo: true } as any));
    api.getConfigWhatsapp.and.returnValue(of(null));
    api.getConfigSms.and.returnValue(of(null));

    TestBed.configureTestingModule({
      providers: [
        { provide: Overlay, useValue: {} },
        { provide: ViewContainerRef, useValue: {} },
        { provide: Location, useValue: { back: jasmine.createSpy('back') } },
        { provide: EmpresaService, useValue: api },
        { provide: SettingsService, useValue: { setTheme: jasmine.createSpy('setTheme') } },
        { provide: MessageService, useValue: { add: jasmine.createSpy('add') } },
        { provide: LocalStorageService, useValue: {
          has: (key: string) => key === 'tenantId',
          get: () => 12
        } },
        { provide: UtilService, useValue: util },
        { provide: ConfirmationService, useValue: confirmation }
      ]
    });
    page = TestBed.runInInjectionContext(() => new EmpresaConfig());
  });

  it('ignora a saída do campo quando os dígitos do CEP cadastrado continuam iguais', () => {
    api.getEnderecos.and.returnValue(of([{ empresaId: 12, cep: '60000000', logradouro: 'Rua A',
      numero: '10', bairro: 'Centro', cidade: 'Fortaleza', estado: 'CE' }]));
    page.ngOnInit();

    page.buscarCep();
    page.endereco.cep = '60000-000';
    page.buscarCep();

    expect(confirmation.confirm).not.toHaveBeenCalled();
    expect(util.buscarCep).not.toHaveBeenCalled();
  });

  it('pergunta uma vez quando o CEP muda e o endereço já está preenchido', () => {
    api.getEnderecos.and.returnValue(of([{ empresaId: 12, cep: '60000000', logradouro: 'Rua A',
      numero: '10', bairro: 'Centro', cidade: 'Fortaleza', estado: 'CE' }]));
    confirmation.confirm.and.returnValue(of(true));
    page.ngOnInit();
    page.endereco.cep = '60000-001';

    page.buscarCep();
    page.buscarCep();

    expect(confirmation.confirm).toHaveBeenCalledOnceWith(jasmine.objectContaining({ title: 'Alterar Endereço?' }));
    expect(util.buscarCep).toHaveBeenCalledOnceWith('60000-001');
    expect(page.endereco.logradouro).toBe('Rua B');
  });

  it('consulta sem confirmação quando o endereço está vazio e ignora uma resposta de outro CEP', () => {
    const consulta = new Subject<{ logradouro: string }>();
    util.buscarCep.and.returnValue(consulta);
    api.getEnderecos.and.returnValue(of([{ empresaId: 12, cep: '60000001', logradouro: '',
      numero: '', bairro: '', cidade: '', estado: '' }]));
    page.ngOnInit();
    page.buscarCep();
    expect(confirmation.confirm).not.toHaveBeenCalled();
    expect(util.buscarCep).toHaveBeenCalledOnceWith('60000-001');

    page.endereco.cep = '60000-002';
    consulta.next({ logradouro: 'Rua do CEP anterior' });
    consulta.complete();

    expect(page.endereco.logradouro).toBe('');
  });

  it('blocks editing when fiscal configuration returns 403', () => {
    api.getConfigFiscal.and.returnValue(throwError(() => new HttpErrorResponse({ status: 403 })));
    page.ngOnInit();
    expect(page.empresaCarregada).toBeFalse();
    expect(page.erroCarregamento).toContain('Sem permissão');
    page.salvar();
    expect(api.updateEmpresa).not.toHaveBeenCalled();
    expect(api.saveConfigFiscal).not.toHaveBeenCalled();
  });

  it('blocks editing offline instead of accepting partial blank settings', () => {
    api.getConfigOficina.and.returnValue(throwError(() => new HttpErrorResponse({ status: 0 })));
    page.ngOnInit();
    expect(page.empresaCarregada).toBeFalse();
    expect(page.erroCarregamento).toContain('Sem conexão');
    expect(page.loading).toBeFalse();
  });

  it('permits missing optional configuration while protecting unavailable email settings', () => {
    api.getConfigFiscal.and.returnValue(throwError(() => new HttpErrorResponse({ status: 404 })));
    api.getConfigEmail.and.returnValue(throwError(() => new HttpErrorResponse({ status: 403 })));
    page.ngOnInit();
    expect(page.empresaCarregada).toBeTrue();
    expect(page.emailConfigWritable).toBeFalse();
  });

  it('allows first-time email configuration after a confirmed 404', () => {
    api.getConfigEmail.and.returnValue(throwError(() => new HttpErrorResponse({ status: 404 })));
    page.ngOnInit();
    expect(page.empresaCarregada).toBeTrue();
    expect(page.emailConfigWritable).toBeTrue();
  });

  it('rejects a mismatched tenant response', () => {
    api.getEmpresa.and.returnValue(of({
      id: 33, nomeFantasia: 'Empresa B', razaoSocial: 'Empresa B',
      cnpj: '11222333000181'
    }));
    page.ngOnInit();
    expect(page.empresaCarregada).toBeFalse();
    expect(page.erroCarregamento).toContain('empresa autenticada');
  });

  it('adiciona e remove contatos da empresa na lista editável', () => {
    page.contatosEmpresa = [{ tipoContato: 'EMAIL', contato: 'contato@exemplo.com' }];
    page.adicionarContatoEmpresa();
    expect(page.contatosEmpresa.length).toBe(2);
    expect(page.contatosEmpresa[1]).toEqual({ tipoContato: 'EMAIL', contato: '' });

    page.removerContatoEmpresa(0);
    expect(page.contatosEmpresa.length).toBe(2);
    confirmation.confirm.and.returnValue(of(true));
    page.removerContatoEmpresa(0);
    expect(page.contatosEmpresa).toEqual([{ tipoContato: 'EMAIL', contato: '' }]);
  });

  it('reenvia os dados gerais completos se a gravação transacional falhar', () => {
    const empresa = {
      id: 12, nomeFantasia: 'Empresa A', razaoSocial: 'Empresa A Ltda',
      tipoEmpresa: 'MECANICA', cnpj: '11222333000181', contatos: [], versao: 0
    };
    const endereco = {
      id: 21, empresaId: 12, cep: '60000000', logradouro: 'Rua A', numero: '10',
      bairro: 'Centro', cidade: 'Fortaleza', estado: 'CE'
    };
    api.getEmpresa.and.returnValue(of(empresa));
    api.getEnderecos.and.returnValue(of([endereco]));
    api.getConfigOficina.and.returnValue(of({ empresaId: 12, permiteAgendamentoOnline: false }));
    api.getConfigEmail.and.returnValue(of({ empresaId: 12, ativo: false }));
    api.salvarDadosGerais.and.returnValues(
      throwError(() => new HttpErrorResponse({ status: 503, statusText: 'Falha simulada' })),
      of({
        empresa: { ...empresa, nomeFantasia: 'Empresa QA' },
        endereco: { ...endereco, numero: '11' },
        configEmp: { empresaId: 12, codigoCnaePrincipal: '1234567' }
      })
    );

    page.ngOnInit();
    page.empresa.nomeFantasia = 'Empresa QA';
    page.endereco.numero = '11';
    page.configEmpresa.codigoCnaePrincipal = '1234567';

    page.salvar();
    expect(api.salvarDadosGerais).toHaveBeenCalledTimes(1);
    expect(TestBed.inject(MessageService).add).toHaveBeenCalledWith(jasmine.objectContaining({
      summary: 'Erro ao salvar'
    }));

    page.salvar();
    expect(api.salvarDadosGerais).toHaveBeenCalledTimes(2);
    expect(api.salvarDadosGerais.calls.mostRecent().args).toEqual([12, 0, jasmine.objectContaining({
      empresa: jasmine.objectContaining({ nomeFantasia: 'Empresa QA' }),
      endereco: jasmine.objectContaining({ numero: '11' }),
      configEmp: jasmine.objectContaining({ codigoCnaePrincipal: '1234567' })
    })]);
    expect(api.updateEmpresa).not.toHaveBeenCalled();
    expect(api.saveEndereco).not.toHaveBeenCalled();
  });

  it('persiste a desativação da configuração de e-mail', () => {
    api.getEmpresa.and.returnValue(of({
      id: 12, nomeFantasia: 'Empresa A', razaoSocial: 'Empresa A Ltda',
      tipoEmpresa: 'OFICINA', cnpj: '11222333000181', contatos: []
    } as any));
    api.getEnderecos.and.returnValue(of([{
      id: 21, empresaId: 12, cep: '60000000', logradouro: 'Rua A', numero: '10',
      bairro: 'Centro', cidade: 'Fortaleza', estado: 'CE'
    } as any]));
    api.getConfigOficina.and.returnValue(of({ empresaId: 12, permiteAgendamentoOnline: false } as any));
    api.getConfigEmail.and.returnValue(of({ empresaId: 12, ativo: true } as any));
    api.saveConfigEmail.and.returnValue(of({ empresaId: 12, ativo: false } as any));
    page.ngOnInit();

    page.configEmail.ativo = false;
    page.salvar();

    expect(api.saveConfigEmail).toHaveBeenCalledWith(jasmine.objectContaining({ ativo: false }));
  });

  it('permite salvar a empresa sem validar endereço e configurações legadas que não mudaram', () => {
    const empresa = {
      id: 12, nomeFantasia: 'Empresa A', razaoSocial: 'Empresa A Ltda',
      tipoEmpresa: 'MECANICA', cnpj: '11222333000181', contatos: [], versao: 4
    };
    api.getEmpresa.and.returnValue(of(empresa));
    api.getEnderecos.and.returnValue(of([{
      id: 21, empresaId: 12, cep: 'CEP-LEGADO', logradouro: '', numero: '', bairro: '', cidade: '', estado: ''
    } as any]));
    api.getConfigFiscal.and.returnValue(of({ empresaId: 12, cfopVendaDentroEstado: 'inválido', aliquotaIcms: 120 } as any));
    api.getConfigOficina.and.returnValue(of({
      empresaId: 12, permiteAgendamentoOnline: true, emailAgendamento: 'email legado inválido',
      horarioAberturaSegSex: '18:00', horarioFechamentoSegSex: '09:00'
    } as any));
    api.salvarDadosGerais.and.returnValue(of({ empresa: { ...empresa, nomeFantasia: 'Empresa Renomeada', versao: 5 } } as any));

    page.ngOnInit();
    page.empresa.nomeFantasia = 'Empresa Renomeada';
    page.salvar();

    expect(api.salvarDadosGerais).toHaveBeenCalledTimes(1);
    expect(api.salvarDadosGerais.calls.mostRecent().args[2]).toEqual(jasmine.objectContaining({
      empresa: jasmine.objectContaining({ nomeFantasia: 'Empresa Renomeada' }),
      endereco: undefined,
      oficina: undefined
    }));
  });

  it('normaliza contatos novos antes de enviar e bloqueia telefone inválido', () => {
    const empresa = {
      id: 12, nomeFantasia: 'Empresa A', razaoSocial: 'Empresa A Ltda',
      tipoEmpresa: 'MECANICA', cnpj: '11222333000181', contatos: [], versao: 4
    };
    api.getEmpresa.and.returnValue(of(empresa));
    api.getEnderecos.and.returnValue(of([]));
    api.salvarDadosGerais.and.returnValue(of({ empresa: { ...empresa, versao: 5 } } as any));
    page.ngOnInit();
    page.contatosEmpresa = [{ tipoContato: 'EMAIL', contato: ' Novo@Exemplo.Local ' }];
    page.salvar();

    expect(api.salvarDadosGerais.calls.mostRecent().args[2]).toEqual(jasmine.objectContaining({
      empresa: jasmine.objectContaining({
        contatos: [{ tipoContato: 'EMAIL', contato: 'novo@exemplo.local' }]
      })
    }));

    page.contatosEmpresa = [{ tipoContato: 'TELEFONE', contato: '(00) 99999-1010' }];
    page.salvar();
    expect(api.salvarDadosGerais).toHaveBeenCalledTimes(1);
    expect(TestBed.inject(MessageService).add).toHaveBeenCalledWith(jasmine.objectContaining({
      summary: 'Telefone inválido'
    }));
  });

  it('confirma o descarte ao cancelar e mantém a tela se a pessoa voltar', () => {
    page.ngOnInit();
    page.empresa.nomeFantasia = 'Alterada';
    confirmation.confirm.and.returnValue(of(false));
    page.cancelar();

    expect(confirmation.confirm).toHaveBeenCalled();
    expect(TestBed.inject(Location).back).not.toHaveBeenCalled();
  });
});
