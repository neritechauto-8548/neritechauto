import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit, TemplateRef, ViewChild, ViewContainerRef, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { CdkTrapFocus } from '@angular/cdk/a11y';
import { Overlay, OverlayModule, OverlayRef } from '@angular/cdk/overlay';
import { TemplatePortal } from '@angular/cdk/portal';
import { NgxPermissionsService } from 'ngx-permissions';
import { Subscription } from 'rxjs';
import { ConfirmationDialogComponent } from '@shared/components';
import { ConfirmationService } from '@shared/services/confirmation.service';
import { CondicaoPagamento, CondicaoPagamentoRequest, CondicaoPagamentoService } from './condicao-pagamento.service';

@Component({ selector: 'app-condicoes-pagamento', standalone: true, imports: [CommonModule, FormsModule, RouterModule, OverlayModule, CdkTrapFocus, ConfirmationDialogComponent], templateUrl: './condicoes-pagamento.html', styleUrls: ['./condicoes-pagamento.scss'] })
export class CondicoesPagamento implements OnInit, OnDestroy {
  private readonly service = inject(CondicaoPagamentoService);
  private readonly overlay = inject(Overlay);
  private readonly view = inject(ViewContainerRef);
  private readonly permissions = inject(NgxPermissionsService);
  private readonly confirmations = inject(ConfirmationService);
  @ViewChild('panelTemplate') private panelTemplate?: TemplateRef<unknown>;
  private panelRef?: OverlayRef;
  private subscription?: Subscription;
  readonly nomesColunas = ['Nome', 'Desconto/Acresc. (%)', 'Parcelas'];
  readonly colunas = { nome: true, percentual: true, parcelas: true };
  contas: CondicaoPagamento[] = [];
  filtradas: CondicaoPagamento[] = [];
  carregando = false;
  salvando = false;
  erro = '';
  busca = '';
  painel = false;
  painelModo: 'CADASTRO' | 'FILTRO' = 'CADASTRO';
  filtroSituacao: '' | 'ATIVO' | 'INATIVO' = '';
  modo: 'CRIAR' | 'EDITAR' = 'CRIAR';
  editandoId?: number;
  form: CondicaoPagamentoRequest = this.formVazio();

  get permissaoCriar(): boolean { return this.temPermissao('ADMIN') || this.temPermissao('perm_pagamento_adicionar_condicoes_pagamento') || this.temPermissao('perm_pagamento_cadastro_condicoes_pagamento'); }
  get permissaoEditar(): boolean { return this.temPermissao('ADMIN') || this.temPermissao('perm_pagamento_editar_condicoes_pagamento'); }
  get permissaoExcluir(): boolean { return this.temPermissao('ADMIN') || this.temPermissao('perm_pagamento_excluir_condicoes_pagamento'); }
  private temPermissao(nome: string): boolean { return !!this.permissions.getPermission(nome) || !!this.permissions.getPermission('ADMIN'); }
  private formVazio(): CondicaoPagamentoRequest { return { nome: '', descricao: '', tipo: 'PERSONALIZADO', numeroParcelas: 1, intervaloDias: 30, valorEntradaPercentual: 0, descontoAVistaPercentual: 0, jurosParcelamentoPercentual: 0, vencimentoPrimeiraParcelaDias: 30, formasPagamentoAceitas: '', padrao: false, ativo: true, observacoes: '', parcelas: [{ intervaloDias: 30, percentual: 100 }] }; }

  ngOnInit(): void { this.carregar(); }
  ngOnDestroy(): void { this.subscription?.unsubscribe(); this.panelRef?.dispose(); }
  carregar(): void { this.carregando = true; this.subscription?.unsubscribe(); this.subscription = this.service.listar().subscribe({ next: page => { this.contas = page?.content || []; this.aplicarBusca(); this.carregando = false; }, error: e => { this.contas = []; this.aplicarBusca(); this.erro = e?.error?.message || 'Não foi possível carregar as condições de pagamento.'; this.carregando = false; } }); }
  aplicarBusca(): void { const term = this.busca.trim().toLocaleLowerCase('pt-BR'); this.filtradas = this.contas.filter(c => (!term || c.nome.toLocaleLowerCase('pt-BR').includes(term)) && (!this.filtroSituacao || (this.filtroSituacao === 'ATIVO' ? c.ativo : !c.ativo))); }
  abrirNova(): void { if (!this.permissaoCriar) return; this.modo = 'CRIAR'; this.painelModo = 'CADASTRO'; this.editandoId = undefined; this.form = this.formVazio(); this.erro = ''; this.abrirPainel(); }
  editar(item: CondicaoPagamento): void { if (!this.permissaoEditar) return; this.modo = 'EDITAR'; this.painelModo = 'CADASTRO'; this.editandoId = item.id; this.form = { nome: item.nome, descricao: item.descricao || '', tipo: item.tipo || 'PERSONALIZADO', numeroParcelas: item.numeroParcelas || item.parcelas?.length || 1, intervaloDias: item.intervaloDias ?? 30, valorEntradaPercentual: item.valorEntradaPercentual || 0, descontoAVistaPercentual: item.descontoAVistaPercentual || 0, jurosParcelamentoPercentual: item.jurosParcelamentoPercentual || 0, vencimentoPrimeiraParcelaDias: item.vencimentoPrimeiraParcelaDias ?? 30, formasPagamentoAceitas: item.formasPagamentoAceitas || '', padrao: item.padrao || false, ativo: item.ativo !== false, observacoes: item.observacoes || '', parcelas: item.parcelas?.length ? item.parcelas.map(p => ({ intervaloDias: p.intervaloDias, percentual: p.percentual })) : [{ intervaloDias: item.intervaloDias ?? 30, percentual: 100 }] }; this.erro = ''; this.abrirPainel(); }
  abrirFiltros(): void { this.painelModo = 'FILTRO'; this.erro = ''; this.abrirPainel(); }
  filtrar(): void { this.aplicarBusca(); this.fecharPainel(); }
  limparFiltros(): void { this.filtroSituacao = ''; this.aplicarBusca(); this.fecharPainel(); }
  alterarQuantidade(): void { const count = Math.max(1, Math.min(120, Number(this.form.numeroParcelas) || 1)); this.form.numeroParcelas = count; const old = this.form.parcelas || []; const next = Array.from({ length: count }, (_, i) => ({ intervaloDias: (i + 1) * (Number(this.form.intervaloDias) || 0), percentual: 0 })); const share = Number((100 / count).toFixed(4)); next.forEach((p, i) => p.percentual = i === count - 1 ? Number((100 - share * (count - 1)).toFixed(4)) : share); if (old.length === count && old.every(p => Number.isFinite(p.intervaloDias) && p.percentual > 0)) this.form.parcelas = old; else this.form.parcelas = next; }
  alterarIntervalo(): void { this.form.parcelas = (this.form.parcelas || []).map((p, i) => ({ ...p, intervaloDias: (i + 1) * (Number(this.form.intervaloDias) || 0) })); }
  salvar(): void { const name = this.form.nome.trim(); if (!name) { this.erro = 'Informe o nome da condição de pagamento.'; return; } if (!this.form.parcelas.length || this.form.parcelas.some(p => p.percentual <= 0) || Math.abs(this.form.parcelas.reduce((sum, p) => sum + Number(p.percentual), 0) - 100) > 0.0001) { this.erro = 'A distribuição percentual das parcelas deve somar 100%.'; return; } this.salvando = true; this.erro = ''; const body: CondicaoPagamentoRequest = { ...this.form, nome: name, numeroParcelas: this.form.parcelas.length, intervaloDias: this.form.parcelas[0].intervaloDias }; const request = this.modo === 'EDITAR' && this.editandoId ? this.service.atualizar(this.editandoId, body) : this.service.criar(body); request.subscribe({ next: () => { this.salvando = false; this.fecharPainel(); this.carregar(); }, error: e => { this.salvando = false; this.erro = e?.error?.message || 'Não foi possível salvar a condição de pagamento.'; } }); }
  excluir(item: CondicaoPagamento): void { if (!this.permissaoExcluir) return; this.confirmations.confirm({ title: 'Excluir condição de pagamento', message: `Deseja excluir ${item.nome}?`, confirmText: 'Excluir', cancelText: 'Cancelar', type: 'danger', icon: 'warning' }).subscribe(ok => { if (ok) this.service.excluir(item.id).subscribe({ next: () => this.carregar(), error: e => this.erro = e?.error?.message || 'Não foi possível excluir.' }); }); }
  abrirColunas = false;
  alternarColuna(key: 'nome' | 'percentual' | 'parcelas'): void { this.colunas[key] = !this.colunas[key]; }
  fecharPainel(): void { this.panelRef?.dispose(); this.panelRef = undefined; this.painel = false; }
  private abrirPainel(): void { this.fecharPainel(); this.painel = true; if (!this.panelTemplate) return; this.panelRef = this.overlay.create({ hasBackdrop: true, panelClass: 'nt-condicao-pagamento-pane', width: 'min(900px, 92vw)', height: '100dvh', scrollStrategy: this.overlay.scrollStrategies.block(), positionStrategy: this.overlay.position().global().right('0').top('0') }); this.panelRef.backdropClick().subscribe(() => this.fecharPainel()); this.panelRef.keydownEvents().subscribe(e => { if (e.key === 'Escape') this.fecharPainel(); }); this.panelRef.attach(new TemplatePortal(this.panelTemplate, this.view)); }
}
