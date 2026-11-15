import { CommonModule } from '@angular/common';
import { Component, inject } from '@angular/core';
import { finalize } from 'rxjs/operators';
import { RelatoriosService } from '../relatorios.service';

type LinhaKit = {
  kitId: number;
  kit: string;
  acrescimoKit: number;
  tipoItem: string;
  codigoItem: string;
  descricaoItem: string;
  quantidade: number;
  acrescimoItem: number;
};

@Component({
  selector: 'app-relatorio-kits',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './relatorio-kits.html',
  styleUrl: './relatorio-kits.scss',
})
export class RelatorioKits {
  private readonly service = inject(RelatoriosService);
  linhas: LinhaKit[] = [];
  consultado = false;
  carregando = false;
  erro = '';

  visualizar(): void {
    this.erro = '';
    this.carregando = true;
    this.service.kits().pipe(finalize(() => this.carregando = false)).subscribe({
      next: resposta => {
        const dados = resposta?.data ?? resposta;
        this.linhas = dados?.linhas ?? [];
        this.consultado = true;
      },
      error: e => this.erro = e.error?.message ?? 'Não foi possível carregar os kits da empresa atual.',
    });
  }

  baixarPdf(): void {
    if (!this.consultado) {
      this.erro = 'Visualize o relatório antes de baixar o PDF.';
      return;
    }
    this.erro = '';
    this.carregando = true;
    this.service.kitsPdf().pipe(finalize(() => this.carregando = false)).subscribe({
      next: arquivo => this.baixar(arquivo, 'kits.pdf'),
      error: e => this.erro = e.error?.message ?? 'Não foi possível gerar o PDF dos kits.',
    });
  }

  totalKits(): number { return new Set(this.linhas.map(linha => linha.kitId)).size; }
  totalItens(): number { return this.linhas.filter(linha => !!linha.tipoItem).length; }

  private baixar(arquivo: Blob, nome: string): void {
    const url = URL.createObjectURL(arquivo);
    const link = document.createElement('a');
    link.href = url;
    link.download = nome;
    link.click();
    URL.revokeObjectURL(url);
  }
}
