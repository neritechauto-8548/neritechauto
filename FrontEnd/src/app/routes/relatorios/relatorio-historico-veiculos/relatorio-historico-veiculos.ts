import { CommonModule } from '@angular/common';
import { Component, Input, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs/operators';
import { RelatoriosService } from '../relatorios.service';

type Linha = {
  veiculoId: number;
  ordemId: number;
  itemId: number | null;
  cliente: string;
  placa: string;
  marca: string;
  modelo: string;
  numeroOS: string;
  dataOS: string;
  statusOS: string;
  tipo: string | null;
  descricao: string | null;
  quantidade: number | null;
  valorUnitario: number | null;
  desconto: number | null;
  valorFinal: number | null;
  comissionado: string | null;
};

@Component({
  selector: 'app-relatorio-historico-veiculos',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './relatorio-historico-veiculos.html',
  styleUrl: './relatorio-historico-veiculos.scss',
})
export class RelatorioHistoricoVeiculos {
  @Input() empresaId = '';

  private readonly service = inject(RelatoriosService);
  private revisao = 0;

  soAutorizadas = false;
  mostrarComissionado = false;
  mostrarValores = false;
  linhas: Linha[] = [];
  consultado = false;
  carregando = false;
  erro = '';

  consultar(): void {
    const revisao = ++this.revisao;
    const parametros = this.parametros();
    this.erro = '';
    this.linhas = [];
    this.consultado = false;
    this.carregando = true;

    this.service.historicoVeiculos(parametros).pipe(
      finalize(() => {
        if (revisao === this.revisao) this.carregando = false;
      }),
    ).subscribe({
      next: (resposta) => {
        if (revisao !== this.revisao) return;
        const resultado = resposta?.data ?? resposta;
        this.linhas = resultado.linhas ?? [];
        this.consultado = true;
      },
      error: (erro) => {
        if (revisao === this.revisao) {
          this.erro = erro.error?.message ?? 'Não foi possível consultar o histórico de veículos.';
        }
      },
    });
  }

  baixarPdf(): void {
    if (!this.consultado) {
      this.erro = 'Visualize o relatório antes de baixar o PDF.';
      return;
    }

    const revisao = this.revisao;
    const parametros = this.parametros();
    this.erro = '';
    this.carregando = true;
    this.service.historicoVeiculosPdf(parametros).pipe(
      finalize(() => {
        if (revisao === this.revisao) this.carregando = false;
      }),
    ).subscribe({
      next: (arquivo) => {
        if (revisao === this.revisao) this.baixar(arquivo, 'historico-veiculos.pdf');
      },
      error: (erro) => {
        if (revisao === this.revisao) {
          this.erro = erro.error?.message ?? 'Não foi possível gerar o PDF.';
        }
      },
    });
  }

  invalidarConsulta(): void {
    this.revisao++;
    this.linhas = [];
    this.consultado = false;
    this.carregando = false;
    this.erro = '';
  }

  resetar(): void {
    this.soAutorizadas = false;
    this.mostrarComissionado = false;
    this.mostrarValores = false;
    this.invalidarConsulta();
  }

  private parametros(): Record<string, boolean> {
    return {
      soAutorizadas: this.soAutorizadas,
      mostrarComissionado: this.mostrarComissionado,
      mostrarValores: this.mostrarValores,
    };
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
