import { ChangeDetectionStrategy, ChangeDetectorRef, Component, Inject, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MessageService } from 'primeng/api';
import { environment } from '../../../environments/environment';
import { Diagnostico, DiagnosticoApi, DiagnosticoRequest } from './diagnostico.service';
import { ProdutoService } from '../produtos-servicos/produto.service';
import { VeiculoResponse } from '../veiculo/models/veiculo.models';
import { ProdutoResponse } from '../produtos-servicos/models/produto.models';

interface PecaDiagnostico { id: number; descricao: string; situacao: 'OK' | 'SUBSTITUIR' | 'REPARAR'; }

@Component({
  standalone: true,
  selector: 'app-diagnostico-form-dialog',
  imports: [CommonModule, FormsModule, MatDialogModule, MatIconModule],
  templateUrl: './diagnostico-form-dialog.html',
  styleUrl: './diagnostico-form-dialog.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DiagnosticoFormDialog implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly api = inject(DiagnosticoApi);
  private readonly produtosApi = inject(ProdutoService);
  private readonly messages = inject(MessageService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly base = `${environment.baseUrl}/v1/veiculos`;
  readonly dialogRef = inject(MatDialogRef<DiagnosticoFormDialog>);

  etapa = 1;
  tipoBusca: 'placa' | 'chassi' = 'placa';
  buscaVeiculo = '';
  veiculos: VeiculoResponse[] = [];
  selecionado?: VeiculoResponse;
  buscaPeca = '';
  pecasCatalogo: ProdutoResponse[] = [];
  pecasSelecionadas: PecaDiagnostico[] = [];
  dataEntrada = this.dataAtualLocal();
  relatoCliente = '';
  carregando = false;
  salvando = false;

  constructor(@Inject(MAT_DIALOG_DATA) readonly dados: Diagnostico | null) {}

  get veiculosFiltrados(): VeiculoResponse[] {
    const q = this.buscaVeiculo.trim().toLocaleLowerCase('pt-BR');
    if (!q) return this.veiculos.slice(0, 8);
    return this.veiculos.filter(v => `${v.placa} ${v.chassi || ''} ${v.marcaNome || ''} ${v.modeloNome || ''} ${v.clienteNome || ''}`.toLocaleLowerCase('pt-BR').includes(q)).slice(0, 8);
  }

  get pecasFiltradas(): ProdutoResponse[] {
    const q = this.buscaPeca.trim().toLocaleLowerCase('pt-BR');
    return this.pecasCatalogo.filter(p => !q || `${p.nome} ${p.codigoInterno} ${p.marca || ''}`.toLocaleLowerCase('pt-BR').includes(q)).slice(0, 30);
  }

  ngOnInit(): void {
    this.carregando = true;
    this.http.get<VeiculoResponse[]>(this.base).subscribe({
      next: xs => {
        this.veiculos = xs;
        this.carregando = false;
        this.cdr.markForCheck();
        if (this.dados) {
          this.selecionado = xs.find(v => v.id === this.dados?.veiculoId);
          this.buscaVeiculo = this.selecionado?.placa || '';
          this.dataEntrada = this.dataParaInput(this.dados.dataEntrada);
          this.relatoCliente = this.dados.relatoCliente || '';
          try { this.pecasSelecionadas = JSON.parse(this.dados.pecasNecessarias || '[]'); } catch { this.pecasSelecionadas = []; }
          this.etapa = 2;
        }
      },
      error: () => { this.carregando = false; this.cdr.markForCheck(); this.messages.add({ severity: 'error', summary: 'Falha na consulta', detail: 'Não foi possível buscar os veículos desta empresa.' }); },
    });
  }

  selecionar(v: VeiculoResponse): void { this.selecionado = v; this.buscaVeiculo = v.placa; }

  continuarVeiculo(): void {
    if (!this.selecionado) return;
    this.etapa = 2;
  }

  continuarDados(): void {
    if (!this.dataEntrada) { this.messages.add({ severity: 'warn', summary: 'Informe a data de entrada' }); return; }
    this.etapa = 3;
    this.produtosApi.list({ page: 0, size: 1000, tipoProduto: 'PECA', ativo: true }).subscribe({
      next: page => { this.pecasCatalogo = (page.content || []).filter(p => p.disponivelDiagnostico); this.cdr.markForCheck(); },
      error: () => this.messages.add({ severity: 'error', summary: 'Falha ao carregar peças', detail: 'Não foi possível consultar o catálogo.' }),
    });
  }

  alternarPeca(peca: ProdutoResponse): void {
    const atual = this.pecasSelecionadas.findIndex(p => p.id === peca.id);
    if (atual >= 0) this.pecasSelecionadas = this.pecasSelecionadas.filter(p => p.id !== peca.id);
    else this.pecasSelecionadas = [...this.pecasSelecionadas, { id: peca.id, descricao: peca.nome, situacao: 'OK' }];
  }

  atualizarSituacao(id: number, situacao: PecaDiagnostico['situacao']): void {
    this.pecasSelecionadas = this.pecasSelecionadas.map(p => p.id === id ? { ...p, situacao } : p);
  }

  estaSelecionada(id: number): boolean { return this.pecasSelecionadas.some(p => p.id === id); }
  situacaoPeca(id: number): PecaDiagnostico['situacao'] { return this.pecasSelecionadas.find(p => p.id === id)?.situacao || 'OK'; }

  salvar(): void {
    if (!this.selecionado || !this.dataEntrada) return;
    const payload: DiagnosticoRequest = {
      veiculoId: this.selecionado.id,
      dataEntrada: this.dataEntrada.length === 16 ? `${this.dataEntrada}:00` : this.dataEntrada,
      relatoCliente: this.relatoCliente.trim() || undefined,
      pecasNecessarias: JSON.stringify(this.pecasSelecionadas),
    };
    this.salvando = true;
    const request = this.dados ? this.api.atualizar(this.dados.id, payload) : this.api.criar(payload);
    request.subscribe({
      next: registro => { this.salvando = false; this.cdr.markForCheck(); this.dialogRef.close(registro); },
      error: () => { this.salvando = false; this.cdr.markForCheck(); this.messages.add({ severity: 'error', summary: 'Não foi possível salvar', detail: 'Confira o veículo selecionado e as permissões do seu usuário.' }); },
    });
  }

  formatarVeiculo(v: VeiculoResponse): string { return [v.marcaNome, v.modeloNome, v.anoModelo].filter(Boolean).join(' '); }
  fechar(): void { this.dialogRef.close(); }
  private dataAtualLocal(): string {
    const d = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }
  private dataParaInput(valor: string): string { return valor ? valor.slice(0, 16) : this.dataAtualLocal(); }
}
