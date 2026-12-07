import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';
import { OrcamentoService } from './orcamento.service';
import { PropostaOrcamento } from './models/orcamento.models';
import { ConfirmationService } from '@shared/services/confirmation.service';

type ColunaOrcamento = 'numero' | 'veiculo' | 'status' | 'empresa' | 'criacao' | 'acoes';

@Component({ selector: 'app-orcamento', standalone: true, imports: [CommonModule, FormsModule, MatIconModule, ToastModule], templateUrl: './orcamento.html' })
export class OrcamentoComponent implements OnInit {
  private readonly api = inject(OrcamentoService);
  private readonly router = inject(Router);
  private readonly confirm = inject(ConfirmationService);
  private readonly messages = inject(MessageService);
  propostas: PropostaOrcamento[] = [];
  loading = false;
  termo = '';
  statusFiltro = '';
  filtroAberto = false;
  colunasAbertas = false;
  telaCheia = false;
  colunas = { numero: true, veiculo: true, status: true, empresa: true, criacao: true, acoes: true };
  readonly opcoesColunas: Array<{ key: ColunaOrcamento; title: string }> = [
    { key: 'numero', title: 'Nº Orçamento' }, { key: 'veiculo', title: 'Veículo / Cliente' },
    { key: 'status', title: 'Status' }, { key: 'empresa', title: 'Empresa' },
    { key: 'criacao', title: 'Criação' }, { key: 'acoes', title: 'Ações' }
  ];
  first = 0;
  readonly rows = 10;
  total = 0;
  get rangeEnd(): number { return Math.min(this.first + this.rows, this.total); }
  get colunasVisiveis(): number { return Object.values(this.colunas).filter(Boolean).length; }
  ngOnInit(): void { this.carregar(); }
  carregar(): void {
    this.loading = true;
    this.api.listarPropostas(this.first / this.rows, this.rows, this.termo, this.statusFiltro).subscribe({
      next: page => { this.propostas = page.content || []; this.total = page.totalElements || 0; this.loading = false; },
      error: e => { this.loading = false; this.messages.add({severity:'error', summary:'Erro', detail:e?.error?.message || 'Não foi possível carregar os orçamentos.'}); }
    });
  }
  novo(): void { this.router.navigate(['/orcamento/cadastro-orcamento']); }
  editar(p: PropostaOrcamento): void { if (p.status !== 'CANCELADO') this.router.navigate(['/orcamento/cadastro-orcamento', p.id]); }
  excluir(p: PropostaOrcamento, event: Event): void {
    event.stopPropagation();
    this.confirm.confirm({title:'Excluir orçamento', message:`Deseja excluir o rascunho ${p.numeroProposta}? Esta ação não pode ser desfeita.`, confirmText:'Excluir', cancelText:'Cancelar', type:'danger', icon:'delete'}).subscribe(ok => {
      if (!ok) return;
      this.api.excluirProposta(p.id).subscribe({next:()=>{this.messages.add({severity:'success',summary:'Orçamento excluído',detail:'O rascunho foi removido.'});this.carregar();},error:e=>this.messages.add({severity:'error',summary:'Erro',detail:e?.error?.message || 'Não foi possível excluir o orçamento.'})});
    });
  }
  anterior(): void { if (this.first >= this.rows) { this.first -= this.rows; this.carregar(); } }
  proximo(): void { if (this.first + this.rows < this.total) { this.first += this.rows; this.carregar(); } }
  alternarTelaCheia(): void {
    if (document.fullscreenElement) { void document.exitFullscreen(); this.telaCheia = false; return; }
    void document.documentElement.requestFullscreen?.().then(() => this.telaCheia = true);
  }
  status(p: PropostaOrcamento): string { return p.ordemServicoId ? 'Finalizado' : p.status === 'ENVIADO' ? 'Aguardando cliente' : p.status === 'EM_REVISAO' ? 'Em revisão' : p.status === 'EXPIRADO' ? 'Link expirado' : p.status === 'RASCUNHO' ? 'Rascunho' : p.status; }
  iniciaisEmpresa(nome: string): string { return (nome || 'Empresa').split(/\s+/).slice(0, 2).map(p => p[0]).join('').toUpperCase(); }
  moeda(v: number): string { return Number(v || 0).toLocaleString('pt-BR',{style:'currency',currency:'BRL'}); }
  data(v?: string): string { return v ? new Date(v).toLocaleDateString('pt-BR') : '—'; }
}
