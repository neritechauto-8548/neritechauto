import { CommonModule } from '@angular/common';
import { Component, Inject, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NivelCombustivel, getNivelCombustivelOptions } from '../../os/models/os.models';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MessageService } from 'primeng/api';
import { catchError, of } from 'rxjs';
import { ChecklistService, ChecklistResponse } from './checklist.service';
import { ChecklistInspecaoService, CriarInspecaoRequest, InspecaoDetalhe, InspecaoItem, VeiculoInspecaoOpcao } from './checklist-inspecao.service';
import { ConfirmationService } from '@shared/services/confirmation.service';
import { checklistCompativelComVeiculo } from './checklist-types';

export interface InspecaoDialogData { mode: 'create' | 'detail'; id?: number; origem?: string; }

@Component({
  selector: 'app-inspecao-dialog',
  standalone: true,
  imports: [CommonModule, FormsModule, MatDialogModule],
  templateUrl: './inspecao-dialog.html',
  styleUrl: './inspecao-dialog.scss',
})
export class InspecaoDialog implements OnInit {
  private readonly api = inject(ChecklistInspecaoService);
  private readonly templatesApi = inject(ChecklistService);
  private readonly message = inject(MessageService);
  private readonly confirmation = inject(ConfirmationService);

  loading = false;
  saving = false;
  erro = '';
  buscaVeiculo = '';
  veiculos: VeiculoInspecaoOpcao[] = [];
  selecionado?: VeiculoInspecaoOpcao;
  templates: ChecklistResponse[] = [];
  templateId?: number;
  origem = 'VEICULO';
  prioridade = 'NORMAL';
  inspetor = '';
  revisor = '';
  prazo = '';
  visibilidade = 'INTERNA';
  observacoes = '';
  detalhe?: InspecaoDetalhe;
  novoItem = '';
  quilometragemEntrada: number | null = null;
  nivelCombustivelEntrada: NivelCombustivel | null = null;
  niveisCombustivel = getNivelCombustivelOptions();
  prioridadeNovoItem = 'ALTA';
  compartilharUrl = '';
  itemEditando?: number;

  get finalizada(): boolean {
    return ['CONCLUIDA', 'RECUSADA'].includes(this.detalhe?.inspecao.status || '');
  }

  constructor(@Inject(MAT_DIALOG_DATA) readonly data: InspecaoDialogData, private readonly ref: MatDialogRef<InspecaoDialog>) {}

  ngOnInit(): void {
    if (this.data.mode === 'create') { this.origem = this.data.origem || this.origem; this.carregarOpcoes(); }
    else if (this.data.id) this.carregarDetalhe();
  }

  carregarOpcoes(): void {
    this.loading = true; this.erro = '';
    this.api.veiculos(this.buscaVeiculo).subscribe({
      next: rows => { this.veiculos = rows; this.loading = false; },
      error: err => { this.erro = this.mensagemErro(err, 'Não foi possível carregar os veículos.'); this.message.add({ severity: 'error', summary: 'Falha ao carregar veículos', detail: this.erro }); this.loading = false; },
    });
    this.templatesApi.list({ page: 0, size: 500, sort: 'dsChecklist,asc' }).subscribe({
      next: page => this.templates = page.content || [],
      error: err => { this.erro = this.mensagemErro(err, 'Não foi possível carregar os templates.'); this.message.add({ severity: 'error', summary: 'Falha ao carregar templates', detail: this.erro }); },
    });
  }

  carregarDetalhe(): void {
    if (!this.data.id) return;
    this.loading = true; this.erro = '';
    this.api.obter(this.data.id).subscribe({
      next: detail => { this.detalhe = detail; this.loading = false; },
      error: err => { this.erro = this.mensagemErro(err, 'Não foi possível abrir a inspeção.'); this.message.add({ severity: 'error', summary: 'Falha ao abrir inspeção', detail: this.erro }); this.loading = false; },
    });
  }

  buscarVeiculos(): void { this.selecionado = undefined; this.carregarOpcoes(); }

  modelosCompativeis(): ChecklistResponse[] {
    if (!this.selecionado) return this.templates;
    return this.templates.filter(item => checklistCompativelComVeiculo(item.tipoVeiculo, this.selecionado?.tipoVeiculo || ''));
  }

  statusTexto(status: string): string { return ({ PENDENTE: 'Rascunho', EM_EXECUCAO: 'Em execução', EM_REVISAO: 'Em revisão', CONCLUIDA: 'Concluída', RECUSADA: 'Recusado' } as Record<string, string>)[status] || status; }

  criar(): void {
    if (!this.selecionado || !this.templateId || !this.inspetor.trim()) {
      this.erro = 'Selecione um veículo, um checklist e informe o inspetor.'; return;
    }
    const request: CriarInspecaoRequest = {
      veiculoId: this.selecionado.id, checklistId: this.templateId, origem: this.origem,
      prioridade: this.prioridade, inspetor: this.inspetor.trim(), revisor: this.revisor.trim() || undefined,
      prazo: this.prazo ? new Date(this.prazo).toISOString() : undefined,
      visibilidade: this.visibilidade, observacoes: this.observacoes.trim() || undefined,
    };
    this.saving = true; this.erro = '';
    this.api.criar(request).subscribe({
      next: detail => { this.message.add({ severity: 'success', summary: 'Inspeção criada', detail: `Inspeção #${detail.inspecao.id} criada com os itens do template.` }); this.ref.close({ changed: true, id: detail.inspecao.id }); },
      error: err => { this.erro = this.mensagemErro(err, 'Não foi possível criar a inspeção.'); this.message.add({ severity: 'error', summary: 'Falha ao criar inspeção', detail: this.erro }); this.saving = false; },
    });
  }

  salvarItem(item: InspecaoItem): void {
    if (!this.detalhe) return;
    this.itemEditando = item.id;
    this.api.atualizarItem(this.detalhe.inspecao.id, item.id, { resultado: item.resultado, observacao: item.observacao }).subscribe({
      next: updated => { Object.assign(item, updated); this.itemEditando = undefined; this.message.add({ severity: 'success', summary: 'Item salvo', detail: 'A verificação foi atualizada.' }); this.carregarDetalhe(); },
      error: err => { this.itemEditando = undefined; this.message.add({ severity: 'error', summary: 'Erro ao salvar', detail: this.mensagemErro(err, 'Não foi possível salvar o item.') }); },
    });
  }

  adicionarItem(): void {
    if (!this.detalhe || !this.novoItem.trim()) return;
    this.api.adicionarItem(this.detalhe.inspecao.id, { descricao: this.novoItem.trim(), prioridade: this.prioridadeNovoItem }).subscribe({
      next: () => { this.novoItem = ''; this.carregarDetalhe(); this.message.add({ severity: 'success', summary: 'Item adicionado', detail: 'O item foi incluído nesta inspeção.' }); },
      error: err => this.message.add({ severity: 'error', summary: 'Erro ao adicionar', detail: this.mensagemErro(err, 'Não foi possível adicionar o item.') }),
    });
  }

  removerItem(item: InspecaoItem): void {
    if (!this.detalhe) return;
    this.confirmation.confirm({ title: 'Remover item da inspeção', message: `O item <strong>${this.escapar(item.descricao)}</strong> será removido desta inspeção.`, confirmText: 'Remover item', cancelText: 'Cancelar', type: 'danger', icon: 'delete' }).subscribe(ok => {
      if (!ok || !this.detalhe) return;
      this.api.removerItem(this.detalhe.inspecao.id, item.id).subscribe({ next: () => { this.carregarDetalhe(); this.message.add({ severity: 'success', summary: 'Item removido', detail: 'O item foi removido.' }); }, error: err => this.message.add({ severity: 'error', summary: 'Erro ao remover', detail: this.mensagemErro(err, 'Não foi possível remover o item.') }) });
    });
  }

  anexar(item: InspecaoItem, event: Event): void {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file || !this.detalhe) return;
    this.api.adicionarEvidencia(this.detalhe.inspecao.id, item.id, file).subscribe({
      next: () => { this.message.add({ severity: 'success', summary: 'Evidência anexada', detail: 'A imagem foi salva na inspeção.' }); this.carregarDetalhe(); },
      error: err => this.message.add({ severity: 'error', summary: 'Erro ao anexar', detail: this.mensagemErro(err, 'A imagem não pôde ser salva.') }),
    });
    (event.target as HTMLInputElement).value = '';
  }

  compartilhar(): void {
    if (!this.detalhe) return;
    this.api.compartilhar(this.detalhe.inspecao.id).subscribe({
      next: result => { this.compartilharUrl = result.url; this.message.add({ severity: 'success', summary: 'Link gerado', detail: 'O link expira em 24 horas.' }); },
      error: err => this.message.add({ severity: 'error', summary: 'Erro ao compartilhar', detail: this.mensagemErro(err, 'Não foi possível gerar o link.') }),
    });
  }

  copiarLink(): void {
    if (!this.compartilharUrl) return;
    navigator.clipboard.writeText(this.compartilharUrl).then(() => this.message.add({ severity: 'success', summary: 'Link copiado', detail: 'O link está na área de transferência.' })).catch(() => this.message.add({ severity: 'error', summary: 'Não foi possível copiar', detail: 'Selecione e copie o endereço manualmente.' }));
  }

  fecharInspecao(modo: 'SEM_REGISTRO'|'ORDEM_SERVICO'): void {
    if (!this.detalhe) return;
    const id = this.detalhe.inspecao.id;
    this.confirmation.confirm({ title: 'Fechar checklist', message: modo === 'ORDEM_SERVICO' ? 'A inspeção será encerrada e uma ordem de serviço será criada para o veículo.' : 'A inspeção será encerrada sem gerar outro registro.', confirmText: 'Finalizar checklist', cancelText: 'Cancelar', type: 'warning', icon: 'check' }).subscribe(ok => {
      if (!ok) return;
      const dadosOs = modo === 'ORDEM_SERVICO' ? {
        quilometragemEntrada: this.quilometragemEntrada,
        nivelCombustivelEntrada: this.nivelCombustivelEntrada
      } : undefined;
      this.api.fechar(id, modo, dadosOs).subscribe({ next: result => { this.message.add({ severity: 'success', summary: 'Checklist fechado', detail: result.numeroOrdemServico ? `Ordem de serviço ${result.numeroOrdemServico} criada.` : 'A inspeção foi encerrada.' }); this.ref.close({ changed: true }); }, error: err => this.message.add({ severity: 'error', summary: 'Erro ao fechar', detail: this.mensagemErro(err, 'Não foi possível fechar a inspeção.') }) });
    });
  }

  textoTipo(tipo: string): string { return ({ CARRO:'Carro', HATCH:'Hatch', SEDAN:'Sedan', SUV:'SUV', PICKUP:'Pickup', MOTO:'Moto', MOTO_NAKED:'Moto Naked', MOTO_SCOOTER:'Moto Scooter', MOTO_ESPORTIVA:'Moto Esportiva', MOTO_OFF_ROAD:'Moto Off-Road', CAMINHAO:'Caminhão', CAMINHAO_BAU:'Caminhão Baú', UTILITARIO:'Utilitário', OUTRO:'Outro' } as Record<string,string>)[tipo] || tipo; }
  fechar(): void { this.ref.close(); }
  private mensagemErro(err: any, fallback: string): string {
    if (err?.status === 0) return 'Sem conexão com o servidor. Verifique sua rede e tente novamente.';
    if (err?.status === 401) return 'Sua sessão expirou. Entre novamente para continuar.';
    if (err?.status === 403) return 'Seu usuário não tem permissão para executar esta ação.';
    if (err?.status === 404) return 'A inspeção ou o registro solicitado não foi encontrado.';
    const detail = err?.error?.message || err?.error?.detail;
    if ([400, 409, 422].includes(err?.status) && typeof detail === 'string' && detail.trim()) return detail.slice(0, 240);
    return fallback;
  }
  private escapar(value: string): string { return value.replace(/[&<>"']/g, char => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[char] as string)); }
}
