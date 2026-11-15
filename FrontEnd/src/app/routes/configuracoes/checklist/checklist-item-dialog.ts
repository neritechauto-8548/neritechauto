import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { DynamicDialogRef, DynamicDialogConfig } from 'primeng/dynamicdialog';
import { MatIconModule } from '@angular/material/icon';
import { MessageService } from 'primeng/api';
import { ProdutoService } from '../../produtos-servicos/produto.service';
import { ServicoService } from '../../produtos-servicos/servicos/servico.service';
import { ProdutoResponse } from '../../produtos-servicos/models/produto.models';
import { ServicoResponse } from '../../produtos-servicos/models/servico.models';

@Component({
  selector: 'app-checklist-item-dialog',
  standalone: true,
  imports: [CommonModule, FormsModule, ButtonModule, InputTextModule, MatIconModule],
  templateUrl: './checklist-item-dialog.html',
})
export class ChecklistItemDialog implements OnInit {
  descricao = '';
  isEdit = false;
  prioridade: 'ALTA' | 'MEDIA' | 'BAIXA' = 'ALTA';
  produtoId?: number;
  servicoId?: number;
  produtos: ProdutoResponse[] = [];
  servicos: ServicoResponse[] = [];

  constructor(
    private ref: DynamicDialogRef, 
    public config: DynamicDialogConfig,
    private messageService: MessageService,
    private produtoService: ProdutoService,
    private servicoService: ServicoService
  ) {}

  ngOnInit() {
    if (this.config?.data && this.config.data.descricao) {
      this.descricao = this.config.data.descricao;
      this.prioridade = this.config.data.prioridade || 'ALTA';
      this.produtoId = this.config.data.produtoId;
      this.servicoId = this.config.data.servicoId;
      this.isEdit = true;
    }
    this.produtoService.list({ size: 500, ativo: true }).subscribe({ next: page => this.produtos = page.content || [], error: () => this.produtos = [] });
    this.servicoService.list({ size: 500, ativo: true }).subscribe({ next: page => this.servicos = page.content || [], error: () => this.servicos = [] });
  }

  cancelar(): void {
    this.ref.close();
  }

  salvar(): void {
    const value = this.descricao.trim();
    if (!value) {
      this.messageService.add({ severity: 'error', summary: 'Validação', detail: 'A descrição do item de checklist é obrigatória.' });
      return;
    }
    if (value.length < 2) {
      this.messageService.add({ severity: 'error', summary: 'Validação', detail: 'A descrição do item de checklist deve ter pelo menos 2 caracteres.' });
      return;
    }
    this.ref.close({ dsItChecklist: value, prioridade: this.prioridade, produtoId: this.produtoId, servicoId: this.servicoId });
  }
}
