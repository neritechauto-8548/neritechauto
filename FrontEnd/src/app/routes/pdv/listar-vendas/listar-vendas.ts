import { Component, inject, OnInit } from '@angular/core';
import { CommonModule, DatePipe, CurrencyPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { OrdemServicoService } from '../../os/ordem-servico.service';
import { LocalStorageService } from '@shared/services/storage.service';
import { NgxPermissionsService } from 'ngx-permissions';

interface VendaDiretaLinha {
  id: number;
  codigo: string;
  empresa: string;
  situacao: string;
  etiqueta: string;
  clienteId?: number;
  cliente: string;
  data?: string;
  valor: number;
  financeiro: boolean;
  origem: any;
}

@Component({
  selector: 'app-pdv-listar-vendas',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule, CurrencyPipe],
  providers: [DatePipe],
  templateUrl: './listar-vendas.html',
  styleUrls: ['./listar-vendas.scss'],
})
export class ListarVendasPDV implements OnInit {
  private readonly router = inject(Router);
  private readonly osService = inject(OrdemServicoService);
  private readonly datePipe = inject(DatePipe);
  private readonly storage = inject(LocalStorageService);
  private readonly permissions = inject(NgxPermissionsService);

  vendas: VendaDiretaLinha[] = [];
  busca = '';
  situacao = '';
  dataDe = '';
  dataAte = '';
  loading = false;
  carregou = false;
  erro = '';
  filtrosAbertos = false;
  colunasAbertas = false;
  tabelaExpandida = false;
  pagina = 0;
  private temporizadorBusca?: ReturnType<typeof setTimeout>;
  totalPaginas = 1;
  totalElementos = 0;
  readonly tamanhoPagina = 20;
  readonly colunas = [
    { chave: 'codigo', rotulo: 'Código', visivel: true },
    { chave: 'empresa', rotulo: 'Empresa', visivel: true },
    { chave: 'situacao', rotulo: 'Situação', visivel: true },
    { chave: 'etiqueta', rotulo: 'Etiqueta', visivel: true },
    { chave: 'cliente', rotulo: 'Cliente', visivel: true },
    { chave: 'data', rotulo: 'Dt. Venda', visivel: true },
    { chave: 'valor', rotulo: 'Valor da venda', visivel: true },
    { chave: 'financeiro', rotulo: 'Financeiro', visivel: true },
  ];

  ngOnInit(): void { this.buscar(); }

  get colunasVisiveis() { return this.colunas.filter(coluna => coluna.visivel); }
  get podeImprimirRelatorio(): boolean {
    return !!this.permissions.getPermission('ADMIN') || !!this.permissions.getPermission('perm_relatorio_visualizar_relatorios');
  }
  get vendasFiltradas(): VendaDiretaLinha[] { return this.vendas; }

  buscar(): void {
    this.loading = true;
    this.erro = '';
    const tenant = Number(this.storage.get('tenantId'));
    this.osService.listVendasDiretas({
      page: this.pagina,
      size: this.tamanhoPagina,
      busca: this.busca.trim() || undefined,
      situacao: this.situacao || undefined,
      de: this.dataDe || undefined,
      ate: this.dataAte || undefined,
    })
      .subscribe({
        next: page => {
          const content = page?.content ?? [];
          this.vendas = content.map((os: any) => ({
            id: os.id,
            codigo: os.numeroOS || String(os.id),
            empresa: os.empresaNome || `Empresa ${os.empresaId ?? tenant}`,
            situacao: os.situacaoVenda === 'AUTORIZADA' ? 'Autorizada' : os.situacaoVenda === 'CANCELADA' ? 'Cancelada' : 'Aberta',
            etiqueta: os.etiquetaNome || '',
            clienteId: os.clienteId,
            cliente: os.nomeCliente || (os.clienteId ? 'Cliente indisponível' : 'Cliente não informado'),
            data: this.datePipe.transform(os.dataAbertura, 'dd/MM/yyyy') ?? undefined,
            valor: Number(os.valorTotal ?? 0),
            financeiro: Boolean(os.financeiro),
            origem: os,
          }));
          this.totalElementos = page.totalElements ?? content.length;
          this.totalPaginas = Math.max(page.totalPages ?? 1, 1);
          this.carregou = true;
          this.loading = false;
        },
        error: () => {
          this.erro = 'Não foi possível carregar as vendas. Verifique sua conexão e permissão de consulta.';
          this.carregou = true;
          this.loading = false;
        },
      });
  }

  pesquisar(): void { this.pagina = 0; this.buscar(); }
  agendarPesquisa(): void {
    if (this.temporizadorBusca) clearTimeout(this.temporizadorBusca);
    this.temporizadorBusca = setTimeout(() => this.pesquisar(), 300);
  }
  abrirVenda(venda: VendaDiretaLinha): void { this.router.navigate(['/pdv/detalhe-venda', venda.id]); }
  abrirNovaVenda(): void { this.router.navigate(['/pdv/venda-balcao']); }
  anterior(): void { if (this.pagina > 0) { this.pagina--; this.buscar(); } }
  proxima(): void { if (this.pagina + 1 < this.totalPaginas) { this.pagina++; this.buscar(); } }
  imprimirRelatorio(): void {
    if (!this.podeImprimirRelatorio) return;
    const empresaId = Number(this.storage.get('tenantId'));
    if (!Number.isSafeInteger(empresaId) || empresaId <= 0) {
      this.erro = 'Empresa autenticada indisponível para gerar o relatório.';
      return;
    }
    this.osService.imprimirRelatorioVendasDiretas(empresaId).subscribe({
      next: pdf => { const url = URL.createObjectURL(pdf); window.open(url, '_blank', 'noopener'); setTimeout(() => URL.revokeObjectURL(url), 60_000); },
      error: () => { this.erro = 'Não foi possível gerar o relatório de vendas diretas.'; },
    });
  }
  alternarColuna(chave: string): void {
    const coluna = this.colunas.find(item => item.chave === chave);
    if (coluna) coluna.visivel = !coluna.visivel;
  }
  temColuna(chave: string): boolean { return this.colunas.find(item => item.chave === chave)?.visivel ?? true; }
  limparFiltros(): void { this.situacao = ''; this.dataDe = ''; this.dataAte = ''; this.pesquisar(); }
  onLinhaKeydown(event: KeyboardEvent, venda: VendaDiretaLinha): void {
    if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); this.abrirVenda(venda); }
  }
  alternarTabelaExpandida(): void { this.tabelaExpandida = !this.tabelaExpandida; }
}
