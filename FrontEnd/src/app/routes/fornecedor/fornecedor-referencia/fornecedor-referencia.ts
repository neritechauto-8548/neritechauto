import { CommonModule } from '@angular/common';
import { A11yModule } from '@angular/cdk/a11y';
import { Overlay, OverlayModule, OverlayRef } from '@angular/cdk/overlay';
import { TemplatePortal } from '@angular/cdk/portal';
import { Component, DestroyRef, OnDestroy, OnInit, TemplateRef, ViewChild, ViewContainerRef, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { Subject, debounceTime, distinctUntilChanged, firstValueFrom, finalize } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MessageService } from 'primeng/api';
import { ConfirmationService } from '@shared/services/confirmation.service';
import { UtilService } from '@shared/services/util.service';
import { isValidCnpj, isValidCpf } from '@shared/utils/validators';
import {
  FornecedorService, ContatoFornecedor, CanalFornecedor, CreditoFornecedor,
  DevolucaoFornecedor, LinhaImportacaoFornecedor
} from '../fornecedor.service';
import { FornecedorRequest, FornecedorResponse } from '../models/fornecedor.models';

type Aba = 'geral' | 'contato' | 'devolvidos' | 'credito';
type Drawer = 'novo' | 'contato' | 'filtro' | 'importar' | null;
type TipoPessoa = 'FISICA' | 'JURIDICA';
type FiltroFornecedor = { situacao: '' | 'true' | 'false'; documento: string; nome: string };

@Component({
  selector: 'nt-fornecedor-referencia',
  standalone: true,
  imports: [CommonModule, FormsModule, A11yModule, OverlayModule],
  templateUrl: './fornecedor-referencia.html',
  styleUrls: ['./fornecedor-referencia.scss']
})
export class FornecedorReferenciaComponent implements OnInit, OnDestroy {
  @ViewChild('fornecedorDialog', { static: true }) private fornecedorDialog!: TemplateRef<unknown>;
  private readonly overlay = inject(Overlay);
  private readonly viewContainer = inject(ViewContainerRef);
  private painel?: OverlayRef;
  private drawerAtual: Drawer = null;
  private readonly api = inject(FornecedorService);
  private readonly util = inject(UtilService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly mensagens = inject(MessageService);
  private readonly confirmation = inject(ConfirmationService);
  private readonly searchInput = new Subject<string>();
  id: number | null = null;
  detalhe = false;
  aba: Aba = 'geral';
  get drawer(): Drawer { return this.drawerAtual; }
  private set drawer(tipo: Drawer) {
    this.drawerAtual = tipo;
    if (!tipo) {
      this.painel?.detach();
      return;
    }
    if (!this.painel) {
      this.painel = this.overlay.create({
        panelClass: 'nt-fornecedor-painel',
        backdropClass: 'nt-fornecedor-backdrop',
        hasBackdrop: true,
        positionStrategy: this.overlay.position().global().top('0').right('0'),
        scrollStrategy: this.overlay.scrollStrategies.block(),
      });
      this.painel.backdropClick().subscribe(() => this.fecharPainel());
      this.painel.keydownEvents().subscribe(evento => {
        if (evento.key !== 'Escape' || evento.defaultPrevented) return;
        evento.preventDefault();
        this.fecharPainel();
      });
    }
    if (!this.painel.hasAttached()) {
      this.painel.attach(new TemplatePortal(this.fornecedorDialog, this.viewContainer));
    }
  }
  loading = false;
  saving = false;
  exporting = false;
  erro = '';
  busca = '';
  filtro: FiltroFornecedor = { situacao: '', documento: '', nome: '' };
  filtroRascunho: FiltroFornecedor = { ...this.filtro };
  ordemLista = 'id,desc';
  itens: FornecedorResponse[] = [];
  total = 0;
  page = 0;
  size = 20;
  selecionado: FornecedorResponse | null = null;
  form: FornecedorRequest = this.formVazio();
  planos: Array<{ id: number; codigo: string; nome: string }> = [];
  contatos: ContatoFornecedor[] = [];
  contatoForm: ContatoFornecedor = this.contatoVazio();
  devolvidos: DevolucaoFornecedor[] = [];
  creditos: CreditoFornecedor[] = [];
  filtroCompra = '';
  ordem = 'desc';
  importarEtapa: 1 | 2 | 3 = 1;
  importarLinhas: LinhaImportacaoFornecedor[] = [];
  importarNome = '';
  importarErro = '';
  private ultimaBusca = 0;
  private consultaCep = 0;
  private cepPendente = false;
  mensagemCep = '';
  readonly estados = [
    'AC','AL','AP','AM','BA','CE','DF','ES','GO','MA','MT','MS','MG','PA','PB',
    'PR','PE','PI','RJ','RN','RS','RO','RR','SC','SP','SE','TO'
  ];

  ngOnInit(): void {
    this.searchInput.pipe(debounceTime(260), distinctUntilChanged(),
      takeUntilDestroyed(this.destroyRef)).subscribe(() => this.listar(true));
    const id = Number(this.route.snapshot.paramMap.get('id'));
    if (id > 0 && Number.isSafeInteger(id)) this.abrirFornecedor(id);
    else if (this.route.snapshot.routeConfig?.path === 'novo') {
      this.listar(); this.novo();
    } else this.listar();
    this.api.planosContas().subscribe({ next: p => this.planos=p,
      error: e => this.erro=this.descreverErro(e) });
  }
  ngOnDestroy(): void { this.painel?.dispose(); }

  fecharPainel(): void {
    if (!this.saving) this.drawer = null;
  }
  formVazio(): FornecedorRequest {
    return {
      empresaId: 0, tipoPessoa: 'FISICA', cpf: '', cnpj: '', nomeFantasia: '',
      razaoSocial: '', inscricaoEstadual: '', inscricaoMunicipal: '', emailPrincipal: '',
      telefonePrincipal: '', website: '', observacoes: '', cep: '', logradouro: '',
      numero: '', bairro: '', estado: '', cidade: '', complemento: '',
      classificacao: 'OUTROS', planoContasId: null, linhaPecas: '', ativo: true
    };
  }
  contatoVazio(): ContatoFornecedor {
    return { nome: '', sexo: 'MASCULINO', dataNascimento: null, contatoPrincipal: false, meios: [] };
  }
  get pessoaJuridica(): boolean { return this.form.tipoPessoa === 'JURIDICA'; }
  get titulo(): string {
    return this.selecionado ? 'Fornecedor - ' + (this.selecionado.razaoSocial || this.selecionado.nomeFantasia) : 'Fornecedores';
  }
  get nomeValido(): boolean { return !!this.form.razaoSocial?.trim(); }
  get podeSalvar(): boolean {
    const cpf=this.form.cpf?.trim();
    const cnpj=this.form.cnpj?.trim();
    const email=this.form.emailPrincipal?.trim()??'';
    return this.nomeValido && !!this.form.classificacao &&
      (!cpf || isValidCpf(cpf)) && (!cnpj || isValidCnpj(cnpj)) &&
      (!email || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) &&
      (!this.form.cep || /^\d{5}-?\d{3}$/.test(this.form.cep)) &&
      (!this.form.website || /^https?:\/\/\S+\.\S+/.test(this.form.website));
  }
  formatarDocumento(value: string|null|undefined, pessoa: TipoPessoa): string {
    const fisica = pessoa === 'FISICA';
    const documento = (value ?? '').replace(fisica ? /\D/g : /[^A-Za-z0-9]/g, '')
      .toUpperCase().slice(0, fisica ? 11 : 14);
    const grupos = fisica ? [3, 3, 3, 2] : [2, 3, 3, 4, 2];
    const separadores = fisica ? ['', '.', '.', '-'] : ['', '.', '.', '/', '-'];
    let inicio = 0;
    return grupos.map((tamanho, indice) => {
      const parte = documento.slice(inicio, inicio + tamanho);
      inicio += tamanho;
      return parte ? separadores[indice] + parte : '';
    }).join('');
  }
  formatarCep(v: string): string {
    const d=v.replace(/\D/g,'').slice(0,8);return d.length>5?d.slice(0,5)+'-'+d.slice(5):d;
  }
  alterarCep(valor: string): void {
    const cep = this.formatarCep(valor);
    if (cep === this.form.cep) return;
    this.form.cep = cep;
    this.cepPendente = true;
    this.consultaCep++;
    this.mensagemCep = '';
  }
  buscarCep(): void {
    const form = this.form;
    const cep = form.cep ?? '';
    if (!this.cepPendente || !/^\d{5}-?\d{3}$/.test(cep)) return;
    this.cepPendente = false;
    const consulta = ++this.consultaCep;
    const anterior = { ...form };
    const atual = () => this.form === form && this.consultaCep === consulta &&
      (this.detalhe || this.drawer === 'novo');
    this.mensagemCep = 'Consultando CEP…';
    this.util.buscarCep(cep).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: endereco => {
        if (!atual()) return;
        if (endereco.erro) {
          this.mensagemCep = 'CEP não encontrado. Preencha o endereço manualmente.';
          return;
        }
        if (endereco.logradouro && form.logradouro === anterior.logradouro) form.logradouro = endereco.logradouro;
        if (endereco.bairro && form.bairro === anterior.bairro) form.bairro = endereco.bairro;
        if (endereco.localidade && form.cidade === anterior.cidade) form.cidade = endereco.localidade;
        if (endereco.uf && form.estado === anterior.estado && this.estados.includes(endereco.uf)) form.estado = endereco.uf;
        this.mensagemCep = '';
      },
      error: () => {
        if (atual()) this.mensagemCep = 'Consulta de CEP indisponível. Preencha o endereço manualmente.';
      }
    });
  }
  documentoLinha(r: FornecedorResponse): string {
    return r.tipoPessoa==='FISICA' ? this.formatarDocumento(r.cpf,'FISICA') :
      this.formatarDocumento(r.cnpj,'JURIDICA');
  }
  labelLinha(r: FornecedorResponse): string {return r.razaoSocial||r.nomeFantasia||'—';}
  digitarBusca(): void {this.searchInput.next(this.busca);}
  listar(reset=false): void {
    if(reset)this.page=0;
    this.loading=true;this.erro='';
    const n=++this.ultimaBusca;
    this.api.list({ page: this.page, size: this.size, ...this.parametrosListagem() })
      .pipe(finalize(()=>{if(n===this.ultimaBusca)this.loading=false;}))
      .subscribe({
        next:r=>{if(n!==this.ultimaBusca)return;this.itens=r.content||[];this.total=r.totalElements||0;},
        error:e=>{if(n!==this.ultimaBusca)return;this.erro=this.descreverErro(e);this.itens=[];this.total=0;}
      });
  }
  navegarPagina(delta:number): void {
    const p=this.page+delta;if(p<0||p*this.size>=this.total||this.loading)return;
    this.page=p;this.listar();
  }
  novo(): void {
    this.cepPendente = false;
    this.mensagemCep = '';
    this.id=null;this.selecionado=null;this.form=this.formVazio();this.drawer='novo';this.erro='';
  }
  selecionarTipo(tipo:TipoPessoa): void {
    this.form.tipoPessoa=tipo;
    if(tipo==='FISICA'){this.form.cnpj='';this.form.inscricaoEstadual='';this.form.inscricaoMunicipal='';}
    else this.form.cpf='';
  }
  abrirFornecedor(id:number): void {
    this.cepPendente = false;
    this.mensagemCep = '';
    this.loading=true;this.erro='';
    this.api.get(id).pipe(finalize(()=>this.loading=false)).subscribe({
      next:r=>{this.id=id;this.selecionado=r;this.form={
        ...r, empresaId:r.empresaId, tipoPessoa:r.tipoPessoa||'FISICA',
        cpf:r.cpf??'',cnpj:r.cnpj??'',razaoSocial:r.razaoSocial??'',
        nomeFantasia:r.nomeFantasia??'', emailPrincipal:r.emailPrincipal??'',
        website:r.website??'',classificacao:r.classificacao??'OUTROS'
      };this.detalhe=true;this.drawer=null;this.aba='geral';},
      error:e=>this.erro=this.descreverErro(e)
    });
  }
  abrirAba(aba:Aba): void {
    this.aba=aba;this.filtroCompra='';
    if(!this.id)return;
    if(aba==='contato')this.carregarContatos();
    if(aba==='devolvidos')this.carregarDevolvidos();
    if(aba==='credito')this.carregarCreditos();
  }
  voltar(): void {
    this.detalhe=false;this.id=null;this.selecionado=null;this.drawer=null;
    this.router.navigate(['/fornecedor/lista']);this.listar();
  }
  salvar():void {
    if(this.saving||!this.podeSalvar){this.erro='Revise nome, documento, e-mail, CEP e classificação.';return;}
    this.saving=true;this.erro='';
    const payload={...this.form,nomeFantasia:this.form.nomeFantasia?.trim()||this.form.razaoSocial?.trim(),
      cpf:this.pessoaJuridica?null:this.form.cpf,cnpj:this.pessoaJuridica?this.form.cnpj:null,
      emailPrincipal:this.form.emailPrincipal?.trim()||'',razaoSocial:this.form.razaoSocial?.trim(),
      enderecoCompleto:[this.form.logradouro,this.form.numero,this.form.bairro,this.form.complemento]
        .filter(Boolean).join(', ') || this.form.enderecoCompleto || ''};
    const obs=this.selecionado
      ?this.api.update(this.selecionado.id,{...payload,versao:this.selecionado.versao})
      :this.api.create(payload);
    obs.pipe(finalize(()=>this.saving=false)).subscribe({
      next:r=>{this.notificarSucesso('Fornecedor salvo','Cadastro atualizado com sucesso.');this.drawer=null;this.abrirFornecedor(r.id);this.listar();},
      error:e=>this.erro=this.descreverErro(e)
    });
  }
  alterarSituacao(ativo:boolean):void {
    const fornecedor = this.selecionado;
    if (!fornecedor || this.saving || fornecedor.ativo === ativo) return;
    const atualizar = () => {
      if (this.selecionado !== fornecedor || this.saving) return;
      this.saving = true;
      this.api.update(fornecedor.id, { ...fornecedor, ativo })
        .pipe(finalize(() => this.saving = false))
        .subscribe({
          next: atualizado => {
            this.selecionado = atualizado;
            this.form.ativo = atualizado.ativo;
            this.notificarSucesso('Situação atualizada', ativo ? 'Fornecedor ativado.' : 'Fornecedor inativado.');
          },
          error: erro => this.mensagens.add({
            severity: 'error', summary: 'Não foi possível alterar a situação', detail: this.descreverErro(erro)
          })
        });
    };
    if (ativo) { atualizar(); return; }
    this.confirmation.confirm({
      title: 'Inativar fornecedor',
      message: `Deseja inativar “${this.labelLinha(fornecedor)}”? Os vínculos anteriores serão preservados.`,
      confirmText: 'Inativar fornecedor', cancelText: 'Cancelar', type: 'warning', icon: 'warning'
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(confirmado => {
      if (confirmado) atualizar();
    });
  }
  removerLista(item:FornecedorResponse):void {
    if(this.saving)return;
    this.confirmacaoExclusao(this.labelLinha(item)).subscribe(confirmado=>{
      if(!confirmado||this.saving)return;
      this.saving=true;
      this.api.delete(item.id).pipe(finalize(()=>this.saving=false)).subscribe({
        next:()=>{this.notificarSucesso('Fornecedor excluído','Cadastro removido com sucesso.');this.listar();},
        error:e=>this.erro=this.descreverErroExclusao(e)
      });
    });
  }
  excluir():void {
    if(!this.selecionado||this.saving)return;
    const nome=this.labelLinha(this.selecionado);
    this.confirmacaoExclusao(nome).subscribe(confirmado=>{
      if(!confirmado||this.saving||!this.selecionado)return;
      this.saving=true;
      this.api.delete(this.selecionado.id).pipe(finalize(()=>this.saving=false)).subscribe({
        next:()=>{this.notificarSucesso('Fornecedor excluído','Cadastro removido com sucesso.');this.voltar();},
        error:e=>this.erro=this.descreverErroExclusao(e)
      });
    });
  }
  private confirmacaoExclusao(nome:string) {
    return this.confirmation.confirm({
      title:'Excluir fornecedor',
      message:`Deseja excluir o fornecedor “${nome}”? Esta ação não pode ser desfeita. Registros vinculados impedem a exclusão.`,
      confirmText:'Excluir fornecedor',
      cancelText:'Cancelar',
      type:'danger',
      icon:'delete'
    });
  }
  private descreverErroExclusao(erro:any):string {
    if(erro?.status===409)return 'Não foi possível excluir: existem compras, cotações, devoluções ou outros registros vinculados a este fornecedor.';
    if(erro?.status===403)return 'Você não tem permissão para excluir este fornecedor.';
    return this.descreverErro(erro);
  }
  private notificarSucesso(resumo:string, detalhe:string):void {
    this.mensagens.add({severity:'success',summary:resumo,detail:detalhe});
  }
  abrirFiltro(): void {
    this.filtroRascunho = { ...this.filtro };
    this.drawer = 'filtro';
  }
  filtrar(): void {
    this.filtro = { ...this.filtroRascunho };
    this.drawer = null;
    this.listar(true);
  }
  limparFiltro(): void {
    this.filtroRascunho = { situacao: '', documento: '', nome: '' };
    this.filtrar();
  }
  private parametrosListagem() {
    const { documento, nome, situacao } = this.filtro;
    return {
      sort: this.ordemLista, search: this.busca, documento, nome,
      ativo: situacao === '' ? undefined : situacao === 'true'
    };
  }
  carregarContatos():void{
    if(!this.id)return;this.loading=true;this.erro='';
    this.api.contatos(this.id).pipe(finalize(()=>this.loading=false)).subscribe({
      next:r=>this.contatos=r,error:e=>this.erro=this.descreverErro(e)
    });
  }
  novoContato():void{this.contatoForm=this.contatoVazio();this.drawer='contato';this.erro='';}
  editarContato(item:ContatoFornecedor):void{
    this.contatoForm={...item,meios:item.meios.map(x=>({...x}))};this.drawer='contato';this.erro='';
  }
  adicionarCanal():void{
    this.contatoForm.meios.push({tipo:'CELULAR',valor:'',whatsapp:false});
  }
  retirarCanal(index:number):void{this.contatoForm.meios.splice(index,1);}
  salvarContato():void{
    if(!this.id||!this.contatoForm.nome.trim()) {this.erro='Nome obrigatório.';return;}
    if(this.contatoForm.meios.some(x=>!x.valor.trim())){this.erro='Preencha todos os contatos adicionados.';return;}
    this.saving=true;this.erro='';
    const obs=this.contatoForm.id
      ?this.api.editarContato(this.id,this.contatoForm.id,this.contatoForm)
      :this.api.criarContato(this.id,this.contatoForm);
    obs.pipe(finalize(()=>this.saving=false)).subscribe({
      next:()=>{this.drawer=null;this.notificarSucesso('Contato salvo','Contato atualizado com sucesso.');this.carregarContatos();},
      error:e=>this.erro=this.descreverErro(e)
    });
  }
  excluirContato(item:ContatoFornecedor):void{
    if(!this.id||!item.id)return;
    this.confirmation.confirm({
      title:'Remover contato',
      message:`Deseja remover o contato “${item.nome}”? O histórico será preservado.`,
      confirmText:'Remover contato',cancelText:'Cancelar',type:'danger',icon:'delete'
    }).subscribe(confirmado=>{
      if(!confirmado||!this.id||!item.id)return;
      this.api.excluirContato(this.id,item.id).subscribe({
        next:()=>{this.notificarSucesso('Contato removido','O histórico do contato foi preservado.');this.carregarContatos();},
        error:e=>this.erro=this.descreverErro(e)
      });
    });
  }
  contatoValor(item:ContatoFornecedor,tipo:CanalFornecedor['tipo']):string{
    return item.meios.filter(m=>m.tipo===tipo).map(m=>m.valor).join(' / ')||'—';
  }
  contatoWhatsapp(item:ContatoFornecedor):string{
    return item.meios.filter(m=>m.tipo==='CELULAR'&&m.whatsapp).map(m=>m.valor).join(' / ')||'—';
  }
  carregarDevolvidos():void{
    if(!this.id)return;this.loading=true;this.erro='';
    this.api.devolucoes(this.id,this.filtroCompra,this.ordem)
      .pipe(finalize(()=>this.loading=false)).subscribe({
        next:x=>this.devolvidos=x,error:e=>this.erro=this.descreverErro(e)
      });
  }
  carregarCreditos():void{
    if(!this.id)return;this.loading=true;this.erro='';
    this.api.creditos(this.id,this.filtroCompra,this.ordem)
      .pipe(finalize(()=>this.loading=false)).subscribe({
        next:x=>this.creditos=x,error:e=>this.erro=this.descreverErro(e)
      });
  }
  moeda(n:number|null|undefined):string {
    return new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(n??0);
  }
  private csvLine(data:unknown[]):string{
    return data.map(valor => {
      const texto = String(valor ?? '');
      const seguro = /^\s*[=+@\-\t\r\n]/.test(texto) ? "'" + texto : texto;
      return '"' + seguro.replace(/"/g, '""') + '"';
    }).join(';');
  }
  private exportarArquivo(nome:string,conteudo:string):void{
    const url=URL.createObjectURL(new Blob(['\uFEFF'+conteudo],{type:'text/csv;charset=utf-8'}));
    const a=document.createElement('a');a.href=url;a.download=nome;a.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  async relatorio():Promise<void>{
    if(this.exporting)return;this.exporting=true;
    try {
      const lista:FornecedorResponse[]=[];let pag=0;
      const parametros = this.parametrosListagem();
      while(true){
        const r=await firstValueFrom(this.api.list({page:pag,size:100,...parametros}));
        lista.push(...(r.content||[]));pag++;
        if(pag>=r.totalPages)break;
      }
      this.exportarArquivo('fornecedores-neritech.csv',[
        this.csvLine(['Fornecedor','CPF/CNPJ','E-mail','Telefone']),
        ...lista.map(f=>this.csvLine([this.labelLinha(f),this.documentoLinha(f),
          f.emailPrincipal,f.telefonePrincipal]))
      ].join('\r\n'));
      this.notificarSucesso('Relatório exportado','Relatório de fornecedores exportado com sucesso.');
    } catch(e){this.erro=this.descreverErro(e);}
    finally{this.exporting=false;}
  }
  abrirImportar():void{
    this.drawer='importar';this.importarEtapa=1;this.importarLinhas=[];this.importarErro='';
  }
  baixarModelo():void{
    this.exportarArquivo('modelo-fornecedores.csv',
      'Tipo de pessoa;CPF;CNPJ;Nome/Razão social;Nome fantasia;Email;Classificação\nJURIDICA;;11.222.333/0001-81;Exemplo Ltda;Exemplo;contato@exemplo.com;OUTROS\n');
  }
  async selecionarCsv(event:Event):Promise<void>{
    const file=(event.target as HTMLInputElement).files?.[0];if(!file)return;
    this.importarNome=file.name;this.importarErro='';
    try{
      if(file.size>2_000_000)throw Error('Arquivo deve ter até 2 MB.');
      const text=(await file.text()).replace(/^\uFEFF/,'');
      const lines=text.split(/\r?\n/).filter(x=>x.trim());
      if(lines.length<2)throw Error('Arquivo sem registros.');
      const parse=(line:string):string[]=>{
        const vals:string[]=[];let current='',quoted=false;
        for(let i=0;i<line.length;i++){
          const c=line[i];if(c==='"'){if(quoted&&line[i+1]==='"'){current+='"';i++;}else quoted=!quoted;}
          else if(c===';'&&!quoted){vals.push(current.trim());current='';}
          else current+=c;
        } if(quoted)throw Error('CSV com aspas inválidas.');
        vals.push(current.trim());return vals;
      };
      const names=parse(lines[0]).map(x=>x.toLocaleLowerCase('pt-BR').normalize('NFD').replace(/[\u0300-\u036f]/g,''));
      const expected=['tipo de pessoa','cpf','cnpj','nome/razao social','nome fantasia','email','classificacao'];
      if(expected.some(n=>!names.includes(n)))throw Error('Cabeçalhos inválidos; baixe o modelo CSV.');
      const rows=lines.slice(1).map((line,index)=>{
        const d=parse(line);const at=(n:string)=>d[names.indexOf(n)]||'';
        const pessoa=at('tipo de pessoa').toUpperCase();
        if(pessoa!=='FISICA'&&pessoa!=='JURIDICA')throw Error('Tipo inválido na linha '+(index+2));
        if(!at('nome/razao social'))throw Error('Nome obrigatório na linha '+(index+2));
        const classe=at('classificacao').toUpperCase()||'OUTROS';
        if(!['OUTROS','A','B','C','D','E'].includes(classe))throw Error('Classificação inválida na linha '+(index+2));
        return {tipoPessoa:pessoa as TipoPessoa,cpf:at('cpf'),cnpj:at('cnpj'),
          razaoSocial:at('nome/razao social'),nomeFantasia:at('nome fantasia'),
          email:at('email'),classificacao:classe};
      });
      if(rows.length>500)throw Error('Limite de 500 fornecedores por arquivo.');
      this.importarLinhas=rows;this.importarEtapa=2;
    }catch(e){this.importarErro=(e as Error).message;}
  }
  confirmarImportacao():void{
    if(!this.importarLinhas.length||this.saving)return;
    this.saving=true;
    this.api.importar(this.importarLinhas).pipe(finalize(()=>this.saving=false)).subscribe({
      next:r=>{this.importarEtapa=3;this.notificarSucesso('Importação concluída',r.importados+' fornecedores importados.');this.listar(true);},
      error:e=>this.importarErro=this.descreverErro(e)
    });
  }
  erroDesenho():void{this.erro='';}
  private descreverErro(e:any):string {
    if(e?.status===403)return 'Acesso negado: empresa ou permissão insuficiente.';
    if(e?.status===409)return 'Cadastro duplicado ou registro alterado por outra sessão (409).';
    if(e?.status===422||e?.status===400)return e.error?.message||'Dados inválidos. Revise os campos.';
    if(e?.status===0)return 'Sem conexão com o servidor.';
    return 'Não foi possível concluir a operação.';
  }
}
