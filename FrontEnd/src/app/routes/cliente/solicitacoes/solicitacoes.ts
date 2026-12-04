import { CommonModule } from '@angular/common';
import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DialogModule } from 'primeng/dialog';
import { MessageService } from 'primeng/api';
import { AgendamentoResponse, AgendamentoService, SolicitacaoAgendamentoResponse } from '../../agendamento/agendamento.service';
import { ConfirmationService } from '@shared/services/confirmation.service';
import { NgxPermissionsService } from 'ngx-permissions';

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
  selecionada:SolicitacaoView|null=null;
  mostrarDetalhe=false;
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
    this.agendamentos.listarSolicitacoes().subscribe({
      next:resultado=>{
        this.solicitacoes=resultado.map(item=>{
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
  private mesmoDia(data:string,dia:Date):boolean{
    const partes=data?.slice(0,10).split('-').map(Number);
    return !!partes&&partes.length===3&&partes[0]===dia.getFullYear()&&partes[1]-1===dia.getMonth()&&partes[2]===dia.getDate();
  }
}
