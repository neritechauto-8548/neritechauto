import { AfterViewInit, ChangeDetectionStrategy, Component, OnDestroy, TemplateRef, ViewChild, ViewContainerRef, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { CdkTrapFocus } from '@angular/cdk/a11y';
import { Overlay, OverlayModule, OverlayRef } from '@angular/cdk/overlay';
import { TemplatePortal } from '@angular/cdk/portal';
import { take } from 'rxjs';

import { DataViewState, NeriTechIcon, PageHeader } from '@shared';

@Component({
  standalone: true,
  selector: 'app-recepcao-fila',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, RouterLink, PageHeader, NeriTechIcon, DataViewState, OverlayModule, CdkTrapFocus],
  templateUrl: './recepcao-fila.html',
  styleUrl: './recepcao-fila.scss',
})
export class RecepcaoFila implements AfterViewInit, OnDestroy {
  @ViewChild('entradaDialog') entradaDialog?: TemplateRef<unknown>;
  private readonly overlay = inject(Overlay);
  private readonly viewContainer = inject(ViewContainerRef);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private entradaOverlay?: OverlayRef;
  private focoAnterior?: HTMLElement;

  readonly opcoesEntrada = [
    { titulo: 'Gerar diagnóstico', descricao: 'Inicie a vistoria técnica para identificar serviços e peças necessárias.', icone: 'trend-up', rota: '/diagnostico' },
    { titulo: 'Gerar orçamento', descricao: 'Abra um novo orçamento completo com serviços, peças e valores definitivos.', icone: 'file-search', rota: '/orcamento/cadastro-orcamento' },
    { titulo: 'Abrir OS', descricao: 'Abra a ordem de serviço do veículo sem sair da tela atual.', icone: 'tool', rota: '/os/cadastro' },
    { titulo: 'Gerar atividade', descricao: 'Crie uma nova atividade para gestão do pátio.', icone: 'clock', rota: '/patio' },
    { titulo: 'Gerar checklist', descricao: 'Registre a inspeção de entrada do veículo com itens personalizados.', icone: 'clipboard-list', rota: '/configuracoes/checklist?acao=nova-analise&origem=CHECK_IN' },
  ] as const;

  busca = '';
  origem = '';
  prioridade = '';
  situacao = '';
  data = new Date().toISOString().slice(0, 10);

  ngAfterViewInit(): void {
    if (this.route.snapshot.queryParamMap.get('entrada') === '1' || this.route.snapshot.data['abrirSeletor'] === true) this.abrirEntrada(false);
  }

  ngOnDestroy(): void {
    this.entradaOverlay?.dispose();
  }

  abrirEntrada(focarBotao = true): void {
    if (this.entradaOverlay || !this.entradaDialog) return;
    if (focarBotao && document.activeElement instanceof HTMLElement) this.focoAnterior = document.activeElement;
    const position = this.overlay.position().global();
    if (window.innerWidth <= 600 && window.innerHeight <= 600) position.left('12px').top('4px');
    else position.centerHorizontally().centerVertically();
    this.entradaOverlay = this.overlay.create({
      hasBackdrop: true,
      backdropClass: 'nt-checkin-backdrop',
      panelClass: 'nt-checkin-dialog-panel',
      width: 'min(528px, calc(100vw - 24px))',
      maxHeight: 'calc(100dvh - 8px)',
      scrollStrategy: this.overlay.scrollStrategies.block(),
      positionStrategy: position,
    });
    this.entradaOverlay.backdropClick().pipe(take(1)).subscribe(() => this.fecharEntrada());
    this.entradaOverlay.keydownEvents().pipe(take(1)).subscribe(event => {
      if (event.key === 'Escape') this.fecharEntrada();
    });
    this.entradaOverlay.attach(new TemplatePortal(this.entradaDialog, this.viewContainer));
  }

  fecharEntrada(): void {
    this.entradaOverlay?.dispose();
    this.entradaOverlay = undefined;
    this.focoAnterior?.focus();
    this.focoAnterior = undefined;
    if (this.route.snapshot.queryParamMap.get('entrada') === '1') {
      void this.router.navigate(['/recepcao/fila'], { replaceUrl: true });
    }
  }

  selecionarEntrada(rota: string): void {
    this.entradaOverlay?.dispose();
    this.entradaOverlay = undefined;
    void this.router.navigateByUrl(rota);
  }

  get possuiFiltros(): boolean {
    return Boolean(this.busca || this.origem || this.prioridade || this.situacao);
  }

  limparFiltros(): void {
    this.busca = '';
    this.origem = '';
    this.prioridade = '';
    this.situacao = '';
  }
}
