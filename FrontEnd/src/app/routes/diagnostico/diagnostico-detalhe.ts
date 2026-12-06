import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MessageService } from 'primeng/api';
import { environment } from '../../../environments/environment';
import { Diagnostico, DiagnosticoApi } from './diagnostico.service';
import { DiagnosticoFormDialog } from './diagnostico-form-dialog';
import { VeiculoResponse } from '../veiculo/models/veiculo.models';

interface PecaDiagnostico { id: number; descricao: string; situacao: string; }

@Component({
  standalone: true,
  selector: 'app-diagnostico-detalhe',
  imports: [CommonModule, RouterLink, MatDialogModule, MatIconModule],
  templateUrl: './diagnostico-detalhe.html',
  styleUrl: './diagnostico-detalhe.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DiagnosticoDetalhe implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly api = inject(DiagnosticoApi);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly http = inject(HttpClient);
  private readonly dialog = inject(MatDialog);
  private readonly messages = inject(MessageService);
  private readonly vehicleBase = `${environment.baseUrl}/v1/veiculos`;
  registro?: Diagnostico;
  veiculo?: VeiculoResponse;
  pecas: PecaDiagnostico[] = [];
  carregando = true;
  erro = '';

  ngOnInit(): void { this.carregar(); }
  carregar(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    if (!Number.isSafeInteger(id) || id <= 0) { this.erro = 'Identificador inválido.'; this.carregando = false; return; }
    this.api.obter(id).subscribe({
      next: registro => {
        this.registro = registro;
        try { this.pecas = JSON.parse(registro.pecasNecessarias || '[]'); } catch { this.pecas = []; }
        this.http.get<VeiculoResponse>(`${this.vehicleBase}/${registro.veiculoId}`).subscribe({
          next: veiculo => { this.veiculo = veiculo; this.carregando = false; this.cdr.markForCheck(); },
          error: () => { this.erro = 'Não foi possível carregar o veículo associado.'; this.carregando = false; this.cdr.markForCheck(); },
        });
      },
      error: () => { this.erro = 'Não foi possível abrir este diagnóstico.'; this.carregando = false; this.cdr.markForCheck(); },
    });
  }

  editar(): void {
    if (!this.registro) return;
    const ref = this.dialog.open(DiagnosticoFormDialog, {
      panelClass: ['diagnostico-drawer-container'], width: 'min(760px, 100vw)', maxWidth: '100vw', height: '100dvh',
      position: { top: '0', right: '0' }, data: this.registro, ariaLabelledBy: 'diagnostico-dialog-title',
    });
    ref.afterClosed().subscribe(saved => { if (saved) { this.carregando = true; this.carregar(); this.messages.add({ severity: 'success', summary: 'Diagnóstico atualizado' }); } });
  }

  baixarPdf(): void {
    if (!this.registro) return;
    this.api.relatorioPdf(this.registro.id).subscribe({
      next: pdf => {
        const url = URL.createObjectURL(pdf);
        const link = document.createElement('a');
        link.href = url;
        link.download = `diagnostico-${this.registro?.id}.pdf`;
        link.click();
        URL.revokeObjectURL(url);
      },
      error: () => this.messages.add({ severity: 'error', summary: 'Falha ao gerar PDF', detail: 'Não foi possível gerar o relatório deste diagnóstico.' }),
    });
  }

  data(valor?: string): string { return valor ? new Intl.DateTimeFormat('pt-BR', { dateStyle:'short', timeStyle:'short' }).format(new Date(valor)) : '—'; }
  nomeVeiculo(): string { return [this.veiculo?.marcaNome, this.veiculo?.modeloNome].filter(Boolean).join(' ') || 'Veículo'; }
}
