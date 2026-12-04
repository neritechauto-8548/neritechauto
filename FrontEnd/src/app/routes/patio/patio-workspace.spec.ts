import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Dialog } from '@angular/cdk/dialog';
import { Overlay } from '@angular/cdk/overlay';
import { provideRouter } from '@angular/router';
import { MessageService } from 'primeng/api';
import { Observable, of } from 'rxjs';
import { ConfirmationService } from '@shared/services/confirmation.service';
import { PatioActivity, PatioActivityMedia, PatioService } from './patio.service';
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
      'cancelActivity', 'deleteActivityMedia',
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
});
