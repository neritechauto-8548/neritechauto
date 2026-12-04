import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { MessageService } from 'primeng/api';
import { of, throwError } from 'rxjs';
import { ConfirmationService } from '@shared/services/confirmation.service';
import { AgendamentoService } from '../agendamento.service';
import { CalendarioAgendamento } from './calendario-agendamento';

describe('CalendarioAgendamento', () => {
  let agendamentos: jasmine.SpyObj<AgendamentoService>;
  let confirmacao: jasmine.SpyObj<ConfirmationService>;
  let mensagens: jasmine.SpyObj<MessageService>;
  let router: jasmine.SpyObj<Router>;

  const evento = {
    id: 41,
    clienteId: 7,
    veiculoId: 9,
    tipoAgendamentoNome: 'Revisão',
    dataAgendamento: '2026-12-04',
    horaInicio: '09:00:00',
    horaFim: '10:00:00',
    mecanicoAlocadoId: 12,
    responsavelNome: 'Ana Mecânica',
    clienteNome: 'Cliente QA',
    status: 'CONFIRMADO',
  } as any;

  beforeEach(() => {
    agendamentos = jasmine.createSpyObj<AgendamentoService>('AgendamentoService', ['listarParaCalendario', 'cancelar']);
    confirmacao = jasmine.createSpyObj<ConfirmationService>('ConfirmationService', ['confirm']);
    mensagens = jasmine.createSpyObj<MessageService>('MessageService', ['add']);
    router = jasmine.createSpyObj<Router>('Router', ['navigate']);

    agendamentos.listarParaCalendario.and.returnValue(of([{ ...evento }]));
    agendamentos.cancelar.and.returnValue(of({ ...evento, status: 'CANCELADO' }));
    confirmacao.confirm.and.returnValue(of(true));

    TestBed.configureTestingModule({
      providers: [
        { provide: AgendamentoService, useValue: agendamentos },
        { provide: ConfirmationService, useValue: confirmacao },
        { provide: MessageService, useValue: mensagens },
        { provide: Router, useValue: router },
      ],
    });
  });

  function criarComponente(): CalendarioAgendamento {
    return TestBed.runInInjectionContext(() => new CalendarioAgendamento());
  }

  it('navega entre mês, semana e dia com a quantidade correta de datas', () => {
    const componente = criarComponente();
    componente.corrente = new Date(2026, 11, 15, 12);
    componente.viewMode = 'mes';
    expect(componente.diasParaExibir().length).toBe(42);
    componente.anterior();
    expect(componente.corrente).toEqual(new Date(2026, 10, 1));
    componente.proxima();
    expect(componente.corrente).toEqual(new Date(2026, 11, 1));

    componente.corrente = new Date(2026, 11, 15, 12);
    componente.viewMode = 'semana';
    expect(componente.diasParaExibir().length).toBe(7);
    componente.anterior();
    expect(componente.corrente).toEqual(new Date(2026, 11, 8));
    componente.proxima();
    expect(componente.corrente).toEqual(new Date(2026, 11, 15));

    componente.viewMode = 'dia';
    expect(componente.diasParaExibir().length).toBe(1);
    componente.anterior();
    expect(componente.corrente).toEqual(new Date(2026, 11, 14));
    componente.proxima();
    expect(componente.corrente).toEqual(new Date(2026, 11, 15));

    jasmine.clock().install();
    try {
      const hoje = new Date(2026, 11, 4, 9);
      jasmine.clock().mockDate(hoje);
      componente.hojeClick();
      expect(componente.corrente).toEqual(hoje);
      expect(componente.hoje).toEqual(hoje);
    } finally {
      jasmine.clock().uninstall();
    }
  });

  it('carrega os eventos, associa nome do cliente e filtra pelo funcionário alocado', () => {
    const componente = criarComponente();
    const comPreferido = {
      ...evento,
      id: 42,
      mecanicoAlocadoId: null,
      mecanicoPreferidoId: 14,
      responsavelNome: 'Bruno Mecânico',
    };
    const semResponsavel = {
      ...evento,
      id: 43,
      mecanicoAlocadoId: null,
      mecanicoPreferidoId: null,
      responsavelNome: null,
    };
    agendamentos.listarParaCalendario.and.returnValue(of([{ ...evento }, comPreferido, semResponsavel]));
    componente.ngOnInit();

    expect(componente.eventos).toHaveSize(3);
    expect(componente.mecanicoMap.get(12)).toBe('Ana Mecânica');
    expect(componente.mecanicoMap.get(14)).toBe('Bruno Mecânico');
    expect(componente.eventosDoDia(componente.eventos[0].inicio)).toHaveSize(3);

    componente.funcionarioSelecionado = 'Bruno Mecânico';
    expect(componente.eventosDoDia(componente.eventos[0].inicio).map(item => item.id)).toEqual([42]);

    componente.funcionarioSelecionado = 'Ana Mecânica';
    expect(componente.eventosDoDia(componente.eventos[0].inicio).map(item => item.id)).toEqual([41]);

    componente.funcionarioSelecionado = 'Outra pessoa';
    expect(componente.eventosDoDia(componente.eventos[0].inicio)).toHaveSize(0);
  });

  it('recarrega a agenda ao clicar em Atualizar', () => {
    const componente = criarComponente();
    componente.carregarEventos();
    componente.calendarioGeral();

    expect(agendamentos.listarParaCalendario).toHaveBeenCalledTimes(2);
  });

  it('cancela sem excluir e mostra feedback global', () => {
    const componente = criarComponente();
    componente.ngOnInit();
    componente.abrirEvento(componente.eventos[0]);
    componente.cancelarAgendamento();

    expect(confirmacao.confirm).toHaveBeenCalled();
    expect(agendamentos.cancelar).toHaveBeenCalledOnceWith(41);
    expect(mensagens.add).toHaveBeenCalled();
  });

  it('encaminha para a edição e cria OS com o veículo ou cliente selecionado', () => {
    const componente = criarComponente();
    componente.ngOnInit();
    componente.abrirEvento(componente.eventos[0]);
    componente.gravarAlteracoes();
    expect(router.navigate).toHaveBeenCalledWith(['/agendamento/cadastro', { id: 41 }]);

    router.navigate.calls.reset();
    componente.criarOsParaAgendamentoSelecionado();
    expect(router.navigate).toHaveBeenCalledWith(['/os/cadastro'], { queryParams: { veiculoId: 9 } });
  });

  it('mostra erro acionável quando a listagem falha', () => {
    const componente = criarComponente();
    agendamentos.listarParaCalendario.and.returnValue(throwError(() => new Error('API indisponível')));

    componente.carregarEventos();

    expect(componente.erroCarregamento).toContain('Tente novamente');
    expect(componente.carregando).toBeFalse();
    expect(mensagens.add).toHaveBeenCalledWith(jasmine.objectContaining({ severity: 'error', summary: 'Falha ao carregar agenda' }));
  });

  it('mostra erro quando o contexto da empresa não pode ser resolvido antes da chamada HTTP', () => {
    const componente = criarComponente();
    agendamentos.listarParaCalendario.and.throwError('Empresa não identificada');

    componente.carregarEventos();

    expect(componente.erroCarregamento).toContain('Tente novamente');
    expect(componente.carregando).toBeFalse();
    expect(mensagens.add).toHaveBeenCalledWith(jasmine.objectContaining({ severity: 'error', summary: 'Falha ao carregar agenda' }));
  });
});
