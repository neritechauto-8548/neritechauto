import { CommonModule } from '@angular/common';
import { Component, DestroyRef, OnDestroy, OnInit, TemplateRef, ViewChild, ViewContainerRef, ViewEncapsulation, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { A11yModule } from '@angular/cdk/a11y';
import { Overlay, OverlayModule, OverlayRef } from '@angular/cdk/overlay';
import { TemplatePortal } from '@angular/cdk/portal';
import { DialogModule } from 'primeng/dialog';
import { MultiSelectModule } from 'primeng/multiselect';
import { SelectModule } from 'primeng/select';
import { MessageService } from 'primeng/api';
import { ConfirmationService } from '@shared/services/confirmation.service';
import { finalize } from 'rxjs';
import { Informativo, InformativoOpcoes, InformativosService } from './informativos.service';

@Component({
  selector: 'nt-informativos', standalone: true,
  imports: [CommonModule, FormsModule, DialogModule, MultiSelectModule, SelectModule, A11yModule, OverlayModule],
  templateUrl: './informativos.html', styleUrl: './informativos.scss', encapsulation: ViewEncapsulation.None
})
export class InformativosComponent implements OnInit, OnDestroy {
  @ViewChild('drawerPortal') private drawerPortal?: TemplateRef<unknown>;
  private readonly api = inject(InformativosService);
  private readonly confirmation = inject(ConfirmationService);
  private readonly mensagens = inject(MessageService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly overlay = inject(Overlay);
  private readonly viewContainer = inject(ViewContainerRef);
  private drawerOverlay?: OverlayRef;

  linhas: Informativo[] = [];
  opcoes: InformativoOpcoes = { usuarios: [], grupos: [] };
  busca = '';
  criadorId: number | null = null;
  dataFiltro = '';
  carregando = false;
  carregandoOpcoes = false;
  drawerAberto = false;
  detalhe: Informativo | null = null;
  salvando = false;
  data = new Date().toISOString().slice(0, 10);
  responsavelId: number | null = null;
  mensagem = '';
  grupoIds: number[] = [];
  usuarioIds: number[] = [];

  ngOnInit(): void {
    this.carregar();
    this.api.opcoes().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: dados => this.opcoes = dados });
  }
  ngOnDestroy(): void { this.drawerOverlay?.dispose(); }

  carregar(): void {
    this.carregando = true;
    this.api.listar({ mensagem: this.busca, criadorId: this.criadorId ?? undefined, data: this.dataFiltro || undefined })
      .pipe(finalize(() => this.carregando = false), takeUntilDestroyed(this.destroyRef))
      .subscribe({ next: dados => this.linhas = dados, error: () => this.mostrarErro('Não foi possível carregar os informativos.') });
  }

  abrirNovo(): void {
    this.limparFormulario();
    this.carregandoOpcoes = true;
    this.api.opcoes().pipe(finalize(() => this.carregandoOpcoes = false), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: dados => { this.opcoes = dados; this.responsavelId = dados.usuarios[0]?.id ?? null; this.drawerAberto = true; queueMicrotask(() => this.abrirDrawerGlobal()); },
      error: () => this.mostrarErro('Não foi possível carregar os usuários e grupos da empresa.')
    });
  }

  salvar(): void {
    if (!this.data || !this.responsavelId || !this.mensagem.trim() || this.mensagem.length > 1000 || this.usuarioIds.length === 0) {
      this.mostrarErro('Informe data, responsável, mensagem de até 1000 caracteres e ao menos um usuário destinatário.'); return;
    }
    this.salvando = true;
    this.api.criar({ data: this.data, responsavelId: this.responsavelId, mensagem: this.mensagem.trim(), grupoIds: this.grupoIds, usuarioIds: this.usuarioIds })
      .pipe(finalize(() => this.salvando = false), takeUntilDestroyed(this.destroyRef)).subscribe({
        next: () => { this.fecharDrawer(); this.mensagens.add({ severity: 'success', summary: 'Informativo cadastrado.' }); this.carregar(); },
        error: () => this.mostrarErro('Não foi possível cadastrar o informativo. Confira os dados e tente novamente.')
      });
  }

  excluir(item: Informativo): void {
    this.confirmation.confirm({ title: 'Excluir informativo', message: `Excluir o informativo “${item.mensagem.slice(0, 100)}”? Essa ação também removerá os destinatários vinculados.`, confirmText: 'Excluir informativo', cancelText: 'Cancelar', type: 'danger' })
      .pipe(takeUntilDestroyed(this.destroyRef)).subscribe(confirmado => {
        if (!confirmado) return;
        this.api.excluir(item.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
          next: () => { this.mensagens.add({ severity: 'success', summary: 'Informativo excluído.' }); this.carregar(); },
          error: () => this.mostrarErro('Não foi possível excluir o informativo.')
        });
      });
  }

  formatarData(valor: string): string {
    const [ano, mes, dia] = valor.split('-'); return `${dia}/${mes}/${ano}`;
  }
  fecharDrawer(): void { this.drawerAberto = false; this.drawerOverlay?.detach(); }
  private abrirDrawerGlobal(): void {
    if (!this.drawerPortal || this.drawerOverlay?.hasAttached()) return;
    if (!this.drawerOverlay) {
      this.drawerOverlay = this.overlay.create({
        hasBackdrop: true, backdropClass: 'nt-informativos-backdrop', panelClass: 'nt-informativos-panel',
        width: '780px', maxWidth: '100vw', height: '100dvh',
        positionStrategy: this.overlay.position().global().top('0').right('0'),
        scrollStrategy: this.overlay.scrollStrategies.block()
      });
      this.drawerOverlay.backdropClick().pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => this.fecharDrawer());
      this.drawerOverlay.keydownEvents().pipe(takeUntilDestroyed(this.destroyRef)).subscribe(event => {
        if (event.key === 'Escape') { event.preventDefault(); this.fecharDrawer(); }
      });
    }
    this.drawerOverlay.attach(new TemplatePortal(this.drawerPortal, this.viewContainer));
  }
  selecionarGrupo(grupos: number[]): void { this.grupoIds = grupos ?? []; }
  private limparFormulario(): void { this.data = new Date().toISOString().slice(0, 10); this.responsavelId = null; this.mensagem = ''; this.grupoIds = []; this.usuarioIds = []; }
  private mostrarErro(detail: string): void { this.mensagens.add({ severity: 'error', summary: 'Falha em Informativos', detail }); }
}
