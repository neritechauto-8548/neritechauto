import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CdkDragDrop } from '@angular/cdk/drag-drop';
import { Dialog } from '@angular/cdk/dialog';
import { Overlay } from '@angular/cdk/overlay';
import { provideRouter } from '@angular/router';
import { NgxPermissionsService } from 'ngx-permissions';
import { MessageService } from 'primeng/api';
import { Observable, of } from 'rxjs';
import { ConfirmationService } from '@shared/services/confirmation.service';
import { NivelCombustivel } from '../os/models/os.models';
import { PatioActivity, PatioActivityMedia, PatioCard, PatioService, PatioSituation } from './patio.service';
import { PatioWorkspaceComponent } from './patio-workspace';

describe('PatioWorkspaceComponent', () => {
  let fixture: ComponentFixture<PatioWorkspaceComponent>;
  let component: PatioWorkspaceComponent;
  let api: jasmine.SpyObj<PatioService>;
  let messages: jasmine.SpyObj<MessageService>;
  let confirm: jasmine.Spy;

  const activity = {
    id: 17,
    empresaId: 1,
    clienteId: 2,
    veiculoId: 3,
    orcamentistaId: 4,
    statusOSId: 5,
    situacaoId: null,
    diarioId: null,
    ordemServicoId: null,
    numeroOS: 'OS-17',
    dataEntrada: '2026-12-04T09:00:00',
    saidaPrevista: '2026-12-05T09:00:00',
    saidaReal: null,
    observacaoInicial: null,
    estado: 'ABERTA',
    versao: 3,
    cliente: 'Cliente QA',
    placa: 'ABC1D23',
    modelo: 'Modelo QA',
    orcamentista: 'Usuário QA',
    statusNome: 'Em serviço',
    statusCodigo: 'EM_SERVICO',
    situacaoNome: null,
    situacaoCor: null,
    recepcaoRealEm: null,
    servicosTotal: 0,
  } satisfies PatioActivity;

  const media = {
    id: 29,
    atividadeId: activity.id,
    nomeArquivo: 'foto.jpg',
    tipoMime: 'image/jpeg',
    tamanhoBytes: 1000,
    visibilidade: 'INTERNO',
    dataCadastro: '2026-12-04T09:00:00',
  } satisfies PatioActivityMedia;

  beforeEach(async () => {
    api = jasmine.createSpyObj<PatioService>('PatioService', [
      'activityOptions', 'activities', 'board', 'situations', 'diaries',
      'cancelActivity', 'deleteActivityMedia', 'createActivity',
      'activityServices', 'activityNotes', 'activityMedia', 'activityEvents', 'downloadActivityMedia', 'moveActivityToSituation', 'registerDelivery',
    ]);
    api.activityOptions.and.returnValue(of({
      empresaId: 1, empresa: 'Empresa QA', clientes: [], veiculos: [], status: [], equipe: [], servicos: [],
    }));
    api.activities.and.returnValue(of([]));
    api.board.and.returnValue(of({
      cards: [], columns: [], count: 0, page: 0, size: 100, updatedAt: '2026-12-04T09:00:00',
    }));
    api.situations.and.returnValue(of([]));
    api.diaries.and.returnValue(of([]));
    api.cancelActivity.and.returnValue(of(void 0));
    api.deleteActivityMedia.and.returnValue(of(void 0));
    api.createActivity.and.returnValue(of(activity));
    api.activityServices.and.returnValue(of([]));
    api.activityNotes.and.returnValue(of([]));
    api.activityMedia.and.returnValue(of([]));
    api.activityEvents.and.returnValue(of([]));
    api.downloadActivityMedia.and.returnValue(of(new Blob(['preview'], { type: 'image/jpeg' })));
    api.moveActivityToSituation.and.returnValue(of(activity));
    api.registerDelivery.and.returnValue(of(activity));
    messages = jasmine.createSpyObj<MessageService>('MessageService', ['add']);
    confirm = jasmine.createSpy('confirm').and.returnValue(of(false) as Observable<boolean>);

    await TestBed.configureTestingModule({
      imports: [PatioWorkspaceComponent],
      providers: [
        provideRouter([]),
        { provide: PatioService, useValue: api },
        { provide: Dialog, useValue: { open: jasmine.createSpy('open') } },
        { provide: Overlay, useValue: {} },
        { provide: MessageService, useValue: messages },
        { provide: ConfirmationService, useValue: { confirm } },
        { provide: NgxPermissionsService, useValue: { getPermission: () => true } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(PatioWorkspaceComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('não consulta o quadro legado fora da visão Kanban', () => {
    expect(api.board).toHaveBeenCalledTimes(1);
    component.setView('lista');
    expect(api.board).toHaveBeenCalledTimes(1);
    expect(component.board).toBeNull();
  });

  it('recarrega os eventos quando o usuário volta para Hoje', () => {
    spyOn(component, 'load');
    component.cursor = new Date(2020, 0, 1);

    component.today();

    expect(component.cursor.getFullYear()).toBe(new Date().getFullYear());
    expect(component.cursor.getMonth()).toBe(new Date().getMonth());
    expect(component.cursor.getDate()).toBe(new Date().getDate());
    expect(component.load).toHaveBeenCalledTimes(1);
  });

  it('mostra eventos por data de entrada ou de saída prevista selecionada', () => {
    component.view = 'calendario';
    component.scale = 'dia';
    component.activities = [activity, {
      ...activity,
      id: 18,
      dataEntrada: '2026-12-06T10:00:00',
      saidaPrevista: '2026-12-07T10:00:00',
    }];

    component.eventKind = 'entrada';
    expect(component.eventsOn(new Date(2026, 11, 4)).map(item => item.id)).toEqual([17]);
    expect(component.eventsOn(new Date(2026, 11, 6)).map(item => item.id)).toEqual([18]);

    component.eventKind = 'entrega';
    expect(component.eventsOn(new Date(2026, 11, 5)).map(item => item.id)).toEqual([17]);
    expect(component.eventsOn(new Date(2026, 11, 7)).map(item => item.id)).toEqual([18]);
    expect(component.eventsOn(new Date(2026, 11, 4))).toEqual([]);
  });

  it('envia segundos nas datas do formulário datetime-local', () => {
    spyOn(component, 'openActivity');
    component.selectedClientId = activity.clienteId;
    component.selectedVehicleId = activity.veiculoId;
    component.selectedOrcamentistaId = activity.orcamentistaId;
    component.selectedStatusId = activity.statusOSId;
    component.dateEntry = '2026-12-04T09:30';
    component.dateExit = '2026-12-05T10:45';
    component.generateOrder = false;

    component.saveActivity();

    expect(api.createActivity).toHaveBeenCalledWith(jasmine.objectContaining({
      dataEntrada: '2026-12-04T09:30:00',
      saidaPrevista: '2026-12-05T10:45:00',
      gerarOrdemServico: false,
    }));
    const payload = api.createActivity.calls.mostRecent().args[0];
    expect(Object.keys(payload)).not.toContain('quilometragemEntrada');
    expect(Object.keys(payload)).not.toContain('nivelCombustivelEntrada');
  });

  it('inclui quilometragem e combustível somente quando solicita uma OS vinculada', () => {
    spyOn(component, 'openActivity');
    component.selectedClientId = activity.clienteId;
    component.selectedVehicleId = activity.veiculoId;
    component.selectedOrcamentistaId = activity.orcamentistaId;
    component.selectedStatusId = activity.statusOSId;
    component.dateEntry = '2026-12-04T09:30';
    component.dateExit = '2026-12-05T10:45';
    component.generateOrder = true;
    component.quilometragemEntrada = 45123;
    component.nivelCombustivelEntrada = NivelCombustivel.CHEIO;

    component.saveActivity();

    expect(api.createActivity).toHaveBeenCalledWith(jasmine.objectContaining({
      gerarOrdemServico: true,
      quilometragemEntrada: 45123,
      nivelCombustivelEntrada: NivelCombustivel.CHEIO,
    }));
  });

  it('mantém a atividade quando o cancelamento é recusado no diálogo global', () => {
    component.detail = activity;

    component.cancelActivity();

    expect(confirm).toHaveBeenCalledWith(jasmine.objectContaining({
      title: 'Cancelar atividade do pátio',
      confirmText: 'Cancelar atividade',
      cancelText: 'Manter ativa',
    }));
    expect(api.cancelActivity).not.toHaveBeenCalled();
  });

  it('cancela atividade com a versão exibida e informa o sucesso após confirmação', () => {
    confirm.and.returnValue(of(true));
    component.detail = activity;

    component.cancelActivity();

    expect(api.cancelActivity).toHaveBeenCalledOnceWith(activity.id, activity.versao);
    expect(messages.add).toHaveBeenCalledWith(jasmine.objectContaining({
      severity: 'success', summary: 'Atividade cancelada',
    }));
  });

  it('confirma a entrega real e exibe a data persistida retornada pelo Pátio', () => {
    const pronta = { ...activity, estado: 'ATIVA', ordemServicoId: 71,
      ordemStatusCodigo: 'PRONTO_RETIRADA', recepcaoRealEm: '2026-12-07T10:00:00' };
    const entregue = { ...pronta, estado: 'CONCLUIDA', saidaReal: '2026-12-07T11:15:00',
      ordemStatusCodigo: 'ENTREGUE' };
    component.detail = pronta;
    api.registerDelivery.and.returnValue(of(entregue));

    expect(component.podeRegistrarEntrega).toBeTrue();
    component.registrarEntrega();
    expect(confirm).toHaveBeenCalledWith(jasmine.objectContaining({
      title: 'Registrar entrega do veículo',
      confirmText: 'Registrar entrega',
      cancelText: 'Voltar',
    }));
    expect(api.registerDelivery).not.toHaveBeenCalled();

    confirm.and.returnValue(of(true));
    component.registrarEntrega();

    expect(api.registerDelivery).toHaveBeenCalledOnceWith(pronta.id);
    expect(component.detail?.saidaReal).toBe(entregue.saidaReal);
    expect(component.podeRegistrarEntrega).toBeFalse();
    expect(messages.add).toHaveBeenCalledWith(jasmine.objectContaining({
      severity: 'success', summary: 'Entrega registrada',
    }));
  });

  it('não oferece cancelamento depois que a recepção física põe o veículo sob custódia', () => {
    component.detail = { ...activity, estado: 'ATIVA', recepcaoRealEm: '2026-12-07T10:00:00' };
    expect(component.podeCancelarAtividade).toBeFalse();

    component.detail = { ...activity, estado: 'ATIVA', recepcaoRealEm: null };
    expect(component.podeCancelarAtividade).toBeTrue();
  });

  it('só remove mídia após confirmação global e apresenta o resultado', () => {
    component.detailMedia = [media];
    component.deleteMedia(media);
    expect(api.deleteActivityMedia).not.toHaveBeenCalled();

    confirm.and.returnValue(of(true));
    component.deleteMedia(media);

    expect(api.deleteActivityMedia).toHaveBeenCalledOnceWith(media.id);
    expect(component.detailMedia).toEqual([]);
    expect(messages.add).toHaveBeenCalledWith(jasmine.objectContaining({
      severity: 'success', summary: 'Mídia removida',
    }));
  });

  it('distingue vídeos para renderizar controles de reprodução e imagens como prévia', () => {
    expect(component.isVideoMedia({ ...media, tipoMime: 'video/mp4' })).toBeTrue();
    expect(component.isVideoMedia(media)).toBeFalse();
  });

  it('baixa mídia com HttpClient e libera a URL local ao fechar o detalhe', () => {
    component.detailMedia = [media];

    component.selectDetailTab('midias');

    expect(api.downloadActivityMedia).toHaveBeenCalledOnceWith(media.id);
    expect(component.mediaUrl(media.id)).toMatch(/^blob:/);
    component.closeDialog();
    expect(component.mediaUrl(media.id)).toBe('');
  });

  it('move atividade para a situação do destino usando diário e versão exibidos', () => {
    const diaryId = 31;
    const situation: PatioSituation = {
      id: 42, nome: 'Em reparo', cor: '#123456', ordemExibicao: 2, padrao: false, versao: 0,
    };
    component.selectedDiaryId = diaryId;
    component.diaries = [{ id: diaryId, data: '2026-12-04', estado: 'ABERTO', versao: 0 }];
    const drop = {
      item: { data: activity },
      container: { data: situation },
    } as unknown as CdkDragDrop<PatioSituation>;

    component.moveActivity(drop);

    expect(api.moveActivityToSituation).toHaveBeenCalledOnceWith(diaryId, activity.id, situation.id, activity.versao);
    expect(messages.add).toHaveBeenCalledWith(jasmine.objectContaining({ severity: 'success', summary: 'Atividade movida' }));
  });

  it('não duplica no Kanban uma OS legada já ligada a uma atividade', () => {
    const card = (osId: number): PatioCard => ({
      osId, numeroOS: `OS-${osId}`, versao: 0, statusId: activity.statusOSId,
      statusNome: activity.statusNome, statusCodigo: activity.statusCodigo, statusCor: null,
      placa: activity.placa, modelo: activity.modelo, cliente: activity.cliente,
      responsavel: activity.orcamentista, responsavelId: activity.orcamentistaId,
      boxId: null, boxNome: null, prioridade: 'NORMAL', previsaoEntrega: activity.saidaPrevista,
      atrasado: false, servicosTotal: 0, servicosConcluidos: 0, minutosPrevistos: 0, minutosTrabalhados: 0,
    });
    component.activities = [{ ...activity, ordemServicoId: 91 }];
    component.board = {
      cards: [card(91), card(92)], columns: [], count: 2, page: 0, size: 100,
      updatedAt: '2026-12-04T09:00:00',
    };

    expect(component.activitiesForStatus(activity.statusOSId).map(item => item.id)).toEqual([activity.id]);
    expect(component.legacyOrdersForStatus(activity.statusOSId).map(item => item.osId)).toEqual([92]);
  });
});
