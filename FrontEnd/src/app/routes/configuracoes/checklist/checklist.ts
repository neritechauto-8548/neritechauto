import { Component, inject, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { DialogService, DynamicDialogModule } from 'primeng/dynamicdialog';
import { AccordionModule } from 'primeng/accordion';
import { ToastModule } from 'primeng/toast';
import { MessageService } from 'primeng/api';
import { MatIconModule } from '@angular/material/icon';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';

import { LocalStorageService } from '@shared/services/storage.service';
import { ConfirmationService } from '@shared/services/confirmation.service';
import { PageHeader } from '@shared/components';

import { ChecklistItemDialog } from './checklist-item-dialog';
import { ChecklistModeloDialog } from './checklist-modelo-dialog';
import { ChecklistService, ChecklistRequest } from './checklist.service';
import { ItChecklistOsService, ItChecklistOsRequest, ItChecklistOsResponse } from './it-checklist-os.service';
import { ChecklistInspecaoService, InspecaoResumo } from './checklist-inspecao.service';
import { InspecaoDialog } from './inspecao-dialog';
import { CHECKLIST_TIPOS_VEICULO } from './checklist-types';

@Component({
  selector: 'app-checklist',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ButtonModule,
    InputTextModule,
    AccordionModule,
    DynamicDialogModule,
    ToastModule,
    MatIconModule,
    MatDialogModule
  ],
  providers: [DialogService],
  templateUrl: './checklist.html',
  styleUrls: ['./checklist.scss'],
})
export class Checklist implements OnInit {
  private readonly dialogService = inject(DialogService);
  private readonly checklistService = inject(ChecklistService);
  private readonly itChecklistService = inject(ItChecklistOsService);
  private readonly storage = inject(LocalStorageService);
  private readonly confirmationService = inject(ConfirmationService);
  private readonly messageService = inject(MessageService);
  private readonly inspecaoService = inject(ChecklistInspecaoService);
  private readonly matDialog = inject(MatDialog);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  modelos: { id: number; titulo: string; tipoVeiculo: string; exibirValoresCompartilhamento: boolean; itens: ItChecklistOsResponse[]; loading?: boolean; loaded?: boolean }[] = [];
  loading = false;
  busca = '';
  tipoVeiculoFiltro = '';
  abaAtiva: 'Veículos' | 'Personalizado' = 'Veículos';
  inspecoes: InspecaoResumo[] = [];
  carregandoInspecoes = false;
  statusInspecao = '';
  colunasVisiveis = false;
  exibirSituacao = true;
  exibirCliente = true;
  itensAbertos = new Set<number>();
  readonly tiposVeiculo = CHECKLIST_TIPOS_VEICULO;

  alternarItens(id: number): void {
    const next = new Set(this.itensAbertos);
    if (next.has(id)) next.delete(id); else next.add(id);
    this.itensAbertos = next;
    const index = this.modelos.findIndex(m => m.id === id);
    if (index >= 0) this.abrir(index);
  }

  get modelosFiltrados() {
    const q = this.busca.trim().toLocaleLowerCase('pt-BR');
    return this.modelos.filter(m => (!q || m.titulo.toLocaleLowerCase('pt-BR').includes(q)) && (!this.tipoVeiculoFiltro || m.tipoVeiculo === this.tipoVeiculoFiltro));
  }

  ngOnInit() {
    this.carregarChecklists();
    this.carregarInspecoes();
    if (this.route.snapshot.queryParamMap.get('acao') === 'nova-analise') {
      this.novaAnalise(this.route.snapshot.queryParamMap.get('origem') || undefined);
      void this.router.navigate([], { relativeTo: this.route, queryParams: { acao: null, origem: null }, queryParamsHandling: 'merge', replaceUrl: true });
    }
  }

  selecionarAba(aba: 'Veículos' | 'Personalizado'): void {
    this.abaAtiva = aba;
    this.busca = '';
    this.tipoVeiculoFiltro = '';
    if (aba === 'Veículos') this.carregarInspecoes();
  }

  get inspecoesFiltradas(): InspecaoResumo[] {
    const termo = this.busca.trim().toLocaleLowerCase('pt-BR');
    return this.inspecoes.filter(i => !termo || `${i.id} ${i.veiculoPlaca} ${i.veiculoModelo} ${i.cliente} ${i.checklist}`.toLocaleLowerCase('pt-BR').includes(termo));
  }

  carregarInspecoes(): void {
    this.carregandoInspecoes = true;
    const status = this.statusInspecao || undefined;
    this.inspecaoService.listar({ status, busca: this.busca, tipoVeiculo: this.tipoVeiculoFiltro || undefined, page: 0, size: 100 }).subscribe({
      next: page => { this.inspecoes = page.content || []; this.carregandoInspecoes = false; },
      error: err => { this.carregandoInspecoes = false; this.messageService.add({ severity: 'error', summary: 'Falha ao carregar inspeções', detail: this.mensagemErro(err, 'Não foi possível carregar as inspeções.') }); },
    });
  }

  novaAnalise(origem?: string): void {
    const ref = this.matDialog.open(InspecaoDialog, {
      data: { mode: 'create', origem }, width: 'min(760px, 100vw)', maxWidth: '100vw', height: '100dvh', maxHeight: '100dvh',
      position: { top: '0', right: '0' }, panelClass: 'nt-inspecao-drawer',
      backdropClass: 'nt-inspecao-backdrop',
      ariaLabel: 'Criar checklist do veículo',
    });
    ref.afterClosed().subscribe(result => { if (result?.changed) this.carregarInspecoes(); });
  }

  abrirInspecao(id: number): void {
    const ref = this.matDialog.open(InspecaoDialog, {
      data: { mode: 'detail', id }, width: 'min(900px, 100vw)', maxWidth: '100vw', height: '100dvh', maxHeight: '100dvh',
      position: { top: '0', right: '0' }, panelClass: 'nt-inspecao-drawer',
      backdropClass: 'nt-inspecao-backdrop',
      ariaLabel: `Inspeção ${id}`,
    });
    ref.afterClosed().subscribe(result => { if (result?.changed) this.carregarInspecoes(); });
  }

  tipoVeiculoTexto(tipo: string): string {
    return this.tiposVeiculo.find(opcao => opcao.value === tipo)?.label || tipo;
  }

  statusTexto(status: string): string { return ({ PENDENTE: 'Rascunho', EM_EXECUCAO: 'Em execução', EM_REVISAO: 'Em revisão', CONCLUIDA: 'Concluída', RECUSADA: 'Recusado' } as Record<string, string>)[status] || status; }

  contar(id: number, tipo: 'servico'|'produto'): number {
    const inspe = this.inspecoes.find(item => item.id === id);
    return tipo === 'servico' ? inspe?.totalServicos || 0 : inspe?.totalPecas || 0;
  }

  contarTemplate(id: number, tipo: 'servico'|'produto'): number {
    const modelo = this.modelos.find(item => item.id === id);
    return (modelo?.itens || []).filter(item => tipo === 'servico' ? !!item.servicoId : !!item.produtoId).length;
  }

  baixarChecklistEmBranco(): void {
    this.inspecaoService.checklistEmBranco().subscribe({
      next: blob => {
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a'); link.href = url; link.download = 'checklist-em-branco.pdf'; link.click();
        setTimeout(() => URL.revokeObjectURL(url), 0);
        this.messageService.add({ severity: 'success', summary: 'Checklist pronto', detail: 'O PDF foi gerado pelo JasperReports.' });
      },
      error: err => {
        this.messageService.add({ severity: 'error', summary: 'Falha ao gerar checklist', detail: this.mensagemErro(err, 'Não foi possível gerar o checklist em branco.') });
      },
    });
  }

  get tenantId(): string | number {
    const tenantId = this.storage.has('tenantId') ? this.storage.get('tenantId') : null;
    if (!tenantId || typeof tenantId === 'object' || !/^\d+$/.test(String(tenantId))) throw new Error('Contexto da empresa não encontrado.');
    return String(tenantId);
  }

  carregarChecklists(): void {
    this.loading = true;
    this.checklistService.list({ page: 0, size: 1000, sort: 'dsChecklist,asc' }).subscribe({
      next: page => {
        this.modelos = (page.content || []).map(c => ({
          id: c.id,
          titulo: c.dsChecklist,
          tipoVeiculo: c.tipoVeiculo || 'CARRO',
          exibirValoresCompartilhamento: c.exibirValoresCompartilhamento ?? false,
          itens: [],
          loading: true,
          loaded: false
        }));
        this.loading = false;

        // Carrega imediatamente os itens de cada checklist
        this.modelos.forEach(modelo => {
          this.itChecklistService.listPorChecklist(modelo.id).subscribe({
            next: itens => {
              modelo.itens = itens || [];
              modelo.loading = false;
              modelo.loaded = true;
              this.modelos = [...this.modelos];
            },
            error: () => {
              modelo.loading = false;
              modelo.loaded = false;
              this.modelos = [...this.modelos];
              this.messageService.add({ severity: 'error', summary: 'Falha ao carregar itens', detail: 'Não foi possível carregar os itens de um checklist. Tente novamente.' });
            }
          });
        });
      },
      error: (err) => {
        this.loading = false;
        this.messageService.add({ severity: 'error', summary: 'Falha ao carregar checklists', detail: this.mensagemErro(err, 'Não foi possível carregar os checklists.') });
      }
    });
  }

  novoChecklist(): void {
    const ref = this.dialogService.open(ChecklistModeloDialog, {
      header: 'Novo Checklist',
      width: '450px',
      closable: true,
      dismissableMask: true,
      styleClass: 'modern-dialog',
    });

    ref?.onClose?.subscribe((data: { titulo: string; tipoVeiculo: any; exibirValoresCompartilhamento: boolean } | undefined) => {
      const value = data?.titulo?.trim();
      if (value && data) {
        const dto: ChecklistRequest = { empresaId: Number(this.tenantId), dsChecklist: value, tipoVeiculo: data.tipoVeiculo, exibirValoresCompartilhamento: data.exibirValoresCompartilhamento };
        this.checklistService.create(dto).subscribe({
          next: created => {
            this.modelos = [{ id: created.id, titulo: created.dsChecklist, tipoVeiculo: created.tipoVeiculo, exibirValoresCompartilhamento: created.exibirValoresCompartilhamento, itens: [], loaded: true }, ...this.modelos];
            this.messageService.add({ severity: 'success', summary: 'Sucesso', detail: 'Checklist criado com sucesso' });
          },
          error: (err) => {
        this.messageService.add({ severity: 'error', summary: 'Falha ao criar checklist', detail: this.mensagemErro(err, 'Não foi possível criar o checklist.') });
          }
        });
      }
    });
  }

  editarModelo(index: number): void {
    const modelo = this.modelos[index];
    const ref = this.dialogService.open(ChecklistModeloDialog, {
      header: 'Editar Checklist',
      width: '450px',
      closable: true,
      dismissableMask: true,
      styleClass: 'modern-dialog',
      data: { titulo: modelo.titulo, tipoVeiculo: modelo.tipoVeiculo, exibirValoresCompartilhamento: modelo.exibirValoresCompartilhamento },
    });

    ref?.onClose?.subscribe((data: { titulo: string; tipoVeiculo: any; exibirValoresCompartilhamento: boolean } | undefined) => {
      const value = data?.titulo?.trim();
      if (value && data) {
        const dto: ChecklistRequest = { empresaId: Number(this.tenantId), dsChecklist: value, tipoVeiculo: data.tipoVeiculo, exibirValoresCompartilhamento: data.exibirValoresCompartilhamento };
        this.checklistService.update(modelo.id, dto).subscribe({
          next: updated => {
            this.modelos[index] = { ...modelo, titulo: updated.dsChecklist, tipoVeiculo: updated.tipoVeiculo, exibirValoresCompartilhamento: updated.exibirValoresCompartilhamento };
            this.modelos = [...this.modelos];
            this.messageService.add({ severity: 'success', summary: 'Sucesso', detail: 'Checklist atualizado com sucesso' });
          },
          error: (err) => {
            this.messageService.add({ severity: 'error', summary: 'Falha ao atualizar checklist', detail: this.mensagemErro(err, 'Não foi possível atualizar o checklist.') });
          }
        });
      }
    });
  }

  removerModelo(index: number): void {
    const modelo = this.modelos[index];
    this.confirmationService.confirm({
      title: 'Excluir Checklist',
      message: `Tem certeza que deseja excluir o checklist <span class="font-semibold text-slate-900">${modelo.titulo}</span>? Todos os itens vinculados também serão removidos.`,
      confirmText: 'Excluir Definitivamente',
      cancelText: 'Cancelar',
      type: 'danger',
      icon: 'warning'
    }).subscribe(confirmed => {
      if (confirmed) {
        this.checklistService.delete(modelo.id).subscribe({
          next: () => {
            this.modelos = this.modelos.filter((_, i) => i !== index);
            this.messageService.add({ severity: 'success', summary: 'Sucesso', detail: 'Checklist removido com sucesso' });
          },
          error: (err) => {
            this.messageService.add({ severity: 'error', summary: 'Falha ao excluir checklist', detail: this.mensagemErro(err, 'Não foi possível excluir o checklist. A inspeção pode ter histórico vinculado.') });
          }
        });
      }
    });
  }

  adicionarItem(modeloIndex: number): void {
    const ref = this.dialogService.open(ChecklistItemDialog, {
      header: 'Adicionar Item',
      width: '450px',
      closable: true,
      dismissableMask: true,
      styleClass: 'modern-dialog',
    });

    ref?.onClose?.subscribe((item: ItChecklistOsRequest | undefined) => {
      if (item?.dsItChecklist) {
        const modelo = this.modelos[modeloIndex];
        const dto: ItChecklistOsRequest = { ...item, checkListId: modelo.id };
        this.itChecklistService.create(dto).subscribe({
          next: created => {
            modelo.itens = [...(modelo.itens || []), created];
            this.modelos = [...this.modelos];
            this.messageService.add({ severity: 'success', summary: 'Sucesso', detail: 'Item adicionado com sucesso' });
          },
          error: (err) => {
            this.messageService.add({ severity: 'error', summary: 'Falha ao adicionar item', detail: this.mensagemErro(err, 'Não foi possível adicionar o item.') });
          }
        });
      }
    });
  }

  editarItem(modeloIndex: number, itemIndex: number): void {
    const modelo = this.modelos[modeloIndex];
    const atual = modelo.itens[itemIndex];
    const ref = this.dialogService.open(ChecklistItemDialog, {
      header: 'Editar Item',
      width: '450px',
      closable: true,
      dismissableMask: true,
      styleClass: 'modern-dialog',
      data: { descricao: atual?.dsItChecklist || '', prioridade: atual?.prioridade, produtoId: atual?.produtoId, servicoId: atual?.servicoId },
    });

    ref?.onClose?.subscribe((item: ItChecklistOsRequest | undefined) => {
      if (item?.dsItChecklist) {
        this.itChecklistService.update(atual.id, { ...item, checkListId: modelo.id }).subscribe({
          next: updated => {
            modelo.itens[itemIndex] = updated;
            modelo.itens = [...modelo.itens];
            this.modelos = [...this.modelos];
            this.messageService.add({ severity: 'success', summary: 'Sucesso', detail: 'Item atualizado com sucesso' });
          },
          error: (err) => {
            this.messageService.add({ severity: 'error', summary: 'Falha ao atualizar item', detail: this.mensagemErro(err, 'Não foi possível atualizar o item.') });
          }
        });
      }
    });
  }

  removerItem(modeloIndex: number, itemIndex: number): void {
    const modelo = this.modelos[modeloIndex];
    const item = modelo.itens[itemIndex];
    this.confirmationService.confirm({
      title: 'Excluir Item',
      message: `Tem certeza que deseja excluir o item <span class="font-semibold text-slate-900">${item.dsItChecklist}</span>?`,
      confirmText: 'Excluir Item',
      cancelText: 'Cancelar',
      type: 'danger',
      icon: 'delete'
    }).subscribe(confirmed => {
      if (confirmed) {
        this.itChecklistService.delete(item.id).subscribe({
          next: () => {
            modelo.itens = modelo.itens.filter((_, i) => i !== itemIndex);
            this.modelos = [...this.modelos];
            this.messageService.add({ severity: 'success', summary: 'Sucesso', detail: 'Item removido com sucesso' });
          },
          error: (err) => {
            this.messageService.add({ severity: 'error', summary: 'Falha ao excluir item', detail: this.mensagemErro(err, 'Não foi possível excluir o item.') });
          }
        });
      }
    });
  }

  abrir(index: any): void {
    const idx = typeof index === 'string' ? parseInt(index, 10) : index;
    const modelo = this.modelos[idx];
    if (!modelo || modelo.loaded) {
      return;
    }
    modelo.loading = true;
    this.itChecklistService.listPorChecklist(modelo.id).subscribe({
      next: itens => {
        modelo.itens = itens || [];
        modelo.loading = false;
        modelo.loaded = true;
        this.modelos = [...this.modelos];
      },
      error: () => {
        modelo.loading = false;
        this.messageService.add({ severity: 'error', summary: 'Falha ao carregar itens', detail: 'Não foi possível carregar os itens do checklist. Tente novamente.' });
      }
    });
  }

  private mensagemErro(err: any, fallback: string): string {
    if (err?.status === 0) return 'Sem conexão com o servidor. Verifique sua rede e tente novamente.';
    if (err?.status === 401) return 'Sua sessão expirou. Entre novamente para continuar.';
    if (err?.status === 403) return 'Seu usuário não tem permissão para executar esta ação.';
    if (err?.status === 404) return 'O registro não foi encontrado ou não está mais disponível.';
    const detail = err?.error?.message;
    if ((err?.status === 400 || err?.status === 409) && typeof detail === 'string' && detail.trim()) return detail.slice(0, 240);
    return fallback;
  }

  getItemText(item: ItChecklistOsResponse): string {
    return item?.dsItChecklist || '';
  }
}
