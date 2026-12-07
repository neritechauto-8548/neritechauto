import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { throwError, of } from 'rxjs';
import { MessageService } from 'primeng/api';
import { AgendamentoResponse, AgendamentoService, PortalAgendamentoOficinaResponse, PortalReagendamentoOficinaResponse, PortalCancelamentoOficinaResponse, SolicitacaoAgendamentoResponse } from '../../agendamento/agendamento.service';
import { ConfirmationService } from '@shared/services/confirmation.service';
import { NgxPermissionsService } from 'ngx-permissions';
import { SolicitacoesAgendamento } from './solicitacoes';

describe('Solicitações dos clientes',()=>{
  let fixture:ComponentFixture<SolicitacoesAgendamento>;
  let component:SolicitacoesAgendamento;
  let editAllowed=false;
  let adminAllowed=false;
  let solicitacoesService: {listarSolicitacoes:jasmine.Spy,atualizarStatusSolicitacao:jasmine.Spy,
    listarSolicitacoesPortal:jasmine.Spy,confirmarSolicitacaoPortal:jasmine.Spy,recusarSolicitacaoPortal:jasmine.Spy,
    proporContrapropostaPortal:jasmine.Spy,listarReagendamentosPortal:jasmine.Spy,
    confirmarReagendamentoPortal:jasmine.Spy,proporReagendamentoPortal:jasmine.Spy,recusarReagendamentoPortal:jasmine.Spy,
    listarCancelamentosPortal:jasmine.Spy,confirmarCancelamentoPortal:jasmine.Spy,recusarCancelamentoPortal:jasmine.Spy};
  let confirmationService: ConfirmationService;
  const solicitacoes:SolicitacaoAgendamentoResponse[]=[
    {id:1,empresaId:12,empresaNome:'NeriTech Auto',numeroAgendamento:'TESTE_MVP_SOL_001',clienteId:4,nomeCliente:'Cliente Teste',
      veiculoId:2,placaVeiculo:'ABC1D23',marcaVeiculo:'Toyota',modeloVeiculo:'Corolla',dataAgendamento:'2026-11-13',
      horaInicio:'09:30:00',horaFim:'10:30:00',servicosSolicitados:'Revisão',problemaRelatado:'Ruído no freio',
      observacoesCliente:'Trazer pela manhã',status:'AGENDADO'},
    {id:2,empresaId:12,empresaNome:'NeriTech Auto',numeroAgendamento:'TESTE_MVP_SOL_002',clienteId:5,nomeCliente:'Cliente Histórico',
      veiculoId:null,placaVeiculo:null,marcaVeiculo:null,modeloVeiculo:null,dataAgendamento:'2026-11-14',
      horaInicio:'10:30:00',horaFim:'11:30:00',servicosSolicitados:'Troca de óleo',problemaRelatado:null,
      observacoesCliente:null,status:'NAO_COMPARECEU'},
  ];
  const pedidoPortal:PortalAgendamentoOficinaResponse={id:40,clienteId:4,nomeCliente:'Cliente Portal',veiculoId:2,
    placa:'ABC1D23',marca:'Toyota',modelo:'Corolla',dataPreferida:'2026-11-20',periodoPreferido:'MANHA',
    servicoDesejado:'Revisão preventiva',observacoes:'Ruído ao ligar',status:'AGUARDANDO',agendamentoId:null,
    dataAgendamento:null,horaInicio:null,horaFim:null,solicitadaEm:'2026-11-12T10:00:00',
    dataContraproposta:null,horaInicioContraproposta:null,horaFimContraproposta:null,expiraEm:null,versao:0};
  const reagendamentoPortal:PortalReagendamentoOficinaResponse={id:41,clienteId:4,nomeCliente:'Cliente Portal',veiculoId:2,
    placa:'ABC1D23',servicos:'Revisão preventiva',estado:'SOLICITADO',dataOriginal:'2026-11-20',horaOriginal:'09:00:00',
    horaFimOriginal:'10:00:00',dataPreferida:'2026-11-22',horaPreferida:'11:00:00',motivo:'Compromisso pessoal',
    observacoes:null,dataContraproposta:null,horaInicioContraproposta:null,horaFimContraproposta:null,expiraEm:null,
    agendamentoNovoId:null,versao:0};
  const cancelamentoPortal:PortalCancelamentoOficinaResponse={id:42,agendamentoId:81,clienteId:4,nomeCliente:'Cliente Portal',
    veiculoId:2,placa:'ABC1D23',numeroAgendamento:'AGD-0081',servicosSolicitados:'Revisão',dataAgendamento:'2026-11-24',
    horaInicio:'09:00:00',horaFim:'10:00:00',observacao:'Não poderei comparecer',status:'SOLICITADO',
    solicitadoEm:'2026-11-12T10:00:00-03:00',resolvidoEm:null,versao:0};

  function criarComponente(lista=of(solicitacoes),reagendamentos=of<PortalReagendamentoOficinaResponse[]>([])){
    solicitacoesService={
      listarSolicitacoes:jasmine.createSpy('listarSolicitacoes').and.returnValue(lista),
      atualizarStatusSolicitacao:jasmine.createSpy('atualizarStatusSolicitacao')
        .and.returnValue(of({...solicitacoes[0],status:'CONFIRMADO'} as unknown as AgendamentoResponse)),
      listarSolicitacoesPortal:jasmine.createSpy('listarSolicitacoesPortal').and.returnValue(of([])),
      confirmarSolicitacaoPortal:jasmine.createSpy('confirmarSolicitacaoPortal')
        .and.returnValue(of({...pedidoPortal,status:'AGENDADO',agendamentoId:77,dataAgendamento:'2026-11-20',horaInicio:'09:00:00',horaFim:'10:00:00'})),
      recusarSolicitacaoPortal:jasmine.createSpy('recusarSolicitacaoPortal').and.returnValue(of({...pedidoPortal,status:'RECUSADO'})),
      proporContrapropostaPortal:jasmine.createSpy('proporContrapropostaPortal').and.returnValue(of({...pedidoPortal,
        status:'CONTRAPROPOSTO',dataContraproposta:'2026-11-21',horaInicioContraproposta:'14:00:00',
        horaFimContraproposta:'15:00:00',expiraEm:'2026-11-20T12:00:00-03:00',versao:1})),
      listarReagendamentosPortal:jasmine.createSpy('listarReagendamentosPortal').and.returnValue(reagendamentos),
      confirmarReagendamentoPortal:jasmine.createSpy('confirmarReagendamentoPortal').and.returnValue(of({...reagendamentoPortal,estado:'AGENDADO',agendamentoNovoId:77})),
      proporReagendamentoPortal:jasmine.createSpy('proporReagendamentoPortal').and.returnValue(of({...reagendamentoPortal,
        estado:'CONTRAPROPOSTO',dataContraproposta:'2026-11-23',horaInicioContraproposta:'14:00:00',
        horaFimContraproposta:'15:00:00',expiraEm:'2026-11-22T18:00:00-03:00',versao:1})),
      recusarReagendamentoPortal:jasmine.createSpy('recusarReagendamentoPortal').and.returnValue(of({...reagendamentoPortal,estado:'RECUSADO'})),
      listarCancelamentosPortal:jasmine.createSpy('listarCancelamentosPortal').and.returnValue(of([])),
      confirmarCancelamentoPortal:jasmine.createSpy('confirmarCancelamentoPortal').and.returnValue(of({...cancelamentoPortal,status:'CANCELADO',resolvidoEm:'2026-11-12T11:00:00-03:00',versao:1})),
      recusarCancelamentoPortal:jasmine.createSpy('recusarCancelamentoPortal').and.returnValue(of({...cancelamentoPortal,status:'RECUSADO',resolvidoEm:'2026-11-12T11:00:00-03:00',versao:1})),
    };
    confirmationService=new ConfirmationService();
    TestBed.configureTestingModule({imports:[SolicitacoesAgendamento],providers:[
      provideNoopAnimations(),
      {provide:AgendamentoService,useValue:solicitacoesService},
      {provide:ConfirmationService,useValue:confirmationService},
      {provide:NgxPermissionsService,useValue:{getPermission:(name:string)=>name==='ADMIN'?adminAllowed:name==='GERAL_AGENDAMENTO_EDITAR'&&editAllowed}},
      MessageService,
    ]});
    fixture=TestBed.createComponent(SolicitacoesAgendamento);
    component=fixture.componentInstance;
    fixture.detectChanges();
  }

  beforeEach(()=>{editAllowed=false;adminAllowed=false;});

  it('carrega os dados essenciais já vinculados pelo endpoint e exibe cliente, veículo e empresa',()=>{
    criarComponente();
    expect(component.solicitacoes[0].nomeCliente).toBe('Cliente Teste');
    expect(component.solicitacoes[0].nomeVeiculo).toBe('ABC1D23 · Toyota · Corolla');
    component.modo='lista';fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Veículo / Cliente');
    expect(fixture.nativeElement.textContent).toContain('NeriTech Auto');
    expect(fixture.nativeElement.textContent).toContain('Cliente Teste');
    expect(solicitacoesService.listarSolicitacoes).toHaveBeenCalledTimes(1);
  });

  it('filtra todos os status suportados e pesquisa cada campo textual',()=>{
    criarComponente();
    const statusEsperados:[string,string][]=[
      ['AGENDADO','PENDENTE'],['PENDENTE','PENDENTE'],['CONFIRMADO','CONFIRMADO'],['RECUSADO','RECUSADO'],
      ['CANCELADO','CANCELADO'],['EM_ANDAMENTO','EM_ANDAMENTO'],['CONCLUIDO','CONCLUIDO'],
      ['NAO_COMPARECEU','NAO_COMPARECEU'],['REAGENDADO','REAGENDADO'],
    ];
    statusEsperados.forEach(([entrada,esperado])=>expect(component.statusNormalizado(entrada)).withContext(entrada).toBe(esperado));
    expect(component.statusOptions.map(option=>option.id)).toEqual([
      'TODOS','PENDENTE','CONFIRMADO','CANCELADO','RECUSADO','EM_ANDAMENTO','CONCLUIDO','NAO_COMPARECEU','REAGENDADO',
    ]);

    component.filtroStatus='PENDENTE';
    for(const termo of ['cliente teste','abc1d23','revisão','ruído no freio','teste_mvp_sol_001']){
      component.busca=termo;
      expect(component.solicitacoesVisiveis.map(item=>item.id)).withContext(termo).toEqual([1]);
    }
    component.busca='';component.filtroStatus='NAO_COMPARECEU';
    expect(component.solicitacoesVisiveis.map(item=>item.id)).toEqual([2]);
    expect(component.nomeStatus('NAO_COMPARECEU')).toBe('Não compareceu');
  });

  it('gera o calendário mensal e preserva o dia local ao apresentar datas',()=>{
    criarComponente();
    component.mesAtual=new Date(2026,9,1);
    expect(component.diasCalendario.length).toBe(35);
    component.mudarMes(1);
    expect(component.rotuloMes).toContain('novembro');
    expect(component.diasCalendario.length).toBeGreaterThanOrEqual(35);
    expect(component.itensDoDia(new Date(2026,10,13)).map(item=>item.id)).toEqual([1]);
    expect(component.itensDoDia(new Date(2026,10,14)).map(item=>item.id)).toEqual([2]);
    expect(component.dataLocal('2026-11-13')?.getDate()).toBe(13);
    expect(component.dataLocal('data-inválida')).toBeNull();
  });

  it('mantém leitura para quem só visualiza e oculta ações de alteração',()=>{
    criarComponente();
    component.modo='lista';fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('13/11/2026');
    component.abrir(component.solicitacoes[0]);fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Ruído no freio');
    expect(fixture.nativeElement.textContent).toContain('Trazer pela manhã');
    expect(fixture.nativeElement.querySelector('.request-details footer')).toBeNull();
    expect(component.statusNormalizado('AGENDADO')).toBe('PENDENTE');
    expect(component.statusNormalizado('RECUSADO')).toBe('RECUSADO');
  });

  it('permite ações ao perfil ADMIN mesmo sem permissão individual de edição',()=>{
    adminAllowed=true;
    criarComponente();
    component.abrir(component.solicitacoes[0]);fixture.detectChanges();
    expect(component.podeTratarSolicitacoes).toBeTrue();
    expect(fixture.nativeElement.querySelector('.request-details footer')).not.toBeNull();
  });

  it('confirma uma solicitação somente após confirmação e atualiza o estado',()=>{
    editAllowed=true;
    criarComponente();
    spyOn(confirmationService,'confirm').and.callThrough();
    component.abrir(component.solicitacoes[0]);
    component.tratar('CONFIRMADO');
    confirmationService.sendResult(true);
    expect(confirmationService.confirm).toHaveBeenCalled();
    expect(solicitacoesService.atualizarStatusSolicitacao).toHaveBeenCalledWith(1,'CONFIRMADO');
    expect(component.solicitacoes[0].status).toBe('CONFIRMADO');
    expect(component.salvandoStatus).toBeFalse();
  });

  it('exibe pedidos do Portal e só mostra decisões a quem tem permissão de edição',()=>{
    solicitacoesService={
      listarSolicitacoes:jasmine.createSpy('listarSolicitacoes').and.returnValue(of(solicitacoes)),
      atualizarStatusSolicitacao:jasmine.createSpy('atualizarStatusSolicitacao').and.returnValue(of(solicitacoes[0] as unknown as AgendamentoResponse)),
      listarSolicitacoesPortal:jasmine.createSpy('listarSolicitacoesPortal').and.returnValue(of([pedidoPortal])),
      confirmarSolicitacaoPortal:jasmine.createSpy('confirmarSolicitacaoPortal').and.returnValue(of(pedidoPortal)),
      recusarSolicitacaoPortal:jasmine.createSpy('recusarSolicitacaoPortal').and.returnValue(of({...pedidoPortal,status:'RECUSADO'})),
      proporContrapropostaPortal:jasmine.createSpy('proporContrapropostaPortal').and.returnValue(of({...pedidoPortal,status:'CONTRAPROPOSTO'})),
      listarReagendamentosPortal:jasmine.createSpy('listarReagendamentosPortal').and.returnValue(of([])),
      confirmarReagendamentoPortal:jasmine.createSpy('confirmarReagendamentoPortal').and.returnValue(of({...reagendamentoPortal,estado:'AGENDADO'})),
      proporReagendamentoPortal:jasmine.createSpy('proporReagendamentoPortal').and.returnValue(of({...reagendamentoPortal,estado:'CONTRAPROPOSTO'})),
      recusarReagendamentoPortal:jasmine.createSpy('recusarReagendamentoPortal').and.returnValue(of({...reagendamentoPortal,estado:'RECUSADO'})),
      listarCancelamentosPortal:jasmine.createSpy('listarCancelamentosPortal').and.returnValue(of([])),
      confirmarCancelamentoPortal:jasmine.createSpy('confirmarCancelamentoPortal').and.returnValue(of({...cancelamentoPortal,status:'CANCELADO',resolvidoEm:'2026-11-12T11:00:00-03:00',versao:1})),
      recusarCancelamentoPortal:jasmine.createSpy('recusarCancelamentoPortal').and.returnValue(of({...cancelamentoPortal,status:'RECUSADO',resolvidoEm:'2026-11-12T11:00:00-03:00',versao:1})),
    };
    TestBed.configureTestingModule({imports:[SolicitacoesAgendamento],providers:[provideNoopAnimations(),
      {provide:AgendamentoService,useValue:solicitacoesService},{provide:ConfirmationService,useValue:new ConfirmationService()},
      {provide:NgxPermissionsService,useValue:{getPermission:(name:string)=>name==='ADMIN'?adminAllowed:name==='GERAL_AGENDAMENTO_EDITAR'&&editAllowed}},MessageService]});
    fixture=TestBed.createComponent(SolicitacoesAgendamento);component=fixture.componentInstance;fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Pedidos do Portal do Cliente');
    expect(fixture.nativeElement.textContent).toContain('Cliente Portal');
    expect(fixture.nativeElement.querySelector('.portal-request-actions')).toBeNull();
  });

  it('confirma pedido do Portal reservando o horário solicitado dentro do turno',()=>{
    editAllowed=true;
    solicitacoesService={
      listarSolicitacoes:jasmine.createSpy('listarSolicitacoes').and.returnValue(of(solicitacoes)),
      atualizarStatusSolicitacao:jasmine.createSpy('atualizarStatusSolicitacao').and.returnValue(of(solicitacoes[0] as unknown as AgendamentoResponse)),
      listarSolicitacoesPortal:jasmine.createSpy('listarSolicitacoesPortal').and.returnValue(of([pedidoPortal])),
      confirmarSolicitacaoPortal:jasmine.createSpy('confirmarSolicitacaoPortal').and.returnValue(of({...pedidoPortal,status:'AGENDADO',agendamentoId:77,dataAgendamento:'2026-11-20',horaInicio:'09:00:00',horaFim:'10:00:00'})),
      recusarSolicitacaoPortal:jasmine.createSpy('recusarSolicitacaoPortal').and.returnValue(of({...pedidoPortal,status:'RECUSADO'})),
      proporContrapropostaPortal:jasmine.createSpy('proporContrapropostaPortal').and.returnValue(of({...pedidoPortal,status:'CONTRAPROPOSTO'})),
      listarReagendamentosPortal:jasmine.createSpy('listarReagendamentosPortal').and.returnValue(of([])),
      confirmarReagendamentoPortal:jasmine.createSpy('confirmarReagendamentoPortal').and.returnValue(of({...reagendamentoPortal,estado:'AGENDADO',agendamentoNovoId:77})),
      proporReagendamentoPortal:jasmine.createSpy('proporReagendamentoPortal').and.returnValue(of({...reagendamentoPortal,estado:'CONTRAPROPOSTO'})),
      recusarReagendamentoPortal:jasmine.createSpy('recusarReagendamentoPortal').and.returnValue(of({...reagendamentoPortal,estado:'RECUSADO'})),
      listarCancelamentosPortal:jasmine.createSpy('listarCancelamentosPortal').and.returnValue(of([])),
      confirmarCancelamentoPortal:jasmine.createSpy('confirmarCancelamentoPortal').and.returnValue(of({...cancelamentoPortal,status:'CANCELADO',resolvidoEm:'2026-11-12T11:00:00-03:00',versao:1})),
      recusarCancelamentoPortal:jasmine.createSpy('recusarCancelamentoPortal').and.returnValue(of({...cancelamentoPortal,status:'RECUSADO',resolvidoEm:'2026-11-12T11:00:00-03:00',versao:1})),
    };
    TestBed.configureTestingModule({imports:[SolicitacoesAgendamento],providers:[provideNoopAnimations(),
      {provide:AgendamentoService,useValue:solicitacoesService},{provide:ConfirmationService,useValue:new ConfirmationService()},
      {provide:NgxPermissionsService,useValue:{getPermission:(name:string)=>name==='ADMIN'?adminAllowed:name==='GERAL_AGENDAMENTO_EDITAR'&&editAllowed}},MessageService]});
    fixture=TestBed.createComponent(SolicitacoesAgendamento);component=fixture.componentInstance;fixture.detectChanges();
    component.abrirConfirmacaoPortal(pedidoPortal);
    component.confirmarPortal();
    expect(solicitacoesService.confirmarSolicitacaoPortal).toHaveBeenCalledWith(40,
      {dataAgendamento:'2026-11-20',horaInicio:'09:00',horaFim:'10:00'});
    expect(component.solicitacoesPortal[0].status).toBe('AGENDADO');
    expect(component.solicitacoesPortal[0].agendamentoId).toBe(77);
  });

  it('recusa pedido do Portal somente após confirmação do operador',()=>{
    editAllowed=true;
    criarComponente();
    spyOn(confirmationService,'confirm').and.callThrough();
    component.solicitacoesPortal=[pedidoPortal];
    component.recusarPortal(pedidoPortal);
    confirmationService.sendResult(true);
    expect(confirmationService.confirm).toHaveBeenCalled();
    expect(solicitacoesService.recusarSolicitacaoPortal).toHaveBeenCalledWith(40);
  });

  it('envia contraproposta sem transformar a oferta em reserva',()=>{
    editAllowed=true;
    criarComponente();
    component.solicitacoesPortal=[pedidoPortal];
    const data='2026-11-21';
    component.abrirContrapropostaPortal(pedidoPortal);
    component.dataContrapropostaPortal=data;
    component.horaInicioContrapropostaPortal='14:00';
    component.horaFimContrapropostaPortal='15:00';
    component.expiraEmContrapropostaPortal='2026-11-20T12:00';
    component.proporContrapropostaPortal();
    expect(solicitacoesService.proporContrapropostaPortal).toHaveBeenCalledWith(40,
      {dataAgendamento:data,horaInicio:'14:00',horaFim:'15:00',expiraEm:'2026-11-20T12:00'});
    expect(component.solicitacoesPortal[0].status).toBe('CONTRAPROPOSTO');
    expect(component.solicitacoesPortal[0].agendamentoId).toBeNull();
  });

  it('mostra o compromisso atual e confirma somente o horário pedido pelo cliente',()=>{
    editAllowed=true;
    criarComponente(of(solicitacoes),of([reagendamentoPortal]));
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Pedidos de reagendamento');
    expect(fixture.nativeElement.textContent).toContain('O horário atual do cliente permanece ativo');
    expect(fixture.nativeElement.textContent).toContain('Compromisso pessoal');
    component.abrirConfirmacaoReagendamentoPortal(reagendamentoPortal);
    expect(component.horaFimReagendamentoPortal).toBe('');
    component.horaFimReagendamentoPortal='12:00';
    component.confirmarReagendamentoPortal();
    expect(solicitacoesService.confirmarReagendamentoPortal).toHaveBeenCalledWith(41,{horaFim:'12:00'});
    expect(component.reagendamentosPortal).toEqual([]);
  });

  it('envia contraproposta de reagendamento com prazo explícito e sem reserva antecipada',()=>{
    editAllowed=true;
    criarComponente(of(solicitacoes),of([reagendamentoPortal]));
    component.abrirContrapropostaReagendamentoPortal(reagendamentoPortal);
    expect(component.dataContrapropostaReagendamentoPortal).toBe('');
    expect(component.horaInicioContrapropostaReagendamentoPortal).toBe('');
    expect(component.horaFimContrapropostaReagendamentoPortal).toBe('');
    expect(component.expiraEmContrapropostaReagendamentoPortal).toBe('');
    component.dataContrapropostaReagendamentoPortal='2026-11-23';
    component.horaInicioContrapropostaReagendamentoPortal='14:00';
    component.horaFimContrapropostaReagendamentoPortal='15:00';
    component.expiraEmContrapropostaReagendamentoPortal='2026-11-22T18:00';
    component.proporContrapropostaReagendamentoPortal();
    expect(solicitacoesService.proporReagendamentoPortal).toHaveBeenCalledWith(41,
      {dataAgendamento:'2026-11-23',horaInicio:'14:00',horaFim:'15:00',expiraEm:'2026-11-22T18:00'});
    expect(component.reagendamentosPortal[0].estado).toBe('CONTRAPROPOSTO');
    expect(component.reagendamentosPortal[0].agendamentoNovoId).toBeNull();
  });

  it('confirma pedido de cancelamento e remove o compromisso da fila pendente',()=>{
    editAllowed=true;
    criarComponente();
    spyOn(confirmationService,'confirm').and.callThrough();
    component.cancelamentosPortal=[cancelamentoPortal];
    component.confirmarCancelamentoPortal(cancelamentoPortal);
    confirmationService.sendResult(true);
    expect(confirmationService.confirm).toHaveBeenCalled();
    expect(solicitacoesService.confirmarCancelamentoPortal).toHaveBeenCalledWith(42);
    expect(component.cancelamentosPortal).toEqual([]);
  });

  it('recusa pedido de cancelamento mantendo o agendamento confirmado',()=>{
    editAllowed=true;
    criarComponente();
    spyOn(confirmationService,'confirm').and.callThrough();
    component.cancelamentosPortal=[cancelamentoPortal];
    component.recusarCancelamentoPortal(cancelamentoPortal);
    confirmationService.sendResult(true);
    expect(confirmationService.confirm).toHaveBeenCalled();
    expect(solicitacoesService.recusarCancelamentoPortal).toHaveBeenCalledWith(42);
    expect(component.cancelamentosPortal).toEqual([]);
  });

  it('não envia alteração se o operador voltar da confirmação',()=>{
    editAllowed=true;
    criarComponente();
    component.abrir(component.solicitacoes[0]);
    component.tratar('RECUSADO');
    confirmationService.sendResult(false);
    expect(solicitacoesService.atualizarStatusSolicitacao).not.toHaveBeenCalled();
    expect(component.solicitacoes[0].status).toBe('AGENDADO');
  });

  it('exibe falha de carga e recupera a lista ao tentar novamente',()=>{
    let chamadas=0;
    const lista=()=>++chamadas===1?throwError(()=>new Error('indisponível')):of(solicitacoes);
    criarComponente((lista() as any));
    // O observable de erro foi disparado no construtor; a nova consulta é configurada antes do retry.
    solicitacoesService.listarSolicitacoes.and.returnValue(of(solicitacoes));
    expect(component.erro).toBeTrue();
    fixture.nativeElement.querySelector('.error-state button').click();
    fixture.detectChanges();
    expect(component.erro).toBeFalse();
    expect(component.solicitacoes.length).toBe(2);
  });
});
