import { Component, inject, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { DynamicDialogModule, DialogService, DynamicDialogRef } from 'primeng/dynamicdialog';
import { InventarioItemDialog } from './inventario-item-dialog';
import { ItemInventarioDialog } from './item-inventario-dialog';
import { InventarioService, InventarioResponse, InventarioRequest } from './inventario.service';
import { ItemInventarioService, ItemInventarioRequest } from './item-inventario.service';
import { LocalStorageService } from '@shared/services/storage.service';
import { MatIconModule } from '@angular/material/icon';
import { ConfirmationService } from '@shared/services/confirmation.service';
import { MessageService } from 'primeng/api';
import { RouterModule } from '@angular/router';
import { ConfirmationDialogComponent } from '@shared/components';
import { NgxPermissionsService } from 'ngx-permissions';
import { environment } from '../../../../environments/environment';

@Component({
  selector: 'inventario',
  standalone: true,
  templateUrl: './inventario.html',
  styleUrls: ['./inventario.scss'],
  imports: [
    CommonModule,
    FormsModule,
    ButtonModule,
    InputTextModule,
    DynamicDialogModule,
    MatIconModule,
    RouterModule,
    ConfirmationDialogComponent
  ],
  providers: [DialogService],
})
export class Inventario implements OnInit, OnDestroy {
  private readonly dialogService = inject(DialogService);
  private readonly inventarioService = inject(InventarioService);
  private readonly itemService = inject(ItemInventarioService);
  private readonly storage = inject(LocalStorageService);
  private readonly confirmationService = inject(ConfirmationService);
  private readonly messageService = inject(MessageService);
  private readonly permissions = inject(NgxPermissionsService);

  get canCreate(): boolean {
    return environment.uxPreview || !!this.permissions.getPermission('ADMIN')
      || !!this.permissions.getPermission('perm_inventario_adicionar_inventario');
  }

  get canEdit(): boolean {
    return environment.uxPreview || !!this.permissions.getPermission('ADMIN')
      || !!this.permissions.getPermission('perm_inventario_editar_inventario');
  }

  get canDelete(): boolean {
    return environment.uxPreview || !!this.permissions.getPermission('ADMIN')
      || !!this.permissions.getPermission('perm_inventario_excluir_inventario');
  }

  dialogRef: DynamicDialogRef | null = null;

  itens: InventarioResponse[] = [];

  // Custom Pagination / Search
  searchTerm = '';
  page = 0;
  size = 10;
  totalRegistros = 0;
  loading = false;

  first = 0;
  rows = this.size;
  private searchTimeout?: ReturnType<typeof setTimeout>;

  ngOnInit() {
    this.load();
  }

  ngOnDestroy() {
    if (this.searchTimeout) clearTimeout(this.searchTimeout);
  }

  private getEmpresaId(): number {
    const stored = this.storage.has('tenantId') ? this.storage.get('tenantId') : null;
    const tenantValue = stored && typeof stored === 'object'
      ? (stored as { id?: number; empresaId?: number; tenantId?: number }).id
        ?? (stored as { empresaId?: number }).empresaId
        ?? (stored as { tenantId?: number }).tenantId
      : stored;
    const empresaId = Number(tenantValue);
    if (!Number.isSafeInteger(empresaId) || empresaId < 1) throw new Error('Sessão sem empresa ativa. Entre novamente.');
    return empresaId;
  }

  load() {
    this.loading = true;
    let empresaId: number;
    try {
      empresaId = this.getEmpresaId();
    } catch (error) {
      this.loading = false;
      this.itens = [];
      this.messageService.add({ severity: 'error', summary: 'Sessão indisponível', detail: error instanceof Error ? error.message : 'Entre novamente para consultar inventários.' });
      return;
    }
    this.inventarioService.listPorEmpresa(empresaId, {
      page: this.page,
      size: this.size,
      sort: ['dataInicio,desc', 'id,desc'],
      busca: this.searchTerm.trim() || undefined,
    }).subscribe({
      next: resp => {
        this.itens = resp.content || [];
        this.totalRegistros = resp.totalElements ?? this.itens.length;
        this.page = resp.number ?? this.page;
        this.first = this.page * this.rows;
        this.loading = false;
      },
      error: () => {
        this.loading = false;
        this.messageService.add({ severity: 'error', summary: 'Erro', detail: 'Erro ao carregar inventários.' });
      }
    });
  }

  // --- STATS GETTERS ---
  get totalInventarios() {
    return this.totalRegistros;
  }

  get totalEmAndamento() {
    return this.itens.filter(i => i.status === 'EM_ANDAMENTO' || i.status === 'PLANEJADO').length;
  }

  get totalConcluidos() {
    return this.itens.filter(i => i.status === 'FINALIZADO' || i.status === 'CANCELADO').length;
  }

  // --- FINANCIAL STATS ---
  get somaValorSistema() {
    return this.filteredItens.reduce((acc, i) => acc + (i.valorTotalSistema || 0), 0);
  }

  get somaValorContado() {
    return this.filteredItens.reduce((acc, i) => acc + (i.valorTotalContado || 0), 0);
  }

  get somaDiferencaValor() {
    return this.filteredItens.reduce((acc, i) => acc + (i.diferencaValor || 0), 0);
  }

  // --- FILTER & PAGINATION GETTERS ---
  get filteredItens() {
    return this.itens;
  }

  get paginatedItens() {
    return this.filteredItens;
  }

  get totalRecords() {
    return this.totalRegistros;
  }

  get rangeStart() {
    return this.totalRecords === 0 ? 0 : this.first + 1;
  }

  get rangeEnd() {
    return Math.min(this.first + this.rows, this.totalRecords);
  }

  onSearch() {
    this.page = 0;
    this.first = 0;
    if (this.searchTimeout) clearTimeout(this.searchTimeout);
    this.searchTimeout = setTimeout(() => this.load(), 250);
  }

  goPrev() {
    if (this.page === 0 || this.loading) return;
    this.page--;
    this.load();
  }

  goNext() {
    if (this.first + this.rows >= this.totalRecords || this.loading) return;
    this.page++;
    this.load();
  }

  // --- UTILS ---
  inicialLetter(nome: string): string {
    return nome ? nome.charAt(0).toUpperCase() : 'I';
  }

  // --- ACTIONS ---
  openAddDialog() {
    if (!this.canCreate) return;
    const ref = this.dialogService.open(InventarioItemDialog, {
      header: 'Novo Inventário',
      width: '800px',
      closable: true,
      dismissableMask: true,
      styleClass: 'modern-dialog'
    });
    if (ref) {
      this.dialogRef = ref;
      ref.onClose.subscribe(result => {
        if (result?.codigo && result?.descricao && result?.dataInicio) {
          const empresaId = this.getEmpresaId();
          const payload: InventarioRequest = {
            empresaId,
            codigo: String(result.codigo),
            descricao: String(result.descricao),
            tipoInventario: result.tipoInventario || 'GERAL',
            dataInicio: String(result.dataInicio),
            dataFim: result.dataFim || '',
            status: result.status || 'PLANEJADO',
            observacoes: result.observacoes || '',
          };
          this.inventarioService.create(payload).subscribe({
            next: (created) => {
              this.messageService.add({ severity: 'success', summary: 'Sucesso', detail: 'Inventário criado com sucesso' });
              this.load();
              if (created?.id) {
                this.openAddItems(created.id);
              }
            },
            error: () => this.messageService.add({ severity: 'error', summary: 'Erro', detail: 'Não foi possível criar o inventário. Verifique os campos e tente novamente.' })
          });
        } else if (result) {
          this.messageService.add({ severity: 'error', summary: 'Aviso', detail: 'Preencha Código, Descrição e Data de Início' });
        }
      });
    }
  }

  openAddItems(inventarioId: number) {
    if (!this.canCreate) return;
    const ref = this.dialogService.open(ItemInventarioDialog, {
      header: 'Adicionar itens ao inventário',
      width: '800px',
      closable: true,
      dismissableMask: true,
      data: { inventarioId }
    });
    if (ref) {
      ref.onClose.subscribe(result => {
        if (result?.inventarioId && result?.produtoId && result?.quantidadeSistema !== undefined) {
          const dto: ItemInventarioRequest = {
            inventarioId: Number(result.inventarioId),
            produtoId: Number(result.produtoId),
            localizacaoId: result.localizacaoId ? Number(result.localizacaoId) : undefined,
            loteNumero: result.loteNumero || '',
            quantidadeSistema: Number(result.quantidadeSistema),
            quantidadeContada: result.quantidadeContada !== null && result.quantidadeContada !== undefined ? Number(result.quantidadeContada) : undefined,
            valorUnitario: result.valorUnitario !== null && result.valorUnitario !== undefined ? Number(result.valorUnitario) : undefined,
            status: result.status,
            motivoDiferenca: result.motivoDiferenca || '',
            observacoes: result.observacoes || '',
            fotoComprovanteUrl: result.fotoComprovanteUrl || '',
          };
          this.itemService.create(dto).subscribe({
            next: () => {
              this.messageService.add({ severity: 'success', summary: 'Sucesso', detail: 'Item adicionado ao inventário' });
              this.load();
              if (result.continuar) {
                setTimeout(() => this.openAddItems(inventarioId), 0);
              }
            },
            error: () => this.messageService.add({ severity: 'error', summary: 'Erro', detail: 'Não foi possível adicionar o item. Verifique os dados e tente novamente.' })
          });
        }
      });
    }
  }

  edit(row: InventarioResponse) {
    if (!this.canEdit) return;
    const ref = this.dialogService.open(InventarioItemDialog, {
      header: 'Editar Inventário',
      width: '800px',
      closable: true,
      dismissableMask: true,
      styleClass: 'modern-dialog',
      data: {
        codigo: row.codigo,
        descricao: row.descricao,
        tipoInventario: row.tipoInventario,
        dataInicio: row.dataInicio,
        dataFim: row.dataFim,
        status: row.status,
        observacoes: row.observacoes || '',
      }
    });
    if (ref) {
      this.dialogRef = ref;
      ref.onClose.subscribe(result => {
        if (result?.codigo && result?.descricao && result?.dataInicio) {
          const empresaId = this.getEmpresaId();
          const payload: InventarioRequest = {
            empresaId,
            codigo: String(result.codigo),
            descricao: String(result.descricao),
            tipoInventario: result.tipoInventario || 'GERAL',
            dataInicio: String(result.dataInicio),
            dataFim: result.dataFim || '',
            status: result.status,
            observacoes: result.observacoes || '',
          };
          this.inventarioService.update(row.id, payload).subscribe({
            next: () => {
              this.messageService.add({ severity: 'success', summary: 'Sucesso', detail: 'Inventário atualizado com sucesso' });
              this.load();
            },
            error: () => this.messageService.add({ severity: 'error', summary: 'Erro', detail: 'Não foi possível atualizar o inventário. Verifique os campos e tente novamente.' })
          });
        }
      });
    }
  }

  remove(row: InventarioResponse) {
    if (!this.canDelete) return;
    this.confirmationService.confirm({
      title: 'Excluir Inventário',
      message: `Tem certeza que deseja excluir o inventário <span class="font-semibold text-slate-900">${row.codigo}</span>?`,
      confirmText: 'Excluir',
      cancelText: 'Cancelar',
      type: 'danger',
      icon: 'warning'
    }).subscribe(confirmed => {
      if (confirmed) {
        this.inventarioService.delete(row.id).subscribe({
          next: () => {
            this.messageService.add({ severity: 'success', summary: 'Sucesso', detail: 'Inventário apagado com sucesso' });
            if (this.first > 0 && this.itens.length === 1) {
              this.page = Math.max(0, this.page - 1);
            }
            this.load();
          },
          error: () => this.messageService.add({ severity: 'error', summary: 'Erro', detail: 'Não foi possível excluir o inventário.' })
        });
      }
    });
  }
}

