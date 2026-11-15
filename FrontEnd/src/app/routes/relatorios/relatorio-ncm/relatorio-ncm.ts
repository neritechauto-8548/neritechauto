import { CommonModule } from '@angular/common';
import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs/operators';
import { RelatoriosService } from '../relatorios.service';

type LinhaNcm = { codigo: string; descricao: string; aliquotaIpi: number | null; ativo: boolean };

@Component({ selector: 'app-relatorio-ncm', standalone: true, imports: [CommonModule, FormsModule], templateUrl: './relatorio-ncm.html', styleUrl: './relatorio-ncm.scss' })
export class RelatorioNcm {
  private readonly service = inject(RelatoriosService);
  codigo = '';
  descricao = '';
  carregando = false;
  consultado = false;
  erro = '';
  linhas: LinhaNcm[] = [];

  parametros(): Record<string, unknown> { return { codigo: this.codigo.trim(), descricao: this.descricao.trim() }; }
  consultar(): void {
    this.erro = '';
    this.carregando = true;
    this.service.ncm(this.parametros()).pipe(finalize(() => this.carregando = false)).subscribe({
      next: (resposta: any) => { this.linhas = (resposta?.data ?? resposta)?.linhas ?? []; this.consultado = true; },
      error: (erro: any) => this.erro = erro.error?.message ?? 'Não foi possível consultar o catálogo NCM.'
    });
  }
  exportarCsv(): void { this.baixar('csv', 'relatorio-ncm.csv'); }
  baixarPdf(): void { this.baixar('pdf', 'relatorio-ncm.pdf'); }
  resetar(): void { this.codigo = ''; this.descricao = ''; this.consultado = false; this.erro = ''; this.linhas = []; }
  private baixar(tipo: 'csv' | 'pdf', nome: string): void {
    this.erro = ''; this.carregando = true;
    const requisicao = tipo === 'csv' ? this.service.ncmCsv(this.parametros()) : this.service.ncmPdf(this.parametros());
    requisicao.pipe(finalize(() => this.carregando = false)).subscribe({
      next: blob => { const url = URL.createObjectURL(blob); const ancora = document.createElement('a'); ancora.href = url; ancora.download = nome; ancora.click(); URL.revokeObjectURL(url); },
      error: (erro: any) => this.erro = erro.error?.message ?? `Não foi possível gerar o ${tipo.toUpperCase()}.`
    });
  }
}
