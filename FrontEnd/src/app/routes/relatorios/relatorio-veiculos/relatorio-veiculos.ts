import { CommonModule } from '@angular/common';
import { Component, Input, inject } from '@angular/core';
import { finalize } from 'rxjs/operators';
import { RelatoriosService } from '../relatorios.service';

type Linha = {
  id: number;
  placa: string;
  marca: string;
  modelo: string;
  anoFabricacao: number | null;
  anoModelo: number | null;
  cor: string;
  renavam: string;
  chassi: string;
  situacao: string;
  cliente: string;
  quilometragem: number;
};

@Component({
  selector: 'app-relatorio-veiculos',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './relatorio-veiculos.html',
  styleUrl: './relatorio-veiculos.scss',
})
export class RelatorioVeiculos {
  @Input() empresaId = '';

  private readonly service = inject(RelatoriosService);
  private revisaoConsulta = 0;

  linhas: Linha[] = [];
  consultado = false;
  carregando = false;
  erro = '';

  visualizar(): void {
    const revisao = ++this.revisaoConsulta;
    this.erro = '';
    this.linhas = [];
    this.consultado = false;
    this.carregando = true;

    this.service.relatorioVeiculos().pipe(
      finalize(() => {
        if (revisao === this.revisaoConsulta) this.carregando = false;
      }),
    ).subscribe({
      next: (resposta) => {
        if (revisao !== this.revisaoConsulta) return;
        const resultado = resposta?.data ?? resposta;
        this.linhas = resultado.linhas ?? [];
        this.consultado = true;
      },
      error: (erro) => {
        if (revisao === this.revisaoConsulta) {
          this.erro = erro.error?.message ?? 'Não foi possível consultar os veículos.';
        }
      },
    });
  }

  baixarPdf(): void {
    if (!this.consultado) {
      this.erro = 'Visualize o relatório antes de baixar o PDF.';
      return;
    }

    const revisao = this.revisaoConsulta;
    this.carregando = true;
    this.service.relatorioVeiculosPdf().pipe(
      finalize(() => {
        if (revisao === this.revisaoConsulta) this.carregando = false;
      }),
    ).subscribe({
      next: (arquivo) => {
        if (revisao === this.revisaoConsulta) this.baixar(arquivo, 'relatorio-veiculos.pdf');
      },
      error: (erro) => {
        if (revisao === this.revisaoConsulta) {
          this.erro = erro.error?.message ?? 'Não foi possível gerar o PDF.';
        }
      },
    });
  }

  exportarCsv(): void {
    if (!this.consultado) {
      this.erro = 'Visualize o relatório antes de exportar.';
      return;
    }

    const cabecalho = [
      'Placa', 'Marca', 'Modelo', 'Ano fabricação', 'Ano modelo', 'Cor', 'Renavam',
      'Chassi', 'Situação', 'Cliente', 'Quilometragem',
    ];
    const linhas = this.linhas.map((linha) => [
      linha.placa,
      linha.marca,
      linha.modelo,
      linha.anoFabricacao,
      linha.anoModelo,
      linha.cor,
      linha.renavam,
      linha.chassi,
      linha.situacao,
      linha.cliente,
      linha.quilometragem,
    ]);
    const csv = [cabecalho, ...linhas]
      .map((linha) => linha.map((valor) => this.valorCsv(valor)).join(';'))
      .join('\r\n');
    this.baixar(
      new Blob(['\ufeff', csv], { type: 'text/csv;charset=utf-8' }),
      'relatorio-veiculos.csv',
    );
  }

  private valorCsv(valor: unknown): string {
    const texto = String(valor ?? '');
    const neutralizado = /^[\u0000-\u0020]*[=+\-@]/.test(texto) ? "'" + texto : texto;
    return '"' + neutralizado.replaceAll('"', '""') + '"';
  }

  private baixar(arquivo: Blob, nome: string): void {
    const url = URL.createObjectURL(arquivo);
    const link = document.createElement('a');
    link.href = url;
    link.download = nome;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
