import { CommonModule } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { DatePickerModule } from 'primeng/datepicker';
import { DrawerModule } from 'primeng/drawer';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { ToastModule } from 'primeng/toast';
import { MessageService } from 'primeng/api';
import { FinanceiroService } from '../financeiro.service';
import { FornecedorService } from '../../fornecedor/fornecedor.service';
import { FuncionarioService } from '../../configuracoes/colaboradores/funcionario.service';
import { DepartamentoService } from '../../configuracoes/departamentos/departamento.service';

@Component({
  standalone: true, selector: 'app-previsoes-pagamento', templateUrl: './previsoes.html',
  imports: [CommonModule, FormsModule, RouterLink, ButtonModule, InputTextModule, InputNumberModule, SelectModule, DatePickerModule, DrawerModule, ToastModule],
  providers: [MessageService]
})
export class PrevisoesPagamentoComponent implements OnInit {
  private readonly financeiro = inject(FinanceiroService);
  private readonly fornecedoresService = inject(FornecedorService);
  private readonly funcionariosService = inject(FuncionarioService);
  private readonly departamentosService = inject(DepartamentoService);
  private readonly toast = inject(MessageService);
  linhas: any[] = [];
  fornecedores: any[] = [];
  funcionarios: any[] = [];
  planos: any[] = [];
  documentos: any[] = [];
  centros: any[] = [];
  contas: any[] = [];
  busca = '';
  empresaAtivaNome = '';
  drawer = false;
  geracao = false;
  editando: number | null = null;
  forma: any = this.novaForma();
  previsaoRapida: any = { inicio: this.mesAtual(), fim: this.mesAtual(), tipoGeracao: 'MES', dataEmissaoNoVencimento: false };
  ngOnInit(): void { this.carregar(); this.carregarAuxiliares(); this.financeiro.empresaAtivaFinanceira().subscribe({next:x=>this.empresaAtivaNome=x.nome||'',error:()=>this.empresaAtivaNome=''}); }
  private mesAtual(): string { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`; }
  private novaForma(): any { return { tipoFavorecido: 'FORNECEDOR', fornecedorId: null, funcionarioId: null, descricao: '', numeroDocumento: '', planoContasId: null, tipoDocumentoId: null, centroCustoId: null, contaBancariaId: null, diaPagamento: 1, valor: 0 }; }
  carregar(): void { this.financeiro.listarPrevisoesPagamento().subscribe({ next: x => this.linhas = x || [], error: () => this.toast.add({severity:'error',summary:'Erro',detail:'Não foi possível carregar previsões.'}) }); }
  carregarAuxiliares(): void {
    this.fornecedoresService.list({page:0,size:100}).subscribe(x => this.fornecedores = (x.content || []).map((a:any)=>({...a,label:a.nomeFantasia||a.razaoSocial})));
    this.funcionariosService.list({page:0,size:100}).subscribe(x => this.funcionarios = (x.content || []).map((a:any)=>({...a,label:a.nomeCompleto||a.nome})));
    this.financeiro.listPlanosConta().subscribe(x => this.planos = (x?.content || x || []).map((a:any)=>({...a,label:a.nome||a.descricao})));
    this.financeiro.listTiposDocumento().subscribe(x => this.documentos = x?.content || x || []);
    this.departamentosService.list({size:100}).subscribe(x => this.centros = (x?.content || x || []).map((a:any)=>({...a,label:a.descricao})));
    this.financeiro.listContasBancarias().subscribe(x => this.contas = (x?.content || x || []).map((a:any)=>({...a,label:a.nome||`${a.bancoNome} • ${a.agencia}/${a.conta}`})));
  }
  get filtradas(): any[] { const q = this.busca.trim().toLowerCase(); return !q ? this.linhas : this.linhas.filter(x => `${x.descricao} ${x.favorecido}`.toLowerCase().includes(q)); }
  nova(): void { this.editando = null; this.forma = this.novaForma(); this.drawer = true; }
  editar(x: any): void { this.editando = x.id; this.forma = {...x}; this.drawer = true; }
  salvar(): void {
    if (!this.forma.descricao || !this.forma.valor || !this.forma.planoContasId || !this.forma.tipoDocumentoId || (this.forma.tipoFavorecido==='FORNECEDOR'&&!this.forma.fornecedorId) || (this.forma.tipoFavorecido==='FUNCIONARIO'&&!this.forma.funcionarioId)) { this.toast.add({severity:'warn',summary:'Atenção',detail:'Preencha os campos obrigatórios.'}); return; }
    const op = this.editando ? this.financeiro.editarPrevisaoPagamento(this.editando,this.forma) : this.financeiro.criarPrevisaoPagamento(this.forma);
    op.subscribe({next:()=>{this.drawer=false;this.carregar();},error:e=>this.toast.add({severity:'error',summary:'Erro',detail:e?.error?.message||'Não foi possível salvar a previsão.'})});
  }
  excluir(x: any): void { if (!confirm(`Excluir a previsão “${x.descricao}”?`)) return; this.financeiro.excluirPrevisaoPagamento(x.id).subscribe({next:()=>this.carregar(),error:()=>this.toast.add({severity:'error',summary:'Erro',detail:'Não foi possível excluir.'})}); }
  gerar(): void {
    const inicio = `${this.previsaoRapida.inicio}-01`;
    const [y,m] = this.previsaoRapida.fim.split('-').map(Number);
    const fim = new Date(y,m,0).toISOString().slice(0,10);
    this.financeiro.gerarPrevisoesPagamento({...this.previsaoRapida,inicio,fim}).subscribe({next:x=>{this.geracao=false;this.toast.add({severity:'success',summary:'Geração concluída',detail:`${x.length} contas a pagar geradas.`});},error:e=>this.toast.add({severity:'error',summary:'Erro',detail:e?.error?.message||'Não foi possível gerar as contas.'})});
  }
  nomeFavorecido(x:any): string { return x.favorecido || (x.tipoFavorecido==='FUNCIONARIO'?`Funcionário #${x.funcionarioId}`:`Fornecedor #${x.fornecedorId}`); }
}
