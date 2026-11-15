import { CommonModule } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DialogModule } from 'primeng/dialog';
import { MessageService } from 'primeng/api';
import { ConfirmationService } from '../../../shared/services/confirmation.service';
import { FinanceiroService } from '../financeiro.service';

interface BoletoBancario {
  id: number; empresaId: number; empresaNome?: string; contaReceberId: number; contaBancariaId: number;
  banco: string; devedor: string; situacao: string; codigoParcela?: string; nossoNumero: string;
  numeroDocumento?: string; dataEmissao: string; dataVencimento: string; valor: number;
  remessaGerada: boolean; dataRemessa?: string; dataRetorno?: string; dataSolicitacaoBaixa?: string; ultimaOcorrencia?: string;
}

@Component({
  standalone: true,
  selector: 'app-boletos-bancarios',
  templateUrl: './boletos-bancarios.html',
  styleUrl: './boletos-bancarios.scss',
  imports: [CommonModule, FormsModule, DialogModule],
})
export class BoletosBancariosComponent implements OnInit {
  private readonly financeiro = inject(FinanceiroService);
  private readonly messages = inject(MessageService);
  private readonly confirmations = inject(ConfirmationService);

  loading = false;
  menuAberto = false;
  colunasAberto = false;
  geracaoAberta = false;
  retornoAberto = false;
  arquivosRetornoAberto = false;
  retornoFile: File | null = null;
  companyName = '';
  companyDocument = '';
  termo = '';
  numeroOs = '';
  rows: BoletoBancario[] = [];
  selectedId: number | null = null;
  contasBancarias: any[] = [];
  contaBancariaId: number | null = null;
  titulos: any[] = [];
  titulosSelecionados = new Set<number>();
  arquivosRetorno: any[] = [];
  page = 0;
  pageSize = 25;
  total = 0;
  fullscreen = false;
  readonly colunas = [
    { key: 'empresa', label: 'Empresa', visible: true }, { key: 'banco', label: 'Banco', visible: true },
    { key: 'devedor', label: 'Devedor', visible: true }, { key: 'situacao', label: 'Situação', visible: true },
    { key: 'parcela', label: 'Cód. parcela', visible: true }, { key: 'numero', label: 'N. número', visible: true },
    { key: 'documento', label: 'Nº. documento', visible: true }, { key: 'emissao', label: 'Data emissão', visible: true },
    { key: 'vencimento', label: 'Data venc.', visible: true }, { key: 'valor', label: 'Valor', visible: true },
    { key: 'remessa', label: 'Remessa gerada?', visible: true },
  ];
  get quantidadeColunasVisiveis(): number { return this.colunas.filter(c => c.visible).length; }

  ngOnInit(): void {
    this.financeiro.empresaAtivaFinanceira().subscribe({ next: e => { this.companyName = e.nome; this.companyDocument = e.documento; }, error: () => {} });
    this.financeiro.listContasBancarias().subscribe({ next: r => { this.contasBancarias = r?.content ?? r ?? []; }, error: () => {} });
    this.carregar();
  }

  carregar(): void {
    this.loading = true;
    this.financeiro.listarBoletos({ termo: this.termo, numeroOs: this.numeroOs, page: this.page, size: this.pageSize }).subscribe({
      next: r => { this.rows = r.content ?? []; this.total = r.totalElements ?? this.rows.length; this.loading = false; },
      error: err => { this.loading = false; this.toast('error', 'Erro ao carregar boletos', this.erro(err)); },
    });
  }

  buscar(): void { this.page = 0; this.carregar(); }
  alternarSelecao(id: number): void { this.selectedId = this.selectedId === id ? null : id; }
  mostrarColuna(key: string): boolean { return this.colunas.find(c => c.key === key)?.visible ?? true; }
  formatarData(value?: string): string { return value ? new Date(`${value.slice(0, 10)}T12:00:00`).toLocaleDateString('pt-BR') : '—'; }
  formatarValor(value: number): string { return (value ?? 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }); }

  alternarFullscreen(): void {
    if (!document.fullscreenElement) { document.documentElement.requestFullscreen?.(); this.fullscreen = true; }
    else { document.exitFullscreen?.(); this.fullscreen = false; }
  }

  abrirGeracao(): void {
    this.menuAberto = false; this.titulosSelecionados.clear(); this.geracaoAberta = true;
    this.financeiro.titulosDisponiveisBoleto(this.termo).subscribe({ next: r => this.titulos = r.content ?? [], error: e => this.toast('error', 'Erro ao consultar títulos', this.erro(e)) });
  }

  marcarTitulo(id: number, checked: boolean): void { checked ? this.titulosSelecionados.add(id) : this.titulosSelecionados.delete(id); }

  gerarRemessa(): void {
    if (!this.contaBancariaId || this.titulosSelecionados.size === 0) { this.toast('warn', 'Dados obrigatórios', 'Selecione a conta bancária e ao menos um título.'); return; }
    this.financeiro.gerarRemessaBoletos(this.contaBancariaId, [...this.titulosSelecionados]).subscribe({
      next: blob => {
        const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = 'remessa-boletos.csv'; a.click(); URL.revokeObjectURL(url);
        this.geracaoAberta = false; this.toast('success', 'Remessa gerada', 'CSV interno de conferência baixado. Não houve transmissão ao banco.'); this.carregar();
      }, error: e => this.toast('error', 'Não foi possível gerar a remessa', this.erro(e)),
    });
  }

  abrirLeituraRetorno(): void { this.menuAberto = false; this.retornoFile = null; this.retornoAberto = true; }
  selecionarArquivo(event: Event): void { this.retornoFile = (event.target as HTMLInputElement).files?.[0] ?? null; }
  lerRetorno(): void {
    if (!this.retornoFile) { this.toast('warn', 'Arquivo obrigatório', 'Selecione o CSV de retorno.'); return; }
    this.financeiro.lerArquivoRetornoBoletos(this.retornoFile).subscribe({ next: r => { this.retornoAberto = false; this.toast('success', 'Retorno processado', r.resumo); this.carregar(); }, error: e => this.toast('error', 'Falha ao ler o retorno', this.erro(e)) });
  }

  abrirConsultaRetorno(): void {
    this.menuAberto = false; this.arquivosRetornoAberto = true;
    this.financeiro.consultarArquivosRetornoBoletos().subscribe({ next: r => this.arquivosRetorno = r ?? [], error: e => this.toast('error', 'Erro ao consultar retornos', this.erro(e)) });
  }

  solicitarBaixa(): void {
    this.menuAberto = false; const boleto = this.selecionado(); if (!boleto) return;
    this.confirmations.confirm({ title: 'Solicitar baixa do boleto', message: `Registrar solicitação interna de baixa para o boleto ${boleto.nossoNumero}? Nenhum pedido será enviado ao banco.`, confirmText: 'Registrar solicitação', cancelText: 'Cancelar', type: 'warning', icon: 'pi pi-exclamation-triangle' })
      .subscribe(ok => { if (!ok) return; this.financeiro.solicitarBaixaBoleto(boleto.id).subscribe({ next: () => { this.toast('success', 'Solicitação registrada', 'A solicitação de baixa foi registrada internamente.'); this.carregar(); }, error: e => this.toast('error', 'Não foi possível solicitar a baixa', this.erro(e)) }); });
  }

  consultarBaixa(): void {
    this.menuAberto = false; const boleto = this.selecionado(); if (!boleto) return;
    this.financeiro.consultarBaixaBoleto(boleto.id).subscribe({ next: r => this.toast('info', `Situação: ${r.situacao}`, r.ultimaOcorrencia || 'Nenhuma ocorrência de baixa registrada.'), error: e => this.toast('error', 'Erro ao consultar baixa', this.erro(e)) });
  }

  private selecionado(): BoletoBancario | undefined {
    const row = this.rows.find(r => r.id === this.selectedId);
    if (!row) this.toast('warn', 'Selecione um boleto', 'Clique na linha do boleto para selecionar o registro.');
    return row;
  }
  private erro(err: any): string { return err?.error?.message || err?.error?.detail || 'Tente novamente.'; }
  private toast(severity: 'success' | 'info' | 'warn' | 'error', summary: string, detail: string): void { this.messages.add({ severity, summary, detail }); }
}
