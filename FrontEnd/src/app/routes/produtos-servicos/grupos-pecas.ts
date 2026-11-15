import { AfterViewInit, Component, OnDestroy, TemplateRef, ViewChild, ViewContainerRef, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { Overlay, OverlayRef } from '@angular/cdk/overlay';
import { TemplatePortal } from '@angular/cdk/portal';
import { CdkTrapFocus } from '@angular/cdk/a11y';
import { MessageService } from 'primeng/api';
import { filter, take } from 'rxjs';
import { ConfirmationService } from '@shared/services/confirmation.service';
import { NgxPermissionsService } from 'ngx-permissions';
import { environment } from '@env/environment';
import { AreaPeca, EntradaGrupoPeca, GrupoPeca, GruposPecasService, SubgrupoPeca } from './grupos-pecas.service';

@Component({
  selector: 'app-grupos-pecas', standalone: true,
  imports: [CommonModule, FormsModule, RouterModule, CdkTrapFocus],
  templateUrl: './grupos-pecas.html', styleUrl: './grupos-pecas.scss'
})
export class GruposPecasComponent implements AfterViewInit, OnDestroy {
  private readonly api = inject(GruposPecasService);
  private readonly overlay = inject(Overlay);
  private readonly view = inject(ViewContainerRef);
  private readonly messages = inject(MessageService);
  private readonly confirmacao = inject(ConfirmationService);
  private readonly permissoes = inject(NgxPermissionsService);
  private temporizadorBusca?: ReturnType<typeof setTimeout>;
  private painel?: OverlayRef;
  @ViewChild('painelGrupo') private portal?: TemplateRef<unknown>;

  grupos: GrupoPeca[] = [];
  areas: AreaPeca[] = [];
  busca = '';
  ativos = true;
  carregando = false;
  erro = '';
  modalAberto = false;
  salvando = false;
  editandoId: number | null = null;
  descricao = '';
  areaId: number | null = null;
  statusAtivo = true;
  subgrupos: SubgrupoPeca[] = [];
  erroFormulario = '';

  get podeAdicionar(): boolean { return this.temPermissao('perm_grupo_adicionar_grupos'); }
  get podeEditar(): boolean { return this.temPermissao('perm_grupo_editar_grupos'); }
  get podeExcluir(): boolean { return this.temPermissao('perm_grupo_excluir_grupos'); }
  get podeRelatorios(): boolean { return this.temPermissao('perm_grupo_relatorio_grupos'); }
  private temPermissao(permissao: string): boolean { return environment.uxPreview || !!this.permissoes.getPermission('ADMIN') || !!this.permissoes.getPermission(permissao); }

  ngAfterViewInit(): void { this.carregar(); this.carregarAreas(); }
  ngOnDestroy(): void { this.painel?.dispose(); if (this.temporizadorBusca) clearTimeout(this.temporizadorBusca); }
  buscar(): void { if (this.temporizadorBusca) clearTimeout(this.temporizadorBusca); this.temporizadorBusca = setTimeout(() => this.carregar(), 250); }
  carregar(): void {
    this.carregando = true; this.erro = '';
    this.api.listar(this.busca, this.ativos).subscribe({
      next: dados => { this.grupos = dados; this.carregando = false; },
      error: e => { this.erro = this.mensagemErro(e, 'Não foi possível carregar os grupos.'); this.carregando = false; }
    });
  }
  private carregarAreas(): void {
    this.api.areas().subscribe({ next: dados => this.areas = dados,
      error: e => this.messages.add({ severity: 'error', summary: 'Falha ao carregar áreas', detail: this.mensagemErro(e, 'Confira sua conexão e suas permissões.') }) });
  }
  alternarAtivos(ativo: boolean): void { if (this.ativos !== ativo) { this.ativos = ativo; this.carregar(); } }
  abrirNovo(): void { this.editandoId = null; this.descricao = ''; this.areaId = null; this.statusAtivo = true; this.subgrupos = []; this.erroFormulario = ''; this.abrirPainel(); }
  editar(grupo: GrupoPeca): void { this.editandoId = grupo.id; this.descricao = grupo.descricao; this.areaId = grupo.areaId; this.statusAtivo = grupo.ativo; this.subgrupos = grupo.subgrupos.map(s => ({...s})); this.erroFormulario = ''; this.abrirPainel(); }
  private abrirPainel(): void {
    this.modalAberto = true;
    if (!this.portal) return;
    this.painel = this.overlay.create({ hasBackdrop: true, backdropClass: 'nt-grupos-backdrop', panelClass: 'nt-grupos-overlay', scrollStrategy: this.overlay.scrollStrategies.block(), positionStrategy: this.overlay.position().global().right('0').top('0'), width: 'min(620px, 100vw)', height: '100dvh' });
    this.painel.backdropClick().pipe(take(1)).subscribe(() => this.fecharPainel());
    this.painel.keydownEvents().pipe(filter(event => event.key === 'Escape'), take(1)).subscribe(() => this.fecharPainel());
    this.painel.attach(new TemplatePortal(this.portal, this.view));
  }
  fecharPainel(): void { this.painel?.dispose(); this.painel = undefined; this.modalAberto = false; }
  adicionarSubgrupo(): void { this.subgrupos = [...this.subgrupos, { descricao: '' }]; }
  removerSubgrupo(indice: number): void {
    const sub = this.subgrupos[indice];
    if (!sub?.id) { this.subgrupos = this.subgrupos.filter((_, i) => i !== indice); return; }
    this.confirmacao.confirm({ title: 'Remover subgrupo', message: `Remover “${sub.descricao}” do grupo? A alteração será gravada ao salvar o grupo.`, confirmText: 'Remover subgrupo', cancelText: 'Cancelar', type: 'danger', icon: 'pi pi-trash' }).subscribe(ok => { if (ok) this.subgrupos = this.subgrupos.filter((_, i) => i !== indice); });
  }
  salvar(): void {
    const descricao = this.descricao.trim();
    if (!descricao) { this.erroFormulario = 'Informe a descrição do grupo.'; return; }
    if (!this.areaId) { this.erroFormulario = 'Selecione uma área.'; return; }
    if (this.subgrupos.some(s => !s.descricao.trim())) { this.erroFormulario = 'Preencha ou remova as descrições vazias dos subgrupos.'; return; }
    const normalizados = this.subgrupos.map(s => s.descricao.trim().toLocaleLowerCase('pt-BR'));
    if (new Set(normalizados).size !== normalizados.length) { this.erroFormulario = 'Cada subgrupo deve ter uma descrição diferente.'; return; }
    const entrada: EntradaGrupoPeca = { descricao, areaId: this.areaId, ativo: this.statusAtivo, subgrupos: this.subgrupos.map(s => ({...s, descricao: s.descricao.trim()})) };
    if (this.editandoId !== null) entrada.versao = this.grupos.find(g => g.id === this.editandoId)?.versao;
    this.salvando = true; this.erroFormulario = '';
    const requisicao = this.editandoId === null ? this.api.criar(entrada) : this.api.atualizar(this.editandoId, entrada);
    requisicao.subscribe({
      next: () => { this.salvando = false; this.fecharPainel(); this.carregar(); this.messages.add({ severity: 'success', summary: 'Grupo salvo', detail: 'As informações do grupo foram salvas.' }); },
      error: e => { this.salvando = false; this.erroFormulario = this.mensagemErro(e, 'Não foi possível salvar o grupo.'); }
    });
  }
  excluir(grupo: GrupoPeca): void {
    this.confirmacao.confirm({ title: 'Excluir grupo', message: `Excluir “${grupo.descricao}” e seus ${grupo.subgrupos.length} subgrupo(s)? Esta ação também remove os subgrupos cadastrados.`, confirmText: 'Excluir grupo', cancelText: 'Cancelar', type: 'danger', icon: 'pi pi-trash' }).subscribe(ok => {
      if (!ok) return;
      this.api.excluir(grupo.id).subscribe({ next: () => { this.carregar(); this.messages.add({ severity: 'success', summary: 'Grupo excluído', detail: `“${grupo.descricao}” foi removido.` }); }, error: e => this.messages.add({ severity: 'error', summary: 'Falha ao excluir', detail: this.mensagemErro(e, 'Não foi possível excluir o grupo.') }) });
    });
  }
  relatorios(): void {
    const cabecalho = ['Descrição', 'Área', 'Subgrupos'];
    const linhas = this.grupos.map(g => [g.descricao, g.area, g.subgrupos.map(s => s.descricao).join(' | ')]);
    const csv = [cabecalho, ...linhas].map(l => l.map(v => `"${String(v ?? '').replaceAll('"','""')}"`).join(';')).join('\r\n');
    const url = URL.createObjectURL(new Blob(['\ufeff', csv], {type:'text/csv;charset=utf-8'}));
    const a = document.createElement('a'); a.href = url; a.download = `grupos-pecas-${this.ativos ? 'ativos' : 'desativados'}.csv`; a.click(); URL.revokeObjectURL(url);
    this.messages.add({ severity:'success', summary:'Relatório gerado', detail:`${this.grupos.length} grupo(s) exportado(s).` });
  }
  private mensagemErro(e: any, padrao: string): string {
    const detalhe = typeof e?.error?.detail === 'string' ? e.error.detail : typeof e?.error?.message === 'string' ? e.error.message : '';
    return detalhe || (e?.status === 403 ? 'Seu perfil não tem permissão para esta operação.' : e?.status === 0 ? 'Sem resposta do servidor. Verifique sua conexão.' : `${padrao} Código HTTP ${e?.status || 'indisponível'}.`);
  }
}
