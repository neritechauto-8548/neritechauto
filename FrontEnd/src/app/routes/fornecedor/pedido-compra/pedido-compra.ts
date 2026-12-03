import { CommonModule, DOCUMENT } from '@angular/common';
import { Component, HostListener, OnDestroy, OnInit, TemplateRef, ViewChild, ViewContainerRef, inject } from '@angular/core';
import { A11yModule } from '@angular/cdk/a11y';
import { Overlay, OverlayModule, OverlayRef } from '@angular/cdk/overlay';
import { TemplatePortal } from '@angular/cdk/portal';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { HotToastService } from '@ngxpert/hot-toast';
import { MessageService } from 'primeng/api';
import { ConfirmationService } from '@shared/services/confirmation.service';
import { catchError, finalize, forkJoin, of } from 'rxjs';
import { CompraService, DadosFiscaisItemCompra, DetalheLancamentoCompra, FiltrosLancamentoCompra, LancamentoCompra } from '../compra.service';
import { FornecedorService } from '../fornecedor.service';
import { DetalheProdutoService, OpcaoFiscalProduto } from '../../produtos-servicos/detalhe-produto/detalhe-produto.service';

@Component({
  standalone:true,
  selector:'app-pedido-compra',
  imports:[CommonModule,FormsModule,MatIconModule,OverlayModule,A11yModule],
  templateUrl:'./pedido-compra.html',
  styleUrl:'./pedido-compra.scss'
})
export class PedidoCompraComponent implements OnInit,OnDestroy {
  private readonly compraService=inject(CompraService);
  private readonly fornecedorService=inject(FornecedorService);
  private readonly catalogoFiscal=inject(DetalheProdutoService);
  private readonly toast=inject(HotToastService);
  private readonly mensagemGlobal=inject(MessageService);
  private readonly confirmacaoGlobal=inject(ConfirmationService);
  private readonly documento=inject(DOCUMENT);
  private readonly sobreposicao=inject(Overlay);
  private readonly conteinerVisualizacao=inject(ViewContainerRef);
  @ViewChild('painelSelecaoInsumoPortal') private portalSelecaoInsumo?:TemplateRef<unknown>;
  private sobreposicaoSelecaoInsumo?:OverlayRef;

  compras:LancamentoCompra[]=[];
  comprasFiltradas:LancamentoCompra[]=[];
  fornecedores:any[]=[];
  busca='';
  situacao='';
  carregando=false;
  salvando=false;
  painelImportacao=false;
  painelNovo=false;
  painelFiltros=false;
  menuTipoDocumento=false;
  buscaTipoDocumento='';
  selecaoHabilitada=false;
  detalhe:DetalheLancamentoCompra|null=null;
  abaDetalhe:'geral'|'itens'|'tributos'|'financeiro'='geral';
  menuAcoesDetalhe=false;
  painelAutorizacao=false;
  atualizarPrecosItens=false;
  planosContas:any[]=[];
  centrosCusto:any[]=[];
  contasBancarias:any[]=[];
  planoContasId:number|null=null;
  centroCustoId:number|null=null;
  vencimentoPrimeiraParcela='';
  quantidadeParcelas=1;
  intervaloParcelas=30;
  parcelasCompra:any[]=[];
  salvandoFinanceiro=false;
  painelSelecaoInsumo=false;
  carregandoInsumos=false;
  insumos:any[]=[];
  cfopOpcoes:OpcaoFiscalProduto[]=[];
  ncmOpcoes:OpcaoFiscalProduto[]=[];
  private opcoesFiscaisCarregadas=false;
  buscaInsumo='';
  insumoSelecionado:any=null;
  configurandoItem=false;
  abaConfiguracaoItem:'geral'|'icms'|'ipi'|'pis'|'cofins'|'interestadual'|'ii'|'ibsCbs'='geral';
  novoItem={quantidade:1,valorUnitario:0,desconto:0,numeroOs:'',fabricante:'',ncm:'',cfop:'',fiscais:this.fiscaisIniciais()};
  painelColunas=false;
  colunas={situacao:true,agrupamento:true,empresa:true,fornecedor:true,documento:true,data:true,valor:true};
  filtros:FiltrosLancamentoCompra={codigo:'',numeroDocumento:'',dataLancamento:'',fornecedor:'',numeroOs:'',valorTotal:null,situacao:'',agrupamento:''};
  arquivo:File|null=null;
  selecionadas=new Set<number>();
  novo=this.novoInicial();

  readonly tiposEnteGovernamental = [
    '1 - União',
    '2 - Estado',
    '3 - Distrito Federal',
    '4 - Município',
    '5 - Consórcio Público',
    '6 - Comitê Gestor do IBS',
  ];
  readonly tiposOperacaoGovernamental = [
    '1 - Fornecimento com pagamento posterior',
    '2 - Recebimento do pagamento com fornecimento já realizado',
    '3 - Fornecimento com pagamento já realizado',
    '4 - Recebimento do pagamento com fornecimento posterior',
  ];
  readonly tiposFrete = ['Destinatário','Emitente','Sem frete','Terceiros'];
  readonly camposIi = [
    { chave:'iiBaseCalculo', rotulo:'Vlr. da B.C. do II', prefixo:'R$' },
    { chave:'iiDespesasAduaneiras', rotulo:'Despesas aduaneiras', prefixo:'R$' },
    { chave:'iiValor', rotulo:'Valor do II', prefixo:'R$' },
    { chave:'iiIof', rotulo:'Valor do imposto sobre Oper. finan.', prefixo:'R$' }
  ];
  readonly secoesReforma = [
    { titulo:'IBS estadual', campos:[['ibsUfAliquota','Alíquota do IBS UF','%'],['ibsUfReducaoAliquota','Redução de alíquota','%'],['ibsUfAliquotaEfetiva','Alíquota efetiva','%'],['ibsUfPercentualDiferimento','Percentual de diferimento','%'],['ibsUfValorDiferimento','Valor do diferimento','R$'],['ibsUfCashback','Cashback','R$'],['ibsUfValor','Valor do IBS UF','R$']] },
    { titulo:'IBS municipal', campos:[['ibsMunicipioAliquota','Alíquota do IBS município','%'],['ibsMunicipioReducaoAliquota','Redução de alíquota','%'],['ibsMunicipioAliquotaEfetiva','Alíquota efetiva','%'],['ibsMunicipioPercentualDiferimento','Percentual de diferimento','%'],['ibsMunicipioValorDiferimento','Valor do diferimento','R$'],['ibsMunicipioCashback','Cashback','R$'],['ibsMunicipioValor','Valor do IBS município','R$']] },
    { titulo:'CBS', campos:[['cbsAliquota','Alíquota da CBS','%'],['cbsReducaoAliquota','Redução de alíquota','%'],['cbsAliquotaEfetiva','Alíquota efetiva','%'],['cbsPercentualDiferimento','Percentual de diferimento','%'],['cbsValorDiferimento','Valor do diferimento','R$'],['cbsCashback','Cashback','R$'],['cbsValor','Valor da CBS','R$'],['ibsValorTotal','Valor total do IBS','R$']] },
    { titulo:'Crédito presumido IBS/CBS', campos:[['creditoPresumidoBaseCalculo','Base de cálculo','R$'],['creditoPresumidoIbsAliquota','Crédito presumido IBS (%)','%'],['creditoPresumidoIbsValor','Valor do crédito presumido','R$'],['creditoPresumidoIbsSuspensivo','Valor em condição suspensiva','R$'],['creditoPresumidoCbsAliquota','Crédito presumido CBS (%)','%'],['creditoPresumidoCbsValor','Valor do crédito presumido','R$'],['creditoPresumidoCbsSuspensivo','Valor em condição suspensiva','R$']] },
    { titulo:'Zona Franca de Manaus', campos:[['zfmValorSaldoDevedor','Valor do saldo devedor','R$']] },
    { titulo:'Tributação regular', campos:[['regularIbsUfAliquota','Alíquota IBS UF','%'],['regularIbsUfValor','Valor IBS UF','R$'],['regularIbsMunicipioAliquota','Alíquota IBS município','%'],['regularIbsMunicipioValor','Valor IBS município','R$'],['regularCbsAliquota','Alíquota CBS','%'],['regularCbsValor','Valor CBS','R$']] },
    { titulo:'Compra governamental', campos:[['governamentalIbsUfAliquota','Alíquota IBS UF','%'],['governamentalIbsUfValor','Valor IBS UF','R$'],['governamentalIbsMunicipioAliquota','Alíquota IBS município','%'],['governamentalIbsMunicipioValor','Valor IBS município','R$'],['governamentalCbsAliquota','Alíquota CBS','%'],['governamentalCbsValor','Valor CBS','R$']] },
    { titulo:'Tributação monofásica', campos:[['monofasicoQuantidade','Quantidade','un.'],['monofasicoIbsAliquotaAdRem','Alíquota IBS ad rem','R$'],['monofasicoIbsValor','Valor IBS','R$'],['monofasicoCbsAliquotaAdRem','Alíquota CBS ad rem','R$'],['monofasicoCbsValor','Valor CBS','R$']] },
    { titulo:'Monofásico sujeito à retenção', campos:[['monofasicoRetencaoQuantidade','Quantidade','un.'],['monofasicoRetencaoIbsAliquotaAdRem','Alíquota IBS ad rem','R$'],['monofasicoRetencaoIbsValor','Valor IBS','R$'],['monofasicoRetencaoCbsAliquotaAdRem','Alíquota CBS ad rem','R$'],['monofasicoRetencaoCbsValor','Valor CBS','R$']] },
    { titulo:'Monofásico retido anteriormente', campos:[['monofasicoAnteriorQuantidade','Quantidade','un.'],['monofasicoAnteriorIbsAliquotaAdRem','Alíquota IBS ad rem','R$'],['monofasicoAnteriorIbsValor','Valor IBS','R$'],['monofasicoAnteriorCbsAliquotaAdRem','Alíquota CBS ad rem','R$'],['monofasicoAnteriorCbsValor','Valor CBS','R$']] },
    { titulo:'Diferimento', campos:[['diferimentoIbsPercentual','Percentual IBS','%'],['diferimentoIbsValor','Valor IBS','R$'],['diferimentoCbsPercentual','Percentual CBS','%'],['diferimentoCbsValor','Valor CBS','R$'],['diferimentoIbsTotal','Total IBS','R$'],['diferimentoCbsTotal','Total CBS','R$']] },
    { titulo:'Ajuste de competência', campos:[['ajusteValorIbs','Valor IBS','R$'],['ajusteValorCbs','Valor CBS','R$']] },
    { titulo:'Transferência e estorno de crédito', campos:[['transferenciaIbsValor','Transferência IBS','R$'],['transferenciaCbsValor','Transferência CBS','R$'],['estornoIbsValor','Estorno IBS','R$'],['estornoCbsValor','Estorno CBS','R$']] }
  ].map(secao=>({ ...secao, campos:secao.campos.map(([chave,rotulo,prefixo])=>({chave,rotulo,prefixo})) }));
  readonly tiposDocumentoCompra = [{descricao:'Atacado [boleto] - loja',codigo:'01'}];
  get tiposDocumentoCompraFiltrados(){const busca=this.buscaTipoDocumento.trim().toLocaleLowerCase('pt-BR');return this.tiposDocumentoCompra.filter(tipo=>!busca||tipo.descricao.toLocaleLowerCase('pt-BR').includes(busca)||tipo.codigo.includes(busca));}

  ngOnInit():void { this.carregar(); this.fornecedorService.list({page:0,size:500,ativo:true}).subscribe({next:p=>this.fornecedores=(p.content||[]).filter(f=>f.ativo!==false),error:()=>this.fornecedores=[]}); }
  private carregarOpcoesFiscais():void {
    if(this.opcoesFiscaisCarregadas)return;this.opcoesFiscaisCarregadas=true;
    this.catalogoFiscal.buscarCfops(true).pipe(catchError(()=>of([]))).subscribe(opcoes=>this.cfopOpcoes=opcoes.filter(opcao=>opcao.ativo!==false));
    this.catalogoFiscal.buscarNcms(true).pipe(catchError(()=>of([]))).subscribe(opcoes=>this.ncmOpcoes=opcoes.filter(opcao=>opcao.ativo!==false));
  }
  descricaoCfop(codigo?:string|null):string { return this.cfopOpcoes.find(opcao=>opcao.codigo===codigo)?.descricao||''; }
  descricaoNcm(codigo?:string|null):string { return this.ncmOpcoes.find(opcao=>opcao.codigo===codigo)?.descricao||''; }
  possuiCfop(codigo?:string|null):boolean { return this.cfopOpcoes.some(opcao=>opcao.codigo===codigo); }
  possuiNcm(codigo?:string|null):boolean { return this.ncmOpcoes.some(opcao=>opcao.codigo===codigo); }
  private hoje():string { return new Date().toISOString().slice(0,10); }
  carregar():void {
    this.carregando=true;
    this.compraService.listar(this.busca,this.situacao,this.filtros).pipe(finalize(()=>this.carregando=false)).subscribe({
      next:lista=>{this.compras=lista;this.comprasFiltradas=lista;this.selecionadas.clear();},
      error:erro=>this.toast.error(this.mensagemErro(erro,'Não foi possível carregar os lançamentos de compra.'))
    });
  }
  pesquisar():void { this.carregar(); }
  filtrarSituacao(valor:string):void { this.situacao=valor;this.carregar(); }
  aplicarFiltros():void { this.situacao=this.filtros.situacao||'';this.painelFiltros=false;this.carregar(); }
  resetarFiltros():void { this.filtros={codigo:'',numeroDocumento:'',dataLancamento:'',fornecedor:'',numeroOs:'',valorTotal:null,situacao:'',agrupamento:''};this.situacao='';this.busca='';this.painelFiltros=false;this.carregar(); }
  alternarTelaCheia():void { this.documento.documentElement.classList.toggle('compras-tela-cheia'); }
  alternarColunas():void { this.painelColunas=!this.painelColunas; }
  alternarTiposDocumento():void {this.menuTipoDocumento=!this.menuTipoDocumento;this.buscaTipoDocumento='';}
  selecionarTipoDocumento(descricao:string):void {this.novo.tipoDocumento=descricao;this.menuTipoDocumento=false;this.buscaTipoDocumento='';}
  @HostListener('document:click',['$event']) aoClicarForaTipoDocumento(evento:MouseEvent):void {if(!(evento.target as HTMLElement).closest('.seletor-tipo-documento'))this.menuTipoDocumento=false;}
  alternarModoSelecao():void { this.selecaoHabilitada=!this.selecaoHabilitada; if(!this.selecaoHabilitada)this.selecionadas.clear(); }
  imprimirEtiquetas():void { if(!this.selecionadas.size)return;this.documento.body.classList.add('compras-imprimindo-etiquetas');window.print();setTimeout(()=>this.documento.body.classList.remove('compras-imprimindo-etiquetas'),250); }
  imprimirEtiquetasDetalhe():void {if(!this.detalhe?.itens.length)return;this.documento.body.classList.add('compras-imprimindo-detalhe-etiquetas');window.print();setTimeout(()=>this.documento.body.classList.remove('compras-imprimindo-detalhe-etiquetas'),300);}
  totalTributo(chave:string):number {return (this.detalhe?.itens||[]).reduce((total,item)=>total+Number((item.fiscais as Record<string,unknown>)[chave]||0),0);}
  totalTributoReforma(chave:string):number {return (this.detalhe?.itens||[]).reduce((total,item)=>total+Number(item.fiscais.reformaTributaria?.valores?.[chave]||0),0);}
  valorTributo(chaves:string[]):number {return chaves.reduce((soma,chave)=>soma+this.totalTributo(chave),0);}
  valorTributoReforma(chaves:string[]):number {return chaves.reduce((soma,chave)=>soma+this.totalTributoReforma(chave),0);}
  calcularTributosCompra():void { if(!this.detalhe)return;this.compraService.obter(this.detalhe.id).subscribe({next:d=>{this.detalhe=d;},error:e=>this.toast.error(this.mensagemErro(e,'Não foi possível atualizar os tributos da compra.'))}); }
  abrirAutorizacao():void {if(!this.detalhe||this.detalhe.situacao!=='ABERTA')return;this.atualizarPrecosItens=false;this.painelAutorizacao=true;}
  autorizarCompra():void {if(!this.detalhe)return;this.salvando=true;this.compraService.autorizar(this.detalhe.id,this.atualizarPrecosItens).pipe(finalize(()=>this.salvando=false)).subscribe({next:()=>{this.painelAutorizacao=false;this.toast.success('Compra autorizada.');this.compraService.obter(this.detalhe!.id).subscribe({next:d=>this.detalhe=d,error:e=>this.toast.error(this.mensagemErro(e,'Compra autorizada, mas não foi possível atualizar os dados.'))});this.carregar();},error:e=>this.toast.error(this.mensagemErro(e,'Não foi possível autorizar a compra.'))});}
  carregarFinanceiro():void {if(!this.detalhe)return;const empresaId=this.detalhe.empresaId;forkJoin({planos:this.compraService.listarPlanosContas(empresaId),centros:this.compraService.listarCentrosCusto(empresaId),bancos:this.compraService.listarContasBancarias(empresaId),resposta:this.compraService.obterFinanceiro(this.detalhe.id)}).subscribe({next:r=>{const financeiro=r.resposta?.financeiro||{};this.planosContas=r.planos.filter((v:any)=>v.ativo!==false&&v.aceitaLancamento!==false);this.centrosCusto=r.centros.filter((v:any)=>v.ativo!==false);this.contasBancarias=r.bancos.filter((v:any)=>v.ativo!==false);this.planoContasId=financeiro.planoContasId||null;this.centroCustoId=financeiro.centroCustoId||null;this.vencimentoPrimeiraParcela=financeiro.vencimentoPrimeiraParcela||this.detalhe!.dataLancamento||this.hoje();this.quantidadeParcelas=financeiro.quantidadeParcelas||1;this.intervaloParcelas=financeiro.intervaloDias??30;this.parcelasCompra=financeiro.parcelas||[];if(!this.parcelasCompra.length)this.gerarPreviaParcelas();},error:e=>this.toast.error(this.mensagemErro(e,'Não foi possível carregar os dados financeiros da compra.'))});}
  normalizarQuantidadeParcelas(evento:Event):void {const campo=evento.target as HTMLInputElement;const valor=Number(campo.value);this.quantidadeParcelas=Number.isFinite(valor)?Math.max(1,Math.min(120,Math.trunc(valor||1))):1;campo.value=String(this.quantidadeParcelas);this.gerarPreviaParcelas();}
  normalizarIntervaloParcelas(evento:Event):void {const campo=evento.target as HTMLInputElement;const valor=Number(campo.value);this.intervaloParcelas=Number.isFinite(valor)?Math.max(0,Math.trunc(valor||0)):0;campo.value=String(this.intervaloParcelas);this.gerarPreviaParcelas();}
  gerarPreviaParcelas():void {if(!this.detalhe)return;const quantidade=Math.max(1,Math.min(120,Math.trunc(Number(this.quantidadeParcelas)||1)));this.quantidadeParcelas=quantidade;this.intervaloParcelas=Math.max(0,Math.trunc(Number(this.intervaloParcelas)||0));const total=Math.round(Number(this.detalhe.valorTotal||0)*100);const base=Math.floor(total/quantidade);let data=new Date(`${this.vencimentoPrimeiraParcela||this.hoje()}T12:00:00`);this.parcelasCompra=Array.from({length:quantidade},(_,indice)=>{const valorCentavos=base+(indice===quantidade-1?total-base*quantidade:0);const vencimento=new Date(data);vencimento.setDate(vencimento.getDate()+indice*this.intervaloParcelas);return {descricao:`Compra ${this.detalhe!.id}/${indice+1}`,numeroDocumento:'',tipoDocumento:'',contaBancariaId:null,vencimento:vencimento.toISOString().slice(0,10),valor:valorCentavos/100};});}
  salvarFinanceiro():void {if(!this.detalhe||!this.vencimentoPrimeiraParcela||!this.parcelasCompra.length){this.toast.warning('Informe os dados obrigatórios das parcelas.');return;}if(this.parcelasCompra.some(p=>!p.vencimento||Number(p.valor)<0)){this.toast.warning('Revise o vencimento e o valor de cada parcela.');return;}if(Math.round(this.totalParcelasCompra()*100)!==Math.round(Number(this.detalhe.valorTotal)*100)){this.toast.warning('A soma das parcelas deve ser igual ao total da compra.');return;}if(!this.planoContasId){this.toast.warning('Selecione um plano de contas para gerar o financeiro.');return;}this.salvandoFinanceiro=true;this.compraService.gerarFinanceiro(this.detalhe.id,{planoContasId:this.planoContasId,centroCustoId:this.centroCustoId,vencimentoPrimeiraParcela:this.vencimentoPrimeiraParcela,quantidadeParcelas:this.quantidadeParcelas,intervaloDias:this.intervaloParcelas,parcelas:this.parcelasCompra}).pipe(finalize(()=>this.salvandoFinanceiro=false)).subscribe({next:r=>{this.parcelasCompra=r.financeiro?.parcelas||this.parcelasCompra;this.toast.success('Financeiro da compra gerado.');},error:e=>this.toast.error(this.mensagemErro(e,'Não foi possível gerar o financeiro da compra.'))});}
  totalParcelasCompra():number {return this.parcelasCompra.reduce((s:number,p:any)=>s+(Number(p.valor)||0),0);}
  financeiroJaGerado():boolean {return this.parcelasCompra.some((p:any)=>!!p.contaPagarId);}
  imprimirCompra():void {this.menuAcoesDetalhe=false;window.print();}
  removerCompraDetalhe():void {if(!this.detalhe)return;const compra=this.detalhe;this.menuAcoesDetalhe=false;this.confirmacaoGlobal.confirm({title:'Remover compra',message:`Deseja remover o lançamento ${compra.codigo}? Compras com financeiro gerado não podem ser removidas. Esta ação é definitiva.`,confirmText:'Remover compra',cancelText:'Cancelar',type:'danger',icon:'delete'}).subscribe(confirmado=>{if(confirmado)this.executarRemocaoCompra(compra);});}
  abrirDetalhe(compra:LancamentoCompra):void { this.compraService.obter(compra.id).subscribe({next:d=>{this.detalhe=d;this.abaDetalhe='geral';},error:e=>this.toast.error(this.mensagemErro(e,'Não foi possível consultar o lançamento.'))}); }
  ngOnDestroy():void { this.sobreposicaoSelecaoInsumo?.dispose(); }
  fecharDetalhe():void { this.detalhe=null;this.fecharSelecaoInsumo(); }
  carregarInsumos():void {this.carregandoInsumos=true;this.compraService.listarInsumos(this.buscaInsumo).pipe(finalize(()=>this.carregandoInsumos=false)).subscribe({next:p=>this.insumos=p||[],error:e=>this.toast.error(this.mensagemErro(e,'Não foi possível consultar os insumos.'))});}
  abrirSelecaoInsumo():void {this.carregarOpcoesFiscais();this.buscaInsumo='';this.insumoSelecionado=null;this.configurandoItem=false;this.painelSelecaoInsumo=true;this.carregarInsumos();if(!this.portalSelecaoInsumo)return;this.sobreposicaoSelecaoInsumo=this.sobreposicao.create({hasBackdrop:true,backdropClass:'nt-compras-backdrop',panelClass:'nt-compras-drawer-fiscal',scrollStrategy:this.sobreposicao.scrollStrategies.block(),positionStrategy:this.sobreposicao.position().global().right('0').top('0'),width:'100vw',height:'100dvh',maxWidth:'100vw'});this.sobreposicaoSelecaoInsumo.backdropClick().subscribe(()=>this.fecharSelecaoInsumo());this.sobreposicaoSelecaoInsumo.keydownEvents().subscribe(e=>{if(e.key==='Escape')this.fecharSelecaoInsumo();});this.sobreposicaoSelecaoInsumo.attach(new TemplatePortal(this.portalSelecaoInsumo,this.conteinerVisualizacao));}
  fecharSelecaoInsumo():void {this.painelSelecaoInsumo=false;this.configurandoItem=false;this.sobreposicaoSelecaoInsumo?.dispose();this.sobreposicaoSelecaoInsumo=undefined;}
  pesquisarInsumos():void {this.carregarInsumos();}
  selecionarInsumo(insumo:any):void {this.insumoSelecionado=insumo;this.abaConfiguracaoItem='geral';this.novoItem={quantidade:1,valorUnitario:Number(insumo.precoCusto||insumo.precoVenda||0),desconto:0,numeroOs:'',fabricante:insumo.marca||'',ncm:insumo.ncm||'',cfop:insumo.cfop||'',fiscais:this.fiscaisIniciais()};this.configurandoItem=true;}
  salvarItemCompra():void {if(!this.detalhe||!this.insumoSelecionado)return;if(!(this.novoItem.quantidade>0)||this.novoItem.valorUnitario<0||this.novoItem.desconto<0){this.toast.warning('Informe uma quantidade maior que zero e valores válidos.');return;}this.salvando=true;this.compraService.adicionarItem(this.detalhe.id,{produtoId:this.insumoSelecionado.id,...this.novoItem}).pipe(finalize(()=>this.salvando=false)).subscribe({next:()=>{this.toast.success('Insumo adicionado à compra.');this.fecharSelecaoInsumo();this.compraService.obter(this.detalhe!.id).subscribe({next:d=>this.detalhe=d,error:e=>this.toast.error(this.mensagemErro(e,'O item foi salvo, mas não foi possível atualizar a compra.'))});this.carregar();},error:e=>this.toast.error(this.mensagemErro(e,'Não foi possível adicionar o insumo.'))});}
  removerItemCompra(item:any):void {if(!this.detalhe)return;const compraId=this.detalhe.id;this.confirmacaoGlobal.confirm({title:'Remover item da compra',message:`Deseja remover “${item.descricao}” do lançamento? Os dados fiscais informados para este item também serão removidos.`,confirmText:'Remover item',cancelText:'Cancelar',type:'danger',icon:'delete'}).subscribe(confirmado=>{if(!confirmado)return;this.compraService.removerItem(compraId,item.id).subscribe({next:()=>{this.notificar('success','Item removido',`${item.descricao} foi removido da compra.`);this.compraService.obter(compraId).subscribe({next:d=>this.detalhe=d,error:e=>this.notificar('error','Falha ao atualizar compra',this.mensagemErro(e,'Não foi possível atualizar a compra.'))});this.carregar();},error:e=>this.notificar('error','Falha ao remover item',this.mensagemErro(e,'Não foi possível remover o item.'))});});}
  private notificar(severity:'success'|'error',summary:string,detail:string):void {this.mensagemGlobal.add({severity,summary,detail});}
  alternarSelecao(id:number):void { this.selecionadas.has(id)?this.selecionadas.delete(id):this.selecionadas.add(id); }
  selecionarTodas(event:Event):void { const marcado=(event.target as HTMLInputElement).checked;this.selecionadas=marcado?new Set(this.comprasFiltradas.map(c=>c.id)):new Set(); }
  abrirImportacao():void { this.arquivo=null;this.painelImportacao=true; }
  arquivoSelecionado(event:Event):void { const file=(event.target as HTMLInputElement).files?.[0]||null;this.arquivo=file; }
  importar():void {
    if(!this.arquivo){this.toast.warning('Selecione o arquivo XML da NF-e.');return;}
    this.salvando=true;
    this.compraService.importarXml(this.arquivo).pipe(finalize(()=>this.salvando=false)).subscribe({
      next:compra=>{this.toast.success(`${compra.codigo} importado com sucesso.`);this.painelImportacao=false;this.carregar();},
      error:erro=>this.toast.error(this.mensagemErro(erro,'Não foi possível importar o XML.'))
    });
  }
  private novoInicial(){return {fornecedorId:null as number|null,numeroDocumento:'',serieDocumento:'',modeloDocumento:'55',chaveNfe:'',dataEmissao:'',dataLancamento:this.hoje(),dataSaida:'',valorTotal:0,dadosAdicionais:'',destinoOperacao:'1 - Operação interna',tipoDocumento:'Atacado [boleto] - loja',tipoFrete:'Destinatário',notaFiscalFrete:false,freteDespesasBaseIcmsSt:false,freteDespesasBaseIpi:false,deduzirIcmsDesonerado:false,despesasIndividualizadas:false,valorFrete:0,valorDespesas:0,valorDesconto:0,tipoEnteGovernamental:'',tipoOperacaoGovernamental:''};}
  abrirNovo():void { this.novo=this.novoInicial();this.painelNovo=true; }
  recalcularTotal():void { this.novo.valorTotal=Math.max(0,Number(this.novo.valorFrete||0)+Number(this.novo.valorDespesas||0)-Number(this.novo.valorDesconto||0)); }
  salvarNovo():void {
    if(!this.novo.numeroDocumento.trim()||!this.novo.fornecedorId||!this.novo.dataEmissao||!this.novo.dataLancamento){this.toast.warning('Informe o fornecedor, número do documento e as datas obrigatórias.');return;}
    if(this.novo.dataLancamento<this.novo.dataEmissao){this.toast.warning('A data de lançamento não pode ser anterior à emissão.');return;}
    this.salvando=true;
    this.compraService.criar(this.novo).pipe(finalize(()=>this.salvando=false)).subscribe({
      next:compra=>{this.toast.success(`${compra.codigo} criado.`);this.painelNovo=false;this.carregar();},
      error:erro=>this.toast.error(this.mensagemErro(erro,'Não foi possível criar o lançamento.'))
    });
  }
  remover(compra:LancamentoCompra):void {if(compra.situacao!=='ABERTA')return;this.confirmacaoGlobal.confirm({title:'Remover compra',message:`Deseja remover o lançamento ${compra.codigo}? A remoção é definitiva; lançamentos com financeiro gerado não podem ser removidos.`,confirmText:'Remover compra',cancelText:'Cancelar',type:'danger',icon:'delete'}).subscribe(confirmado=>{if(confirmado)this.executarRemocaoCompra(compra);});}
  private executarRemocaoCompra(compra:LancamentoCompra):void {this.compraService.remover(compra.id).subscribe({next:()=>{this.notificar('success','Compra removida',`${compra.codigo} foi removida.`);if(this.detalhe?.id===compra.id)this.detalhe=null;this.carregar();},error:e=>this.notificar('error','Falha ao remover compra',this.mensagemErro(e,'Não foi possível remover o lançamento.'))});}
  cancelarNovo():void {this.painelNovo=false;}
  cancelarImportacao():void {this.painelImportacao=false;}
  imprimirRelatorio():void { window.print(); }
  formatarData(valor:string|null):string {if(!valor)return 'Não informado';const d=new Date(`${valor.slice(0,10)}T00:00:00`);return Number.isNaN(d.getTime())?'Não informado':new Intl.DateTimeFormat('pt-BR').format(d);}
  formatarMoeda(valor:number):string {return new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(valor||0);}
  totalNovoItem():number {return Math.max(0,this.novoItem.quantidade*this.novoItem.valorUnitario-this.novoItem.desconto);}
  icmsStAplicavel():boolean {return ['10','30','60','70','90'].includes(this.novoItem.fiscais.cstIcms);}
  private fiscaisIniciais():DadosFiscaisItemCompra {const valores:Record<string,number|null>={baseCalculo:null};(this.secoesReforma??[]).forEach(secao=>secao.campos.forEach(campo=>valores[campo.chave]=null));(this.camposIi??[]).forEach(campo=>valores[campo.chave]=null);return {regimeTributario:'NORMAL',cstIcms:'',origemIcms:'',modalidadeBcIcms:'',reducaoBcIcms:null,baseCalculoIcms:null,aliquotaIcms:null,valorIcms:null,baseCalculoFcp:null,aliquotaFcp:null,valorFcp:null,valorIcmsDesonerado:null,motivoDesoneracaoIcms:'',modalidadeBcIcmsSt:'',mvaIcmsSt:null,reducaoBcIcmsSt:null,baseCalculoFcpSt:null,aliquotaFcpSt:null,valorFcpSt:null,baseIcmsStRetido:null,valorIcmsStRetido:null,cstIpi:'',aliquotaIpi:null,baseCalculoIpi:null,valorIpi:null,cstPis:'',tipoCalculoPis:'',aliquotaPis:null,baseCalculoPis:null,valorUnidadePis:null,valorTotalPis:null,tipoCalculoPisSt:'',aliquotaPisSt:null,baseCalculoPisSt:null,valorUnidadePisSt:null,valorTotalPisSt:null,cstCofins:'',tipoCalculoCofins:'',aliquotaCofins:null,baseCalculoCofins:null,valorUnidadeCofins:null,valorTotalCofins:null,tipoCalculoCofinsSt:'',aliquotaCofinsSt:null,baseCalculoCofinsSt:null,valorUnidadeCofinsSt:null,valorTotalCofinsSt:null,aliquotaIcmsFcpInterestadual:null,baseIcmsInterestadual:null,aliquotaIcmsUfDestino:null,aliquotaIcmsInterestadual:null,percentualPartilhaIcms:null,valorIcmsDestinatario:null,valorIcmsRemetente:null,valorIcmsFcpInterestadual:null,reformaTributaria:{cstIbsCbs:'',classificacaoTributaria:'',codigoCreditoPresumido:'',zfmPeriodoApuracao:'',zfmClassificacaoApropriacao:'',cstRegular:'',classificacaoRegular:'',ajustePeriodoApuracao:'',valores}};}
  private mensagemErro(erro:any,padrao:string):string {return erro?.error?.message||erro?.error?.detail||erro?.message||padrao;}
}
