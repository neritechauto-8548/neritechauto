import { HttpClient, HttpParams, HttpHeaders } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, of, defer } from 'rxjs';
import { catchError, map } from 'rxjs/operators';
import { LocalStorageService } from '@shared/services/storage.service';
import { environment } from '../../../environments/environment';
import { Page, OrdemServicoRequest, OrdemServicoResponse, ItemOSProdutoRequest, ItemOSProdutoResponse, ItemOSServicoRequest, ItemOSServicoResponse, DiagnosticoRequest, DiagnosticoResponse } from './models/os.models';
import { FiltroConsultaOS, IndicadorOS, LinhaConsultaOS, MetodoAprovacao, OpcoesConsultaOS } from './models/os.models';

export interface OpcoesAberturaOS {
  empresa?: string;
  responsaveis: { id: number; nome: string }[];
  quilometragemObrigatoria: boolean;
  nivelCombustivelObrigatorio: boolean;
}

@Injectable({ providedIn: 'root' })
export class OrdemServicoService {
  private readonly http = inject(HttpClient);
  private readonly storage = inject(LocalStorageService);
  private readonly base = `${environment.baseUrl}/v1/ordens-servico`;
  private readonly prodUrl = `${environment.baseUrl}/v1/itens-os-produtos`;
  private readonly servUrl = `${environment.baseUrl}/v1/itens-os-servicos`;
  private readonly diagUrl = `${environment.baseUrl}/v1/diagnosticos`;
  private readonly checklistUrl = `${environment.baseUrl}/v1/ordens-servico/checklists`;
  private readonly osChecklistUrl = `${environment.baseUrl}/v1/ordens-servico/os-checklist`;
  private readonly itChecklistUrl = `${environment.baseUrl}/v1/ordens-servico/it-checklist`;
  private readonly pagamentosUrl = `${environment.baseUrl}/v1/financeiro/pagamentos`;
  private readonly formasPagamentoUrl = `${environment.baseUrl}/v1/financeiro/formas-pagamento`;
  private readonly contasBancariasUrl = `${environment.baseUrl}/v1/financeiro/contas-bancarias`;
  private readonly faturasUrl = `${environment.baseUrl}/v1/financeiro/faturas`;
  private readonly osFotosUrl = `${environment.baseUrl}/v1/ordens-servico`;
  private readonly catalogProdUrl = `${environment.baseUrl}/v1/produtos`;
  private readonly catalogServUrl = `${environment.baseUrl}/v1/servicos`;

  private getTenantId(): number {
    const stored = this.storage.has('tenantId') ? this.storage.get('tenantId') : null;
    const tenantId = typeof stored === 'string' || typeof stored === 'number' ? Number(stored) : NaN;
    if (!Number.isSafeInteger(tenantId) || tenantId <= 0) {
      throw new Error('Empresa autenticada ausente. Entre novamente para acessar ordens de serviço.');
    }
    return tenantId;
  }

  // ========== ORDEM DE SERVIÇO ==========
  consultar(filtro: FiltroConsultaOS, pagina: number, tamanho: number, sort: string): Observable<Page<LinhaConsultaOS>> {
    const params = this.parametrosConsulta(filtro).set('page', pagina).set('size', tamanho).set('sort', sort);
    return this.http.get<Page<LinhaConsultaOS>>(`${this.base}/consulta`, { params });
  }

  opcoesConsulta(): Observable<OpcoesConsultaOS> {
    return this.http.get<OpcoesConsultaOS>(`${this.base}/consulta/opcoes`);
  }

  indicadores(filtro: FiltroConsultaOS): Observable<IndicadorOS[]> {
    return this.http.get<IndicadorOS[]>(`${this.base}/consulta/indicadores`, { params: this.parametrosConsulta(filtro) });
  }

  atualizarEtiqueta(ordem: LinhaConsultaOS, etiquetaId: number | null): Observable<void> {
    return this.http.put<void>(`${this.base}/${ordem.id}/etiqueta`, { etiquetaId, versao: ordem.versao });
  }

  autorizar(id: number, metodo: MetodoAprovacao, versao: number): Observable<OrdemServicoResponse> {
    return this.http.post<OrdemServicoResponse>(`${this.base}/${id}/autorizacao`, { metodo, versao });
  }

  alterarStatus(id: number, statusId: number, versao: number): Observable<OrdemServicoResponse> {
    return this.http.put<OrdemServicoResponse>(`${this.base}/${id}/status`, { statusId, versao });
  }

  importarOrdens(ordens: Omit<OrdemServicoRequest, 'empresaId'>[]): Observable<{ ordens: { id: number; numeroOS: string }[] }> {
    return defer(() => {
      const empresaId = this.getTenantId();
      return this.http.post<{ ordens: { id: number; numeroOS: string }[] }>(`${this.base}/importacao`, {
        ordens: ordens.map(ordem => ({ ...ordem, empresaId })),
      });
    });
  }

  private parametrosConsulta(filtro: FiltroConsultaOS): HttpParams {
    let params = new HttpParams();
    for (const [chave, valor] of Object.entries(filtro)) {
      if (valor != null && valor !== '') params = params.set(chave, String(valor));
    }
    return params;
  }

  list(params?: { page?: number; size?: number; sort?: string; search?: string; tipo?: string; dataTipo?: string; de?: string; ate?: string; status?: string }): Observable<Page<OrdemServicoResponse>> {
    return defer(() => {
      const empresaId = this.getTenantId();
      let httpParams = new HttpParams();
      Object.entries(params || {}).forEach(([k, v]) => {
        if (v !== undefined && v !== null && `${v}` !== '') {
          httpParams = httpParams.set(k, String(v));
        }
      });
      return this.http.get<Page<OrdemServicoResponse>>(`${this.base}/empresa/${empresaId}`, {
        params: httpParams,
      });
    });
  }

  listVendasDiretas(params?: { page?: number; size?: number; sort?: string; busca?: string; situacao?: string; de?: string; ate?: string }): Observable<Page<OrdemServicoResponse>> {
    return defer(() => {
      const empresaId = this.getTenantId();
      let httpParams = new HttpParams();
      Object.entries(params || {}).forEach(([chave, valor]) => {
        if (valor !== undefined && valor !== null && `${valor}` !== '') {
          httpParams = httpParams.set(chave, String(valor));
        }
      });
      return this.http.get<any>(`${this.base}/venda-balcao/empresa/${empresaId}`, { params: httpParams })
        .pipe(map((response: any) => response?.data ?? response));
    });
  }

  getVendaDireta(id: number | string): Observable<OrdemServicoResponse> {
    return this.http.get<OrdemServicoResponse>(`${this.base}/venda-balcao/${id}`).pipe(map((resp: any) => resp?.data ?? resp));
  }

  indicadoresVendasDiretas(params?: { de?: string; ate?: string }): Observable<Array<{ situacaoVenda: string; quantidade: number; valorTotal: number }>> {
    return defer(() => {
      const empresaId = this.getTenantId();
      let httpParams = new HttpParams();
      Object.entries(params || {}).forEach(([chave, valor]) => {
        if (valor) httpParams = httpParams.set(chave, valor);
      });
      return this.http.get<any>(`${this.base}/venda-balcao/empresa/${empresaId}/indicadores`, { params: httpParams })
        .pipe(map((response: any) => response?.data ?? response));
    });
  }

  getById(id: number | string): Observable<OrdemServicoResponse> {
    return this.http.get<any>(`${this.base}/${id}`).pipe(map((resp: any) => resp?.data ?? resp));
  }

  create(dto: Omit<OrdemServicoRequest, 'empresaId'>): Observable<OrdemServicoResponse> {
    return defer(() => {
      const tenantId = this.getTenantId();
      const body: OrdemServicoRequest = { ...dto, empresaId: tenantId };
      return this.http.post<OrdemServicoResponse>(this.base, body);
    });
  }

  opcoesAbertura(): Observable<OpcoesAberturaOS> {
    return this.http.get<OpcoesAberturaOS>(`${this.base}/abertura/opcoes`);
  }

  abrir(dto: Omit<OrdemServicoRequest, 'empresaId'>, gerarAtividade: boolean): Observable<OrdemServicoResponse> {
    return defer(() => this.http.post<OrdemServicoResponse>(`${this.base}/abertura`, {
      ordem: { ...dto, empresaId: this.getTenantId() },
      gerarAtividade
    }));
  }

  createVendaBalcao(dto: { ordemServico: any, produtos: any[] }): Observable<OrdemServicoResponse> {
    return defer(() => {
      const tenantId = this.getTenantId();
      const body = {
        ordemServico: { ...dto.ordemServico, empresaId: tenantId },
        produtos: dto.produtos
      };
      return this.http.post<any>(`${this.base}/venda-balcao`, body)
        .pipe(map((response: any) => response?.data ?? response));
    });
  }

  atualizarVendaBalcao(id: number, dto: { ordemServico: any, produtos: any[] }): Observable<OrdemServicoResponse> {
    return defer(() => {
      const tenantId = this.getTenantId();
      const body = { ordemServico: { ...dto.ordemServico, empresaId: tenantId }, produtos: dto.produtos };
      return this.http.put<any>(`${this.base}/venda-balcao/${id}`, body)
        .pipe(map((response: any) => response?.data ?? response));
    });
  }

  autorizarVendaBalcao(id: number): Observable<OrdemServicoResponse> {
    return this.http.post<any>(`${this.base}/venda-balcao/${id}/autorizar`, {})
      .pipe(map((response: any) => response?.data ?? response));
  }

  cancelarVendaBalcao(id: number): Observable<OrdemServicoResponse> {
    return this.http.post<any>(`${this.base}/venda-balcao/${id}/cancelar`, {})
      .pipe(map((response: any) => response?.data ?? response));
  }


  update(id: number | string, dto: Omit<OrdemServicoRequest, 'empresaId'>, versao?: number): Observable<OrdemServicoResponse> {
    return defer(() => {
      const tenantId = this.getTenantId();
      const body: OrdemServicoRequest = { ...dto, empresaId: tenantId };
      const params = versao == null ? undefined : new HttpParams().set('versao', versao);
      return this.http.put<OrdemServicoResponse>(`${this.base}/${id}`, body, { params });
    });
  }

  delete(id: number | string): Observable<void> {
    return this.http.delete<void>(`${this.base}/${id}`);
  }

  imprimir(id: number): Observable<Blob> {
    return this.http.get(`${environment.baseUrl}/v1/relatorios/os/${id}`, {
      responseType: 'blob'
    });
  }

  imprimirVendaDireta(id: number, modelo: 'a4' | 'bobina' | 'termo-lgpd'): Observable<Blob> {
    return this.http.get(`${environment.baseUrl}/v1/relatorios/venda-direta/${id}/${modelo}`, {
      responseType: 'blob',
    });
  }

  imprimirRelatorioVendasDiretas(empresaId: number): Observable<Blob> {
    return this.http.get(`${environment.baseUrl}/v1/relatorios/vendas`, {
      params: { empresaId },
      responseType: 'blob',
    });
  }

  imprimirOrcamento(id: number): Observable<Blob> {
    return this.http.get(`${environment.baseUrl}/v1/relatorios/orcamento/${id}`, {
      responseType: 'blob'
    });
  }

  imprimirComprovante(pagamentoId: number): Observable<Blob> {
    return this.http.get(`${environment.baseUrl}/v1/relatorios/comprovante-pagamento/${pagamentoId}`, {
      responseType: 'blob'
    });
  }

  // ========== CATALOGO ==========
  searchProdutos(query: string): Observable<Page<any>> {
    const empresaId = this.getTenantId();
    let params = new HttpParams().set('empresaId', String(empresaId));
    if (query) params = params.set('search', query);
    return this.http.get<Page<any>>(this.catalogProdUrl, { params });
  }

  searchServicos(query: string): Observable<Page<any>> {
    const empresaId = this.getTenantId();
    let params = new HttpParams().set('empresaId', String(empresaId));
    if (query) params = params.set('search', query);
    return this.http.get<Page<any>>(this.catalogServUrl, { params });
  }

  // ========== ITENS PRODUTOS ==========
  getProdutos(osId: number): Observable<ItemOSProdutoResponse[]> {
    return this.http.get<ItemOSProdutoResponse[]>(`${this.prodUrl}/ordem-servico/${osId}`);
  }

  addProduto(item: ItemOSProdutoRequest): Observable<ItemOSProdutoResponse> {
    return this.http.post<ItemOSProdutoResponse>(this.prodUrl, item);
  }

  updateProduto(id: number, item: ItemOSProdutoRequest): Observable<ItemOSProdutoResponse> {
    return this.http.put<ItemOSProdutoResponse>(`${this.prodUrl}/${id}`, item);
  }

  deleteProduto(id: number): Observable<void> {
    return this.http.delete<void>(`${this.prodUrl}/${id}`);
  }

  // ========== ITENS SERVIÇOS ==========
  getServicos(osId: number): Observable<ItemOSServicoResponse[]> {
    return this.http.get<ItemOSServicoResponse[]>(`${this.servUrl}/ordem-servico/${osId}`);
  }

  addServico(item: ItemOSServicoRequest): Observable<ItemOSServicoResponse> {
    return this.http.post<ItemOSServicoResponse>(this.servUrl, item);
  }

  updateServico(id: number, item: ItemOSServicoRequest): Observable<ItemOSServicoResponse> {
    return this.http.put<ItemOSServicoResponse>(`${this.servUrl}/${id}`, item);
  }

  deleteServico(id: number): Observable<void> {
    return this.http.delete<void>(`${this.servUrl}/${id}`);
  }

  // ========== DIAGNÓSTICOS (SOLICITAÇÕES) ==========
  getDiagnosticos(osId: number): Observable<DiagnosticoResponse[]> {
    return this.http.get<DiagnosticoResponse[]>(`${this.diagUrl}/ordem-servico/${osId}`);
  }

  addDiagnostico(item: DiagnosticoRequest): Observable<DiagnosticoResponse> {
    return this.http.post<DiagnosticoResponse>(this.diagUrl, item);
  }

  updateDiagnostico(id: number, item: DiagnosticoRequest): Observable<DiagnosticoResponse> {
    return this.http.put<DiagnosticoResponse>(`${this.diagUrl}/${id}`, item);
  }

  deleteDiagnostico(id: number): Observable<void> {
    return this.http.delete<void>(`${this.diagUrl}/${id}`);
  }

  // ========== CHECKLISTS ==========
  listChecklists(query?: string): Observable<Page<any>> {
    const empresaId = this.getTenantId();
    let params = new HttpParams().set('empresaId', String(empresaId));
    if (query) params = params.set('search', query);
    return this.http.get<Page<any>>(this.checklistUrl, { params });
  }

  getOSChecklists(osId: number): Observable<any[]> {
    const empresaId = this.getTenantId();
    const params = new HttpParams().set('empresaId', String(empresaId));
    return this.http.get<any[]>(`${this.osChecklistUrl}/ordem-servico/${osId}`, { params });
  }

  addOSChecklist(ordemServicoId: number, checklistId: number): Observable<any> {
    const body = { ordemServicoId, checklistId };
    return this.http.post<any>(this.osChecklistUrl, body);
  }

  updateOSChecklistItem(id: number, data: { descricao?: string; feito?: boolean; ordem?: number }): Observable<any> {
    return this.http.put<any>(`${this.osChecklistUrl}/${id}`, data);
  }

  getChecklistModeloItens(checklistId: number): Observable<any[]> {
    return this.http.get<any[]>(`${this.itChecklistUrl}/checklist/${checklistId}`);
  }

  listFormasPagamento(): Observable<Page<any>> {
    const empresaId = this.getTenantId();
    const params = new HttpParams().set('empresaId', String(empresaId));
    return this.http.get<Page<any>>(this.formasPagamentoUrl, { params });
  }

  listContasBancarias(): Observable<Page<any>> {
    const empresaId = this.getTenantId();
    const params = new HttpParams().set('empresaId', String(empresaId));
    return this.http.get<Page<any>>(this.contasBancariasUrl, { params });
  }

  createPagamento(body: any): Observable<any> {
    const empresaId = this.getTenantId();
    const params = new HttpParams().set('empresaId', String(empresaId));
    return this.http.post<any>(this.pagamentosUrl, body, { params });
  }

  getFaturaPorOS(osId: number): Observable<any> {
    const empresaId = this.getTenantId();
    const params = new HttpParams().set('empresaId', String(empresaId));
    return this.http.get<any>(`${this.faturasUrl}/ordem-servico/${osId}`, { params })
      .pipe(
        map((resp: any) => resp?.data ?? resp),
        catchError(() => of(null))
      );
  }

  listPagamentosPorFatura(faturaId: number): Observable<Page<any>> {
    const empresaId = this.getTenantId();
    const params = new HttpParams().set('empresaId', String(empresaId));
    return this.http.get<Page<any>>(`${this.pagamentosUrl}/fatura/${faturaId}`, { params });
  }

  listPagamentosPorOS(osId: number): Observable<Page<any>> {
    const empresaId = this.getTenantId();
    const params = new HttpParams().set('empresaId', String(empresaId));
    return this.http.get<Page<any>>(`${this.pagamentosUrl}/ordem-servico/${osId}`, { params });
  }

  listOsFotos(osId: number): Observable<any[]> {
    return this.http.get<any[]>(`${this.osFotosUrl}/${osId}/fotos`);
  }

  uploadOsFoto(osId: number, file: File, descricao?: string): Observable<any> {
    const form = new FormData();
    form.append('file', file);
    if (descricao) form.append('descricao', descricao);
    return this.http.post<any>(`${this.osFotosUrl}/${osId}/fotos`, form);
  }

  deleteOsFoto(id: number): Observable<void> {
    return this.http.delete<void>(`${this.osFotosUrl}/fotos/${id}`);
  }

  emitirNFePdf(osId: number): Observable<Blob> {
    const headers = new HttpHeaders({ Accept: 'application/pdf' });
    return this.http.get(`${this.osFotosUrl}/${osId}/nfe/pdf`, { responseType: 'blob', headers });
  }

  criarNotaFiscal(osId: number): Observable<any> {
    return this.http.post<any>(`${this.base}/${osId}/nfe/emitir`, {});
  }

  enviarPorEmail(osId: number, emailDestino?: string): Observable<void> {
    let params = new HttpParams();
    if (emailDestino) params = params.set('emailDestino', emailDestino);
    return this.http.post<void>(`${this.base}/${osId}/enviar-email`, null, { params });
  }
}
