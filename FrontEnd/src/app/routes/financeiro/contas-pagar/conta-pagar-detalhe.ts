import { CommonModule } from '@angular/common';
import { Component, inject, OnInit } from '@angular/core';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { SelectModule } from 'primeng/select';
import { ToastModule } from 'primeng/toast';
import { MessageService } from 'primeng/api';
import { ContasPagarRequest, ContasPagarResponse, StatusTitulo } from '../models/financeiro.models';
import { FinanceiroService } from '../financeiro.service';
import { TipoDocumentoService } from '../tipos-documentos/tipo-documento.service';
import { ConfirmationDialogComponent } from '../../../shared/components/confirmation-dialog/confirmation-dialog.component';
import { ConfirmationService } from '../../../shared/services/confirmation.service';
import { DepartamentoService } from '../../configuracoes/departamentos/departamento.service';
import { FornecedorService } from '../../fornecedor/fornecedor.service';
import { FuncionarioService } from '../../configuracoes/colaboradores/funcionario.service';
import { RelatoriosService } from '../../relatorios/relatorios.service';

@Component({
  standalone: true,
  selector: 'app-conta-pagar-detalhe',
  imports: [CommonModule, FormsModule, RouterModule, ButtonModule, SelectModule, ToastModule, ConfirmationDialogComponent],
  providers: [MessageService, ConfirmationService],
  templateUrl: './conta-pagar-detalhe.html',
})
export class ContaPagarDetalheComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly financeiro = inject(FinanceiroService);
  private readonly tipoDocumentoService = inject(TipoDocumentoService);
  private readonly departamentoService = inject(DepartamentoService);
  private readonly fornecedorService = inject(FornecedorService);
  private readonly funcionarioService = inject(FuncionarioService);
  private readonly mensagem = inject(MessageService);
  private readonly confirmacao = inject(ConfirmationService);
  private readonly router = inject(Router);
  private readonly relatorios = inject(RelatoriosService);

  conta?: ContasPagarResponse;
  parcelas: ContasPagarResponse[] = [];
  etiquetas: { id: number; descricao: string; cor: string }[] = [];
  empresas: { label: string; value: number }[] = [];
  planos: { label: string; value: number }[] = [];
  centros: { label: string; value: number }[] = [];
  tipos: { label: string; value: number }[] = [];
  favorecidos = new Map<number, string>();
  aba: 'GERAL' | 'OBSERVACOES' = 'GERAL';
  carregando = true;
  erro = '';

  ngOnInit(): void {
    this.carregarOpcoes();
    this.route.paramMap.subscribe(params => {
      const id = Number(params.get('id'));
      if (id > 0) this.carregar(id);
    });
  }

  private carregarOpcoes(): void {
    this.financeiro.listarEtiquetasPagar().subscribe({ next: r => this.etiquetas = r || [] });
    this.financeiro.listPlanosConta().subscribe({ next: r => this.planos = (r?.content || r || []).map((x: any) => ({ label: x.nome || x.descricao, value: x.id })) });
    this.departamentoService.list({ page: 0, size: 1000 }).subscribe({ next: r => this.centros = (r?.content || []).map(x => ({ label: x.descricao, value: x.id })) });
    this.tipoDocumentoService.listar().subscribe({ next: r => this.tipos = r.filter(x => x.ativo).map(x => ({ label: x.descricao, value: x.id })) });
    this.fornecedorService.list({ page: 0, size: 500 }).subscribe({ next: r => (r?.content || []).forEach((x: any) => this.favorecidos.set(x.id, x.nomeFantasia || x.razaoSocial || `Fornecedor #${x.id}`)) });
    this.funcionarioService.list({ page: 0, size: 100, status: 'ATIVO' }).subscribe({ next: r => (r?.content || []).forEach(x => this.favorecidos.set(x.id, x.nomeCompleto)) });
  }

  private carregar(id: number): void {
    this.carregando = true;
    this.financeiro.getPagarById(id).subscribe({
      next: conta => {
        this.conta = conta;
        this.carregando = false;
        if (conta.grupoId) this.financeiro.listarGrupoPagar(conta.grupoId).subscribe({ next: r => this.parcelas = r || [] });
        else this.parcelas = [conta];
      },
      error: e => { this.erro = e?.error?.message || 'Não foi possível carregar a conta.'; this.carregando = false; }
    });
  }

  nomeFavorecido(): string {
    if (!this.conta) return '-';
    const id = this.conta.tipoFavorecido === 'FUNCIONARIO' ? this.conta.funcionarioId : this.conta.fornecedorId;
    return id ? this.favorecidos.get(id) || `#${id}` : '-';
  }
  status(): string { return this.conta ? this.getStatusLabel(this.conta.status, this.conta.dataVencimento) : '-'; }
  getStatusLabel(status: StatusTitulo, vencimento?: string): string {
    if (status === StatusTitulo.PAGO) return 'Liquidada';
    if (status === StatusTitulo.CANCELADO) return 'Cancelada';
    if (vencimento && new Date(vencimento + 'T00:00:00') < new Date(new Date().setHours(0, 0, 0, 0))) return 'Vencida';
    return 'Aberta';
  }
  data(valor?: string): string { return valor ? new Date(`${valor}T00:00:00`).toLocaleDateString('pt-BR') : '-'; }
  moeda(valor?: number): string { return (valor || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }); }
  liquido(): number { return (this.conta?.valorOriginal || 0) + (this.conta?.valorAcrescimoDesconto || 0); }
  parcelaLabel(): string {
    if (!this.conta) return '';
    const indice = this.parcelas.findIndex(p => p.id === this.conta?.id);
    return `${Math.max(1, indice + 1)}/${String(this.parcelas.length || 1).padStart(2, '0')}`;
  }
  nomeTipoDocumento(): string { return this.tipos.find(x => x.value === this.conta?.tipoDocumentoId)?.label || '—'; }

  salvarEtiqueta(etiquetaId: number | null): void {
    if (!this.conta) return;
    this.financeiro.atribuirEtiquetaPagar(this.conta.id, etiquetaId).subscribe({
      next: resposta => { this.conta = resposta; this.mensagem.add({ severity: 'success', summary: 'Etiqueta', detail: 'Etiqueta atualizada.' }); },
      error: e => this.mensagem.add({ severity: 'error', summary: 'Erro', detail: e?.error?.message || 'Não foi possível salvar a etiqueta.' })
    });
  }

  comprovante(): void {
    if (!this.conta) return;
    this.financeiro.comprovantePagar(this.conta.id).subscribe({
      next: blob => this.relatorios.abrirBlobEmNovaAba(blob),
      error: () => this.mensagem.add({ severity: 'error', summary: 'Erro', detail: 'Não foi possível gerar o comprovante.' })
    });
  }

  baixarCsv(): void {
    if (!this.conta) return;
    const campos = [['Conta/Parcela', this.conta.numeroTitulo || this.conta.id], ['Situação', this.status()], ['Tipo de documento', this.nomeTipoDocumento()], ['Emissão', this.data(this.conta.dataEmissao)], ['Vencimento', this.data(this.conta.dataVencimento)], ['Favorecido', this.nomeFavorecido()], ['Descrição', this.conta.descricao], ['Valor da parcela', this.conta.valorOriginal], ['Acréscimo/desconto', this.conta.valorAcrescimoDesconto || 0], ['Valor líquido', this.liquido()]];
    const csv = '\uFEFF' + campos.map(([chave, valor]) => `"${String(chave).replaceAll('"', '""')}","${String(valor ?? '').replaceAll('"', '""')}"`).join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a'); link.href = url; link.download = `comprovante-conta-pagar-${this.conta.id}.csv`; link.click(); URL.revokeObjectURL(url);
  }

  remover(): void {
    if (!this.conta) return;
    this.confirmacao.confirm({ title: 'Remover conta a pagar', message: `Deseja remover a conta ${this.conta.numeroTitulo || this.conta.id}?`, confirmText: 'Remover', cancelText: 'Cancelar', type: 'danger' }).subscribe(ok => {
      if (!ok || !this.conta) return;
      this.financeiro.deletePagar(this.conta.id).subscribe({
        next: () => this.router.navigate(['/financeiro/pagar']),
        error: e => this.mensagem.add({ severity: 'error', summary: 'Erro', detail: e?.error?.message || 'Não foi possível remover a conta.' })
      });
    });
  }

  liquidar(): void {
    if (!this.conta || this.conta.status === StatusTitulo.PAGO || this.conta.status === StatusTitulo.CANCELADO) return;
    if (!this.conta.contaBancariaId) {
      this.mensagem.add({ severity: 'warn', summary: 'Conta bancária', detail: 'Defina a conta bancária antes de liquidar esta parcela.' });
      return;
    }
    const dto: ContasPagarRequest = {
      descricao: this.conta.descricao, fornecedorId: this.conta.fornecedorId, funcionarioId: this.conta.funcionarioId,
      tipoFavorecido: this.conta.tipoFavorecido, tipoDocumentoId: this.conta.tipoDocumentoId,
      valorAcrescimoDesconto: this.conta.valorAcrescimoDesconto, grupoId: this.conta.grupoId, etiquetaId: this.conta.etiquetaId,
      numeroDocumento: this.conta.numeroDocumento, dataEmissao: this.conta.dataEmissao, dataVencimento: this.conta.dataVencimento,
      dataPagamento: this.dataLocal(new Date()), valorOriginal: this.conta.valorOriginal, valorPago: this.liquido(),
      status: StatusTitulo.PAGO, tipoTitulo: this.conta.tipoTitulo, formaPagamentoId: this.conta.formaPagamentoId,
      contaBancariaId: this.conta.contaBancariaId, centroCustoId: this.conta.centroCustoId,
      planoContasId: this.conta.planoContasId, numeroTitulo: this.conta.numeroTitulo, observacoes: this.conta.observacoes,
    };
    this.financeiro.updatePagar(this.conta.id, dto).subscribe({
      next: row => { this.conta = row; this.mensagem.add({ severity: 'success', summary: 'Liquidada', detail: 'Pagamento registrado.' }); },
      error: e => this.mensagem.add({ severity: 'error', summary: 'Erro', detail: e?.error?.message || 'Não foi possível liquidar a parcela.' })
    });
  }

  private dataLocal(date: Date): string { return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`; }
}
