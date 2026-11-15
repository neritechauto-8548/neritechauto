import { CommonModule } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { DialogModule } from 'primeng/dialog';
import { FinanceiroService } from '../financeiro.service';

@Component({
  standalone: true,
  selector: 'app-financeiro-calendario',
  imports: [CommonModule, FormsModule, RouterLink, DialogModule],
  templateUrl: './calendario.html'
})
export class CalendarioFinanceiroComponent implements OnInit {
  private readonly financeiro = inject(FinanceiroService);
  mes = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  tipo: 'PAGAR' | 'RECEBER' = 'PAGAR';
  eventos: any[] = [];
  selecionado: any = null;
  detalheVisivel = false;
  empresaAtivaNome = '';
  empresaAtivaDocumento = '';
  get tituloMes(): string { return this.mes.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }); }
  get dias(): Date[] {
    const start = new Date(this.mes.getFullYear(), this.mes.getMonth(), 1);
    start.setDate(start.getDate() - start.getDay());
    return Array.from({ length: 42 }, (_, i) => { const d = new Date(start); d.setDate(start.getDate() + i); return d; });
  }
  ngOnInit(): void { this.carregar(); this.financeiro.empresaAtivaFinanceira().subscribe({next:x=>{this.empresaAtivaNome=x.nome||'';this.empresaAtivaDocumento=x.documento||'';},error:()=>{}}); }
  anterior(): void { this.mes = new Date(this.mes.getFullYear(), this.mes.getMonth() - 1, 1); this.carregar(); }
  proximo(): void { this.mes = new Date(this.mes.getFullYear(), this.mes.getMonth() + 1, 1); this.carregar(); }
  alternar(tipo: 'PAGAR' | 'RECEBER'): void { this.tipo = tipo; this.carregar(); }
  carregar(): void {
    const inicio = this.dias[0]; const fim = this.dias[41];
    this.financeiro.listarEventosCalendario(this.iso(inicio), this.iso(fim), this.tipo).subscribe({ next: data => this.eventos = data || [], error: () => this.eventos = [] });
  }
  eventosDoDia(dia: Date): any[] { return this.eventos.filter(e => e.vencimento === this.iso(dia)); }
  abrir(evento: any): void { this.selecionado = evento; this.detalheVisivel = true; }
  private iso(d: Date): string { return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; }
}
