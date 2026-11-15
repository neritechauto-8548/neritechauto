import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit, TemplateRef, ViewChild, ViewContainerRef, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { CdkTrapFocus } from '@angular/cdk/a11y';
import { Overlay, OverlayModule, OverlayRef } from '@angular/cdk/overlay';
import { TemplatePortal } from '@angular/cdk/portal';
import { NgxPermissionsService } from 'ngx-permissions';
import { Subscription } from 'rxjs';
import { ConfirmationDialogComponent } from '@shared/components';
import { ConfirmationService } from '@shared/services/confirmation.service';
import { CondicaoFiscal, RegraParcela, TipoDocumento, TipoDocumentoRequest, TipoDocumentoService } from './tipo-documento.service';

type FiltrosTipo = { descricao: string; sigla: string; naoGeraFinanceiro: boolean; situacao: '' | 'ATIVO' | 'INATIVO' };
@Component({
  selector: 'app-tipos-documentos', standalone: true,
  imports: [CommonModule, FormsModule, RouterModule, OverlayModule, CdkTrapFocus, ConfirmationDialogComponent],
  templateUrl: './tipos-documentos.html', styleUrls: ['./tipos-documentos.scss'],
})
export class TiposDocumentos implements OnInit, OnDestroy {
  private readonly service = inject(TipoDocumentoService);
  private readonly overlay = inject(Overlay);
  private readonly view = inject(ViewContainerRef);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly permissions = inject(NgxPermissionsService);
  private readonly confirmations = inject(ConfirmationService);
  @ViewChild('panelTemplate') private panelTemplate?: TemplateRef<unknown>;
  private panelRef?: OverlayRef;
  private routeSub?: Subscription;
  private dataSub?: Subscription;
  private detailSub?: Subscription;

  contas: TipoDocumento[] = [];
  filtradas: TipoDocumento[] = [];
  condicoes: CondicaoFiscal[] = [];
  detalhe?: TipoDocumento;
  busca = '';
  filtros: FiltrosTipo = this.filtrosVazios();
  form: TipoDocumentoRequest = this.formVazio();
  painel: 'CADASTRO' | 'FILTRO' | null = null;
  modo: 'CRIAR' | 'EDITAR' = 'CRIAR';
  mostraColunas = false;
  colunas = { descricao: true, sigla: true };
  carregando = false;
  salvando = false;
  erro = '';
  modalParcela = false;
  novaParcela = { numeroParcelas: 1, percentual: 100 };

  get permissaoCriar(): boolean { return this.temPermissao('perm_tipo_documento_adicionar_tipos_documentos') || this.temPermissao('perm_tipo_documento_cadastro_tipos_documentos'); }
  get permissaoEditar(): boolean { return this.temPermissao('perm_tipo_documento_editar_tipos_documentos'); }
  get permissaoExcluir(): boolean { return this.temPermissao('perm_tipo_documento_excluir_tipos_documentos'); }

  ngOnInit(): void {
    this.carregar();
    this.service.listarCondicoes().subscribe({ next: rows => this.condicoes = rows || [], error: () => this.condicoes = [] });
    this.routeSub = this.route.paramMap.subscribe(params => {
      const id = Number(params.get('id'));
      if (Number.isInteger(id) && id > 0) this.carregarDetalhe(id); else this.detalhe = undefined;
    });
  }
  ngOnDestroy(): void { this.routeSub?.unsubscribe(); this.dataSub?.unsubscribe(); this.detailSub?.unsubscribe(); this.panelRef?.dispose(); }

  private temPermissao(nome: string): boolean { return !!this.permissions.getPermission(nome) || !!this.permissions.getPermission('ADMIN'); }
  private filtrosVazios(): FiltrosTipo { return { descricao: '', sigla: '', naoGeraFinanceiro: false, situacao: '' }; }
  private formVazio(): TipoDocumentoRequest { return { sigla: '', descricao: '', geraFinanceiro: false, credenciamento: null, condicaoPagamentoFiscalId: null, documentoFiscal: false, liquidarAVista: false, aplicarTaxaFixa: false, incluirContaBancaria: false, incluirPlanoContas: false, bloquearExclusaoCompra: false, ativo: true }; }

  carregar(): void {
    this.carregando = true; this.dataSub?.unsubscribe();
    this.dataSub = this.service.listar().subscribe({ next: rows => { this.contas = rows || []; this.aplicarFiltros(); this.carregando = false; }, error: e => { this.contas = []; this.aplicarFiltros(); this.erro = e?.error?.message || 'Não foi possível carregar os tipos de documento.'; this.carregando = false; } });
  }
  carregarDetalhe(id: number): void {
    this.detailSub?.unsubscribe();
    this.detailSub = this.service.buscar(id).subscribe({ next: doc => this.detalhe = doc, error: () => { this.detalhe = undefined; this.router.navigate(['/financeiro/tipos-documentos']); } });
  }
  aplicarFiltros(): void {
    const term = this.busca.trim().toLocaleLowerCase('pt-BR');
    this.filtradas = this.contas.filter(x => (!term || `${x.sigla} ${x.descricao}`.toLocaleLowerCase('pt-BR').includes(term))
      && (!this.filtros.descricao || x.descricao.toLocaleLowerCase('pt-BR').includes(this.filtros.descricao.trim().toLocaleLowerCase('pt-BR')))
      && (!this.filtros.sigla || x.sigla.toLocaleLowerCase('pt-BR').includes(this.filtros.sigla.trim().toLocaleLowerCase('pt-BR')))
      && (!this.filtros.naoGeraFinanceiro || !x.geraFinanceiro)
      && (!this.filtros.situacao || (this.filtros.situacao === 'ATIVO' ? x.ativo : !x.ativo)));
  }
  abrirNovo(): void { if (!this.permissaoCriar) return; this.form = this.formVazio(); this.modo = 'CRIAR'; this.erro = ''; this.abrirPainel('CADASTRO'); }
  abrirEdicao(): void { if (!this.detalhe || !this.permissaoEditar) return; const d = this.detalhe; this.form = { sigla: d.sigla, descricao: d.descricao, geraFinanceiro: d.geraFinanceiro, credenciamento: d.credenciamento, condicaoPagamentoFiscalId: d.condicaoPagamentoFiscalId, documentoFiscal: d.documentoFiscal, liquidarAVista: d.liquidarAVista, aplicarTaxaFixa: d.aplicarTaxaFixa, incluirContaBancaria: d.incluirContaBancaria, incluirPlanoContas: d.incluirPlanoContas, bloquearExclusaoCompra: d.bloquearExclusaoCompra, ativo: d.ativo }; this.modo = 'EDITAR'; this.erro = ''; this.abrirPainel('CADASTRO'); }
  abrirEdicaoSituacao(ativo: boolean): void { this.abrirEdicao(); if (this.painel === 'CADASTRO') this.form.ativo = ativo; }
  onFinanceiroChange(): void { if (!this.form.geraFinanceiro) { this.form.condicaoPagamentoFiscalId = null; this.form.liquidarAVista = false; this.form.aplicarTaxaFixa = false; this.form.incluirContaBancaria = false; this.form.incluirPlanoContas = false; } }
  salvar(): void {
    if (!this.form.sigla.trim() || !this.form.descricao.trim() || (this.form.geraFinanceiro && !this.form.condicaoPagamentoFiscalId)) { this.erro = 'Preencha sigla, descrição e condição fiscal quando houver geração financeira.'; return; }
    this.salvando = true; this.erro = '';
    const body: TipoDocumentoRequest = { ...this.form, sigla: this.form.sigla.trim(), descricao: this.form.descricao.trim() };
    const operation = this.modo === 'EDITAR' && this.detalhe ? this.service.atualizar(this.detalhe.id, body) : this.service.criar(body);
    operation.subscribe({ next: saved => { this.salvando = false; this.fecharPainel(); this.carregar(); if (this.modo === 'EDITAR') this.carregarDetalhe(saved.id); else this.router.navigate(['/financeiro/tipos-documentos', saved.id]); }, error: e => { this.salvando = false; this.erro = e?.error?.message || 'Não foi possível salvar o tipo de documento.'; } });
  }
  abrir(conta: TipoDocumento): void { this.router.navigate(['/financeiro/tipos-documentos', conta.id]); }
  voltar(): void { this.router.navigate(['/financeiro/tipos-documentos']); }
  excluir(conta: TipoDocumento): void { if (!this.permissaoExcluir) return; this.confirmations.confirm({ title: 'Excluir tipo de documento', message: `Deseja excluir ${conta.sigla} — ${conta.descricao}?`, confirmText: 'Excluir', cancelText: 'Cancelar', type: 'danger', icon: 'warning' }).subscribe(ok => { if (ok) this.service.excluir(conta.id).subscribe({ next: () => { if (this.detalhe?.id === conta.id) this.voltar(); this.carregar(); }, error: e => this.erro = e?.error?.message || 'Não foi possível excluir.' }); }); }
  abrirFiltros(): void { this.abrirPainel('FILTRO'); }
  filtrar(): void { this.aplicarFiltros(); this.fecharPainel(); }
  resetarFiltros(): void { this.filtros = this.filtrosVazios(); this.aplicarFiltros(); this.fecharPainel(); }
  alternarColuna(chave: 'descricao' | 'sigla'): void { this.colunas[chave] = !this.colunas[chave]; }
  imprimirRelatorio(): void { window.print(); }
  criarParcela(): void {
    if (!this.detalhe) return;
    this.service.criarParcela(this.detalhe.id, Number(this.novaParcela.numeroParcelas), Number(this.novaParcela.percentual)).subscribe({ next: () => { this.modalParcela = false; this.novaParcela = { numeroParcelas: 1, percentual: 100 }; this.carregarDetalhe(this.detalhe!.id); }, error: e => this.erro = e?.error?.message || 'Não foi possível criar a regra de parcela.' });
  }
  excluirParcela(parcela: RegraParcela): void { if (!this.detalhe || !this.permissaoEditar) return; this.service.excluirParcela(this.detalhe.id, parcela.id).subscribe({ next: () => this.carregarDetalhe(this.detalhe!.id), error: e => this.erro = e?.error?.message || 'Não foi possível excluir a parcela.' }); }
  toggleCampo(campo: keyof TipoDocumentoRequest, valor: boolean): void { (this.form as any)[campo] = valor; }
  fecharPainel(): void { this.panelRef?.dispose(); this.panelRef = undefined; this.painel = null; }
  private abrirPainel(tipo: 'CADASTRO' | 'FILTRO'): void {
    this.fecharPainel(); this.painel = tipo;
    if (!this.panelTemplate) return;
    this.panelRef = this.overlay.create({ hasBackdrop: true, panelClass: 'nt-tipos-documentos-panel', width: 'min(900px, 92vw)', height: '100dvh', scrollStrategy: this.overlay.scrollStrategies.block(), positionStrategy: this.overlay.position().global().right('0').top('0') });
    this.panelRef.backdropClick().subscribe(() => this.fecharPainel()); this.panelRef.keydownEvents().subscribe(e => { if (e.key === 'Escape') this.fecharPainel(); });
    this.panelRef.attach(new TemplatePortal(this.panelTemplate, this.view));
  }
}
