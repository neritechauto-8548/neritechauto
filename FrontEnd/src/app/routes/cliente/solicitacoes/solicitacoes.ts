import { CommonModule } from '@angular/common';
import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DialogModule } from 'primeng/dialog';
import { MessageService } from 'primeng/api';
import { AgendamentoResponse, AgendamentoService, PortalAgendamentoContrapropostaRequest, PortalAgendamentoOficinaResponse, PortalReagendamentoOficinaResponse, PortalCancelamentoOficinaResponse, PortalReagendamentoConfirmarRequest, PortalReagendamentoContrapropostaRequest, SolicitacaoAgendamentoResponse } from '../../agendamento/agendamento.service';
import { ConfirmationService } from '@shared/services/confirmation.service';
import { NgxPermissionsService } from 'ngx-permissions';
import { forkJoin } from 'rxjs';

type FiltroStatus = 'TODOS'|'PENDENTE'|'RECUSADO'|'CONFIRMADO'|'CANCELADO'|'EM_ANDAMENTO'|'CONCLUIDO'|'NAO_COMPARECEU'|'REAGENDADO';
type StatusSolicitacao = 'CONFIRMADO'|'RECUSADO'|'CANCELADO';
interface SolicitacaoView extends SolicitacaoAgendamentoResponse {
  nomeVeiculo:string;
}

@Component({
  selector:'app-solicitacoes-agendamento',
  standalone:true,
  imports:[CommonModule,FormsModule,DialogModule],
  templateUrl:'./solicitacoes.html',
  styleUrl:'./solicitacoes.scss',
})
export class SolicitacoesAgendamento {
  private readonly agendamentos=inject(AgendamentoService);
  private readonly confirmations=inject(ConfirmationService);
  private readonly messages=inject(MessageService);
  private readonly permissions=inject(NgxPermissionsService);

  modo:'calendario'|'lista'='calendario';
  filtroStatus:FiltroStatus='TODOS';
  busca='';
  mesAtual=new Date(new Date().getFullYear(),new Date().getMonth(),1);
  carregando=true;
  erro=false;
  solicitacoes:SolicitacaoView[]=[];
  solicitacoesPortal:PortalAgendamentoOficinaResponse[]=[];
  reagendamentosPortal:PortalReagendamentoOficinaResponse[]=[];
  cancelamentosPortal:PortalCancelamentoOficinaResponse[]=[];
  selecionada:SolicitacaoView|null=null;
  pedidoPortalSelecionado:PortalAgendamentoOficinaResponse|null=null;
  reagendamentoPortalSelecionado:PortalReagendamentoOficinaResponse|null=null;
  mostrarDetalhe=false;
  mostrarConfirmacaoPortal=false;
  mostrarContrapropostaPortal=false;
  mostrarConfirmacaoReagendamentoPortal=false;
  mostrarContrapropostaReagendamentoPortal=false;
  horaInicioPortal='09:00';
  horaFimPortal='10:00';
  dataContrapropostaPortal='';
  horaInicioContrapropostaPortal='14:00';
  horaFimContrapropostaPortal='15:00';
  expiraEmContrapropostaPortal='';
  horaFimReagendamentoPortal='';
  dataContrapropostaReagendamentoPortal='';
  horaInicioContrapropostaReagendamentoPortal='';
  horaFimContrapropostaReagendamentoPortal='';
  expiraEmContrapropostaReagendamentoPortal='';
  salvandoPortal=false;
  salvandoStatus=false;
  empresaAtual='Empresa autenticada';
  readonly diasSemana=['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'];
  readonly statusOptions:{id:FiltroStatus,label:string,cor:string}[]=[
    {id:'TODOS',label:'Todos',cor:'todos'},
    {id:'PENDENTE',label:'Pendente',cor:'pendente'},
    {id:'CONFIRMADO',label:'Confirmado',cor:'confirmado'},
    {id:'CANCELADO',label:'Cancelado',cor:'cancelado'},
    {id:'RECUSADO',label:'Recusado',cor:'recusado'},
    {id:'EM_ANDAMENTO',label:'Em andamento',cor:'em-andamento'},
    {id:'CONCLUIDO',label:'Concluído',cor:'concluido'},
    {id:'NAO_COMPARECEU',label:'Não compareceu',cor:'nao-compareceu'},
    {id:'REAGENDADO',label:'Reagendado',cor:'reagendado'},
  ];

  constructor(){this.carregar();}

  get rotuloMes():string{return new Intl.DateTimeFormat('pt-BR',{month:'long',year:'numeric'}).format(this.mesAtual);}
  get dataPreferidaMinima():string{
    const hoje=new Date();
    return `${hoje.getFullYear()}-${String(hoje.getMonth()+1).padStart(2,'0')}-${String(hoje.getDate()).padStart(2,'0')}`;
  }
  get expiraEmContrapropostaMinimaPortal():string{
    const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date());
    const value=(type:string)=>parts.find(part=>part.type===type)?.value||'';
    return `${value('year')}-${value('month')}-${value('day')}T${value('hour')}:${value('minute')}`;
  }
  get podeTratarSolicitacoes():boolean{
    return !!(this.permissions.getPermission('ADMIN')||this.permissions.getPermission('GERAL_AGENDAMENTO_EDITAR'));
  }
  get solicitacoesVisiveis():SolicitacaoView[]{
    const termo=this.busca.trim().toLocaleLowerCase('pt-BR');
    return this.solicitacoes.filter(item=>{
      const status=this.statusNormalizado(item.status);
      const statusOk=this.filtroStatus==='TODOS'||status===this.filtroStatus;
      const texto=[item.nomeCliente,item.nomeVeiculo,item.problemaRelatado,item.servicosSolicitados,item.numeroAgendamento]
        .filter(Boolean).join(' ').toLocaleLowerCase('pt-BR');
      return statusOk&&(!termo||texto.includes(termo));
    });
  }
  get diasCalendario():Date[]{
    const inicio=new Date(this.mesAtual.getFullYear(),this.mesAtual.getMonth(),1);
    const offset=inicio.getDay();
    const quantidade=Math.ceil((offset+new Date(this.mesAtual.getFullYear(),this.mesAtual.getMonth()+1,0).getDate())/7)*7;
    const primeiro=new Date(inicio);primeiro.setDate(1-offset);
    return Array.from({length:quantidade},(_,i)=>{const dia=new Date(primeiro);dia.setDate(primeiro.getDate()+i);return dia;});
  }

  carregar():void{
    this.carregando=true;this.erro=false;
    forkJoin({solicitacoes:this.agendamentos.listarSolicitacoes(),portal:this.agendamentos.listarSolicitacoesPortal(),reagendamentos:this.agendamentos.listarReagendamentosPortal(),cancelamentos:this.agendamentos.listarCancelamentosPortal()}).subscribe({
      next:({solicitacoes,portal,reagendamentos,cancelamentos})=>{
        this.solicitacoesPortal=portal;
        this.reagendamentosPortal=reagendamentos;
        this.cancelamentosPortal=cancelamentos;
        this.solicitacoes=solicitacoes.map(item=>{
          const nomeVeiculo=[item.placaVeiculo,item.marcaVeiculo,item.modeloVeiculo].filter(Boolean).join(' · ');
          return {...item,
            nomeCliente:item.nomeCliente?.trim()||`Cliente ${item.clienteId}`,
            nomeVeiculo:nomeVeiculo||'Veículo não informado',
          };
        });
        this.empresaAtual=this.solicitacoes.find(item=>item.empresaNome?.trim())?.empresaNome?.trim()||'Empresa autenticada';
        this.carregando=false;
      },
      error:()=>{
        this.erro=true;this.carregando=false;
        this.messages.add({severity:'error',summary:'Erro ao carregar solicitações',detail:'Não foi possível consultar as solicitações da empresa atual.',life:7000});
      }
    });
  }
  mudarMes(passo:number):void{this.mesAtual=new Date(this.mesAtual.getFullYear(),this.mesAtual.getMonth()+passo,1);}
  voltarAoMesAtual():void{this.mesAtual=new Date(new Date().getFullYear(),new Date().getMonth(),1);}
  itensDoDia(dia:Date):SolicitacaoView[]{return this.solicitacoesVisiveis.filter(item=>this.mesmoDia(item.dataAgendamento,dia));}
  pertenceAoMes(dia:Date):boolean{return dia.getMonth()===this.mesAtual.getMonth();}
  statusNormalizado(status:string):FiltroStatus{
    if(status==='AGENDADO'||status==='PENDENTE')return 'PENDENTE';
    const conhecido=this.statusOptions.find(option=>option.id===status);
    if(conhecido)return conhecido.id;
    return 'TODOS';
  }
  nomeStatus(status:string):string{
    const normalized=this.statusNormalizado(status);
    return this.statusOptions.find(option=>option.id===normalized)?.label??status;
  }
  classeStatus(status:string):string{return `status-${this.statusNormalizado(status).toLowerCase()}`;}
  hora(item:Pick<AgendamentoResponse,'horaInicio'>):string{return String(item.horaInicio||'').slice(0,5);}
  dataLocal(data:string):Date|null{
    const correspondencia=/^(\d{4})-(\d{2})-(\d{2})/.exec(data||'');
    if(!correspondencia)return null;
    const [,ano,mes,dia]=correspondencia;
    return new Date(Number(ano),Number(mes)-1,Number(dia),12);
  }
  abrir(item:SolicitacaoView):void{this.selecionada=item;this.mostrarDetalhe=true;}
  fecharDetalhe():void{if(!this.salvandoStatus){this.mostrarDetalhe=false;this.selecionada=null;}}
  tratar(status:StatusSolicitacao):void{
    const item=this.selecionada;if(!item||this.salvandoStatus||!this.podeTratarSolicitacoes)return;
    const labels:Record<StatusSolicitacao,string>={CONFIRMADO:'Confirmar solicitação',RECUSADO:'Recusar solicitação',CANCELADO:'Cancelar solicitação'};
    const impacto=status==='CONFIRMADO'?'A solicitação será confirmada e ficará visível como compromisso confirmado.':status==='RECUSADO'?'A solicitação será marcada como recusada, preservando o histórico.':'A solicitação será cancelada, preservando o histórico.';
    this.confirmations.confirm({title:labels[status],message:`${impacto} ${item.nomeCliente} · ${item.nomeVeiculo}.`,confirmText:status==='CONFIRMADO'?'Confirmar':status==='RECUSADO'?'Recusar':'Cancelar solicitação',cancelText:'Voltar',type:status==='CONFIRMADO'?'info':'danger',icon:status==='CONFIRMADO'?'check':'delete'})
      .subscribe(confirmado=>{if(!confirmado)return;this.salvandoStatus=true;this.agendamentos.atualizarStatusSolicitacao(item.id,status).subscribe({
        next:atualizado=>{
          this.solicitacoes=this.solicitacoes.map(x=>x.id===item.id?{...x,...atualizado}:x);
          this.selecionada={...item,...atualizado};this.salvandoStatus=false;
          this.messages.add({severity:'success',summary:'Solicitação atualizada',detail:`${labels[status]} concluída.`,life:5000});
        },
        error:falha=>{this.salvandoStatus=false;this.messages.add({severity:'error',summary:'Não foi possível atualizar',detail:falha?.status===409?'A solicitação já foi tratada. Atualize a lista e tente novamente.':'Verifique sua permissão e tente novamente.',life:8000});}
      });});
  }
  statusPortal(status:string):string{
    const labels:Record<string,string>={AGUARDANDO:'Aguardando atendimento',NOTIFICADO:'Disponibilidade informada',CONTRAPROPOSTO:'Aguardando aceite do cliente',AGENDADO:'Agendamento confirmado',RECUSADO:'Recusado pela oficina',CANCELADO:'Cancelado',EXPIRADO:'Expirado'};
    return labels[status]||status;
  }
  periodoPortal(periodo:string):string{return periodo==='MANHA'?'Manhã':'Tarde';}
  dataPortal(data:string):string{return data.split('-').reverse().join('/');}
  dataHoraPortal(data:string):string{
    return new Intl.DateTimeFormat('pt-BR',{dateStyle:'short',timeStyle:'short',timeZone:'America/Sao_Paulo'}).format(new Date(data));
  }
  abrirConfirmacaoPortal(pedido:PortalAgendamentoOficinaResponse):void{
    if(!this.podeTratarSolicitacoes||pedido.status!=='AGUARDANDO')return;
    this.pedidoPortalSelecionado=pedido;
    this.horaInicioPortal=pedido.periodoPreferido==='MANHA'?'09:00':'14:00';
    this.horaFimPortal=pedido.periodoPreferido==='MANHA'?'10:00':'15:00';
    this.mostrarConfirmacaoPortal=true;
  }
  fecharConfirmacaoPortal():void{
    if(this.salvandoPortal)return;
    this.mostrarConfirmacaoPortal=false;this.pedidoPortalSelecionado=null;
  }
  confirmarPortal():void{
    const pedido=this.pedidoPortalSelecionado;
    if(!pedido||this.salvandoPortal||!this.podeTratarSolicitacoes)return;
    this.salvandoPortal=true;
    this.agendamentos.confirmarSolicitacaoPortal(pedido.id,{dataAgendamento:pedido.dataPreferida,
      horaInicio:this.horaInicioPortal,horaFim:this.horaFimPortal}).subscribe({
      next:atualizada=>{
        this.solicitacoesPortal=this.solicitacoesPortal.map(item=>item.id===pedido.id?atualizada:item);
        this.salvandoPortal=false;this.mostrarConfirmacaoPortal=false;this.pedidoPortalSelecionado=null;
        this.messages.add({severity:'success',summary:'Agendamento confirmado',detail:`Horário de ${atualizada.nomeCliente} reservado na agenda da oficina.`,life:6000});
      },
      error:falha=>{
        this.salvandoPortal=false;
        this.messages.add({severity:'error',summary:'Não foi possível confirmar',detail:falha?.status===409?'A solicitação já foi tratada. Atualize a lista e tente novamente.':'Verifique o horário e as permissões da equipe.',life:8000});
      }
    });
  }
  recusarPortal(pedido:PortalAgendamentoOficinaResponse):void{
    if(!this.podeTratarSolicitacoes||pedido.status!=='AGUARDANDO'||this.salvandoPortal)return;
    this.confirmations.confirm({title:'Recusar pedido do Portal',
      message:`O pedido de ${pedido.nomeCliente} para ${pedido.placa} será recusado. O histórico será mantido.`,
      confirmText:'Recusar pedido',cancelText:'Voltar',type:'danger',icon:'delete'}).subscribe(confirmado=>{
      if(!confirmado)return;
      this.salvandoPortal=true;
      this.agendamentos.recusarSolicitacaoPortal(pedido.id).subscribe({
        next:atualizada=>{
          this.solicitacoesPortal=this.solicitacoesPortal.map(item=>item.id===pedido.id?atualizada:item);
          this.salvandoPortal=false;
          this.messages.add({severity:'success',summary:'Pedido recusado',detail:'O cliente verá a resposta no Portal.',life:6000});
        },
        error:falha=>{
          this.salvandoPortal=false;
          this.messages.add({severity:'error',summary:'Não foi possível recusar',detail:falha?.status===409?'A solicitação já foi tratada. Atualize a lista e tente novamente.':'Verifique sua permissão e tente novamente.',life:8000});
        }
      });
    });
  }
  abrirContrapropostaPortal(pedido:PortalAgendamentoOficinaResponse):void{
    if(!this.podeTratarSolicitacoes||!['AGUARDANDO','CONTRAPROPOSTO'].includes(pedido.status)||this.salvandoPortal)return;
    this.pedidoPortalSelecionado=pedido;
    this.dataContrapropostaPortal=pedido.dataContraproposta||pedido.dataPreferida;
    this.horaInicioContrapropostaPortal=pedido.horaInicioContraproposta?.slice(0,5)||'14:00';
    this.horaFimContrapropostaPortal=pedido.horaFimContraproposta?.slice(0,5)||'15:00';
    this.expiraEmContrapropostaPortal=pedido.expiraEm?this.dataHoraLocalPortal(pedido.expiraEm):'';
    this.mostrarContrapropostaPortal=true;
  }
  fecharContrapropostaPortal():void{
    if(this.salvandoPortal)return;
    this.mostrarContrapropostaPortal=false;this.pedidoPortalSelecionado=null;
  }
  proporContrapropostaPortal():void{
    const pedido=this.pedidoPortalSelecionado;
    if(!pedido||this.salvandoPortal||!this.podeTratarSolicitacoes)return;
    const request:PortalAgendamentoContrapropostaRequest={dataAgendamento:this.dataContrapropostaPortal,
      horaInicio:this.horaInicioContrapropostaPortal,horaFim:this.horaFimContrapropostaPortal,
      expiraEm:this.expiraEmContrapropostaPortal};
    this.salvandoPortal=true;
    this.agendamentos.proporContrapropostaPortal(pedido.id,request).subscribe({
      next:atualizada=>{
        this.solicitacoesPortal=this.solicitacoesPortal.map(item=>item.id===pedido.id?atualizada:item);
        this.salvandoPortal=false;this.mostrarContrapropostaPortal=false;this.pedidoPortalSelecionado=null;
        this.messages.add({severity:'success',summary:'Contraproposta enviada',detail:'O cliente precisa aceitar esta opção antes que um horário seja reservado.',life:7000});
      },
      error:falha=>{
        this.salvandoPortal=false;
        this.messages.add({severity:'error',summary:'Não foi possível enviar a contraproposta',detail:falha?.status===409?'A solicitação mudou. Atualize a lista e tente novamente.':'Informe um horário futuro válido e verifique sua permissão.',life:8000});
      }
    });
  }
  estadoReagendamentoPortal(estado:string):string{
    const labels:Record<string,string>={SOLICITADO:'Aguardando análise',CONTRAPROPOSTO:'Aguardando aceite do cliente',AGENDADO:'Novo horário confirmado',RECUSADO:'Recusado pela oficina'};
    return labels[estado]||estado;
  }
  confirmarCancelamentoPortal(pedido:PortalCancelamentoOficinaResponse):void{
    if(!this.podeTratarSolicitacoes||pedido.status!=='SOLICITADO'||this.salvandoPortal)return;
    this.confirmations.confirm({title:'Confirmar cancelamento do compromisso',
      message:`O compromisso de ${pedido.nomeCliente} · ${pedido.placa} será cancelado na agenda.`,
      confirmText:'Cancelar compromisso',cancelText:'Voltar',type:'danger',icon:'delete'}).subscribe(confirmado=>{
      if(!confirmado)return;
      this.salvandoPortal=true;
      this.agendamentos.confirmarCancelamentoPortal(pedido.id).subscribe({
        next:atualizado=>{
          this.cancelamentosPortal=this.cancelamentosPortal.filter(item=>item.id!==pedido.id);
          this.salvandoPortal=false;
          this.messages.add({severity:'success',summary:'Compromisso cancelado',detail:`O pedido de ${atualizado.nomeCliente} foi confirmado e o horário liberado.`,life:6000});
        },
        error:falha=>{
          this.salvandoPortal=false;
          this.messages.add({severity:'error',summary:'Não foi possível cancelar',detail:falha?.status===409?'O compromisso foi alterado. Atualize a lista e tente novamente.':'Verifique sua permissão e tente novamente.',life:8000});
        }
      });
    });
  }
  recusarCancelamentoPortal(pedido:PortalCancelamentoOficinaResponse):void{
    if(!this.podeTratarSolicitacoes||pedido.status!=='SOLICITADO'||this.salvandoPortal)return;
    this.confirmations.confirm({title:'Manter o compromisso confirmado',
      message:`O pedido de ${pedido.nomeCliente} · ${pedido.placa} será recusado. O horário continuará reservado.`,
      confirmText:'Manter agendamento',cancelText:'Voltar',type:'info',icon:'check'}).subscribe(confirmado=>{
      if(!confirmado)return;
      this.salvandoPortal=true;
      this.agendamentos.recusarCancelamentoPortal(pedido.id).subscribe({
        next:atualizado=>{
          this.cancelamentosPortal=this.cancelamentosPortal.filter(item=>item.id!==pedido.id);
          this.salvandoPortal=false;
          this.messages.add({severity:'success',summary:'Agendamento mantido',detail:`O pedido de ${atualizado.nomeCliente} foi recusado; o compromisso permanece confirmado.`,life:6000});
        },
        error:falha=>{
          this.salvandoPortal=false;
          this.messages.add({severity:'error',summary:'Não foi possível responder',detail:falha?.status===409?'O compromisso foi alterado. Atualize a lista e tente novamente.':'Verifique sua permissão e tente novamente.',life:8000});
        }
      });
    });
  }
  abrirConfirmacaoReagendamentoPortal(pedido:PortalReagendamentoOficinaResponse):void{
    if(!this.podeTratarSolicitacoes||pedido.estado!=='SOLICITADO'||this.salvandoPortal)return;
    this.reagendamentoPortalSelecionado=pedido;
    this.horaFimReagendamentoPortal='';
    this.mostrarConfirmacaoReagendamentoPortal=true;
  }
  fecharConfirmacaoReagendamentoPortal():void{
    if(this.salvandoPortal)return;
    this.mostrarConfirmacaoReagendamentoPortal=false;this.reagendamentoPortalSelecionado=null;
  }
  confirmarReagendamentoPortal():void{
    const pedido=this.reagendamentoPortalSelecionado;
    if(!pedido||!this.horaFimReagendamentoPortal||this.salvandoPortal||!this.podeTratarSolicitacoes)return;
    const request:PortalReagendamentoConfirmarRequest={horaFim:this.horaFimReagendamentoPortal};
    this.salvandoPortal=true;
    this.agendamentos.confirmarReagendamentoPortal(pedido.id,request).subscribe({
      next:atualizado=>{
        this.reagendamentosPortal=this.reagendamentosPortal.filter(item=>item.id!==pedido.id);
        this.salvandoPortal=false;this.mostrarConfirmacaoReagendamentoPortal=false;this.reagendamentoPortalSelecionado=null;
        this.messages.add({severity:'success',summary:'Reagendamento confirmado',detail:`Novo compromisso de ${atualizado.nomeCliente} criado; o horário anterior foi liberado.`,life:7000});
      },
      error:falha=>{
        this.salvandoPortal=false;
        this.messages.add({severity:'error',summary:'Não foi possível confirmar o reagendamento',detail:falha?.status===409?'O agendamento ou pedido mudou. Atualize a lista e tente novamente.':'Informe um horário final válido e verifique sua permissão.',life:8000});
      }
    });
  }
  recusarReagendamentoPortal(pedido:PortalReagendamentoOficinaResponse):void{
    if(!this.podeTratarSolicitacoes||!['SOLICITADO','CONTRAPROPOSTO'].includes(pedido.estado)||this.salvandoPortal)return;
    this.confirmations.confirm({title:'Recusar reagendamento do Portal',
      message:`O pedido de ${pedido.nomeCliente} para ${pedido.placa} será recusado. O compromisso atual continuará confirmado e o histórico será mantido.`,
      confirmText:'Recusar pedido',cancelText:'Voltar',type:'danger',icon:'delete'}).subscribe(confirmado=>{
      if(!confirmado)return;
      this.salvandoPortal=true;
      this.agendamentos.recusarReagendamentoPortal(pedido.id).subscribe({
        next:()=>{
          this.reagendamentosPortal=this.reagendamentosPortal.filter(item=>item.id!==pedido.id);
          this.salvandoPortal=false;
          this.messages.add({severity:'success',summary:'Reagendamento recusado',detail:'O horário atual foi mantido e o cliente verá a resposta no Portal.',life:7000});
        },
        error:falha=>{
          this.salvandoPortal=false;
          this.messages.add({severity:'error',summary:'Não foi possível recusar o reagendamento',detail:falha?.status===409?'O pedido mudou. Atualize a lista e tente novamente.':'Verifique sua permissão e tente novamente.',life:8000});
        }
      });
    });
  }
  abrirContrapropostaReagendamentoPortal(pedido:PortalReagendamentoOficinaResponse):void{
    if(!this.podeTratarSolicitacoes||!['SOLICITADO','CONTRAPROPOSTO'].includes(pedido.estado)||this.salvandoPortal)return;
    this.reagendamentoPortalSelecionado=pedido;
    this.dataContrapropostaReagendamentoPortal='';
    this.horaInicioContrapropostaReagendamentoPortal='';
    this.horaFimContrapropostaReagendamentoPortal='';
    this.expiraEmContrapropostaReagendamentoPortal='';
    this.mostrarContrapropostaReagendamentoPortal=true;
  }
  fecharContrapropostaReagendamentoPortal():void{
    if(this.salvandoPortal)return;
    this.mostrarContrapropostaReagendamentoPortal=false;this.reagendamentoPortalSelecionado=null;
  }
  proporContrapropostaReagendamentoPortal():void{
    const pedido=this.reagendamentoPortalSelecionado;
    if(!pedido||this.salvandoPortal||!this.podeTratarSolicitacoes)return;
    const request:PortalReagendamentoContrapropostaRequest={dataAgendamento:this.dataContrapropostaReagendamentoPortal,
      horaInicio:this.horaInicioContrapropostaReagendamentoPortal,horaFim:this.horaFimContrapropostaReagendamentoPortal,
      expiraEm:this.expiraEmContrapropostaReagendamentoPortal};
    this.salvandoPortal=true;
    this.agendamentos.proporReagendamentoPortal(pedido.id,request).subscribe({
      next:atualizada=>{
        this.reagendamentosPortal=this.reagendamentosPortal.map(item=>item.id===pedido.id?atualizada:item);
        this.salvandoPortal=false;this.mostrarContrapropostaReagendamentoPortal=false;this.reagendamentoPortalSelecionado=null;
        this.messages.add({severity:'success',summary:'Contraproposta enviada',detail:'Nenhum horário será reservado até o cliente aceitar a opção.',life:7000});
      },
      error:falha=>{
        this.salvandoPortal=false;
        this.messages.add({severity:'error',summary:'Não foi possível enviar a contraproposta',detail:falha?.status===409?'O pedido mudou. Atualize a lista e tente novamente.':'Informe horário e prazo futuros válidos.',life:8000});
      }
    });
  }
  private mesmoDia(data:string,dia:Date):boolean{
    const partes=data?.slice(0,10).split('-').map(Number);
    return !!partes&&partes.length===3&&partes[0]===dia.getFullYear()&&partes[1]-1===dia.getMonth()&&partes[2]===dia.getDate();
  }
  private dataHoraLocalPortal(data:string):string{
    const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date(data));
    const value=(type:string)=>parts.find(part=>part.type===type)?.value||'';
    return `${value('year')}-${value('month')}-${value('day')}T${value('hour')}:${value('minute')}`;
  }
}
