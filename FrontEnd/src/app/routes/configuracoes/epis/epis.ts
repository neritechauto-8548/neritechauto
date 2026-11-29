import { AbasGestaoPessoas } from '../abas-gestao-pessoas';
import { Component, DestroyRef, OnDestroy, OnInit, TemplateRef, ViewChild, ViewContainerRef, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule } from '@angular/common';
import { Overlay, OverlayModule, OverlayRef } from '@angular/cdk/overlay';
import { TemplatePortal } from '@angular/cdk/portal';
import { FormsModule, NgForm } from '@angular/forms';
import { A11yModule } from '@angular/cdk/a11y';
import { ConfirmationService } from '@shared/services/confirmation.service';
import { MessageService } from 'primeng/api';
import { Subscription, Subject, debounceTime, distinctUntilChanged } from 'rxjs';
import { Epi, EpiRequest, EpiService } from './epi.service';

@Component({
  selector: 'app-epis',
  standalone: true,
  imports: [CommonModule, FormsModule, AbasGestaoPessoas, A11yModule, OverlayModule],
  templateUrl: './epis.html'
})
export class EpisComponent implements OnInit, OnDestroy {
  @ViewChild('epiFormPortal') private epiFormPortal?: TemplateRef<unknown>;
  private readonly service = inject(EpiService);
  private readonly mensagens = inject(MessageService);
  private readonly confirmation = inject(ConfirmationService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly overlay = inject(Overlay);
  private readonly viewContainer = inject(ViewContainerRef);
  private formOverlayRef?: OverlayRef;
  private listSub?: Subscription;
  private readonly pesquisa$ = new Subject<string>();
  private readonly buscaSub = this.pesquisa$.pipe(debounceTime(250), distinctUntilChanged()).subscribe(() => this.pesquisar());
  alterarPesquisa(valor: string): void { this.pesquisa = valor; this.pesquisa$.next(valor); }
  registros: Epi[] = [];
  pesquisa = '';
  loading = false;
  saving = false;
  inativando = false;
  error = '';
  total = 0;
  page = 0;
  totalPages = 1;
  selectedId: number | null = null;
  form: EpiRequest = { nome: '' };

  ngOnInit(): void { this.carregar(); }
  ngOnDestroy(): void { this.listSub?.unsubscribe(); this.buscaSub.unsubscribe(); this.pesquisa$.complete(); this.formOverlayRef?.dispose(); }
  carregar(): void {
    this.listSub?.unsubscribe();
    this.loading = true;
    this.error = '';
    this.listSub = this.service.listar(this.pesquisa.trim(), this.page, 20).subscribe({
      next: res => {
        this.totalPages = Math.max(1, res.totalPages ?? 1);
        if (this.page >= this.totalPages) {
          this.page = this.totalPages - 1;
          this.carregar();
          return;
        }
        this.registros = res.content ?? [];
        this.total = res.totalElements ?? 0;
        this.loading = false;
      },
      error: err => {
        this.loading = false;
        this.registros = [];
        this.total = 0;
        this.totalPages = 1;
        this.error = err.status === 403 ? 'Você não tem permissão para consultar EPIs.' : 'Não foi possível consultar o catálogo de EPIs.';
      }
    });
  }
  pesquisar(): void { this.page = 0; this.carregar(); }
  mudarPagina(delta: number): void {
    const next = this.page + delta;
    if (next >= 0 && next < this.totalPages && !this.loading) { this.page = next; this.carregar(); }
  }
  novo(): void {
    this.selectedId = null;
    this.form = { nome: '' };
    this.abrirFormulario();
  }
  editar(reg: Epi): void {
    this.selectedId = reg.id;
    this.form = { nome: reg.nome, numeroCa: reg.numeroCa, categoria: reg.categoria,
      fabricante: reg.fabricante, tamanho: reg.tamanho, especificacoes: reg.especificacoes,
      descricao: reg.descricao, versao: reg.versao };
    this.abrirFormulario();
  }
  private abrirFormulario(): void {
    if (!this.epiFormPortal || this.formOverlayRef?.hasAttached()) return;
    this.formOverlayRef ??= this.overlay.create({
      hasBackdrop: false,
      panelClass: 'nt-epis-form-modal-painel',
      positionStrategy: this.overlay.position().global().top('0').left('0'),
      scrollStrategy: this.overlay.scrollStrategies.block()
    });
    this.formOverlayRef.attach(new TemplatePortal(this.epiFormPortal, this.viewContainer));
  }
  fechar(): void {
    if (!this.saving) this.formOverlayRef?.detach();
  }
  salvar(formulario: NgForm): void {
    if (this.saving || formulario.invalid) return;
    const nome = this.form.nome.trim();
    if (nome.length < 2) return;
    this.saving = true;
    const payload = { ...this.form, nome };
    const op = this.selectedId == null ? this.service.criar(payload) : this.service.atualizar(this.selectedId, payload);
    op.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.saving = false;
        this.fechar();
        this.mensagens.add({ severity: 'success', summary: 'EPI salvo com sucesso.' });
        this.carregar();
      },
      error: () => { this.saving = false; }
    });
  }
  inativar(reg: Epi): void {
    if (this.inativando) return;
    this.confirmation.confirm({
      title: 'Desativar EPI',
      message: `Deseja desativar “${reg.nome}”? Ele sairá da lista e ficará indisponível para novas entregas. O histórico de entregas será preservado.`,
      confirmText: 'Desativar EPI',
      cancelText: 'Cancelar',
      type: 'danger'
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(confirmado => {
      if (!confirmado || this.inativando) return;
      this.inativando = true;
      this.service.inativar(reg.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: () => {
          this.inativando = false;
          this.mensagens.add({ severity: 'success', summary: 'EPI desativado com sucesso.' });
          this.carregar();
        },
        error: () => { this.inativando = false; }
      });
    });
  }
}
