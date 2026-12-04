import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { throwError, of } from 'rxjs';
import { MessageService } from 'primeng/api';
import { AgendamentoResponse, AgendamentoService, SolicitacaoAgendamentoResponse } from '../../agendamento/agendamento.service';
import { ConfirmationService } from '@shared/services/confirmation.service';
import { NgxPermissionsService } from 'ngx-permissions';
import { SolicitacoesAgendamento } from './solicitacoes';

describe('Solicitações dos clientes',()=>{
  let fixture:ComponentFixture<SolicitacoesAgendamento>;
  let component:SolicitacoesAgendamento;
  let editAllowed=false;
  let adminAllowed=false;
  let solicitacoesService: {listarSolicitacoes:jasmine.Spy,atualizarStatusSolicitacao:jasmine.Spy};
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

  function criarComponente(lista=of(solicitacoes)){
    solicitacoesService={
      listarSolicitacoes:jasmine.createSpy('listarSolicitacoes').and.returnValue(lista),
      atualizarStatusSolicitacao:jasmine.createSpy('atualizarStatusSolicitacao')
        .and.returnValue(of({...solicitacoes[0],status:'CONFIRMADO'} as unknown as AgendamentoResponse)),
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
