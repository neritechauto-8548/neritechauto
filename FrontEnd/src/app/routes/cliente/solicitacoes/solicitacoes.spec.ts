import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { of } from 'rxjs';
import { MessageService } from 'primeng/api';
import { AgendamentoService } from '../../agendamento/agendamento.service';
import { ClientesService } from '../cliente/cliente.service';
import { VeiculoService } from '../../veiculo/veiculo/veiculo.service';
import { EmpresaService } from '../../configuracoes/empresa/services/empresa.service';
import { ConfirmationService } from '@shared/services/confirmation.service';
import { SolicitacoesAgendamento } from './solicitacoes';

describe('Solicitações de agendamento',()=>{
  let fixture:ComponentFixture<SolicitacoesAgendamento>;
  let component:SolicitacoesAgendamento;
  const solicitacoes=[
    {id:1,empresaId:12,numeroAgendamento:'TESTE_MVP_SOL_001',clienteId:4,veiculoId:2,tipoAgendamentoId:null,tipoAgendamentoNome:null,
      dataAgendamento:'2026-11-13',horaInicio:'09:30:00',horaFim:'10:30:00',duracaoEstimadaMinutos:60,servicosSolicitados:'Revisão',
      problemaRelatado:'Ruído no freio',observacoesCliente:'',observacoesInternas:'',mecanicoPreferidoId:null,mecanicoAlocadoId:null,
      recursosNecessarios:'',status:'AGENDADO',confirmadoCliente:false,dataConfirmacao:null,metodoConfirmacao:null,lembreteEnviado:false,
      dataLembrete:null,chegadaCliente:null,inicioAtendimento:null,fimAtendimento:null,avaliacaoAtendimento:null,comentarioAvaliacao:null,
      ordemServicoGeradaId:null,valorEstimado:null,formaPagamentoPreferidaId:null,canalAgendamento:'SITE',dataCadastro:'2026-11-12T10:00:00'},
  ];
  beforeEach(()=>{
    TestBed.configureTestingModule({imports:[SolicitacoesAgendamento],providers:[
      provideNoopAnimations(),
      {provide:AgendamentoService,useValue:{listarSolicitacoes:()=>of(solicitacoes),atualizarStatusSolicitacao:()=>of({...solicitacoes[0],status:'CONFIRMADO'})}},
      {provide:ClientesService,useValue:{list:()=>of({content:[{id:4,nomeCompleto:'Cliente Teste'}]})}},
      {provide:VeiculoService,useValue:{list:()=>of([{id:2,clienteId:4,placa:'ABC1D23',marcaNome:'Toyota',modeloNome:'Corolla'}])}},
      {provide:EmpresaService,useValue:{listarEmpresas:()=>of({content:[{id:12,nomeFantasia:'NeriTech Auto'}],totalElements:1})}},
      {provide:ConfirmationService,useValue:{confirm:()=>of(true)}},
      MessageService,
    ]});
    fixture=TestBed.createComponent(SolicitacoesAgendamento);component=fixture.componentInstance;fixture.detectChanges();
  });

  it('carrega solicitações vinculando cliente e veículo e alterna para lista',()=>{
    expect(component.solicitacoes[0].nomeCliente).toBe('Cliente Teste');
    expect(component.solicitacoes[0].nomeVeiculo).toContain('ABC1D23');
    component.modo='lista';fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Veículo / Cliente');
    expect(fixture.nativeElement.textContent).toContain('Cliente Teste');
  });

  it('filtra por status, placa e cliente',()=>{
    component.filtroStatus='PENDENTE';component.busca='abc1d23';
    expect(component.solicitacoesVisiveis.length).toBe(1);
    component.filtroStatus='RECUSADO';
    expect(component.solicitacoesVisiveis.length).toBe(0);
    component.filtroStatus='TODOS';component.busca='ruído';
    expect(component.solicitacoesVisiveis.length).toBe(1);
  });

  it('gera calendário completo do mês e avança mês sem perder o dia',()=>{
    component.mesAtual=new Date(2026,9,1);
    expect(component.diasCalendario.length).toBe(35);
    component.mudarMes(1);
    expect(component.rotuloMes).toContain('novembro');
    expect(component.diasCalendario.length).toBeGreaterThanOrEqual(35);
  });

  it('abre detalhes e não interpreta a solicitação pendente como agendamento confirmado',()=>{
    component.abrir(component.solicitacoes[0]);fixture.detectChanges();
    expect(component.mostrarDetalhe).toBeTrue();
    expect(component.statusNormalizado('AGENDADO')).toBe('PENDENTE');
    expect(component.statusNormalizado('RECUSADO')).toBe('RECUSADO');
  });
});
