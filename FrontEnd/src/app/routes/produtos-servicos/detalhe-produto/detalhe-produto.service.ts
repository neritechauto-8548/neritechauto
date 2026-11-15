import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '@env/environment';
import { LocalStorageService } from '@shared/services/storage.service';

export interface EstoqueProduto {
  id: number;
  empresaId: number;
  produtoId: number;
  quantidadeAtual: number;
  fornecedorId?: number | null;
  fornecedorNome?: string | null;
  precoCustoLote?: number | null;
  notaFiscalNumero?: string | null;
  status?: string | null;
  motivoBloqueio?: string | null;
  observacoes?: string | null;
  usuarioCadastro?: number | null;
  estoqueMinimo?: number | null;
  estoqueMaximo?: number | null;
  ipiPercentual?: number | null;
  substituicaoTributaria?: number | null;
  custoFixoPercentual?: number | null;
  valorFrete?: number | null;
  despesasOperacionaisPercentual?: number | null;
  outrasDespesas?: number | null;
  custoReal?: number | null;
  localizacao?: string | null;
  icmsDesonerado?: number | null;
  margemLucroPercentual?: number | null;
  descontoMaximoPercentual?: number | null;
  precoVenda?: number | null;
  comissaoPercentual?: number | null;
}

export interface MovimentoEstoqueProduto {
  id: number;
  empresaId: number;
  produtoId: number;
  tipoMovimentacao: string;
  subtipoMovimentacao?: string | null;
  quantidade: number;
  quantidadeAtual: number;
  valorUnitario?: number | null;
  valorTotal?: number | null;
  documentoTipo?: string | null;
  documentoNumero?: string | null;
  fornecedorId?: number | null;
  fornecedorNome?: string | null;
  dataMovimentacao?: string | null;
  dataEmissao?: string | null;
}

export interface OpcaoFiscalProduto {
  codigo: string;
  descricao: string;
  ativo?: boolean;
}

@Injectable({ providedIn: 'root' })
export class DetalheProdutoService {
  private readonly http = inject(HttpClient);
  private readonly armazenamento = inject(LocalStorageService);
  private readonly baseUrl = environment.baseUrl;

  private obterEmpresaId(): number {
    const valor = this.armazenamento.has('tenantId')
      ? this.armazenamento.get('tenantId') as string | number
      : 1;
    const empresaId = Number(valor);
    return Number.isFinite(empresaId) && empresaId > 0 ? empresaId : 1;
  }

  private obterCabecalhos(silenciarErro = false): HttpHeaders {
    return new HttpHeaders({
      'X-Tenant-Id': String(this.obterEmpresaId()),
      Accept: 'application/json',
      ...(silenciarErro ? { 'X-Skip-Toast': 'true' } : {}),
    });
  }

  buscarEstoques(produtoId: number): Observable<{ content: EstoqueProduto[] }> {
    const empresaId = this.obterEmpresaId();
    const parametros = new HttpParams().set('page', '0').set('size', '100');
    return this.http.get<{ content: EstoqueProduto[] }>(
      `${this.baseUrl}/v1/estoques/empresa/${empresaId}/produto/${produtoId}`,
      { headers: this.obterCabecalhos(), params: parametros },
    );
  }

  atualizarEstoque(estoque: EstoqueProduto): Observable<EstoqueProduto> {
    const empresaId = this.obterEmpresaId();
    return this.http.put<EstoqueProduto>(`${this.baseUrl}/v1/estoques/${estoque.id}`, {
      empresaId,
      produtoId: estoque.produtoId,
      quantidadeAtual: estoque.quantidadeAtual,
      fornecedorId: estoque.fornecedorId ?? null,
      precoCustoLote: estoque.precoCustoLote ?? null,
      notaFiscalNumero: estoque.notaFiscalNumero ?? null,
      status: estoque.status ?? null,
      motivoBloqueio: estoque.motivoBloqueio ?? null,
      observacoes: estoque.observacoes ?? null,
      usuarioCadastro: estoque.usuarioCadastro ?? null,
      estoqueMinimo: estoque.estoqueMinimo ?? null,
      estoqueMaximo: estoque.estoqueMaximo ?? null,
      ipiPercentual: estoque.ipiPercentual ?? null,
      substituicaoTributaria: estoque.substituicaoTributaria ?? null,
      custoFixoPercentual: estoque.custoFixoPercentual ?? null,
      valorFrete: estoque.valorFrete ?? null,
      despesasOperacionaisPercentual: estoque.despesasOperacionaisPercentual ?? null,
      outrasDespesas: estoque.outrasDespesas ?? null,
      custoReal: estoque.custoReal ?? null,
      localizacao: estoque.localizacao ?? null,
      icmsDesonerado: estoque.icmsDesonerado ?? null,
      margemLucroPercentual: estoque.margemLucroPercentual ?? null,
      descontoMaximoPercentual: estoque.descontoMaximoPercentual ?? null,
      precoVenda: estoque.precoVenda ?? null,
      comissaoPercentual: estoque.comissaoPercentual ?? null,
    }, { headers: this.obterCabecalhos() });
  }

  buscarMovimentacoes(produtoId: number): Observable<{ content: MovimentoEstoqueProduto[] }> {
    const empresaId = this.obterEmpresaId();
    const parametros = new HttpParams().set('page', '0').set('size', '100').set('sort', 'dataMovimentacao,desc');
    return this.http.get<{ content: MovimentoEstoqueProduto[] }>(
      `${this.baseUrl}/v1/movimentacoes-estoque/empresa/${empresaId}/produto/${produtoId}`,
      { headers: this.obterCabecalhos(), params: parametros },
    );
  }

  buscarCfops(silenciarErro = false): Observable<OpcaoFiscalProduto[]> {
    return this.http.get<OpcaoFiscalProduto[]>(`${this.baseUrl}/v1/fiscal/cfop`, { headers: this.obterCabecalhos(silenciarErro) });
  }

  buscarNcms(silenciarErro = false): Observable<OpcaoFiscalProduto[]> {
    return this.http.get<OpcaoFiscalProduto[]>(`${this.baseUrl}/v1/fiscal/ncm`, { headers: this.obterCabecalhos(silenciarErro) });
  }
}
