import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { ToastModule } from 'primeng/toast';
import { MessageService } from 'primeng/api';
import { OrcamentoService } from './orcamento.service';
import { PropostaOrcamento, PropostaOrcamentoItem, ItemPropostaRequest } from './models/orcamento.models';
import { ClientesService } from '../cliente/cliente/cliente.service';
import { ClienteResponse } from '../cliente/models/cliente.models';
import { VeiculoService } from '../veiculo/veiculo/veiculo.service';
import { VeiculoResponse } from '../veiculo/models/veiculo.models';
import { ServicoService } from '../produtos-servicos/servicos/servico.service';
import { ServicoResponse } from '../produtos-servicos/models/servico.models';
import { ProdutoService } from '../produtos-servicos/produto.service';
import { ProdutoResponse } from '../produtos-servicos/models/produto.models';
import { EmpresaService } from '../configuracoes/empresa/services/empresa.service';
import { Empresa } from '../configuracoes/empresa/models/empresa.models';
import { LocalStorageService } from '../../shared/services/storage.service';
import { empresaIdAtual } from '../../shared/utils/empresa-context';
import { NivelCombustivel, getNivelCombustivelOptions } from '../os/models/os.models';

@Component({selector:'app-cadastro-proposta',standalone:true,imports:[CommonModule,FormsModule,MatIconModule,ToastModule],templateUrl:'./cadastro-proposta.html'})
export class CadastroPropostaComponent implements OnInit {
  private readonly api=inject(OrcamentoService); private readonly clients=inject(ClientesService); private readonly vehicles=inject(VeiculoService);
  private readonly services=inject(ServicoService); private readonly products=inject(ProdutoService); private readonly route=inject(ActivatedRoute);
  private readonly empresas=inject(EmpresaService); private readonly armazenamento=inject(LocalStorageService);
  private readonly router=inject(Router); private readonly messages=inject(MessageService);
  steps=['Cliente e veículo','Diagnóstico','Serviços','Peças','Revisão']; step=0; saving=false; proposta?:PropostaOrcamento;
  clientes:ClienteResponse[]=[]; veiculos:VeiculoResponse[]=[]; servicos:ServicoResponse[]=[]; produtos:ProdutoResponse[]=[];
  empresa?:Empresa; tipoBuscaVeiculo:'placa'|'chassi'='placa'; buscaVeiculo=''; buscaServico='';
  clienteId:number|null=null; veiculoId:number|null=null; problema=''; selectedService:number|null=null; selectedProduct:number|null=null;
  descricao=''; quantidade=1; preco:number|null=null; desconto=0; tempo:number|null=null; itemPaiId:number|null=null;
  dataEntrada=new Date().toISOString().slice(0,10); previsaoSaida=new Date().toISOString().slice(0,10); quilometragemEntrada:number|null=null; autorizacaoComplementar='';
  nivelCombustivelEntrada: NivelCombustivel | null = null;
  niveisCombustivel = getNivelCombustivelOptions();
  token='';
  get itens():PropostaOrcamentoItem[]{return this.proposta?.itens||[];}
  get podeEditar():boolean{return ['RASCUNHO','EM_REVISAO'].includes(this.proposta?.status||'');}
  get podeRevisar():boolean{return !!this.proposta && !this.proposta.ordemServicoId && this.proposta.numeroRevisao>0 && ['ENVIADO','EXPIRADO','APROVADO','REJEITADO'].includes(this.proposta.status);}
  get servicosProposta():PropostaOrcamentoItem[]{return this.itens.filter(i=>i.tipoItem==='SERVICO');}
  get servicosFiltrados():ServicoResponse[]{const termo=this.buscaServico.trim().toLocaleLowerCase('pt-BR');return this.servicos.filter(s=>s.ativo&&(!termo||`${s.nome} ${s.codigo||''}`.toLocaleLowerCase('pt-BR').includes(termo))).slice(0,10);}
  get total():number{return this.proposta?.valorTotal||0;}
  get clienteSelecionadoNome():string{const c=this.clientes.find(x=>x.id===this.clienteId);return c?.nomeCompleto||c?.nomeFantasia||c?.razaoSocial||'Cliente vinculado ao veículo';}
  get veiculosFiltrados():VeiculoResponse[]{const termo=this.buscaVeiculo.trim().toLocaleLowerCase('pt-BR');if(!termo)return [];const chave=this.tipoBuscaVeiculo==='placa'?'placa':'chassi';return this.veiculos.filter(v=>String(v[chave]||'').toLocaleLowerCase('pt-BR').includes(termo)).slice(0,8);}
  ngOnInit():void {
    const empresaId=empresaIdAtual(this.armazenamento);if(empresaId)this.empresas.getEmpresa(empresaId).subscribe({next:e=>this.empresa=e,error:e=>this.erro(e)});
    this.clients.list({page:0,size:500,status:'ATIVO',sort:'nomeCompleto,asc'}).subscribe({next:r=>this.clientes=r.content||[],error:e=>this.erro(e)});
    this.vehicles.list().subscribe({next:r=>this.veiculos=r,error:e=>this.erro(e)});
    this.services.list({page:0,size:500,ativo:true,sort:'nome,asc'}).subscribe({next:r=>this.servicos=r.content||[],error:e=>this.erro(e)});
    this.products.list({page:0,size:500,tipoProduto:'PECA',ativo:true,sort:'nome,asc'}).subscribe({next:r=>this.produtos=r.content||[],error:e=>this.erro(e)});
    const id=Number(this.route.snapshot.paramMap.get('id')); if(id) this.api.obterProposta(id).subscribe({next:p=>{this.proposta=p;this.clienteId=p.clienteId;this.veiculoId=p.veiculoId;this.problema=p.problemaRelatado||'';this.step=['RASCUNHO','EM_REVISAO'].includes(p.status)?2:4;this.carregarVeiculos(true);},error:e=>this.erro(e)});
  }
  carregarVeiculos(preservarVeiculo=false):void {if(!preservarVeiculo)this.veiculoId=null;if(this.clienteId)this.vehicles.list(this.clienteId).subscribe({next:r=>this.veiculos=r,error:e=>this.erro(e)});}
  selecionarVeiculo(v:VeiculoResponse):void{this.veiculoId=v.id;this.clienteId=v.clienteId;this.buscaVeiculo=v.placa;this.tipoBuscaVeiculo='placa';}
  continuar():void {
    if(this.step===0){if(!this.clienteId||!this.veiculoId){this.messages.add({severity:'warn',summary:'Dados obrigatórios',detail:'Selecione o cliente e o veículo.'});return;} if(this.proposta){this.step++;return;}
      this.saving=true;this.api.criarProposta({clienteId:this.clienteId,veiculoId:this.veiculoId}).subscribe({next:p=>{this.proposta=p;this.saving=false;this.step++;},error:e=>{this.saving=false;this.erro(e);}});return;}
    if(this.step===1&&this.proposta){this.saving=true;this.api.atualizarProblema(this.proposta.id,this.problema).subscribe({next:p=>{this.proposta=p;this.saving=false;this.step++;},error:e=>{this.saving=false;this.erro(e);}});return;}
    if(this.step<4)this.step++;
  }
  voltar():void{if(this.step>0)this.step--;else this.router.navigate(['/orcamento/orcamento']);}
  voltarListagem():void{this.router.navigate(['/orcamento/orcamento']);}
  selecionarServico():void {const s=this.servicos.find(x=>x.id===Number(this.selectedService));this.preco=s?.precoBase??null;this.tempo=s?Math.ceil(Number(s.tempoPrevistoHoras||0)*60):null;this.descricao=s?.nome||'';}
  adicionarServicoCatalogo(s:ServicoResponse):void{this.selectedService=s.id;this.selecionarServico();this.adicionar('SERVICO');}
  selecionarProduto():void {const p=this.produtos.find(x=>x.id===Number(this.selectedProduct));this.preco=p?.precoVenda??null;this.descricao=p?.nome||'';}
  adicionar(tipo:'SERVICO'|'PECA',temporario=false):void {
    if(!this.proposta)return; const catalogId=tipo==='SERVICO'?this.selectedService:this.selectedProduct;
    if(!temporario&&!catalogId){this.messages.add({severity:'warn',summary:'Seleção necessária',detail:`Selecione ${tipo==='SERVICO'?'um serviço':'uma peça'} do catálogo.`});return;}
    if(temporario&&!this.descricao.trim()){this.messages.add({severity:'warn',summary:'Descrição necessária',detail:'Informe a descrição do item.'});return;}
    const req:ItemPropostaRequest={tipoItem:tipo,servicoId:!temporario&&tipo==='SERVICO'?Number(catalogId):undefined,produtoId:!temporario&&tipo==='PECA'?Number(catalogId):undefined,descricao:temporario?this.descricao:undefined,quantidade:Number(this.quantidade),valorUnitario:temporario?Number(this.preco||0):undefined,descontoPercentual:Number(this.desconto||0),tempoPrevistoMinutos:tipo==='SERVICO'?this.tempo||undefined:undefined,itemPaiId:tipo==='PECA'?this.itemPaiId||undefined:undefined,temporario};
    this.saving=true;this.api.adicionarItemProposta(this.proposta.id,req).subscribe({next:p=>{this.proposta=p;this.saving=false;this.descricao='';this.preco=null;this.quantidade=1;this.desconto=0;this.selectedService=null;this.selectedProduct=null;this.itemPaiId=null;},error:e=>{this.saving=false;this.erro(e);}});
  }
  remover(item:PropostaOrcamentoItem):void{if(!this.proposta)return;this.api.excluirItemProposta(this.proposta.id,item.id).subscribe({next:p=>this.proposta=p,error:e=>this.erro(e)});}
  salvarItem(item:PropostaOrcamentoItem):void{if(!this.proposta)return;this.api.atualizarItemProposta(this.proposta.id,item.id,{quantidade:item.quantidade,descontoPercentual:item.descontoPercentual,descontoValor:0,tempoPrevistoMinutos:item.tempoPrevistoMinutos,itemPaiId:item.itemPaiId}).subscribe({next:p=>this.proposta=p,error:e=>this.erro(e)});}
  enviar():void{if(!this.proposta||!this.itens.length)return;this.saving=true;this.api.enviarProposta(this.proposta.id).subscribe({next:r=>{this.token=r.token;this.proposta={...this.proposta!,status:'ENVIADO',numeroRevisao:this.proposta!.numeroRevisao+1};this.saving=false;this.messages.add({severity:'success',summary:'Proposta enviada',detail:`Revisão ${this.proposta.numeroRevisao} publicada. Compartilhe o novo link com o cliente.`});},error:e=>{this.saving=false;this.erro(e);}});}
  iniciarRevisao():void{if(!this.proposta||!this.podeRevisar||this.saving)return;if(!window.confirm('A revisão atual deixará de aceitar respostas. Após publicar as alterações, o cliente precisará autorizar a nova revisão. Deseja continuar?'))return;this.saving=true;this.api.iniciarRevisao(this.proposta.id).subscribe({next:p=>{this.proposta=p;this.token='';this.step=1;this.saving=false;this.messages.add({severity:'info',summary:'Revisão iniciada',detail:'A versão publicada foi preservada. Edite os dados e envie uma nova revisão para o cliente.'});},error:e=>{this.saving=false;this.erro(e);}});}
  finalizarOS(): void {
    if (!this.proposta || this.saving || this.quilometragemEntrada === null || this.quilometragemEntrada < 0) return;
    this.saving = true;
    this.api.finalizarProposta(this.proposta.id, {
      dataEntrada: this.dataEntrada,
      previsaoSaida: this.previsaoSaida,
      quilometragemEntrada: this.quilometragemEntrada,
      autorizacaoComplementar: this.autorizacaoComplementar,
      nivelCombustivelEntrada: this.nivelCombustivelEntrada ?? undefined
    }).subscribe({
      next: proposta => {
        this.proposta = proposta;
        this.saving = false;
        this.messages.add({ severity: 'success', summary: 'Ordem de Serviço criada', detail: `OS ${proposta.numeroOS} gerada a partir dos itens aprovados.` });
      },
      error: erro => { this.saving = false; this.erro(erro); }
    });
  }
  abrirOS():void{if(this.proposta?.numeroOS)this.router.navigate(['/os/visualizar-os',this.proposta.numeroOS]);}
  baixarPdf():void{if(!this.proposta)return;this.api.baixarPdf(this.proposta.id).subscribe({next:blob=>{const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=`proposta-${this.proposta?.numeroProposta||this.proposta?.id}.pdf`;a.click();URL.revokeObjectURL(url);},error:e=>this.erro(e)});}
  copiarLink():void{if(!this.token)return;const url=`${location.origin}/proposta/${this.token}`;navigator.clipboard.writeText(url).then(()=>this.messages.add({severity:'success',summary:'Link copiado',detail:'O link foi copiado para a área de transferência.'}));}
  whatsapp():void{if(!this.token)return;const url=`${location.origin}/proposta/${this.token}`;window.open(`https://wa.me/?text=${encodeURIComponent(`Olá! Acesse sua proposta ${this.proposta?.numeroProposta}: ${url}`)}`,'_blank','noopener');}
  moeda(v:number):string{return Number(v||0).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});}
  erro(e:any):void{this.messages.add({severity:'error',summary:'Não foi possível concluir',detail:e?.error?.message||'Verifique os dados e tente novamente.'});}
}
