import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { TextareaModule } from 'primeng/textarea';
import { ButtonModule } from 'primeng/button';
import { MatIconModule } from '@angular/material/icon';
import { DynamicDialogRef, DynamicDialogConfig } from 'primeng/dynamicdialog';
import { StatusItemInventario, ItemInventarioResponse } from './item-inventario.service';
import { ProdutoService } from '../../produtos-servicos/produto.service';
import { ProdutoResponse } from '../../produtos-servicos/models/produto.models';
import { LocalizacaoEstoqueService, LocalizacaoEstoqueResponse } from './localizacao-estoque.service';
import { LocalStorageService } from '@shared/services/storage.service';
import { MessageService } from 'primeng/api';

@Component({
  selector: 'item-inventario-dialog',
  standalone: true,
  templateUrl: './item-inventario-dialog.html',
  imports: [CommonModule, FormsModule, InputTextModule, SelectModule, TextareaModule, ButtonModule, MatIconModule],
})
export class ItemInventarioDialog implements OnInit {
  private readonly produtoService = inject(ProdutoService);
  private readonly localizacaoEstoqueService = inject(LocalizacaoEstoqueService);
  private readonly storage = inject(LocalStorageService);
  private readonly messageService = inject(MessageService);

  constructor(public ref: DynamicDialogRef, public config: DynamicDialogConfig) {}

  inventarioId: number = this.config.data?.inventarioId ?? 0;
  itemParaEditar: ItemInventarioResponse | null = this.config.data?.item || null;
  produtos: ProdutoResponse[] = [];
  localizacoes: LocalizacaoEstoqueResponse[] = [];

  form = {
    produtoId: this.itemParaEditar?.produtoId || (null as number | null),
    localizacaoId: this.itemParaEditar?.localizacaoId || (null as number | null),
    loteNumero: this.itemParaEditar?.loteNumero || '',
    quantidadeSistema: this.itemParaEditar?.quantidadeSistema ?? null,
    quantidadeContada: this.itemParaEditar?.quantidadeContada !== undefined ? this.itemParaEditar.quantidadeContada : null,
    valorUnitario: this.itemParaEditar?.valorUnitario !== undefined ? this.itemParaEditar.valorUnitario : null,
    status: this.itemParaEditar?.status || ('PENDENTE' as StatusItemInventario),
    motivoDiferenca: this.itemParaEditar?.motivoDiferenca || '',
    observacoes: this.itemParaEditar?.observacoes || '',
    fotoComprovanteUrl: this.itemParaEditar?.fotoComprovanteUrl || '',
  };

  statusOptions = [
    { label: 'PENDENTE', value: 'PENDENTE' },
    { label: 'CONTADO', value: 'CONTADO' },
    ...(this.itemParaEditar ? [{ label: 'CONFERIDO', value: 'CONFERIDO' }] : []),
    ...(this.itemParaEditar?.status === 'AJUSTADO' ? [{ label: 'AJUSTADO (somente leitura)', value: 'AJUSTADO', disabled: true }] : []),
  ];

  ngOnInit() {
    const stored = this.storage.has('tenantId') ? this.storage.get('tenantId') : null;
    const tenantValue = stored && typeof stored === 'object'
      ? (stored as { id?: number; empresaId?: number; tenantId?: number }).id
        ?? (stored as { empresaId?: number }).empresaId
        ?? (stored as { tenantId?: number }).tenantId
      : stored;
    const empresaId = Number(tenantValue);
    if (!Number.isSafeInteger(empresaId) || empresaId < 1) {
      this.messageService.add({ severity: 'error', summary: 'Sessão indisponível', detail: 'Entre novamente para carregar produtos e localizações.' });
      return;
    }

    this.produtoService.list({ size: 1000, sort: 'nome,asc' }).subscribe({
      next: page => this.produtos = page.content || [],
      error: () => this.messageService.add({ severity: 'error', summary: 'Erro', detail: 'Não foi possível carregar os produtos disponíveis.' }),
    });
    this.localizacaoEstoqueService.listAtivasPorEmpresa(empresaId, { size: 1000, sort: 'descricao,asc' }).subscribe({
      next: page => this.localizacoes = page.content || [],
      error: () => this.messageService.add({ severity: 'error', summary: 'Erro', detail: 'Não foi possível carregar as localizações de estoque.' }),
    });
  }

  cancelar() {
    this.ref.close(null);
  }

  salvar(fechar: boolean) {
    this.ref.close({ ...this.form, inventarioId: this.inventarioId, continuar: !fechar });
  }
}
