import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, OnDestroy, OnInit, TemplateRef, ViewChild, ViewContainerRef, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { CdkTrapFocus } from '@angular/cdk/a11y';
import { Overlay, OverlayModule, OverlayRef } from '@angular/cdk/overlay';
import { TemplatePortal } from '@angular/cdk/portal';
import { Subscription } from 'rxjs';
import { ConfirmationDialogComponent } from '@shared/components';
import { ConfirmationService } from '@shared/services/confirmation.service';
import { EmpresaService } from '../empresa/services/empresa.service';
import { Empresa } from '../empresa/models/empresa.models';
import { ContaBancariaService, ContaBancariaRequest, ContaBancariaResponse, ContaBancariaContato, ConfiguracaoBoletoContaBancaria } from './conta-bancaria.service';

type BancoOpcao = { codigo: string; nome: string };
type ContaFiltros = { descricao: string; bancoCodigo: string; agencia: string; conta: string; situacao: '' | 'ATIVA' | 'INATIVA' };
type ColunaConta = 'banco' | 'codigo' | 'agencia' | 'conta';

@Component({
  selector: 'app-contas',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule, OverlayModule, CdkTrapFocus, ConfirmationDialogComponent],
  templateUrl: './contas.html',
  styleUrls: ['./contas.scss'],
})
export class Contas implements OnInit, OnDestroy {
  private readonly service = inject(ContaBancariaService);
  private readonly http = inject(HttpClient);
  private readonly empresaService = inject(EmpresaService);
  private readonly confirmations = inject(ConfirmationService);
  private readonly overlay = inject(Overlay);
  private readonly view = inject(ViewContainerRef);
  @ViewChild('drawerTemplate') private drawerPortal?: TemplateRef<unknown>;
  private drawerRef?: OverlayRef;
  private empresaSub?: Subscription;
  private contasSub?: Subscription;

  contas: ContaBancariaResponse[] = [];
  empresas: Empresa[] = [];
  bancos: BancoOpcao[] = [];
  carregando = false;
  salvando = false;
  erro = '';
  busca = '';
  mostrarColunas = false;
  drawer: 'CADASTRO' | 'FILTRO' | 'CONTATO' | null = null;
  visualizacao: 'LISTA' | 'DETALHE' = 'LISTA';
  abaDetalhe: 'GERAL' | 'CONTATOS' | 'BOLETO' = 'GERAL';
  contaSelecionada?: ContaBancariaResponse;
  contatos: ContaBancariaContato[] = [];
  boleto: ConfiguracaoBoletoContaBancaria = this.boletoVazio();
  modoBoleto: 'ABAS' | 'GUIADO' = 'ABAS';
  abaBoleto: 'GERAL' | 'DESCONTOS' | 'JUROS' | 'MULTA' | 'PROTESTO' | 'MENSAGENS' = 'GERAL';
  salvandoBoleto = false;
  contatoEmEdicao?: ContaBancariaContato;
  formContato = { nome: '', email: '', telefone: '' };
  cidades: string[] = [];
  carregandoCidades = false;
  private requisicaoCidades = 0;
  readonly estados: [string, string][] = [
    ['AC','Acre'],['AL','Alagoas'],['AP','Amapá'],['AM','Amazonas'],['BA','Bahia'],['CE','Ceará'],
    ['DF','Distrito Federal'],['ES','Espírito Santo'],['GO','Goiás'],['MA','Maranhão'],['MT','Mato Grosso'],
    ['MS','Mato Grosso do Sul'],['MG','Minas Gerais'],['PA','Pará'],['PB','Paraíba'],['PR','Paraná'],
    ['PE','Pernambuco'],['PI','Piauí'],['RJ','Rio de Janeiro'],['RN','Rio Grande do Norte'],['RS','Rio Grande do Sul'],
    ['RO','Rondônia'],['RR','Roraima'],['SC','Santa Catarina'],['SP','São Paulo'],['SE','Sergipe'],['TO','Tocantins'],
  ];
  modo: 'CRIAR' | 'EDITAR' = 'CRIAR';
  bancoManual = false;
  bancoSelecionado = '';
  editandoId?: number;
  filtros: ContaFiltros = this.filtrosVazios();
  colunas: Record<ColunaConta, boolean> = { banco: true, codigo: true, agencia: true, conta: true };
  opcoesColunas: { key: ColunaConta; nome: string }[] = [
    { key: 'banco', nome: 'Banco' }, { key: 'codigo', nome: 'Cód. banco' },
    { key: 'agencia', nome: 'Agência' }, { key: 'conta', nome: 'Conta' },
  ];
  form: ContaBancariaRequest = this.formVazio();

  ngOnInit(): void {
    this.carregarContas();
    this.empresaSub = this.empresaService.listarEmpresas().subscribe({
      next: page => this.empresas = page?.content || [],
      error: () => this.empresas = [],
    });
  }

  ngOnDestroy(): void {
    this.empresaSub?.unsubscribe();
    this.contasSub?.unsubscribe();
    this.drawerRef?.dispose();
  }

  private filtrosVazios(): ContaFiltros { return { descricao: '', bancoCodigo: '', agencia: '', conta: '', situacao: '' }; }

  private formVazio(): ContaBancariaRequest {
    return {
      bancoCodigo: '', bancoNome: '', codigoBeneficiario: '', cedenteId: null,
      agencia: '', conta: '', digitoConta: '', operacao: '', descricao: '',
      cep: '', logradouro: '', numero: '', bairro: '', estado: '', cidade: '', complemento: '',
      tipoConta: 'CORRENTE', titularConta: '', cpfCnpjTitular: '',
      saldoAtual: 0, limiteChequeEspecial: 0, ativo: true,
    };
  }

  private boletoVazio(): ConfiguracaoBoletoContaBancaria {
    return { contaBancariaId: 0, convenioConsultaWs: true, taxaBancariaAtiva: false, mensagens: ['', ''] };
  }

  carregarContas(): void {
    this.carregando = true;
    this.contasSub?.unsubscribe();
    this.contasSub = this.service.list({ page: 0, size: 1000, sort: 'bancoNome,asc' }).subscribe({
      next: page => {
        this.contas = page?.content || [];
        const existentes = this.contas.map(c => ({ codigo: String(c.bancoCodigo), nome: c.bancoNome }))
          .filter(b => b.codigo && b.nome);
        this.bancos = [...new Map(existentes.map(b => [b.codigo, b])).values()];
        this.carregando = false;
      },
      error: () => { this.carregando = false; this.erro = 'Não foi possível carregar as contas bancárias.'; },
    });
  }

  get contasFiltradas(): ContaBancariaResponse[] {
    const termo = this.busca.trim().toLocaleLowerCase('pt-BR');
    return this.contas.filter(c => {
      const texto = [c.bancoNome, c.bancoCodigo, c.agencia, c.conta, c.descricao].filter(Boolean).join(' ').toLocaleLowerCase('pt-BR');
      const buscaOk = !termo || texto.includes(termo);
      const filtrosOk = (!this.filtros.descricao || (c.descricao || '').toLocaleLowerCase('pt-BR').includes(this.filtros.descricao.trim().toLocaleLowerCase('pt-BR')))
        && (!this.filtros.bancoCodigo || c.bancoCodigo === this.filtros.bancoCodigo)
        && (!this.filtros.agencia || (c.agencia || '').includes(this.filtros.agencia.trim()))
        && (!this.filtros.conta || (c.conta || '').includes(this.filtros.conta.trim()))
        && (!this.filtros.situacao || (this.filtros.situacao === 'ATIVA' ? c.ativo !== false : c.ativo === false));
      return buscaOk && filtrosOk;
    });
  }

  onBancoChange(codigo: string): void {
    this.bancoSelecionado = codigo;
    if (codigo === '__novo__') {
      this.bancoManual = true;
      this.form.bancoCodigo = '';
      this.form.bancoNome = '';
      return;
    }
    this.bancoManual = false;
    this.form.bancoCodigo = codigo;
    const banco = this.bancos.find(item => item.codigo === codigo);
    this.form.bancoNome = banco?.nome || '';
  }

  onCedenteChange(): void {
    const cedente = this.empresaSelecionada();
    if (cedente) {
      this.form.titularConta = cedente.nomeFantasia || cedente.razaoSocial;
      this.form.cpfCnpjTitular = cedente.cnpj;
    }
  }

  onEstadoChange(): void {
    const request = ++this.requisicaoCidades;
    const uf = this.form.estado || '';
    this.cidades = [];
    if (!this.estados.some(([sigla]) => sigla === uf)) return;
    this.carregandoCidades = true;
    this.http.get<Array<{ nome: string }>>(`https://servicodados.ibge.gov.br/api/v1/localidades/estados/${encodeURIComponent(uf)}/municipios`)
      .subscribe({
        next: municipios => { if (request === this.requisicaoCidades) this.cidades = municipios.map(item => item.nome).sort((a, b) => a.localeCompare(b, 'pt-BR')); },
        error: () => { if (request === this.requisicaoCidades) { this.cidades = this.form.cidade ? [this.form.cidade] : []; this.carregandoCidades = false; } },
        complete: () => { if (request === this.requisicaoCidades) this.carregandoCidades = false; },
      });
  }

  incluir(): void {
    this.modo = 'CRIAR'; this.editandoId = undefined; this.form = this.formVazio(); this.erro = ''; this.bancoManual = false; this.bancoSelecionado = '';
    this.abrirDrawer('CADASTRO');
  }

  abrirDetalhe(conta: ContaBancariaResponse): void {
    this.contaSelecionada = conta;
    this.form = { ...this.formVazio(), ...conta };
    this.bancoManual = false;
    this.bancoSelecionado = String(conta.bancoCodigo);
    this.visualizacao = 'DETALHE';
    this.abaDetalhe = 'GERAL';
    this.erro = '';
    this.onEstadoChange();
  }

  voltarLista(): void { this.visualizacao = 'LISTA'; this.contaSelecionada = undefined; }

  selecionarAba(aba: 'GERAL' | 'CONTATOS' | 'BOLETO'): void {
    this.abaDetalhe = aba;
    if (!this.contaSelecionada) return;
    if (aba === 'CONTATOS') this.carregarContatos();
    if (aba === 'BOLETO') this.carregarBoleto();
  }

  salvarDetalhe(): void {
    if (!this.contaSelecionada) return;
    this.erro = '';
    if (!this.form.bancoCodigo.trim() || !this.form.bancoNome.trim() || !this.form.codigoBeneficiario?.trim() || !this.form.cedenteId || !this.form.agencia.trim() || !this.form.conta.trim() || !this.form.digitoConta?.trim()) {
      this.erro = 'Preencha código do banco, código beneficiário, cedente, agência, conta e dígito.';
      return;
    }
    this.salvando = true;
    this.service.update(this.contaSelecionada.id, this.form).subscribe({
      next: conta => { this.salvando = false; this.contaSelecionada = conta; this.form = { ...this.formVazio(), ...conta }; this.carregarContas(); },
      error: e => { this.salvando = false; this.erro = e?.error?.message || 'Não foi possível salvar os dados da conta.'; },
    });
  }

  definirSituacao(ativo: boolean): void {
    if (!this.contaSelecionada) return;
    const payload = { ...this.form, ativo };
    this.service.update(this.contaSelecionada.id, payload).subscribe({
      next: conta => { this.contaSelecionada = conta; this.form = { ...this.form, ativo }; this.carregarContas(); },
      error: e => this.erro = e?.error?.message || 'Não foi possível alterar a situação da conta.',
    });
  }

  carregarContatos(): void {
    if (!this.contaSelecionada) return;
    this.service.listarContatos(this.contaSelecionada.id).subscribe({ next: lista => this.contatos = lista || [], error: () => this.contatos = [] });
  }

  novoContato(): void {
    this.contatoEmEdicao = undefined;
    this.formContato = { nome: '', email: '', telefone: '' };
    this.abrirDrawer('CONTATO');
  }

  editarContato(contato: ContaBancariaContato): void {
    this.contatoEmEdicao = contato;
    this.formContato = { nome: contato.nome, email: contato.email || '', telefone: contato.telefone || '' };
    this.abrirDrawer('CONTATO');
  }

  salvarContato(): void {
    if (!this.contaSelecionada || !this.formContato.nome.trim()) return;
    const payload = { nome: this.formContato.nome.trim(), email: this.formContato.email.trim(), telefone: this.formContato.telefone.trim() };
    const request = this.contatoEmEdicao
      ? this.service.atualizarContato(this.contaSelecionada.id, { id: this.contatoEmEdicao.id, ...payload })
      : this.service.criarContato(this.contaSelecionada.id, payload);
    request.subscribe({ next: () => { this.closeDrawer(); this.carregarContatos(); }, error: e => this.erro = e?.error?.message || 'Não foi possível salvar o contato.' });
  }

  removerContato(contato: ContaBancariaContato): void {
    if (!this.contaSelecionada) return;
    this.confirmations.confirm({ title: 'Excluir contato', message: `Deseja excluir o contato ${contato.nome}?`, confirmText: 'Excluir', cancelText: 'Cancelar', type: 'danger', icon: 'warning' })
      .subscribe(confirmado => { if (confirmado) this.service.excluirContato(this.contaSelecionada!.id, contato.id).subscribe({ next: () => this.carregarContatos() }); });
  }

  carregarBoleto(): void {
    if (!this.contaSelecionada) return;
    this.service.buscarConfiguracaoBoleto(this.contaSelecionada.id).subscribe({
      next: config => { this.boleto = { ...this.boletoVazio(), ...config }; this.modoBoleto = 'ABAS'; },
      error: () => this.boleto = { ...this.boletoVazio(), contaBancariaId: this.contaSelecionada!.id },
    });
  }

  iniciarConfiguracaoGuiada(): void { this.modoBoleto = 'GUIADO'; this.etapaBoleto = 1; }
  verTodasAbasBoleto(): void { this.modoBoleto = 'ABAS'; }
  salvarBoleto(): void {
    if (!this.contaSelecionada) return;
    this.salvandoBoleto = true;
    this.service.salvarConfiguracaoBoleto(this.contaSelecionada.id, { ...this.boleto, contaBancariaId: this.contaSelecionada.id }).subscribe({
      next: config => { this.boleto = config; this.salvandoBoleto = false; this.modoBoleto = 'ABAS'; },
      error: e => { this.salvandoBoleto = false; this.erro = e?.error?.message || 'Não foi possível salvar a configuração de boleto.'; },
    });
  }

  avancarBoleto(): void {
    if (this.etapaBoleto < 5) this.etapaBoleto++;
    else this.salvarBoleto();
  }
  voltarBoleto(): void { this.etapaBoleto = Math.max(1, this.etapaBoleto - 1); }
  adicionarMensagem(): void { this.boleto.mensagens = [...(this.boleto.mensagens || []), '']; }
  removerMensagem(indice: number): void { this.boleto.mensagens = (this.boleto.mensagens || []).filter((_, i) => i !== indice); }
  etapaBoleto = 1;

  editar(conta: ContaBancariaResponse): void {
    this.modo = 'EDITAR'; this.editandoId = conta.id; this.form = { ...this.formVazio(), ...conta }; this.bancoManual = false; this.bancoSelecionado = String(conta.bancoCodigo);
    if (!this.bancos.some(b => b.codigo === String(conta.bancoCodigo))) this.bancos = [...this.bancos, { codigo: String(conta.bancoCodigo), nome: conta.bancoNome }];
    this.abrirDrawer('CADASTRO');
  }

  abrirFiltros(): void { this.filtros = { ...this.filtros }; this.abrirDrawer('FILTRO'); }
  limparFiltros(): void { this.filtros = this.filtrosVazios(); this.closeDrawer(); }
  aplicarFiltros(): void { this.closeDrawer(); }
  alternarColuna(chave: ColunaConta): void { this.colunas[chave] = !this.colunas[chave]; }
  visibleColumnCount(): number { return Object.values(this.colunas).filter(Boolean).length + 1; }
  empresaSelecionada(): Empresa | undefined { return this.empresas.find(e => Number(e.id) === Number(this.form.cedenteId)); }
  legendaEmpresa(empresa: Empresa): string { return `${empresa.nomeFantasia || empresa.razaoSocial} · ${empresa.cnpj || ''}`; }

  salvar(): void {
    this.erro = '';
    const cedente = this.empresaSelecionada();
    if (!this.form.bancoCodigo || !this.form.bancoNome || !this.form.codigoBeneficiario?.trim() || !this.form.cedenteId || !this.form.agencia.trim() || !this.form.conta.trim() || !this.form.digitoConta?.trim()) {
      this.erro = 'Preencha banco, código beneficiário, cedente, agência, conta e dígito.';
      return;
    }
    const payload: ContaBancariaRequest = {
      ...this.form,
      bancoCodigo: this.form.bancoCodigo.trim(), bancoNome: this.form.bancoNome.trim(),
      agencia: this.form.agencia.trim(), conta: this.form.conta.trim(), digitoConta: this.form.digitoConta.trim(),
      titularConta: cedente?.nomeFantasia || cedente?.razaoSocial || this.form.titularConta,
      cpfCnpjTitular: cedente?.cnpj || this.form.cpfCnpjTitular,
    };
    this.salvando = true;
    const request = this.modo === 'EDITAR' && this.editandoId
      ? this.service.update(this.editandoId, payload)
      : this.service.create(payload);
    request.subscribe({
      next: () => { this.salvando = false; this.closeDrawer(); this.carregarContas(); },
      error: e => { this.salvando = false; this.erro = e?.error?.message || 'Não foi possível salvar a conta bancária.'; },
    });
  }

  remover(conta: ContaBancariaResponse): void {
    this.confirmations.confirm({
      title: 'Excluir conta bancária',
      message: `Deseja excluir a conta ${conta.bancoNome} · ${conta.agencia}/${conta.conta}?`,
      confirmText: 'Excluir', cancelText: 'Cancelar', type: 'danger', icon: 'warning',
    }).subscribe(confirmado => {
      if (confirmado) this.service.delete(conta.id).subscribe({ next: () => this.carregarContas() });
    });
  }

  closeDrawer(): void { this.drawerRef?.dispose(); this.drawerRef = undefined; this.drawer = null; }

  private abrirDrawer(tipo: 'CADASTRO' | 'FILTRO' | 'CONTATO'): void {
    this.closeDrawer();
    this.drawer = tipo;
    if (!this.drawerPortal) return;
    this.drawerRef = this.overlay.create({
      hasBackdrop: true, backdropClass: 'nt-contas-backdrop', panelClass: 'nt-contas-drawer-pane',
      width: 'min(1080px, 96vw)', height: '100dvh',
      scrollStrategy: this.overlay.scrollStrategies.block(),
      positionStrategy: this.overlay.position().global().right('0').top('0'),
    });
    this.drawerRef.backdropClick().subscribe(() => this.closeDrawer());
    this.drawerRef.keydownEvents().subscribe(event => { if (event.key === 'Escape') this.closeDrawer(); });
    this.drawerRef.attach(new TemplatePortal(this.drawerPortal, this.view));
  }
}
