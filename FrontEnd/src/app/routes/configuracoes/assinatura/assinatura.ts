import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { MessageService } from 'primeng/api';
import { ConfirmationService } from '@shared/services/confirmation.service';
import { AssinaturaService, AssinaturaStatus, PlanoAssinatura, PagamentoAssinatura } from './assinatura.service';
import { finalize } from 'rxjs';

type AbaAssinatura = 'inicio' | 'pagamentos' | 'planos';

@Component({
  selector: 'app-assinatura', standalone: true, templateUrl: './assinatura.html',
  styleUrl: './assinatura.scss',
  imports: [CommonModule, MatIconModule]
})
export class AssinaturaComponent implements OnInit {
  private service = inject(AssinaturaService);
  private toast = inject(MessageService);
  private confirmacao = inject(ConfirmationService);
  loading = false;
  portalLoading = false;
  readonly abas: readonly { id: AbaAssinatura; nome: string; icone: string }[] = [
    { id: 'inicio', nome: 'Início', icone: 'home' },
    { id: 'pagamentos', nome: 'Pagamentos e faturas', icone: 'credit_card' },
    { id: 'planos', nome: 'Planos', icone: 'inventory_2' },
  ];
  abaAtiva: AbaAssinatura = 'inicio';
  assinatura: AssinaturaStatus = { plano:'', status:'', precoFormatado:'', proximaCobranca:'', trial:false,
    inicioTrial:'', fimTrial:'', diasRestantesTrial:0, portalDisponivel:false, cancelamentoAgendado:false };
  planos: PlanoAssinatura[] = [];
  pagamentos: PagamentoAssinatura[] = [];

  ngOnInit(): void { this.carregar(); }

  navegarAbas(evento: KeyboardEvent): void {
    const atual = this.abas.findIndex(aba => aba.id === this.abaAtiva);
    const total = this.abas.length;
    const destinos: Record<string, number> = {
      ArrowLeft: (atual + total - 1) % total,
      ArrowRight: (atual + 1) % total,
      Home: 0,
      End: total - 1,
    };
    const destino = destinos[evento.key];
    if (destino === undefined) return;
    evento.preventDefault();
    this.abaAtiva = this.abas[destino].id;
    (evento.currentTarget as HTMLElement).querySelectorAll<HTMLButtonElement>('[role="tab"]')[destino]?.focus();
  }

  carregar(): void {
    this.loading = true;
    this.service.getPlans().subscribe({
      next: planos => this.planos = planos,
      error: () => this.toast.add({severity:'error', summary:'Erro', detail:'Não foi possível carregar os planos.'})
    });
    this.service.getStatus().pipe(finalize(() => this.loading = false)).subscribe({
      next: data => this.assinatura = data,
      error: () => this.toast.add({severity:'error', summary:'Erro', detail:'Não foi possível carregar o status da assinatura.'})
    });
    this.service.getPayments().subscribe({ next: data => this.pagamentos = data, error: () => this.pagamentos = [] });
  }

  getStatusLabel(): string {
    const labels:Record<string,string> = {
      TESTE_ATIVO:'Teste grátis', TESTE_EXPIRADO:'Teste encerrado', PAGAMENTO_PENDENTE:'Pagamento pendente',
      ATIVA:'Ativa', INADIMPLENTE:'Pagamento em atraso', SUSPENSA:'Suspensa',
      CANCELAMENTO_AGENDADO:'Cancelamento agendado', CANCELADA:'Cancelada', BLOQUEADA:'Bloqueada',
      SEM_ASSINATURA:'Sem assinatura'
    };
    return labels[this.assinatura.status] || this.assinatura.status || 'Indisponível';
  }

  tomStatus(): 'positivo' | 'aviso' | 'erro' | 'neutro' {
    if (['ATIVA','TESTE_ATIVO'].includes(this.assinatura.status)) return 'positivo';
    if (['INADIMPLENTE','PAGAMENTO_PENDENTE','CANCELAMENTO_AGENDADO'].includes(this.assinatura.status)) return 'aviso';
    if (['SUSPENSA','CANCELADA','TESTE_EXPIRADO','BLOQUEADA'].includes(this.assinatura.status)) return 'erro';
    return 'neutro';
  }

  formatPrice(value:number|null|undefined, currency:string):string {
    return value == null ? 'Preço não configurado' : new Intl.NumberFormat('pt-BR',{style:'currency',currency:currency||'BRL'}).format(value);
  }
  features(plano: PlanoAssinatura):string[] {
    const result:string[]=[];
    if (plano.maxUsuarios) result.push(`Até ${plano.maxUsuarios} usuários`);
    if (plano.maxClientes) result.push(`Até ${plano.maxClientes} clientes`);
    if (plano.maxVeiculos) result.push(`Até ${plano.maxVeiculos} veículos`);
    if (plano.maxOsMes) result.push(`Até ${plano.maxOsMes} ordens de serviço por mês`);
    if (plano.possuiIntegracaoNfe) result.push('Integração fiscal');
    if (plano.possuiAppMobile) result.push('Aplicativo móvel');
    if (plano.possuiApi) result.push('Acesso à API');
    if (plano.possuiBackupAutomatico) result.push('Backup automático');
    if (plano.storageGb) result.push(`${plano.storageGb} GB de armazenamento`);
    result.push(`${plano.limiteUnidades || 1} unidade(s)`);
    return result;
  }
  isPlanoAtual(plano:PlanoAssinatura):boolean { return this.assinatura.planoId === plano.id; }

  get gerenciarPeloPortal(): boolean {
    return ['ATIVA', 'INADIMPLENTE', 'SUSPENSA', 'CANCELAMENTO_AGENDADO'].includes(this.assinatura.status);
  }

  podeSelecionarPlano(plano: PlanoAssinatura): boolean {
    if (this.loading || this.portalLoading || plano.precoMensal == null) return false;
    if (this.assinatura.trial) return this.assinatura.portalDisponivel && this.isPlanoAtual(plano);
    return !this.gerenciarPeloPortal || (this.assinatura.portalDisponivel && !this.isPlanoAtual(plano));
  }

  acaoPlano(plano: PlanoAssinatura): string {
    if (plano.precoMensal == null) return 'Preço não configurado';
    if (this.assinatura.trial) return this.isPlanoAtual(plano) ? 'Configurar pagamento' : 'Disponível após o teste';
    if (this.gerenciarPeloPortal) return this.isPlanoAtual(plano) ? 'Seu plano atual' : 'Trocar pelo portal';
    return 'Continuar para contratação';
  }

  abrirPortal():void {
    this.portalLoading=true;
    this.service.openPortal().pipe(finalize(()=>this.portalLoading=false)).subscribe({
      next: response => { if(response.url) window.location.assign(response.url); },
      error: () => this.toast.add({severity:'error',summary:'Erro',detail:'Não foi possível abrir o portal de cobrança.'})
    });
  }

  selecionarPlano(plano:PlanoAssinatura):void {
    if (!this.podeSelecionarPlano(plano)) return;
    if (this.assinatura.trial || this.gerenciarPeloPortal) {
      this.abrirPortal();
      return;
    }
    this.portalLoading=true;
    this.service.checkout(plano.id,'MENSAL').pipe(finalize(()=>this.portalLoading=false)).subscribe({
      next: response => { if(response.url) window.location.assign(response.url); },
      error: err => this.toast.add({severity:'error',summary:'Checkout indisponível',detail:err?.error?.message||'Confira o preço do plano configurado pela plataforma e tente novamente.'})
    });
  }

  cancelar():void {
    this.confirmacao.confirm({
      title:'Agendar cancelamento da assinatura',
      message:'A renovação será interrompida no fim do período atual. O acesso permanece disponível até essa data.',
      confirmText:'Agendar cancelamento', cancelText:'Manter assinatura', type:'warning', icon:'warning'
    }).subscribe(confirmado=>{
      if(!confirmado)return;
      this.service.cancel().subscribe({next:()=>{this.toast.add({severity:'success',summary:'Cancelamento agendado',detail:'Seu acesso permanece até o fim do período contratado.'});this.carregar();},error:()=>this.toast.add({severity:'error',summary:'Erro',detail:'Não foi possível agendar o cancelamento.'})});
    });
  }
  reativar():void {
    this.service.reactivate().subscribe({next:()=>{this.toast.add({severity:'success',summary:'Assinatura reativada',detail:'A renovação foi reativada.'});this.carregar();},error:()=>this.toast.add({severity:'error',summary:'Erro',detail:'Não foi possível reativar a assinatura.'})});
  }
}
