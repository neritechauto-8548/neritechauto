import { CommonModule } from '@angular/common';
import { Component, ElementRef, HostListener, inject, OnDestroy, ViewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CdkTrapFocus } from '@angular/cdk/a11y';
import { CdkPortal } from '@angular/cdk/portal';
import { Overlay, OverlayRef } from '@angular/cdk/overlay';
import { ConfirmationService } from '@shared/services/confirmation.service';
import { TemplateEmailCrm, TemplateEmailCrmRequest, TemplateEmailCrmService, PublicoCrmTemplate } from './template-email-crm.service';

@Component({
  selector: 'app-templates-email-crm',
  standalone: true,
  imports: [CommonModule, FormsModule, CdkPortal, CdkTrapFocus],
  templateUrl: './templates-email.html',
  styleUrl: './templates-email.scss',
})
export class TemplatesEmailCrm implements OnDestroy {
  private readonly service = inject(TemplateEmailCrmService);
  private readonly overlay = inject(Overlay);
  private readonly confirmacao = inject(ConfirmationService);
  private overlayRef?: OverlayRef;
  private focoAnterior?: HTMLElement;

  @ViewChild(CdkPortal) private drawerPortal!: CdkPortal;
  @ViewChild('editor') private editor?: ElementRef<HTMLDivElement>;
  @ViewChild('assuntoInput') private assuntoInput?: ElementRef<HTMLInputElement>;

  readonly publicos: { value: PublicoCrmTemplate; label: string }[] = [
    { value: 'ANIVERSARIANTES', label: 'Aniversariantes' },
    { value: 'OS_SEM_MOVIMENTO', label: 'O.S. sem movimento' },
    { value: 'VENDAS_SEM_MOVIMENTO', label: 'Vendas sem movimento' },
    { value: 'PROXIMAS_REVISOES', label: 'Próximas revisões' },
    { value: 'SERVICOS_FUTUROS', label: 'Serviços futuros' },
    { value: 'PESQUISA_SATISFACAO', label: 'Pesquisa de satisfação' },
  ];
  readonly tags = [
    { label: 'Nome do cliente', value: '{{cliente.nome}}' },
    { label: 'E-mail do cliente', value: '{{cliente.email}}' },
    { label: 'CPF do cliente', value: '{{cliente.cpf}}' },
    { label: 'CNPJ do cliente', value: '{{cliente.cnpj}}' },
    { label: 'Veículos do cliente', value: '{{cliente.veiculos}}' },
  ];

  templates: TemplateEmailCrm[] = [];
  carregando = false;
  erro = '';
  mensagemErro = '';
  salvando = false;
  tentouSalvar = false;
  tagsAbertas = false;
  conteudoHtml = '';
  templateEditando?: TemplateEmailCrm;
  rascunho: TemplateEmailCrmRequest = { publico: 'ANIVERSARIANTES', assunto: '', conteudo: '' };

  constructor() { this.carregar(); }

  carregar(): void {
    this.carregando = true;
    this.erro = '';
    this.service.listar().subscribe({
      next: pagina => { this.templates = pagina.content || []; this.carregando = false; },
      error: err => { this.templates = []; this.carregando = false; this.erro = err?.status === 403 ? 'Seu perfil não tem permissão para consultar templates de CRM.' : 'Não foi possível carregar os templates. Tente novamente.'; },
    });
  }

  abrirNovo(): void {
    this.templateEditando = undefined;
    this.rascunho = { publico: 'ANIVERSARIANTES', assunto: '', conteudo: '' };
    this.conteudoHtml = '';
    this.abrirDrawer();
  }

  abrirEditar(template: TemplateEmailCrm): void {
    this.templateEditando = template;
    this.rascunho = { publico: template.publico, assunto: template.assunto, conteudo: template.conteudo };
    this.conteudoHtml = template.conteudo;
    this.abrirDrawer();
    this.service.buscar(template.id).subscribe({
      next: detalhe => {
        if (this.templateEditando?.id !== detalhe.id) return;
        this.templateEditando = detalhe;
        this.rascunho = { publico: detalhe.publico, assunto: detalhe.assunto, conteudo: detalhe.conteudo };
        this.conteudoHtml = detalhe.conteudo;
        this.atualizarEditor();
      },
      error: () => { this.mensagemErro = 'Não foi possível carregar os dados completos do template.'; },
    });
  }

  private abrirDrawer(): void {
    this.mensagemErro = '';
    this.tentouSalvar = false;
    this.tagsAbertas = false;
    this.focoAnterior = document.activeElement instanceof HTMLElement ? document.activeElement : undefined;
    this.overlayRef = this.overlay.create({
      hasBackdrop: false,
      disposeOnNavigation: true,
      width: 'min(780px, 100vw)',
      height: '100dvh',
      positionStrategy: this.overlay.position().global().right('0').top('0'),
      scrollStrategy: this.overlay.scrollStrategies.block(),
      panelClass: 'crm-email-overlay-panel',
    });
    this.overlayRef.attach(this.drawerPortal);
    queueMicrotask(() => this.assuntoInput?.nativeElement.focus());
  }

  fechar(): void {
    this.overlayRef?.dispose();
    this.overlayRef = undefined;
    this.salvando = false;
    this.tagsAbertas = false;
    this.focoAnterior?.focus();
  }

  @HostListener('document:keydown.escape') fecharComEscape(): void { if (this.overlayRef) this.fechar(); }

  ngOnDestroy(): void { this.overlayRef?.dispose(); }

  capturarConteudo(): void { this.conteudoHtml = this.editor?.nativeElement.innerHTML || ''; }
  atualizarEditor(): void { if (this.editor) this.editor.nativeElement.innerHTML = this.conteudoHtml; }

  formatar(comando: string, valor?: string): void {
    this.editor?.nativeElement.focus();
    document.execCommand(comando, false, valor);
    this.capturarConteudo();
  }

  inserirLink(): void {
    const url = window.prompt('Informe o endereço do link');
    if (url?.trim()) this.formatar('createLink', url.trim());
  }

  inserirTag(valor: string): void {
    this.editor?.nativeElement.focus();
    document.execCommand('insertText', false, valor);
    this.capturarConteudo();
    this.tagsAbertas = false;
  }

  salvar(): void {
    this.tentouSalvar = true;
    this.capturarConteudo();
    this.rascunho.conteudo = this.conteudoHtml.trim();
    if (!this.rascunho.assunto.trim() || !this.rascunho.conteudo.replace(/<[^>]*>/g, '').trim()) return;
    this.salvando = true;
    this.mensagemErro = '';
    const request = { ...this.rascunho, assunto: this.rascunho.assunto.trim() };
    const chamada = this.templateEditando
      ? this.service.atualizar(this.templateEditando.id, request)
      : this.service.criar(request);
    chamada.subscribe({
      next: () => { this.fechar(); this.carregar(); },
      error: err => {
        this.salvando = false;
        this.mensagemErro = err?.error?.message || 'Não foi possível salvar o template. Revise os dados e tente novamente.';
      },
    });
  }

  excluir(template: TemplateEmailCrm): void {
    this.confirmacao.confirm({ title: 'Excluir template', message: `Excluir o template “${template.assunto}”? Ele será inativado e deixará de aparecer no CRM, preservando vínculos com envios e campanhas.`, confirmText: 'Excluir', cancelText: 'Cancelar', type: 'warning', icon: 'warning' })
      .subscribe(confirmado => {
        if (!confirmado) return;
        this.service.excluir(template.id).subscribe({
          next: () => this.carregar(),
          error: err => { this.erro = err?.error?.message || 'Não foi possível excluir o template.'; },
        });
      });
  }

  publicoLabel(publico: PublicoCrmTemplate): string { return this.publicos.find(item => item.value === publico)?.label || publico; }
  resumo(html: string): string { return html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim(); }
}
