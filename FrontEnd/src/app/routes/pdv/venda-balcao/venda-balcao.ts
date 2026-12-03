import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, ActivatedRoute } from '@angular/router';

import { InputTextModule } from 'primeng/inputtext';
import { ButtonModule } from 'primeng/button';
import { AutoCompleteModule } from 'primeng/autocomplete';
import { Select } from 'primeng/select';
import { MessageService } from 'primeng/api';
import { MatIconModule } from '@angular/material/icon';
import { NgxPermissionsService } from 'ngx-permissions';

import { OrdemServicoService } from '../../os/ordem-servico.service';
import { ClientesService } from '../../cliente/cliente/cliente.service';
import { ProdutoService } from '../../produtos-servicos/produto.service';
import { FinanceiroService } from '../../financeiro/financeiro.service';
import { FuncionarioService } from '../../configuracoes/colaboradores/funcionario.service';
import { AuthService } from '@core/authentication';
import { catchError, of, switchMap, take } from 'rxjs';

interface ItemCarrinho {
  produtoId: number;
  codigo: string;
  descricao: string;
  qtd: number;
  valorUnitario: number;
  descontoPercent: number;
  total: number;
}

@Component({
  selector: 'app-pdv-venda-balcao',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    InputTextModule,
    ButtonModule,
    AutoCompleteModule,
    Select,
    MatIconModule
  ],
  templateUrl: './venda-balcao.html',
})
export class VendaBalcaoPDV implements OnInit {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly osService = inject(OrdemServicoService);
  private readonly clienteService = inject(ClientesService);
  private readonly produtoService = inject(ProdutoService);
  private readonly financeiroService = inject(FinanceiroService);
  private readonly funcionarioService = inject(FuncionarioService);
  private readonly authService = inject(AuthService);
  private readonly messageService = inject(MessageService);
  private readonly permissoes = inject(NgxPermissionsService);

  // Estado Caixa
  dataHoje = new Date().toLocaleDateString('pt-BR');
  caixaLivre = true;
  salvando = false;
  idVendaParam: number | null = null;
  readOnlyMode = false;
  situacaoVenda = 'ABERTA';
  numeroOSRastreado = '';

  // Cliente e Vendedor
  clienteFiltrados: any[] = [];
  clienteSelecionado: any = null;

  vendedores: Array<{ id: number; nome: string }> = [];
  vendedorSelecionado: any = null;

  formasPagamento: Array<{ id: number; nome: string }> = [];
  formaPagamentoSelecionada: any = null;
  private formaPagamentoIdPendente: number | null = null;

  // Produto Form
  produtoFiltrados: any[] = [];
  produtoSelecionado: any = null;
  qtd = 1;
  valorUnit = 0;
  descPercent = 0;

  // Carrinho
  itens: ItemCarrinho[] = [];
  totalGeralReadOnlyFallback = 0;
  get totalGeral() {
    if (this.readOnlyMode && this.itens.length === 0) return this.totalGeralReadOnlyFallback;
    return this.itens.reduce((acc, i) => acc + i.total, 0);
  }
  get podeAlterarPreco(): boolean { return this.temPermissao('perm_venda_alterar_valor_venda_item'); }
  get podeAplicarDesconto(): boolean { return this.temPermissao('perm_venda_alterar_valor_desconto_item'); }
  get podeConsultarVendas(): boolean { return this.temPermissao('perm_venda_visualizar_vendas'); }

  ngOnInit(): void {
    this.funcionarioService.list({ size: 100, status: 'ATIVO' }).subscribe({
      next: page => {
        this.vendedores = (page.content ?? []).map(item => ({ id: item.id, nome: item.nomeCompleto }));
        this.authService.user().pipe(
          take(1),
          switchMap(usuario => usuario.id
            ? this.funcionarioService.getByUsuarioId(Number(usuario.id)).pipe(catchError(() => of(null)))
            : of(null))
        ).subscribe(funcionario => {
          this.vendedorSelecionado = this.vendedores.find(item => item.id === funcionario?.id) ?? null;
        });
      },
      error: () => this.messageService.add({ severity: 'error', summary: 'Vendedor', detail: 'Não foi possível carregar os vendedores ativos da empresa.' }),
    });
    this.financeiroService.listFormasPagamento().subscribe({
      next: response => {
        this.formasPagamento = (response?.content ?? []).map((item: any) => ({ id: item.id, nome: item.nome }));
        if (this.formaPagamentoIdPendente) {
          this.formaPagamentoSelecionada = this.formasPagamento.find(item => item.id === this.formaPagamentoIdPendente) ?? null;
        }
      },
      error: () => this.formMessageError('Não foi possível carregar as formas de pagamento cadastradas.'),
    });
    this.route.paramMap.subscribe(params => {
        const idParam = params.get('id');
        if (idParam) {
            this.idVendaParam = Number(idParam);
            this.carregarVendaCadastrada(this.idVendaParam);
        }
    });
  }

  carregarVendaCadastrada(id: number) {
      this.osService.getVendaDireta(id).subscribe({
          next: (os) => {
              this.numeroOSRastreado = os.numeroOS || String(os.id);
              this.situacaoVenda = os.situacaoVenda || 'ABERTA';
              this.readOnlyMode = this.situacaoVenda !== 'ABERTA';
              if (os.consultorResponsavelId) {
                this.vendedorSelecionado = this.vendedores.find(item => item.id === os.consultorResponsavelId)
                  ?? { id: os.consultorResponsavelId, nome: `Vendedor ${os.consultorResponsavelId}` };
              }
              this.formaPagamentoIdPendente = os.formaPagamentoId ?? null;
              this.formaPagamentoSelecionada = this.formasPagamento.find(f => f.id === os.formaPagamentoId) || null;
              this.clienteSelecionado = os.clienteId
                ? { id: os.clienteId, label: os.nomeCliente || `Cliente ID #${os.clienteId}` }
                : null;
              this.totalGeralReadOnlyFallback = os.valorTotal;
              const produtos = os.produtos ?? [];
              this.itens = produtos.map((item: any) => ({
                produtoId: item.produtoId,
                codigo: item.codigoProduto || String(item.produtoId),
                descricao: item.nomeProduto || item.descricao || 'Produto',
                qtd: Number(item.quantidade),
                valorUnitario: Number(item.valorUnitario),
                descontoPercent: Number(item.descontoPercentual ?? 0),
                total: Number(item.valorFinal ?? item.valorTotal ?? 0),
              }));
              this.caixaLivre = this.itens.length === 0;
          },
          error: err => this.messageService.add({severity: 'error', summary: 'Venda indisponível', detail: err?.error?.message || 'Não foi possível carregar a venda desta empresa.'})
      });
  }

  // --- AutoComplete Cliente ---
  pesquisarCliente(event: any) {
    const query = event.query;
    const isNum = /^[\d\.\-\/]+$/.test(query);
    const params = isNum ? { cpf: query, size: 10 } : { nomeCompleto: query, size: 10 };

    this.clienteService.list(params).subscribe({
      next: (res) => {
        this.clienteFiltrados = (res.content || []).map((c: any) => ({
             ...c,
             label: c.nomeCompleto || c.nomeFantasia || c.razaoSocial || 'Cliente S/ Nome'
        }));
      },
      error: () => {
         this.clienteFiltrados = [];
      }
    });
  }

  // --- AutoComplete Produto ---
  pesquisarProduto(event: any) {
    const query = event.query;
    this.produtoService.list({ search: query, size: 20 }).subscribe({
      next: (res) => {
        this.produtoFiltrados = (res.content || []).map((p: any) => ({
             ...p,
             label: p.nome
        }));
      },
      error: () => {
         this.produtoFiltrados = [];
      }
    });
  }

  onProdutoSelect(event: any) {
    // Auto-preenche o valor do produto quando selecionado
    if (this.produtoSelecionado && this.produtoSelecionado.precoVenda != null) {
        this.valorUnit = this.produtoSelecionado.precoVenda;
        this.qtd = 1;
        this.descPercent = 0;
    }
  }

  // --- Carrinho de Compras ---
  incluirItem() {
    if (this.readOnlyMode) return;
    if (!this.produtoSelecionado || typeof this.produtoSelecionado === 'string') {
        this.messageService.add({ severity: 'warn', summary: 'Cuidado', detail: 'Selecione um produto válido do catálogo.' });
        return;
    }

    const qtd = Number(this.qtd);
    const unit = Number(this.valorUnit);
    const desc = Number(this.descPercent);
    if (!Number.isFinite(qtd) || qtd <= 0 || Math.round(qtd * 100) !== qtd * 100) {
      this.messageService.add({ severity: 'error', summary: 'Quantidade inválida', detail: 'Informe uma quantidade maior que zero com até duas casas decimais.' });
      return;
    }
    if (!Number.isFinite(unit) || unit < 0 || Math.round(unit * 100) !== unit * 100) {
      this.messageService.add({ severity: 'error', summary: 'Preço inválido', detail: 'Informe um preço não negativo com até duas casas decimais.' });
      return;
    }
    if (!Number.isFinite(desc) || desc < 0 || desc > 100 || Math.round(desc * 100) !== desc * 100) {
      this.messageService.add({ severity: 'error', summary: 'Desconto inválido', detail: 'Informe um desconto entre 0 e 100, com até duas casas decimais.' });
      return;
    }
    if (unit !== Number(this.produtoSelecionado.precoVenda) && !this.podeAlterarPreco) {
      this.messageService.add({ severity: 'error', summary: 'Preço protegido', detail: 'Seu perfil não pode alterar o preço definido no catálogo.' });
      return;
    }
    if (desc > 0 && !this.podeAplicarDesconto) {
      this.messageService.add({ severity: 'error', summary: 'Desconto não autorizado', detail: 'Seu perfil não pode aplicar desconto nesta venda.' });
      return;
    }
    const unitComDesc = unit * (1 - desc / 100);
    const total = Number((qtd * unitComDesc).toFixed(2));

    this.itens.push({
        produtoId: this.produtoSelecionado.id,
        codigo: this.produtoSelecionado.codigoInterno || String(this.produtoSelecionado.id),
        descricao: this.produtoSelecionado.nome,
        qtd,
        valorUnitario: unit,
        descontoPercent: desc,
        total
    });

    // reset parcials
    this.caixaLivre = false;
    this.qtd = 1;
    this.valorUnit = 0;
    this.descPercent = 0;
    this.produtoSelecionado = null;
  }

  removerItem(idx: number) {
    if (this.readOnlyMode) return;
    this.itens.splice(idx, 1);
    if(this.itens.length === 0) {
        this.caixaLivre = true;
    }
  }

  // --- Checkout ---
  guardarVenda() {
    if (this.salvando || this.readOnlyMode) return;
    if (!this.vendedorSelecionado?.id) {
        this.messageService.add({ severity: 'error', summary: 'Vendedor', detail: 'Selecione um vendedor ativo antes de salvar a venda.' });
        return;
    }
    if (this.itens.length === 0) {
        this.messageService.add({ severity: 'error', summary: 'Erro', detail: 'Adicione pelo menos um produto na venda.' });
        return;
    }

    this.salvando = true;
    const dtoReq = {
        clienteId: this.clienteSelecionado?.id || null,
        consultorResponsavelId: this.vendedorSelecionado?.id || null,
        formaPagamentoId: this.formaPagamentoSelecionada?.id || null,
        tipoOS: 'VENDA_PRODUTO',
        dataAbertura: new Date().toISOString().substring(0, 19),
        numeroOS: this.numeroOSRastreado || 'RASCUNHO',
        valorTotal: this.totalGeral,
        valorProdutos: this.totalGeral,
        valorServicos: 0,
        observacoesInternas: 'Venda Rápida de Balcão - PDV',
        aprovadoCliente: false,
    };

    const produtosPayload = this.itens.map(it => {
        const valorTotalBase = it.qtd * it.valorUnitario;
        const descontoReais = valorTotalBase - it.total;

        return {
            produtoId: it.produtoId,
            quantidade: it.qtd,
            valorUnitario: it.valorUnitario,
            valorTotal: valorTotalBase,
            descontoPercentual: it.descontoPercent,
            descontoValor: descontoReais,
            valorFinal: it.total,
            descricao: it.descricao,
            observacoes: it.descricao
        };
    });

    const unifiedPayload = {
        ordemServico: dtoReq,
        produtos: produtosPayload
    };

    const salvar$ = this.idVendaParam
      ? this.osService.atualizarVendaBalcao(this.idVendaParam, unifiedPayload)
      : this.osService.createVendaBalcao(unifiedPayload);
    salvar$.subscribe({
        next: (res) => {
            this.messageService.add({ severity: 'success', summary: 'Sucesso', detail: `Rascunho ${res.numeroOS} salvo.` });
            if (this.podeConsultarVendas) {
              this.router.navigate(['/pdv/detalhe-venda', res.id]);
            } else {
              this.limparNovaVenda();
              if (this.idVendaParam) this.router.navigate(['/pdv']);
            }
        },
        error: (err) => {
            this.messageService.add({ severity: 'error', summary: 'Ops', detail: err?.error?.message || 'Erro ao salvar o rascunho da venda.' });
            this.salvando = false;
        }
    });

  }

  fechar() {
      this.router.navigate([this.podeConsultarVendas ? '/pdv/listar-vendas' : '/pdv']);
  }

  private formMessageError(detail: string): void {
    this.messageService.add({ severity: 'error', summary: 'Formas de pagamento', detail });
  }

  private temPermissao(permissao: string): boolean {
    return !!this.permissoes.getPermission('ADMIN') || !!this.permissoes.getPermission(permissao);
  }

  private limparNovaVenda(): void {
    this.itens = [];
    this.caixaLivre = true;
    this.clienteSelecionado = null;
    this.formaPagamentoSelecionada = null;
    this.produtoSelecionado = null;
    this.produtoFiltrados = [];
    this.qtd = 1;
    this.valorUnit = 0;
    this.descPercent = 0;
    this.salvando = false;
  }
}
