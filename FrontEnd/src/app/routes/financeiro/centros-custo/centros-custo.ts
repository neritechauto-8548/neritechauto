import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit, TemplateRef, ViewChild, ViewContainerRef, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { CdkTrapFocus } from '@angular/cdk/a11y';
import { Overlay, OverlayModule, OverlayRef } from '@angular/cdk/overlay';
import { TemplatePortal } from '@angular/cdk/portal';
import { NgxPermissionsService } from 'ngx-permissions';
import { Subscription } from 'rxjs';
import { DepartamentoService, DepartamentoContabioRequest, DepartamentoContabioResponse } from '../../configuracoes/departamentos/departamento.service';
import { LocalStorageService } from '@shared/services/storage.service';
import { empresaIdAtual } from '@shared/utils/empresa-context';
import { ConfirmationDialogComponent } from '@shared/components';
import { ConfirmationService } from '@shared/services/confirmation.service';

@Component({ selector: 'app-centros-custo', standalone: true, imports: [CommonModule, FormsModule, RouterModule, OverlayModule, CdkTrapFocus, ConfirmationDialogComponent], templateUrl: './centros-custo.html', styleUrls: ['./centros-custo.scss'] })
export class CentrosCusto implements OnInit, OnDestroy {
  private readonly service = inject(DepartamentoService);
  private readonly storage = inject(LocalStorageService);
  private readonly overlay = inject(Overlay);
  private readonly view = inject(ViewContainerRef);
  private readonly permissions = inject(NgxPermissionsService);
  private readonly confirmations = inject(ConfirmationService);
  @ViewChild('panelTemplate') private panelTemplate?: TemplateRef<unknown>;
  private panelRef?: OverlayRef;
  private subscription?: Subscription;
  itens: DepartamentoContabioResponse[] = [];
  filtrados: DepartamentoContabioResponse[] = [];
  carregando = false;
  salvando = false;
  busca = '';
  descricao = '';
  ativo = true;
  editando?: DepartamentoContabioResponse;
  painel: 'CADASTRO' | 'FILTRO' | null = null;
  situacaoFiltro: '' | 'ATIVO' | 'INATIVO' = '';
  colunas = { descricao: true, modificado: true };
  abrirColunas = false;
  erro = '';

  get permissaoCriar(): boolean { return this.temPermissao('perm_centro_custo_adicionar_centro_custo') || this.temPermissao('perm_centro_custo_cadastro_centro_custo'); }
  get permissaoEditar(): boolean { return this.temPermissao('perm_centro_custo_editar_centro_custo'); }
  get permissaoExcluir(): boolean { return this.temPermissao('perm_centro_custo_excluir_centro_custo'); }
  private temPermissao(nome: string): boolean { return !!this.permissions.getPermission(nome) || !!this.permissions.getPermission('ADMIN'); }

  ngOnInit(): void { this.carregar(); }
  ngOnDestroy(): void { this.subscription?.unsubscribe(); this.panelRef?.dispose(); }
  carregar(): void { this.carregando = true; this.subscription?.unsubscribe(); this.subscription = this.service.list({ page: 0, size: 1000, sort: 'ordem,asc' }).subscribe({ next: page => { this.itens = page?.content || []; this.aplicarFiltros(); this.carregando = false; }, error: e => { this.itens = []; this.aplicarFiltros(); this.erro = e?.error?.message || 'Não foi possível carregar os centros de custo.'; this.carregando = false; } }); }
  aplicarFiltros(): void { const termo = this.busca.trim().toLocaleLowerCase('pt-BR'); this.filtrados = this.itens.filter(x => (!termo || x.descricao.toLocaleLowerCase('pt-BR').includes(termo)) && (!this.situacaoFiltro || (this.situacaoFiltro === 'ATIVO' ? x.ativo : !x.ativo))); }
  abrirNovo(): void { if (!this.permissaoCriar) return; this.editando = undefined; this.descricao = ''; this.ativo = true; this.erro = ''; this.abrirPainel('CADASTRO'); }
  editar(item: DepartamentoContabioResponse): void { if (!this.permissaoEditar) return; this.editando = item; this.descricao = item.descricao; this.ativo = item.ativo; this.erro = ''; this.abrirPainel('CADASTRO'); }
  salvar(): void {
    const nome = this.descricao.trim(); if (nome.length < 2) { this.erro = 'Informe uma descrição com pelo menos dois caracteres.'; return; }
    this.salvando = true; this.erro = '';
    const empresaId = Number(empresaIdAtual(this.storage));
    if (!Number.isFinite(empresaId) || empresaId <= 0) { this.salvando = false; this.erro = 'Não foi possível identificar a empresa ativa.'; return; }
    const body: DepartamentoContabioRequest = { empresaId, descricao: nome, codigo: this.editando?.codigo || this.gerarCodigo(nome), detalhes: this.editando?.detalhes, tipoOperacao: this.editando?.tipoOperacao, supervisorId: this.editando?.supervisorId, ativo: this.ativo, ordem: this.editando?.ordem ?? 0, tempoPadraoMinutos: this.editando?.tempoPadraoMinutos, versao: this.editando?.versao };
    const operation = this.editando ? this.service.update(this.editando.id, body) : this.service.create(body);
    operation.subscribe({ next: () => { this.salvando = false; this.fecharPainel(); this.carregar(); }, error: e => { this.salvando = false; this.erro = e?.error?.message || 'Não foi possível salvar o centro de custo.'; } });
  }
  excluir(item: DepartamentoContabioResponse): void { if (!this.permissaoExcluir) return; this.confirmations.confirm({ title: 'Desativar centro de custo', message: `Deseja desativar ${item.descricao}? Os vínculos financeiros existentes serão preservados.`, confirmText: 'Desativar', cancelText: 'Cancelar', type: 'danger', icon: 'warning' }).subscribe(ok => { if (ok) this.service.delete(item.id).subscribe({ next: () => this.carregar(), error: e => this.erro = e?.error?.message || 'Não foi possível desativar o centro de custo.' }); }); }
  alternarColuna(key: 'descricao' | 'modificado'): void { this.colunas[key] = !this.colunas[key]; }
  dataModificacao(item: DepartamentoContabioResponse): string { return item.dataAtualizacao || item.dataCadastro || ''; }
  fecharPainel(): void { this.panelRef?.dispose(); this.panelRef = undefined; this.painel = null; }
  private gerarCodigo(nome: string): string {
    const base = `CC-${nome.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9]+/g, '-')}`.replace(/-+$/g, '').slice(0, 30);
    let codigo = base || 'CC'; let sequencia = 2;
    const existentes = new Set(this.itens.map(item => item.codigo.toUpperCase()));
    while (existentes.has(codigo.toUpperCase())) { const sufixo = `-${sequencia++}`; codigo = `${base.slice(0, 30 - sufixo.length)}${sufixo}`; }
    return codigo;
  }
  abrirPainel(tipo: 'CADASTRO' | 'FILTRO'): void { this.fecharPainel(); this.painel = tipo; if (!this.panelTemplate) return; this.panelRef = this.overlay.create({ hasBackdrop: true, panelClass: 'nt-centro-custo-pane', width: 'min(780px, 92vw)', height: '100dvh', scrollStrategy: this.overlay.scrollStrategies.block(), positionStrategy: this.overlay.position().global().right('0').top('0') }); this.panelRef.backdropClick().subscribe(() => this.fecharPainel()); this.panelRef.keydownEvents().subscribe(e => { if (e.key === 'Escape') this.fecharPainel(); }); this.panelRef.attach(new TemplatePortal(this.panelTemplate, this.view)); }
}
