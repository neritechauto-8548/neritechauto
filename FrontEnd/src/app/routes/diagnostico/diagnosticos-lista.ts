import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MessageService } from 'primeng/api';
import { forkJoin } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ConfirmationService } from '@shared/services/confirmation.service';
import { Diagnostico, DiagnosticoApi } from './diagnostico.service';
import { DiagnosticoFormDialog } from './diagnostico-form-dialog';

interface VeiculoResumo { id: number; clienteId: number; clienteNome?: string; placa: string; chassi?: string; marcaNome?: string; modeloNome?: string; anoModelo?: number; }
interface LinhaDiagnostico { registro: Diagnostico; clienteNome: string; placa: string; veiculo: string; }

@Component({
  standalone: true,
  selector: 'app-diagnosticos-lista',
  imports: [CommonModule, FormsModule, MatDialogModule, MatIconModule],
  templateUrl: './diagnosticos-lista.html',
  styleUrl: './diagnosticos-lista.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DiagnosticosLista implements OnInit {
  private readonly api = inject(DiagnosticoApi);
  private readonly http = inject(HttpClient);
  private readonly dialog = inject(MatDialog);
  private readonly router = inject(Router);
  private readonly messages = inject(MessageService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly confirm = inject(ConfirmationService);
  private readonly base = `${environment.baseUrl}/v1/veiculos`;

  linhas: LinhaDiagnostico[] = [];
  busca = '';
  dataInicio = '';
  dataFim = '';
  filtroVisivel = false;
  colunasVisiveis = false;
  carregando = false;
  erro = '';
  colunas = { cliente: true, criacao: true, entrada: true, placa: true };

  get filtradas(): LinhaDiagnostico[] {
    const termo = this.busca.trim().toLocaleLowerCase('pt-BR');
    return this.linhas.filter(l => {
      const correspondencia = !termo || [l.clienteNome, l.placa, l.veiculo, String(l.registro.id)].some(v => v.toLocaleLowerCase('pt-BR').includes(termo));
      const entrada = l.registro.dataEntrada?.slice(0, 10) || '';
      return correspondencia && (!this.dataInicio || entrada >= this.dataInicio) && (!this.dataFim || entrada <= this.dataFim);
    });
  }

  ngOnInit(): void { this.carregar(); }

  carregar(): void {
    this.carregando = true;
    this.erro = '';
    forkJoin({ diagnosticos: this.api.listar(), veiculos: this.http.get<VeiculoResumo[]>(this.base) }).subscribe({
      next: ({ diagnosticos, veiculos }) => {
        const porId = new Map(veiculos.map(v => [v.id, v]));
        this.linhas = diagnosticos.content.map(registro => {
          const v = porId.get(registro.veiculoId);
          return { registro, clienteNome: v?.clienteNome || 'Cliente não identificado', placa: v?.placa || '—', veiculo: [v?.marcaNome, v?.modeloNome].filter(Boolean).join(' ') || 'Veículo' };
        });
        this.carregando = false;
        this.cdr.markForCheck();
      },
      error: () => { this.erro = 'Não foi possível carregar os diagnósticos. Verifique seu acesso e tente novamente.'; this.carregando = false; this.cdr.markForCheck(); },
    });
  }

  novo(): void {
    const ref = this.dialog.open(DiagnosticoFormDialog, {
      panelClass: ['diagnostico-drawer-container'], width: 'min(760px, 100vw)', maxWidth: '100vw', height: '100dvh',
      position: { top: '0', right: '0' }, data: null, autoFocus: 'first-tabbable', ariaLabelledBy: 'diagnostico-dialog-title',
    });
    ref.afterClosed().subscribe(created => { if (created) { this.carregar(); this.messages.add({ severity: 'success', summary: 'Diagnóstico criado', detail: 'O registro foi salvo.' }); } });
  }

  abrir(linha: LinhaDiagnostico): void { void this.router.navigate(['/diagnostico', linha.registro.id]); }

  alternarPublicacaoPortal(event: Event, linha: LinhaDiagnostico): void {
    event.stopPropagation();
    const publicar = !linha.registro.portalPublicado;
    this.confirm.confirm({
      title: publicar ? 'Disponibilizar no Portal' : 'Retirar do Portal',
      message: publicar
        ? `O diagnóstico de <strong>${linha.clienteNome}</strong> ficará visível para o cliente vinculado a esta OS.`
        : `O diagnóstico de <strong>${linha.clienteNome}</strong> deixará de aparecer no Portal.`,
      confirmText: publicar ? 'Disponibilizar' : 'Retirar', cancelText: 'Cancelar', type: publicar ? 'warning' : 'danger', icon: 'visibility',
    }).subscribe(ok => {
      if (!ok) return;
      this.api.atualizarPublicacaoPortal(linha.registro.id, publicar).subscribe({
        next: registro => {
          this.linhas = this.linhas.map(item => item.registro.id === registro.id ? { ...item, registro } : item);
          this.cdr.markForCheck();
          this.messages.add({ severity: 'success', summary: publicar ? 'Diagnóstico disponibilizado' : 'Publicação retirada' });
        },
        error: () => {
          this.messages.add({ severity: 'error', summary: 'Não foi possível alterar a publicação', detail: 'Confirme se o diagnóstico está vinculado a uma OS e possui um problema descrito.' });
        },
      });
    });
  }

  excluir(event: Event, linha: LinhaDiagnostico): void {
    event.stopPropagation();
    this.confirm.confirm({
      title: 'Excluir diagnóstico', message: `Deseja excluir o diagnóstico de <strong>${linha.clienteNome}</strong>?`,
      confirmText: 'Excluir', cancelText: 'Cancelar', type: 'danger', icon: 'delete',
    }).subscribe(ok => {
      if (!ok) return;
      this.api.excluir(linha.registro.id).subscribe({
        next: () => { this.linhas = this.linhas.filter(x => x.registro.id !== linha.registro.id); this.cdr.markForCheck(); this.messages.add({ severity: 'success', summary: 'Diagnóstico excluído' }); },
        error: () => { this.cdr.markForCheck(); this.messages.add({ severity: 'error', summary: 'Falha ao excluir', detail: 'O diagnóstico não foi removido.' }); },
      });
    });
  }

  data(valor?: string | null): string { return valor ? new Intl.DateTimeFormat('pt-BR').format(new Date(valor)) : '—'; }
}
