import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, Input, Output, EventEmitter, ElementRef, ViewChild } from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { MessageService } from 'primeng/api';
import { ConfirmationService } from '@shared/services/confirmation.service';
import { LocalStorageService } from '@shared/services/storage.service';
import { forkJoin, take } from 'rxjs';
import { AuthService } from '@core';
import { environment } from '@env/environment';
import { UsuarioResponse } from '../../configuracoes/permissoes/usuario.models';
import { MinhaContaService } from '../minha-conta.service';
import { Chave, Politica, PreferenciasService } from '../../configuracoes/preferencias/preferencias.service';
import { AlteracaoItemConfiguracao, GrupoItemConfiguracao, ItemConfiguracao, ItensConfiguracaoService } from '../../configuracoes/preferencias/itens-configuracao.service';
import { CertificadoProtegido, ConfiguracaoSmtp, ConfiguracoesSegurasService } from './configuracoes-seguras.service';
import { TemplateComunicacaoResponse, TemplateComunicacaoService } from '../../configuracoes/modelos-mensagens/template-comunicacao.service';
import { SituacaoService, SituacaoResponse } from '../../configuracoes/situacao/situacao.service';

@Component({ selector: 'app-profile-overview', templateUrl: './overview.html', styleUrl: './overview.scss', imports: [CommonModule, FormsModule, ReactiveFormsModule] })
export class ProfileOverview implements OnInit {
  @Input() modal = false;
  @Input() abaInicial: 'perfil' | 'matriz' = 'perfil';
  @Output() fecharConta = new EventEmitter<void>();
  private readonly construtor = inject(FormBuilder);
  private readonly servico = inject(MinhaContaService);
  private readonly roteador = inject(Router);
  private readonly autenticacao = inject(AuthService);
  private readonly preferencias = inject(PreferenciasService);
  private readonly itensConfiguracao = inject(ItensConfiguracaoService);
  private readonly configuracoesSeguras = inject(ConfiguracoesSegurasService);
  private readonly mensagens = inject(MessageService);
  private readonly templatesComunicacao = inject(TemplateComunicacaoService);
  private readonly situacoesService = inject(SituacaoService);
  private readonly confirmacoes = inject(ConfirmationService);
  private readonly armazenamento = inject(LocalStorageService);
  readonly preVisualizacao = environment.uxPreview;
  usuario?: UsuarioResponse;
  secao: 'geral' | 'email' | 'vinculos' = 'geral';
  aba: 'perfil' | 'matriz' = 'perfil';
  secaoMatriz = 'configGeral';
  grupoMatriz = 'geral';
  politicasMatriz: Partial<Record<Chave, Politica>> = {};
  valoresMatriz: Partial<Record<Chave, string>> = {};
  carregandoMatriz = false;
  salvandoMatriz = false;
  erroMatriz = '';
  sucessoMatriz = '';
  itensMatriz: ItemConfiguracao[] = [];
  buscaItensMatriz = '';
  carregandoItensMatriz = false;
  modalItemMatriz = false;
  salvandoItemMatriz = false;
  descricaoItemMatriz = '';
  corItemMatriz = '#899198';
  itemEditandoMatriz?: ItemConfiguracao;
  erroItemMatriz = '';
  readonly formularioSmtp = this.construtor.nonNullable.group({ email: ['', [Validators.required, Validators.email, Validators.maxLength(254)]], senha: [''], servidorSmtp: ['', [Validators.required, Validators.maxLength(255)]], portaSmtp: [587, [Validators.required, Validators.min(1), Validators.max(65535)]], usarSsl: [false], usarTls: [false], assinatura: [''] });
  escopoSmtp: 'MATRIZ' | 'CRM' = 'MATRIZ';
  temSenhaSmtp = false;
  editandoSenhaSmtp = false;
  carregandoSmtp = false;
  salvandoSmtp = false;
  verificandoSmtp = false;
  erroSmtp = '';
  sucessoSmtp = '';
  templatesWhatsapp: TemplateComunicacaoResponse[] = [];
  templateEditandoWhatsapp?: TemplateComunicacaoResponse;
  carregandoTemplatesWhatsapp = false;
  templateDrawerAberto = false;
  salvandoTemplateWhatsapp = false;
  nomeTemplateWhatsapp = '';
  mensagemTemplateWhatsapp = '';
  mostrandoTagsWhatsapp = false;
  mostrandoDescricaoWhatsapp = false;
  erroNomeTemplateWhatsapp = '';
  erroMensagemTemplateWhatsapp = '';
  @ViewChild('mensagemTemplateInput') mensagemTemplateInput?: ElementRef<HTMLTextAreaElement>;
  readonly tagsTemplateWhatsapp = ['{{nomeDoCliente}}','{{numeroOS}}','{{urlDoOrcamento}}','{{modeloDoVeiculo}}','{{placaDoVeiculo}}','{{dataEntrada}}'];
  statusOs: SituacaoResponse[] = [];
  buscaStatusOs = '';
  carregandoStatusOs = false;
  modalStatusOs = false;
  salvandoStatusOs = false;
  statusEditandoOs?: SituacaoResponse;
  descricaoStatusOs = '';
  tipoStatusOs: 'ABERTURA'|'PROGRESSO'|'FINALIZACAO'|'CONCLUIDO' = 'ABERTURA';
  corStatusOs = '#2D2D2D';
  erroStatusOs = '';
  statusArrastado?: number;
  certificadosProtegidos: CertificadoProtegido[] = [];
  carregandoCertificados = false;
  modalCertificado = false;
  nomeCertificado = '';
  emailCertificado = '';
  senhaCertificado = '';
  arquivoCertificado?: File;
  erroCertificado = '';
  salvandoCertificado = false;
  readonly coresItensMatriz = ['#2D2D2D','#899198','#FF4D55','#E83E7A','#BA42D2','#7544E8','#4367E8','#2585DA','#16A7B9','#12B886','#3BB956','#7EC51D','#F3A900','#FF7A00','#FFFFFF00'];
  readonly camposCompraMatriz = [
    { chave: 'alterarPrecoCompra' as Chave, rotulo: 'Alterar o preço do produto ao autorizar uma compra', tipo: 'opcao' },
    { chave: 'enviarCustoCompraOs' as Chave, rotulo: 'Enviar o preço de custo dos itens da OS ao vincular na compra', tipo: 'booleano' },
    { chave: 'atualizarFabricanteCompra' as Chave, rotulo: 'Atualizar o fabricante do item da ordem de serviço conforme o item da compra vinculada', tipo: 'booleano' },
    { chave: 'atualizarOrigemCompra' as Chave, rotulo: 'Atualizar automaticamente o campo origem no cadastro da peça ao autorizar compra', tipo: 'booleano' },
    { chave: 'atualizarNcmImportacao' as Chave, rotulo: 'Atualiza NCM na importação de XML de compra', tipo: 'booleano' },
  ];
  readonly camposFinanceiroMatriz = [
    { chave: 'liquidarBoletoNoVencimento' as Chave, rotulo: 'Parcelas serão liquidadas apenas se os boletos forem pagos antes da data de vencimento.', tipo: 'booleano' },
    { chave: 'liquidacaoAutomaticaBoleto' as Chave, rotulo: 'Habilitar liquidação automática de parcelas após pagamento do boleto', tipo: 'booleano' },
    { chave: 'orientacaoImpressaoBoleto' as Chave, rotulo: 'Orientação da impressão', tipo: 'opcao' },
  ];
  readonly camposVendaMatriz = [{ chave: 'estoqueTodasEmpresasVenda' as Chave, rotulo: 'Visualizar o estoque de todas as empresas na seleção de peça', tipo: 'booleano' }];
  readonly camposCrmMatriz = [
    { chave: 'calculoRevisaoCrm' as Chave, rotulo: 'Cálculo para envio de próximas revisões será feito por', tipo: 'opcao' },
    { chave: 'nomeRemetenteCrm' as Chave, rotulo: 'Nome do remetente', tipo: 'texto' },
    { chave: 'emailRespostaCrm' as Chave, rotulo: 'E-mail de resposta', tipo: 'texto' },
    { chave: 'crmAniversario' as Chave, rotulo: 'Aniversário', tipo: 'booleano' },
    { chave: 'crmServicosFuturos' as Chave, rotulo: 'Serviços futuros', tipo: 'booleano' },
    { chave: 'crmProximasRevisoes' as Chave, rotulo: 'Próximas revisões', tipo: 'booleano' },
    { chave: 'crmClientesSemMovimento' as Chave, rotulo: 'Clientes sem movimento', tipo: 'booleano' },
    { chave: 'crmPesquisaSatisfacao' as Chave, rotulo: 'Pesquisa de satisfação', tipo: 'booleano' },
    { chave: 'crmCobrancaDividas' as Chave, rotulo: 'Cobrança de dívidas', tipo: 'booleano' },
    { chave: 'crmViaSmtp' as Chave, rotulo: 'Enviar e-mails de CRM via SMTP', tipo: 'booleano' },
  ];
  readonly camposRelatorioMatriz = [
    { chave: 'relatorioQuadroAnotacoes' as Chave, rotulo: 'Exibir quadro de anotações em relatório de oficina', tipo: 'booleano' },
    { chave: 'relatorioSepararAreas' as Chave, rotulo: 'Separar itens da listagem de serviços e peças do relatório administrativo por área', tipo: 'booleano' },
    { chave: 'relatorioDadosCliente' as Chave, rotulo: 'Exibir informações do cliente em relatório de oficina', tipo: 'booleano' },
    { chave: 'ordenacaoRelatorio' as Chave, rotulo: 'Ordenar relatórios administrativos por', tipo: 'opcao' },
    { chave: 'baseCalculoComissao' as Chave, rotulo: 'Selecione o valor a ser utilizado no cálculo da comissão', tipo: 'opcao' },
  ];
  readonly camposFiscalMatriz = [{ chave: 'notaFiscalOutraEmpresa' as Chave, rotulo: 'Permitir gerar nota fiscal para empresa diferente', tipo: 'booleano' }];
  readonly chavesCompraMatriz: Chave[] = this.camposCompraMatriz.map(campo => campo.chave);
  readonly chavesCrmMatriz: Chave[] = this.camposCrmMatriz.map(campo => campo.chave);
  readonly chavesRelatorioMatriz: Chave[] = this.camposRelatorioMatriz.map(campo => campo.chave);
  telaCheia = false;
  carregando = false;
  erro = '';
  sucesso = '';
  readonly formularioEmail = this.construtor.nonNullable.group({ email: ['', [Validators.required, Validators.email, Validators.maxLength(254)]] });
  readonly formularioSenha = this.construtor.nonNullable.group({
    senhaAtual: ['', Validators.required],
    novaSenha: ['', [Validators.required, Validators.minLength(12)]],
    confirmarSenha: ['', Validators.required],
  });
  visibilidadeSenhas = { atual: false, nova: false, confirmacao: false };
  readonly opcoesCategoriaMatriz: { chave: Chave; rotulo: string }[] = [
    { chave: 'categoriaEmContasReceber', rotulo: 'Exibir categoria do cliente em contas a receber?' },
    { chave: 'categoriaEmVendaDireta', rotulo: 'Exibir categoria do cliente na venda direta?' },
    { chave: 'categoriaEmNotaFiscal', rotulo: 'Exibir categoria do cliente na nota fiscal?' },
    { chave: 'categoriaEmOrdemServico', rotulo: 'Exibir categoria do cliente na ordem de serviço?' },
    { chave: 'categoriaEmListagem', rotulo: 'Exibir categoria do cliente na listagem de cliente?' },
  ];

  ngOnInit(): void { this.aba = this.abaInicial; this.carregar(); if (this.aba === 'matriz') this.carregarPoliticasMatriz(); }
  selecionarAba(aba: 'perfil' | 'matriz'): void { this.aba = aba; if (aba === 'matriz' && !Object.keys(this.politicasMatriz).length) this.carregarPoliticasMatriz(); }
  carregarSmtpPerfil(): void { this.escopoSmtp='MATRIZ';this.carregandoSmtp=true;this.erroSmtp='';this.configuracoesSeguras.obterSmtpPerfil().pipe(take(1)).subscribe({next:dados=>{this.aplicarSmtp(dados);this.carregandoSmtp=false;},error:falha=>{console.error('Falha ao carregar SMTP pessoal.',{status:falha?.status});this.erroSmtp='Não foi possível carregar sua configuração de e-mail.';this.carregandoSmtp=false;}}); }
  cancelarAlteracaoSenhaSmtp(): void {this.editandoSenhaSmtp=false;this.formularioSmtp.controls.senha.setValue('');this.formularioSmtp.controls.senha.markAsPristine();}
  salvarSmtpPerfil(): void {this.erroSmtp='';if(this.formularioSmtp.invalid){this.formularioSmtp.markAllAsTouched();return;}const dados=this.formularioSmtp.getRawValue();if(!this.temSenhaSmtp&&!dados.senha){this.erroSmtp='Informe a senha do servidor SMTP para salvar.';return;}this.salvandoSmtp=true;this.configuracoesSeguras.salvarSmtpPerfil(dados).pipe(take(1)).subscribe({next:resposta=>{this.aplicarSmtp(resposta);this.salvandoSmtp=false;this.mensagens.add({severity:'success',summary:'Alteração de configuração',detail:'Configuração alterada com sucesso!',life:5000});},error:falha=>{console.error('Falha ao salvar SMTP pessoal.',{status:falha?.status});this.erroSmtp='Não foi possível salvar sua configuração. Confira os campos e tente novamente.';this.salvandoSmtp=false;}});}
  verificarSmtpPerfil(): void {const dados=this.formularioSmtp.getRawValue();if(this.formularioSmtp.invalid||(!this.temSenhaSmtp&&!dados.senha)){this.erroSmtp='Preencha e-mail, senha, SMTP e porta para verificar.';this.formularioSmtp.markAllAsTouched();return;}this.verificandoSmtp=true;this.configuracoesSeguras.verificarSmtpPerfil(dados).pipe(take(1)).subscribe({next:()=>{this.verificandoSmtp=false;this.mensagens.add({severity:'success',summary:'Verificação de e-mail',detail:'E-mail de verificação enviado.',life:5000});},error:falha=>{console.error('Falha ao verificar SMTP pessoal.',{status:falha?.status});this.erroSmtp='Não foi possível enviar o e-mail de verificação. Confira servidor, porta e credenciais.';this.verificandoSmtp=false;}});}
  carregar(): void {
    this.carregando = true; this.erro = '';
    this.servico.obterMinhaConta().pipe(take(1)).subscribe({
      next: usuario => { this.usuario = usuario; this.formularioEmail.patchValue({ email: usuario.email }); this.carregando = false; },
      error: falha => { console.error('Falha ao carregar a própria conta.', { status: falha?.status }); this.erro = 'Não foi possível carregar sua conta. Atualize a tela e tente novamente.'; this.carregando = false; },
    });
  }
  salvarEmail(): void {
    this.sucesso = ''; this.erro = '';
    if (this.formularioEmail.invalid) { this.formularioEmail.markAllAsTouched(); return; }
    const dados = this.formularioEmail.getRawValue();
    const senhaAtual = this.formularioSenha.controls.senhaAtual.value;
    if (!senhaAtual) { this.erro = 'Informe a senha atual em Credenciais de acesso para confirmar a alteração do e-mail.'; this.formularioSenha.controls.senhaAtual.markAsTouched(); return; }
    this.carregando = true;
    this.servico.atualizarEmail(dados.email, senhaAtual).pipe(take(1)).subscribe({
      next: usuario => { this.usuario = usuario; this.carregando = false; this.sucesso = 'E-mail atualizado. Entre novamente usando o novo endereço.'; this.autenticacao.logout().pipe(take(1)).subscribe({ next: () => void this.roteador.navigateByUrl('/auth/login'), error: () => void this.roteador.navigateByUrl('/auth/login') }); },
      error: falha => { console.error('Falha ao salvar o e-mail da própria conta.', { status: falha?.status }); this.carregando = false; this.erro = falha?.status === 409 ? 'Este e-mail já está cadastrado nesta empresa.' : 'Não foi possível atualizar o e-mail. Confira sua senha atual.'; },
    });
  }
  alternarVisibilidadeSenha(campo: 'atual' | 'nova' | 'confirmacao'): void { this.visibilidadeSenhas[campo] = !this.visibilidadeSenhas[campo]; }
  selecionarSecaoMatriz(secao: string, grupo: string): void { this.secaoMatriz = secao; this.grupoMatriz = grupo; this.sucessoMatriz = ''; if (!Object.keys(this.politicasMatriz).length) this.carregarPoliticasMatriz(); if (['categorias','recomendacoes','etiquetas','etiquetasFinanceiro','etiquetasVenda'].includes(secao)) this.carregarItensMatriz(); if (secao === 'configEmail' || secao === 'crmEmail') this.carregarSmtp(secao === 'crmEmail' ? 'CRM' : 'MATRIZ'); if (secao === 'templates') this.carregarTemplatesWhatsapp(); if (secao === 'status') this.carregarStatusOs(); if (secao === 'certificados') this.carregarCertificados(); }
  private empresaAtualId(): number | null { const id=Number(this.armazenamento.get('tenantId')); return Number.isSafeInteger(id)&&id>0?id:null; }
  carregarStatusOs(): void { this.carregandoStatusOs=true;this.situacoesService.list({page:0,size:1000,sort:'ordemExibicao,asc'}).pipe(take(1)).subscribe({next:pagina=>{this.statusOs=[...(pagina.content??[])].sort((a,b)=>(a.ordemExibicao??0)-(b.ordemExibicao??0)||a.id-b.id);this.carregandoStatusOs=false;},error:falha=>{this.mensagens.add({severity:'error',summary:'Erro ao carregar status',detail:this.mensagemErroBruta(falha),life:9000});this.carregandoStatusOs=false;}}); }
  get statusOsFiltrados(): SituacaoResponse[] { const busca=this.buscaStatusOs.trim().toLocaleLowerCase();return this.statusOs.filter(item=>!busca||item.nmSituacao.toLocaleLowerCase().includes(busca)); }
  abrirStatusOs(item?:SituacaoResponse):void{this.statusEditandoOs=item;this.descricaoStatusOs=item?.nmSituacao??'';this.tipoStatusOs=item?.tipoStatus??'ABERTURA';this.corStatusOs=item?.corSituacao??this.coresItensMatriz[0];this.erroStatusOs='';this.modalStatusOs=true;}
  fecharStatusOs():void{if(!this.salvandoStatusOs)this.modalStatusOs=false;}
  salvarStatusOs():void{const empresaId=this.empresaAtualId(),descricao=this.descricaoStatusOs.trim();if(!empresaId){this.erroStatusOs='Empresa não identificada na sessão.';return;}if(descricao.length<2||descricao.length>255){this.erroStatusOs='A descrição deve conter de 2 a 255 caracteres.';return;}const payload={empresaId,nmSituacao:descricao,dsSituacao:'',corSituacao:this.corStatusOs,tipoStatus:this.tipoStatusOs,ordemExibicao:this.statusEditandoOs?.ordemExibicao??this.statusOs.length};this.salvandoStatusOs=true;const req=this.statusEditandoOs?this.situacoesService.update(this.statusEditandoOs.id,payload):this.situacoesService.create(payload);req.pipe(take(1)).subscribe({next:()=>{this.modalStatusOs=false;this.salvandoStatusOs=false;this.mensagens.add({severity:'success',summary:'Alteração de configuração',detail:'Configuração alterada com sucesso!',life:5000});this.carregarStatusOs();},error:falha=>{this.erroStatusOs=this.mensagemErroBruta(falha);this.mensagens.add({severity:'error',summary:'Erro ao salvar status',detail:this.mensagemErroBruta(falha),life:9000});this.salvandoStatusOs=false;}});}
  excluirStatusOs(item:SituacaoResponse):void{this.confirmacoes.confirm({title:'Excluir status',message:`Deseja excluir o status “${item.nmSituacao}”?`,confirmText:'Excluir',cancelText:'Cancelar',type:'danger',icon:'warning'}).pipe(take(1)).subscribe(ok=>{if(!ok)return;this.situacoesService.delete(item.id).pipe(take(1)).subscribe({next:()=>{this.mensagens.add({severity:'success',summary:'Alteração de configuração',detail:'Configuração alterada com sucesso!',life:5000});this.carregarStatusOs();},error:falha=>this.mensagens.add({severity:'error',summary:'Erro ao excluir status',detail:this.mensagemErroBruta(falha),life:9000})});});}
  iniciarArrasteStatus(id:number):void{this.statusArrastado=id;}
  soltarStatus(alvo:number):void{if(!this.statusArrastado||this.statusArrastado===alvo)return;const lista=[...this.statusOs],origem=lista.findIndex(x=>x.id===this.statusArrastado),destino=lista.findIndex(x=>x.id===alvo);if(origem<0||destino<0)return;const [movido]=lista.splice(origem,1);lista.splice(destino,0,movido);this.statusOs=lista;this.statusArrastado=undefined;const empresaId=this.empresaAtualId();if(!empresaId)return;forkJoin(lista.map((item,ordemExibicao)=>this.situacoesService.update(item.id,{empresaId,nmSituacao:item.nmSituacao,dsSituacao:item.dsSituacao,corSituacao:item.corSituacao,tipoStatus:item.tipoStatus,ordemExibicao}))).pipe(take(1)).subscribe({next:()=>this.mensagens.add({severity:'success',summary:'Ordem atualizada',detail:'Ordem dos status salva.',life:5000}),error:falha=>{this.mensagens.add({severity:'error',summary:'Erro ao ordenar status',detail:this.mensagemErroBruta(falha),life:9000});this.carregarStatusOs();}});}
  private mensagemErroBruta(falha: {error?: unknown; message?: string; status?: number}): string { if (typeof falha?.error === 'string') return falha.error; if (falha?.error !== undefined) { try { return JSON.stringify(falha.error); } catch { /* objeto não serializável */ } } return falha?.message || `HTTP ${falha?.status ?? 'ERROR'}`; }
  carregarTemplatesWhatsapp(): void {const empresaId=this.empresaAtualId();if(!empresaId){this.mensagens.add({severity:'error',summary:'Empresa não identificada',detail:'Atualize a sessão e tente novamente.',life:7000});return;}this.carregandoTemplatesWhatsapp=true;this.templatesComunicacao.list(empresaId,{page:0,size:1000,sort:'nome,asc'}).pipe(take(1)).subscribe({next:pagina=>{this.templatesWhatsapp=(pagina.content??[]).filter(template=>template.tipoTemplate==='WHATSAPP');this.carregandoTemplatesWhatsapp=false;},error:falha=>{console.error('Falha ao carregar templates WhatsApp.',{status:falha?.status});this.mensagens.add({severity:'error',summary:'Erro ao carregar templates',detail:this.mensagemErroBruta(falha),life:9000});this.carregandoTemplatesWhatsapp=false;}});}
  abrirTemplateWhatsapp(template?: TemplateComunicacaoResponse): void {this.templateEditandoWhatsapp=template;this.nomeTemplateWhatsapp=template?.nome??'';this.mensagemTemplateWhatsapp=template?.conteudo??'';this.erroNomeTemplateWhatsapp='';this.erroMensagemTemplateWhatsapp='';this.mostrandoTagsWhatsapp=false;this.mostrandoDescricaoWhatsapp=false;this.templateDrawerAberto=true;}
  fecharTemplateWhatsapp(): void {if(!this.salvandoTemplateWhatsapp)this.templateDrawerAberto=false;}
  inserirTagTemplateWhatsapp(tag: string): void {this.inserirNoCursorTemplate(tag);}
  formatarTextoTemplateWhatsapp(formato:'negrito'|'italico'|'sublinhado'): void {const area=this.mensagemTemplateInput?.nativeElement;if(!area)return;const valor=this.mensagemTemplateWhatsapp,inicio=area.selectionStart,fim=area.selectionEnd,selecionado=valor.slice(inicio,fim),marcador=formato==='negrito'?'*':formato==='italico'?'_':'~',insercao=`${marcador}${selecionado||'texto'}${marcador}`;this.mensagemTemplateWhatsapp=valor.slice(0,inicio)+insercao+valor.slice(fim);requestAnimationFrame(()=>{area.focus();const pos=inicio+marcador.length+(selecionado?selecionado.length:0);area.setSelectionRange(selecionado?pos:pos,pos);});}
  private inserirNoCursorTemplate(texto:string):void {const area=this.mensagemTemplateInput?.nativeElement;if(!area){this.mensagemTemplateWhatsapp+=texto;return;}const inicio=area.selectionStart,fim=area.selectionEnd;this.mensagemTemplateWhatsapp=this.mensagemTemplateWhatsapp.slice(0,inicio)+texto+this.mensagemTemplateWhatsapp.slice(fim);requestAnimationFrame(()=>{area.focus();area.setSelectionRange(inicio+texto.length,inicio+texto.length);});}
  salvarTemplateWhatsapp(): void {const nome=this.nomeTemplateWhatsapp.trim(),conteudo=this.mensagemTemplateWhatsapp.trim();this.erroNomeTemplateWhatsapp=nome.length<2||nome.length>100?'Informe um nome de 2 a 100 caracteres.':'';this.erroMensagemTemplateWhatsapp=conteudo.length<10||conteudo.length>500?'A mensagem precisa ter entre 10 e 500 caracteres.':'';if(this.erroNomeTemplateWhatsapp||this.erroMensagemTemplateWhatsapp)return;const empresaId=this.empresaAtualId();if(!empresaId){this.mensagens.add({severity:'error',summary:'Empresa não identificada',detail:'Atualize a sessão e tente novamente.',life:7000});return;}const editando=Boolean(this.templateEditandoWhatsapp);this.salvandoTemplateWhatsapp=true;const payload={empresaId,nome,tipoTemplate:'WHATSAPP' as const,categoria:this.templateEditandoWhatsapp?.categoria??'OUTROS' as const,conteudo,ativo:this.templateEditandoWhatsapp?.ativo??true,padraoCategoria:this.templateEditandoWhatsapp?.padraoCategoria??false,personalizavel:this.templateEditandoWhatsapp?.personalizavel??true,requerAprovacao:this.templateEditandoWhatsapp?.requerAprovacao??false};const requisicao=this.templateEditandoWhatsapp?this.templatesComunicacao.update(this.templateEditandoWhatsapp.id,payload):this.templatesComunicacao.create(payload);requisicao.pipe(take(1)).subscribe({next:template=>{this.templatesWhatsapp=[...this.templatesWhatsapp.filter(item=>item.id!==template.id),template].sort((a,b)=>a.nome.localeCompare(b.nome));this.templateDrawerAberto=false;this.templateEditandoWhatsapp=undefined;this.salvandoTemplateWhatsapp=false;this.mensagens.add({severity:'success',summary:editando?'Template atualizado':'Template criado',detail:'Template do WhatsApp salvo com sucesso.',life:5000});},error:falha=>{console.error('Falha ao salvar template WhatsApp.',{status:falha?.status});this.mensagens.add({severity:'error',summary:'Erro ao salvar template',detail:this.mensagemErroBruta(falha),life:9000});this.salvandoTemplateWhatsapp=false;}});}
  excluirTemplateWhatsapp(template:TemplateComunicacaoResponse): void {this.confirmacoes.confirm({title:'Excluir template',message:`Deseja excluir o template “${template.nome}”?`,confirmText:'Excluir',cancelText:'Cancelar',type:'danger',icon:'warning'}).pipe(take(1)).subscribe(confirmado=>{if(!confirmado)return;this.templatesComunicacao.delete(template.id).pipe(take(1)).subscribe({next:()=>{this.templatesWhatsapp=this.templatesWhatsapp.filter(item=>item.id!==template.id);this.mensagens.add({severity:'success',summary:'Template excluído',detail:'Template do WhatsApp excluído com sucesso.',life:5000});},error:falha=>{console.error('Falha ao excluir template WhatsApp.',{status:falha?.status});this.mensagens.add({severity:'error',summary:'Erro ao excluir template',detail:this.mensagemErroBruta(falha),life:9000});}});});}
  carregarSmtp(escopo: 'MATRIZ'|'CRM'): void { this.escopoSmtp=escopo; this.carregandoSmtp=true; this.erroSmtp=''; this.configuracoesSeguras.obterSmtp(escopo).pipe(take(1)).subscribe({next:dados=>{this.aplicarSmtp(dados);this.carregandoSmtp=false;},error:falha=>{console.error('Falha ao carregar configuração SMTP.',{status:falha?.status});this.mensagens.add({severity:'error',summary:'Erro ao carregar configuração de e-mail',detail:this.mensagemErroBruta(falha),life:9000});this.carregandoSmtp=false;}}); }
  private aplicarSmtp(dados: ConfiguracaoSmtp): void { this.temSenhaSmtp=dados.temSenha;this.editandoSenhaSmtp=false; this.formularioSmtp.patchValue({email:dados.email,servidorSmtp:dados.servidorSmtp,portaSmtp:dados.portaSmtp,usarSsl:dados.usarSsl,usarTls:dados.usarTls,assinatura:dados.assinatura,senha:''}); }
  salvarSmtp(): void { this.erroSmtp='';this.sucessoSmtp='';if(this.formularioSmtp.invalid){this.formularioSmtp.markAllAsTouched();this.mensagens.add({severity:'error',summary:'Dados de e-mail inválidos',detail:'Confira os campos obrigatórios e o formato do e-mail.',life:7000});return;}const dados=this.formularioSmtp.getRawValue();if(!this.temSenhaSmtp&&!dados.senha){this.mensagens.add({severity:'error',summary:'Senha obrigatória',detail:'Informe a senha do servidor SMTP.',life:7000});return;}this.salvandoSmtp=true;this.configuracoesSeguras.salvarSmtp(this.escopoSmtp,dados).pipe(take(1)).subscribe({next:resposta=>{this.aplicarSmtp(resposta);this.sucessoSmtp='';this.salvandoSmtp=false;this.mensagens.add({severity:'success',summary:'Alteração de configuração',detail:'Configuração alterada com sucesso!',life:5000});},error:falha=>{console.error('Falha ao salvar configuração SMTP.',{status:falha?.status});this.mensagens.add({severity:'error',summary:'Erro ao salvar configuração de e-mail',detail:this.mensagemErroBruta(falha),life:9000});this.salvandoSmtp=false;}}); }
  verificarSmtp(): void { this.erroSmtp='';this.sucessoSmtp='';const dados=this.formularioSmtp.getRawValue();if(this.formularioSmtp.invalid||(!this.temSenhaSmtp&&!dados.senha)){this.formularioSmtp.markAllAsTouched();this.mensagens.add({severity:'error',summary:'Dados incompletos',detail:'Preencha e-mail, senha, SMTP e porta para verificar.',life:7000});return;}this.verificandoSmtp=true;this.configuracoesSeguras.verificarSmtp(this.escopoSmtp,dados).pipe(take(1)).subscribe({next:()=>{this.sucessoSmtp='';this.verificandoSmtp=false;this.mensagens.add({severity:'success',summary:'Verificação de e-mail',detail:'E-mail de verificação enviado.',life:5000});},error:falha=>{console.error('Falha na verificação SMTP.',{status:falha?.status});this.mensagens.add({severity:'error',summary:'Erro ao verificar configuração de e-mail',detail:this.mensagemErroBruta(falha),life:9000});this.verificandoSmtp=false;}}); }
  formatarAssinatura(formato: 'b'|'i'|'u'): void { const campo=document.querySelector<HTMLTextAreaElement>('.editor-assinatura textarea');if(!campo)return;const inicio=campo.selectionStart,fim=campo.selectionEnd,valor=campo.value,selecionado=valor.slice(inicio,fim)||'texto';const novo=`${valor.slice(0,inicio)}<${formato}>${selecionado}</${formato}>${valor.slice(fim)}`;this.formularioSmtp.controls.assinatura.setValue(novo);campo.focus();campo.setSelectionRange(inicio+formato.length+2,inicio+formato.length+2+selecionado.length);}
  carregarCertificados(): void {this.carregandoCertificados=true;this.erroCertificado='';this.configuracoesSeguras.listarCertificados().pipe(take(1)).subscribe({next:lista=>{this.certificadosProtegidos=lista;this.carregandoCertificados=false;},error:falha=>{console.error('Falha ao listar certificados digitais.',{status:falha?.status});this.erroCertificado=falha?.status===403?'Você não tem permissão para consultar certificados.':'Não foi possível carregar os certificados desta empresa.';this.carregandoCertificados=false;}});}
  abrirCertificado(): void {this.nomeCertificado='';this.emailCertificado='';this.senhaCertificado='';this.arquivoCertificado=undefined;this.erroCertificado='';this.modalCertificado=true;}
  selecionarArquivoCertificado(evento: Event): void {const entrada=evento.target as HTMLInputElement;this.arquivoCertificado=entrada.files?.[0];if(this.arquivoCertificado){this.nomeCertificado=this.arquivoCertificado.name;if(!/\.(pfx|p12)$/i.test(this.arquivoCertificado.name))this.erroCertificado='Selecione um arquivo .pfx ou .p12.';else this.erroCertificado='';}}
  salvarCertificado(): void {if(!this.nomeCertificado.trim()||!this.senhaCertificado||!this.arquivoCertificado){this.erroCertificado='Informe o arquivo A1, a senha e o nome do certificado.';return;}if(this.arquivoCertificado.size>5242880){this.erroCertificado='O arquivo deve ter até 5 MB.';return;}const dados=new FormData();dados.append('nomeArquivo',this.nomeCertificado.trim());dados.append('email',this.emailCertificado.trim());dados.append('senha',this.senhaCertificado);dados.append('arquivo',this.arquivoCertificado);this.salvandoCertificado=true;this.erroCertificado='';this.configuracoesSeguras.criarCertificado(dados).pipe(take(1)).subscribe({next:()=>{this.modalCertificado=false;this.salvandoCertificado=false;this.mensagens.add({severity:'success',summary:'Alteração de configuração',detail:'Configuração alterada com sucesso!',life:5000});this.carregarCertificados();},error:falha=>{console.error('Falha ao cadastrar certificado A1.',{status:falha?.status});this.erroCertificado=falha?.status===422?'Arquivo ou senha inválidos. Selecione um certificado A1 válido.':'Não foi possível cadastrar o certificado.';this.salvandoCertificado=false;}});}
  carregarPoliticasMatriz(): void {
    this.carregandoMatriz = true; this.erroMatriz = '';
    this.preferencias.listar('', '', undefined, 0, 100).pipe(take(1)).subscribe({
      next: resposta => { this.politicasMatriz = Object.fromEntries(resposta.content.map(p => [p.chave, p])) as Partial<Record<Chave, Politica>>; this.valoresMatriz = Object.fromEntries(resposta.content.map(p => [p.chave, p.valorAplicado])) as Partial<Record<Chave, string>>; this.carregandoMatriz = false; },
      error: falha => { console.error('Falha ao carregar configurações da matriz.', { status: falha?.status }); this.erroMatriz = 'Não foi possível carregar as configurações autorizadas desta empresa.'; this.carregandoMatriz = false; },
    });
  }
  salvarPoliticasMatriz(chaves: Chave[], tentativa = 0): void {
    for (const chave of chaves) {
      const valor=this.valoresMatriz[chave];
      if (valor===undefined) continue;
      if (chave==='emailRespostaCrm') {
        const normalizado=valor.trim();this.valoresMatriz[chave]=normalizado;
        if (normalizado && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizado)) { this.mensagens.add({severity:'error',summary:'E-mail de resposta inválido',detail:'Informe um endereço no formato nome@dominio.com ou deixe o campo vazio.',life:7000});return; }
      } else if (chave==='nomeRemetenteCrm') this.valoresMatriz[chave]=valor.trim();
    }
    const alteradas = chaves.filter(chave => this.valoresMatriz[chave] !== undefined && this.valoresMatriz[chave] !== (this.politicasMatriz[chave]?.valorAplicado ?? ''));
    if (!alteradas.length || this.salvandoMatriz) return;
    this.salvandoMatriz = true; this.erroMatriz = ''; this.sucessoMatriz = '';
    const requisicoes = alteradas.map(chave => {
      const valor = this.valoresMatriz[chave]!;
      const politica = this.politicasMatriz[chave];
      return politica?.versao == null ? this.preferencias.criar(chave, valor) : this.preferencias.editar(chave, valor, politica.versao);
    });
    forkJoin(requisicoes).pipe(take(1)).subscribe({
      next: atualizadas => { for (const politica of atualizadas) { this.politicasMatriz[politica.chave] = politica; this.valoresMatriz[politica.chave] = politica.valorAplicado; } this.sucessoMatriz = ''; this.salvandoMatriz = false; this.mensagens.add({severity:'success',summary:'Alteração de configuração',detail:'Configuração alterada com sucesso!',life:5000}); },
      error: falha => { console.error('Falha ao salvar configurações da matriz.', { status: falha?.status }); this.erroMatriz = falha?.status === 403 ? 'Você não tem permissão para alterar as configurações da empresa.' : ''; this.salvandoMatriz = false; if (falha?.status === 409 && tentativa === 0) { this.reconciliarPoliticasMatriz(chaves); return; } this.mensagens.add({severity:'error',summary:'Erro ao salvar configuração',detail:this.mensagemErroBruta(falha),life:9000}); },
    });
  }
  private reconciliarPoliticasMatriz(chaves: Chave[]): void {
    const valoresDesejados = Object.fromEntries(chaves.map(chave => [chave, this.valoresMatriz[chave]])) as Partial<Record<Chave,string>>;
    const valoresBase = Object.fromEntries(chaves.map(chave => [chave, this.politicasMatriz[chave]?.valorAplicado ?? this.valorPadraoPolitica(chave)])) as Partial<Record<Chave,string>>;
    this.preferencias.listar('', '', undefined, 0, 100).pipe(take(1)).subscribe({
      next: resposta => {
        const atualizadas = Object.fromEntries(resposta.content.map(p => [p.chave,p])) as Partial<Record<Chave,Politica>>;
        this.politicasMatriz = atualizadas;
        const conflitando = chaves.filter(chave => { const atual=atualizadas[chave]?.valorAplicado??this.valorPadraoPolitica(chave); return atual!==valoresBase[chave]&&atual!==valoresDesejados[chave]; });
        const reenviar = chaves.filter(chave => !conflitando.includes(chave));
        if (!reenviar.length) { this.mensagens.add({severity:'error',summary:'Configuração alterada em outra sessão',detail:'Os campos desta tela mudaram em outra sessão. Revise os valores e salve novamente.',life:9000});return; }
        if (reenviar.every(chave => (atualizadas[chave]?.valorAplicado??this.valorPadraoPolitica(chave))===valoresDesejados[chave])) { this.mensagens.add({severity:'success',summary:'Alteração de configuração',detail:'Configuração alterada com sucesso!',life:5000});return; }
        if (conflitando.length) this.mensagens.add({severity:'warn',summary:'Alguns campos mudaram em outra sessão',detail:`Revise: ${conflitando.map(chave=>this.camposCrmMatriz.find(c=>c.chave===chave)?.rotulo??chave).join(', ')}. Os demais serão salvos.`,life:9000});
        this.salvarPoliticasMatriz(reenviar,1);
      },
      error: falha => this.mensagens.add({severity:'error',summary:'Erro ao atualizar configurações',detail:this.mensagemErroBruta(falha),life:9000}),
    });
  }
  atualizarPolitica(chave: Chave, valor: string): void { this.valoresMatriz[chave] = valor; this.sucessoMatriz = ''; }
  valorCategoriaMatriz(chave: string): string { return this.valoresMatriz[chave as Chave] ?? ''; }
  atualizarCategoriaMatriz(chave: string, valor: string): void { this.atualizarPolitica(chave as Chave, valor); }
  algumaPoliticaAlterada(chaves: Chave[]): boolean { return chaves.some(chave => this.valoresMatriz[chave] !== undefined && this.valoresMatriz[chave] !== (this.politicasMatriz[chave]?.valorAplicado ?? '')); }
  cancelarPoliticasMatriz(chaves: Chave[]): void { for (const chave of chaves) this.valoresMatriz[chave] = this.politicasMatriz[chave]?.valorAplicado ?? this.valorPadraoPolitica(chave); this.erroMatriz = ''; this.sucessoMatriz = ''; }
  private valorPadraoPolitica(chave: Chave): string { return ({ codigoPadraoPecas: 'INTERNO', kmObrigatorio: 'false', atualizarKmAutomaticamente: 'true', ordemSelecaoAvaria: 'LOCAL_AVARIA', periodoExpiracaoSenhas: 'NAO_EXPIRA', categoriaEmContasReceber: 'false', categoriaEmVendaDireta: 'false', categoriaEmNotaFiscal: 'false', categoriaEmOrdemServico: 'false', categoriaEmListagem: 'false' } as Partial<Record<Chave, string>>)[chave] ?? ''; }
  valorPolitica(chave: Chave): string { return this.valoresMatriz[chave] ?? this.politicasMatriz[chave]?.valorAplicado ?? this.valorPadraoPolitica(chave); }
  carregarItensMatriz(): void {
    const grupo = this.grupoItemAtual(); if (!grupo) return;
    this.carregandoItensMatriz = true; this.erroItemMatriz = '';
    this.itensConfiguracao.listar(grupo, this.buscaItensMatriz).pipe(take(1)).subscribe({ next: itens => { this.itensMatriz = itens; this.carregandoItensMatriz = false; }, error: falha => { this.itensMatriz = []; this.erroItemMatriz = falha?.status === 403 ? 'Você não tem permissão para consultar esta configuração.' : 'Não foi possível carregar os itens desta empresa.'; this.carregandoItensMatriz = false; } });
  }
  grupoItemAtual(): GrupoItemConfiguracao | null { return this.secaoMatriz === 'categorias' ? 'CLIENTE_CATEGORIA' : this.secaoMatriz === 'recomendacoes' ? 'CLIENTE_RECOMENDACAO' : this.secaoMatriz === 'etiquetas' ? 'ORDEM_SERVICO_ETIQUETA' : this.secaoMatriz === 'etiquetasFinanceiro' ? 'FINANCEIRO_ETIQUETA' : this.secaoMatriz === 'etiquetasVenda' ? 'VENDA_DIRETA_ETIQUETA' : null; }
  abrirItemMatriz(item?: ItemConfiguracao): void { this.itemEditandoMatriz = item; this.descricaoItemMatriz = item?.descricao ?? ''; this.corItemMatriz = item?.cor ?? '#899198'; this.erroItemMatriz = ''; this.modalItemMatriz = true; }
  fecharItemMatriz(): void { if (!this.salvandoItemMatriz) this.modalItemMatriz = false; }
  salvarItemMatriz(): void {
    const grupo = this.grupoItemAtual(); const descricao = this.descricaoItemMatriz.trim();
    if (!grupo || descricao.length < 2 || descricao.length > 100 || this.salvandoItemMatriz) { this.erroItemMatriz = 'Informe uma descrição de 2 a 100 caracteres.'; return; }
    const alteracao: AlteracaoItemConfiguracao = { grupo, descricao, cor: this.corItemMatriz };
    this.salvandoItemMatriz = true; this.erroItemMatriz = '';
    const requisicao = this.itemEditandoMatriz ? this.itensConfiguracao.editar(this.itemEditandoMatriz.id, alteracao) : this.itensConfiguracao.criar(alteracao);
    requisicao.pipe(take(1)).subscribe({ next: () => { this.salvandoItemMatriz = false; this.modalItemMatriz = false; this.mensagens.add({severity:'success',summary:'Alteração de configuração',detail:'Configuração alterada com sucesso!',life:5000}); this.carregarItensMatriz(); }, error: falha => { this.salvandoItemMatriz = false; this.erroItemMatriz = falha?.status === 409 ? 'Já existe um item com essa descrição.' : falha?.status === 403 ? 'Você não tem permissão para salvar este item.' : 'Não foi possível salvar o item.'; } });
  }
  excluirItemMatriz(item: ItemConfiguracao): void {
    this.itensConfiguracao.excluir(item.id, item.grupo).pipe(take(1)).subscribe({ next: () => { this.mensagens.add({severity:'success',summary:'Alteração de configuração',detail:'Configuração alterada com sucesso!',life:5000}); this.carregarItensMatriz(); }, error: falha => { this.erroItemMatriz = falha?.status === 403 ? 'Você não tem permissão para excluir este item.' : 'Não foi possível excluir o item.'; } });
  }
  camposAtualizados(campos: {chave: Chave}[]): void { this.salvarPoliticasMatriz(campos.map(campo => campo.chave)); }
  atualizarBuscaItensMatriz(valor: string): void { this.buscaItensMatriz = valor; this.carregarItensMatriz(); }
  salvarSenha(): void {
    if (this.carregando || this.preVisualizacao) return;
    this.sucesso = ''; this.erro = '';
    const avisar = (detail: string) => this.mensagens.add({
      severity: 'warn', summary: 'Confira a senha', detail,
    });
    if (this.formularioSenha.invalid) {
      this.formularioSenha.markAllAsTouched();
      const { senhaAtual, novaSenha } = this.formularioSenha.controls;
      avisar(senhaAtual.invalid ? 'Informe a senha atual.' :
        novaSenha.invalid ? 'Use pelo menos 12 caracteres na nova senha.' : 'Confirme a nova senha.');
      return;
    }
    const dados = this.formularioSenha.getRawValue();
    if (new TextEncoder().encode(dados.novaSenha).length > 72) {
      avisar('A nova senha deve ter no máximo 72 bytes.');
      return;
    }
    if (dados.novaSenha !== dados.confirmarSenha) {
      avisar('A confirmação da senha não corresponde.');
      return;
    }
    this.carregando = true;
    this.servico.alterarSenha(dados.senhaAtual, dados.novaSenha).pipe(take(1)).subscribe({
      next: () => {
        this.formularioSenha.reset();
        this.carregando = false;
        this.mensagens.add({ severity: 'success', summary: 'Senha atualizada', detail: 'Sua nova senha já pode ser usada no próximo acesso.' });
      },
      error: falha => {
        this.carregando = false;
        if (falha?.status === 422) {
          avisar(falha.error?.type === 'HTTP_ERROR' && typeof falha.error?.message === 'string'
            ? falha.error.message : 'Confira os campos da senha e tente novamente.');
          return;
        }
        this.mensagens.add({
          severity: 'error',
          summary: 'Falha ao atualizar a senha',
          detail: falha?.status === 0 ? 'Verifique sua conexão e tente novamente.' : 'Entre novamente na sua conta ou tente mais tarde.',
        });
      },
    });
  }
  fechar(): void { if (this.modal) this.fecharConta.emit(); else void this.roteador.navigateByUrl('/home'); }
  alternarTelaCheia(): void { this.telaCheia = !this.telaCheia; }
}
