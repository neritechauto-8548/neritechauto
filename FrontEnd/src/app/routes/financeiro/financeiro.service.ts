import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { LocalStorageService } from '@shared/services/storage.service';
interface Page<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
}
interface Pageable {
  page?: number;
  size?: number;
  sort?: string[] | string;
}
import { environment } from '../../../environments/environment';
import {
  ContasPagarRequest,
  ContasPagarResponse,
  ContasReceberRequest,
  ContasReceberResponse,
  DashboardFinanceiroDTO,
  RecebimentoTituloDTO,
  AnexoTituloDTO
} from './models/financeiro.models';

@Injectable({
  providedIn: 'root',
})
export class FinanceiroService {
  private http = inject(HttpClient);
  private readonly storage = inject(LocalStorageService as any);
  private readonly API_URL_PAGAR = `${environment.baseUrl}/v1/financeiro/contas-pagar`;
  private readonly API_URL_RECEBER = `${environment.baseUrl}/v1/financeiro/contas-receber`;
  private readonly API_URL_FLUXO = `${environment.baseUrl}/v1/financeiro/fluxo-caixa`;
  private readonly API_URL_FECHAMENTO = `${environment.baseUrl}/v1/financeiro/fechamento-caixa`;
  private readonly API_URL_BOLETOS = `${environment.baseUrl}/v1/financeiro/boletos`;

  // --- Contas a Pagar ---

  private getTenantId(): number | null {
    try {
      const s: any = this.storage;
      let tenantId = s && s.has && s.has('tenantId') ? s.get('tenantId') : null;

      // Se for objeto, tenta extrair ID. Se for string que parece [object Object], limpa.
      if (tenantId && typeof tenantId === 'object') {
        tenantId = tenantId.id || tenantId.tenantId || tenantId.empresaId || null;
      }

      if (!tenantId || String(tenantId).includes('[object')) return 1; // Fallback para 1 se for inválido

      const num = Number(tenantId);
      return isNaN(num) ? 1 : num;
    } catch { return 1; }
  }

  listPagar(query: { empresaId?: number; dataInicio?: string; dataFim?: string } & Pageable): Observable<Page<ContasPagarResponse>> {
    let params = new HttpParams()
      .set('page', String(query.page ?? 0))
      .set('size', String(query.size ?? 10));
    if (query.empresaId != null) params = params.set('empresaId', String(query.empresaId));
    if (query.dataInicio) params = params.set('dataInicio', query.dataInicio);
    if (query.dataFim) params = params.set('dataFim', query.dataFim);

    if (query.sort) {
      const sortValue = Array.isArray(query.sort) ? query.sort.join(',') : query.sort;
      params = params.set('sort', sortValue);
    }

    return this.http.get<Page<ContasPagarResponse>>(this.API_URL_PAGAR, { params });
  }

  getPagarById(id: number, empresaId?: number): Observable<ContasPagarResponse> {
      const params = empresaId == null ? undefined : { empresaId };
      return this.http.get<ContasPagarResponse>(`${this.API_URL_PAGAR}/${id}`, { params });
  }

  createPagar(request: ContasPagarRequest, empresaId?: number): Observable<ContasPagarResponse> {
      const params = empresaId == null ? undefined : { empresaId };
      return this.http.post<ContasPagarResponse>(this.API_URL_PAGAR, request, { params });
  }

  updatePagar(id: number, request: ContasPagarRequest, empresaId?: number): Observable<ContasPagarResponse> {
      const params = empresaId == null ? undefined : { empresaId };
      return this.http.put<ContasPagarResponse>(`${this.API_URL_PAGAR}/${id}`, request, { params });
  }

  deletePagar(id: number, empresaId?: number): Observable<void> {
      const params = empresaId == null ? undefined : { empresaId };
      return this.http.delete<void>(`${this.API_URL_PAGAR}/${id}`, { params });
  }

  quitarPagar(id: number, empresaId?: number): Observable<ContasPagarResponse> {
      const params = empresaId == null ? undefined : { empresaId };
      return this.http.post<ContasPagarResponse>(`${this.API_URL_PAGAR}/${id}/quitar`, {}, { params });
  }

  agruparPagar(contasIds: number[], empresaId = this.getTenantId() ?? 1): Observable<ContasPagarResponse[]> {
      return this.http.post<ContasPagarResponse[]>(`${this.API_URL_PAGAR}/agrupamentos`, { contasIds }, { params: { empresaId } });
  }

  gerarParcelasPagar(parcelas: ContasPagarRequest[], empresaId = this.getTenantId() ?? 1): Observable<ContasPagarResponse[]> {
      return this.http.post<ContasPagarResponse[]>(`${this.API_URL_PAGAR}/geracao-parcelas`, { parcelas }, { params: { empresaId } });
  }

  listarGrupoPagar(grupoId: number, empresaId = this.getTenantId() ?? 1): Observable<ContasPagarResponse[]> {
      return this.http.get<ContasPagarResponse[]>(`${this.API_URL_PAGAR}/agrupamentos/${grupoId}`, { params: { empresaId } });
  }

  comprovantePagar(id: number, empresaId = this.getTenantId() ?? 1): Observable<Blob> {
      return this.http.get(`${this.API_URL_PAGAR}/${id}/comprovante`, { params: { empresaId }, responseType: 'blob' });
  }

  atribuirEtiquetaPagar(id: number, etiquetaId: number | null, empresaId = this.getTenantId() ?? 1): Observable<ContasPagarResponse> {
      return this.http.patch<ContasPagarResponse>(`${this.API_URL_PAGAR}/${id}/etiqueta`, { etiquetaId }, { params: { empresaId } });
  }

  listarEtiquetasPagar(empresaId = this.getTenantId() ?? 1): Observable<{ id: number; descricao: string; cor: string }[]> {
      return this.http.get<{ id: number; descricao: string; cor: string }[]>(`${this.API_URL_PAGAR}/etiquetas`, { params: { empresaId } });
  }


  // --- Contas a Receber ---

  listReceber(query: {
    empresaId?: number;
    termo?: string;
    dataInicio?: string;
    dataFim?: string;
    status?: string;
    contaBancariaId?: number;
    centroCustoId?: number;
    planoContasId?: number;
    formaPagamentoId?: number;
  } & Pageable): Observable<Page<ContasReceberResponse>> {
    let params = new HttpParams()
      .set('page', String(query.page ?? 0))
      .set('size', String(query.size ?? 10));
    if (query.empresaId != null) params = params.set('empresaId', String(query.empresaId));

    if (query.termo) params = params.set('termo', query.termo);
    if (query.dataInicio) params = params.set('dataInicio', query.dataInicio);
    if (query.dataFim) params = params.set('dataFim', query.dataFim);
    if (query.status) params = params.set('status', query.status);
    if (query.contaBancariaId) params = params.set('contaBancariaId', String(query.contaBancariaId));
    if (query.centroCustoId) params = params.set('centroCustoId', String(query.centroCustoId));
    if (query.planoContasId) params = params.set('planoContasId', String(query.planoContasId));
    if (query.formaPagamentoId) params = params.set('formaPagamentoId', String(query.formaPagamentoId));

    if (query.sort) {
      const sortValue = Array.isArray(query.sort) ? query.sort.join(',') : query.sort;
      params = params.set('sort', sortValue);
    }

    return this.http.get<Page<ContasReceberResponse>>(this.API_URL_RECEBER, { params });
  }

  getReceberById(id: number, empresaId = 1): Observable<ContasReceberResponse> {
    const params: any = {};
    const empresa = this.getTenantId();
    if (empresa != null) params.empresaId = String(empresa);
    return this.http.get<ContasReceberResponse>(`${this.API_URL_RECEBER}/${id}`, { params });
  }

  createReceber(request: ContasReceberRequest, empresaId?: number): Observable<ContasReceberResponse> {
    const params = empresaId == null ? undefined : { empresaId };
    return this.http.post<ContasReceberResponse>(this.API_URL_RECEBER, request, { params });
  }

  createReceberParcelas(requests: ContasReceberRequest[], empresaId = this.getTenantId() ?? 1): Observable<ContasReceberResponse[]> {
    return this.http.post<ContasReceberResponse[]>(`${this.API_URL_RECEBER}/parcelas`, requests, { params: { empresaId } });
  }

  agruparReceber(ids: number[], empresaId = this.getTenantId() ?? 1): Observable<ContasReceberResponse[]> {
    return this.http.post<ContasReceberResponse[]>(`${this.API_URL_RECEBER}/agrupar`, ids, { params: { empresaId } });
  }

  listarGrupoReceber(id: number, empresaId = this.getTenantId() ?? 1): Observable<ContasReceberResponse[]> {
    return this.http.get<ContasReceberResponse[]>(`${this.API_URL_RECEBER}/${id}/grupo`, { params: { empresaId } });
  }

  comprovanteReceber(id: number, empresaId = this.getTenantId() ?? 1): Observable<Blob> {
    return this.http.get(`${this.API_URL_RECEBER}/${id}/comprovante`, { params: { empresaId }, responseType: 'blob' });
  }

  listarObservacoesReceber(id: number, empresaId = this.getTenantId() ?? 1): Observable<any[]> {
    return this.http.get<any[]>(`${this.API_URL_RECEBER}/${id}/observacoes`, { params: { empresaId } });
  }

  listarEventosCalendario(inicio: string, fim: string, tipo: 'TODOS' | 'PAGAR' | 'RECEBER'): Observable<any[]> {
    const empresaId = this.getTenantId() ?? 1;
    return this.http.get<any[]>(`${environment.baseUrl}/v1/financeiro/calendario`, { params: { empresaId, inicio, fim, tipo } });
  }

  listarPrevisoesPagamento(): Observable<any[]> {
    return this.http.get<any[]>(`${environment.baseUrl}/v1/financeiro/previsoes-pagamento`, { params: { empresaId: this.getTenantId() ?? 1 } });
  }
  criarPrevisaoPagamento(body: any): Observable<any> {
    return this.http.post<any>(`${environment.baseUrl}/v1/financeiro/previsoes-pagamento`, body, { params: { empresaId: this.getTenantId() ?? 1 } });
  }
  editarPrevisaoPagamento(id: number, body: any): Observable<any> {
    return this.http.put<any>(`${environment.baseUrl}/v1/financeiro/previsoes-pagamento/${id}`, body, { params: { empresaId: this.getTenantId() ?? 1 } });
  }
  excluirPrevisaoPagamento(id: number): Observable<void> {
    return this.http.delete<void>(`${environment.baseUrl}/v1/financeiro/previsoes-pagamento/${id}`, { params: { empresaId: this.getTenantId() ?? 1 } });
  }
  gerarPrevisoesPagamento(body: any): Observable<any[]> {
    return this.http.post<any[]>(`${environment.baseUrl}/v1/financeiro/previsoes-pagamento/gerar`, body, { params: { empresaId: this.getTenantId() ?? 1 } });
  }

  listarLancamentosMigrados(tipo: 'PAGAR' | 'RECEBER'): Observable<any[]> {
    return this.http.get<any[]>(`${environment.baseUrl}/v1/financeiro/lancamentos-migrados`, { params: { empresaId: this.getTenantId() ?? 1, tipo } });
  }
  importarLancamentosMigrados(tipo: 'PAGAR' | 'RECEBER', itens: any[]): Observable<{recebidos:number;inseridos:number;duplicados:number}> {
    return this.http.post<{recebidos:number;inseridos:number;duplicados:number}>(`${environment.baseUrl}/v1/financeiro/lancamentos-migrados/importar`, { tipo, itens }, { params: { empresaId: this.getTenantId() ?? 1 } });
  }
  empresaAtivaFinanceira(): Observable<{id:number;nome:string;documento:string}> {
    return this.http.get<{id:number;nome:string;documento:string}>(`${environment.baseUrl}/v1/financeiro/empresa-ativa`);
  }

  adicionarObservacaoReceber(id: number, texto: string, empresaId = this.getTenantId() ?? 1): Observable<any> {
    return this.http.post<any>(`${this.API_URL_RECEBER}/${id}/observacoes`, { texto }, { params: { empresaId } });
  }

  updateReceber(id: number, request: ContasReceberRequest, empresaId?: number): Observable<ContasReceberResponse> {
    const params = empresaId == null ? undefined : { empresaId };
    return this.http.put<ContasReceberResponse>(`${this.API_URL_RECEBER}/${id}`, request, { params });
  }

  deleteReceber(id: number, empresaId?: number): Observable<void> {
    const params = empresaId == null ? undefined : { empresaId };
    return this.http.delete<void>(`${this.API_URL_RECEBER}/${id}`, { params });
  }

  getDashboardReceber(empresaId?: number): Observable<DashboardFinanceiroDTO> {
    const params = empresaId != null ? new HttpParams().set('empresaId', String(empresaId)) : new HttpParams().set('empresaId', String(this.getTenantId() || 1));
    return this.http.get<DashboardFinanceiroDTO>(`${this.API_URL_RECEBER}/dashboard`, { params });
  }

  receberTitulo(id: number, request: any, empresaId?: number): Observable<ContasReceberResponse> {
    const params = empresaId != null ? new HttpParams().set('empresaId', String(empresaId)) : undefined;
    return this.http.post<ContasReceberResponse>(`${this.API_URL_RECEBER}/${id}/recebimentos`, request, { params });
  }

  desfazerQuitacao(id: number, empresaId?: number): Observable<ContasReceberResponse> {
    const params = empresaId != null ? new HttpParams().set('empresaId', String(empresaId)) : new HttpParams().set('empresaId', String(this.getTenantId() || 1));
    return this.http.post<ContasReceberResponse>(`${this.API_URL_RECEBER}/${id}/desfazer-quitacao`, {}, { params });
  }

  renegociarTitulo(id: number, request: any, empresaId?: number): Observable<any> {
    const params = empresaId != null ? new HttpParams().set('empresaId', String(empresaId)) : new HttpParams().set('empresaId', String(this.getTenantId() || 1));
    return this.http.post<any>(`${this.API_URL_RECEBER}/${id}/renegociar`, request, { params });
  }

  uploadAnexo(id: number, file: File, empresaId?: number): Observable<AnexoTituloDTO> {
    const formData = new FormData();
    formData.append('file', file);
    const params = empresaId != null ? new HttpParams().set('empresaId', String(empresaId)) : new HttpParams().set('empresaId', String(this.getTenantId() || 1));
    return this.http.post<AnexoTituloDTO>(`${this.API_URL_RECEBER}/${id}/anexos`, formData, { params });
  }

  listTiposDocumento(empresaId = this.getTenantId() ?? 1): Observable<any> {
    const params = new HttpParams().set('empresaId', String(empresaId));
    return this.http.get<any[]>(`${environment.baseUrl}/v1/financeiro/tipos-documentos`, { params });
  }

  listSeguradoras(busca = ''): Observable<any> {
    let params = new HttpParams().set('page', '0').set('size', '100').set('ativo', 'true');
    if (busca.trim()) params = params.set('busca', busca.trim());
    return this.http.get<any>(`${environment.baseUrl}/v1/seguradoras`, { params });
  }

  listarEtiquetasReceber(empresaId = this.getTenantId() ?? 1): Observable<{ id: number; descricao: string; cor: string }[]> {
    return this.http.get<{ id: number; descricao: string; cor: string }[]>(`${this.API_URL_PAGAR}/etiquetas`, { params: { empresaId } });
  }

  downloadAnexo(contaId: number, anexoId: number, empresaId?: number): Observable<Blob> {
    const params = empresaId != null ? new HttpParams().set('empresaId', String(empresaId)) : new HttpParams().set('empresaId', String(this.getTenantId() || 1));
    return this.http.get(`${this.API_URL_RECEBER}/${contaId}/anexos/${anexoId}/download`, { params, responseType: 'blob' });
  }

  // --- Auxiliares ---

  listFormasPagamento(): Observable<any> {
    const empresa = this.getTenantId();
    const params = empresa != null ? new HttpParams().set('empresaId', String(empresa)) : new HttpParams().set('empresaId', '1');
    return this.http.get<any>(`${environment.baseUrl}/v1/financeiro/formas-pagamento`, { params });
  }

  listCentrosCusto(): Observable<any> {
    const empresa = this.getTenantId();
    const params = new HttpParams().set('empresaId', String(empresa ?? 1));
    return this.http.get<any>(`${environment.baseUrl}/v1/financeiro/centros-custo`, { params });
  }

  listPlanosConta(): Observable<any> {
    const empresa = this.getTenantId();
    const params = empresa != null ? new HttpParams().set('empresaId', String(empresa)) : new HttpParams().set('empresaId', '1');
    return this.http.get<any>(`${environment.baseUrl}/v1/financeiro/plano-contas`, { params });
  }

  listContasBancarias(): Observable<any> {
    const empresa = this.getTenantId();
    const params = empresa != null ? new HttpParams().set('empresaId', String(empresa)) : undefined;
    return this.http.get<any>(`${environment.baseUrl}/v1/financeiro/contas-bancarias`, { params });
  }

  // --- Fluxo de Caixa ---
  listFluxoCaixa(query: { empresaId?: number; contaBancariaId?: number; centroCustoId?: number; dataInicio?: string; dataFim?: string; includeClosed?: boolean; termo?: string; tipoMovimentacao?: 'ENTRADA'|'SAIDA'|'TRANSFERENCIA' } & Pageable): Observable<Page<any>> {
    let params = new HttpParams()
      .set('page', String(query.page ?? 0))
      .set('size', String(query.size ?? 10));
    const empresa = query.empresaId ?? this.getTenantId();
    if (empresa != null) params = params.set('empresaId', String(empresa));
    if (query.contaBancariaId != null) params = params.set('contaBancariaId', String(query.contaBancariaId));
    if (query.centroCustoId != null) params = params.set('centroCustoId', String(query.centroCustoId));
    if (query.dataInicio) params = params.set('dataInicio', query.dataInicio);
    if (query.dataFim) params = params.set('dataFim', query.dataFim);
    if (query.includeClosed) params = params.set('includeClosed', String(query.includeClosed));
    if (query.termo) params = params.set('termo', query.termo);
    if (query.tipoMovimentacao) params = params.set('tipoMovimentacao', query.tipoMovimentacao);

    if (query.sort) {
      const sortValue = Array.isArray(query.sort) ? query.sort.join(',') : query.sort;
      params = params.set('sort', sortValue);
    }

    return this.http.get<any>(this.API_URL_FLUXO, { params }).pipe(map((response: any) => response?.data ?? response));
  }

  opcoesMovimentacaoFinanceira(): Observable<any> {
    return this.http.get<any>(`${this.API_URL_FLUXO}/opcoes`).pipe(map((response: any) => response?.data ?? response));
  }

  createFluxoCaixa(request: { dataMovimento: string; descricao: string; tipoMovimentacao: 'ENTRADA' | 'SAIDA' | 'TRANSFERENCIA'; valor: number; contaBancariaId?: number; contaDestinoId?: number; centroCustoId?: number; planoContasId?: number; tipoDocumentoId?: number; documentoTipo?: string; documentoNumero?: string; tarifa?: number; dataConciliacao?: string; funcionarioId?: number; clienteId?: number; fornecedorId?: number; observacoes?: string; recebimentoId?: number; pagamentoId?: number }, empresaId?: number): Observable<any> {
    const params = empresaId != null ? new HttpParams().set('empresaId', String(empresaId)) : undefined;
    return this.http.post<any>(this.API_URL_FLUXO, {
      dataMovimento: request.dataMovimento,
      descricao: request.descricao,
      tipoMovimentacao: request.tipoMovimentacao,
      valor: request.valor,
      saldoAcumulado: null,
      contaBancariaId: request.contaBancariaId,
      centroCustoId: request.centroCustoId,
      planoContasId: request.planoContasId,
      tipoDocumentoId: request.tipoDocumentoId,
      documentoTipo: request.documentoTipo,
      documentoNumero: request.documentoNumero,
      tarifa: request.tarifa,
      dataConciliacao: request.dataConciliacao,
      contaDestinoId: request.contaDestinoId,
      funcionarioId: request.funcionarioId,
      clienteId: request.clienteId,
      fornecedorId: request.fornecedorId,
      pagamentoId: request.pagamentoId,
      recebimentoId: request.recebimentoId,
      observacoes: request.observacoes
    }, { params }).pipe(map((response: any) => response?.data ?? response));
  }

  buscarFluxoCaixa(id: number): Observable<any> {
    return this.http.get<any>(`${this.API_URL_FLUXO}/${id}`).pipe(map((response: any) => response?.data ?? response));
  }

  atualizarFluxoCaixa(id: number, request: any): Observable<any> {
    return this.http.put<any>(`${this.API_URL_FLUXO}/${id}`, request).pipe(map((response: any) => response?.data ?? response));
  }

  excluirFluxoCaixa(id: number): Observable<void> {
    return this.http.delete<void>(`${this.API_URL_FLUXO}/${id}`);
  }

  estornarFluxoCaixa(id: number, request: { planoContasId: number; dataEstorno: string }): Observable<any> {
    return this.http.post<any>(`${this.API_URL_FLUXO}/${id}/estorno`, request).pipe(map((response: any) => response?.data ?? response));
  }

  reciboOficinaFluxoCaixa(id: number): Observable<Blob> {
    return this.http.get(`${this.API_URL_FLUXO}/${id}/recibo-oficina`, { responseType: 'blob' });
  }

  reciboDuasViasFluxoCaixa(id: number, funcionarioId: number, exibirCpfFuncionario: boolean, usarNomeEmpresa: boolean): Observable<Blob> {
    const params = new HttpParams().set('funcionarioId', funcionarioId).set('exibirCpfFuncionario', exibirCpfFuncionario).set('usarNomeEmpresa', usarNomeEmpresa);
    return this.http.get(`${this.API_URL_FLUXO}/${id}/recibo-duas-vias`, { params, responseType: 'blob' });
  }

  reciboEmBrancoFluxoCaixa(request: any): Observable<Blob> {
    return this.http.post(`${this.API_URL_FLUXO}/recibo-em-branco`, request, { responseType: 'blob' });
  }

  listFuncionariosFinanceiro(): Observable<any> {
    const empresaId = this.getTenantId();
    const params = empresaId == null ? undefined : new HttpParams().set('empresaId', String(empresaId));
    return this.http.get<any>(`${environment.baseUrl}/v1/rh/funcionarios`, { params });
  }

  imprimirRelatorioFinanceiro(): Observable<Blob> {
    const url = `${environment.baseUrl}/v1/relatorios/financeiro`;
    return this.http.get(url, { responseType: 'blob' });
  }

  imprimirContas(query: {
    dataInicio?: string;
    dataFim?: string;
    dataDe?: string;
    situacaoTipo?: string;
    departamento?: string;
    ordenarPor?: string;
  }): Observable<Blob> {
    let params = new HttpParams();
    if (query.dataInicio) params = params.set('dataInicio', query.dataInicio);
    if (query.dataFim) params = params.set('dataFim', query.dataFim);
    if (query.dataDe) params = params.set('dataDe', query.dataDe);
    if (query.situacaoTipo) params = params.set('situacaoTipo', query.situacaoTipo);
    if (query.departamento && query.departamento !== 'TODOS') params = params.set('departamento', query.departamento);
    if (query.ordenarPor) params = params.set('ordenarPor', query.ordenarPor);
    
    return this.http.get(`${environment.baseUrl}/v1/relatorios/financeiro`, { params, responseType: 'blob' });
  }

  imprimirFluxoCaixa(query: { dataInicio?: string; dataFim?: string; contaBancariaId?: number; centroCustoId?: number }): Observable<Blob> {
    let params = new HttpParams();
    if (query.dataInicio) params = params.set('dataInicio', query.dataInicio);
    if (query.dataFim) params = params.set('dataFim', query.dataFim);
    if (query.contaBancariaId != null) params = params.set('contaBancariaId', String(query.contaBancariaId));
    if (query.centroCustoId != null) params = params.set('centroCustoId', String(query.centroCustoId));
    return this.http.get(`${environment.baseUrl}/v1/relatorios/caixa`, { params, responseType: 'blob' });
  }

  // --- Fechamento de Caixa ---
  listFechamentoCaixa(query: { empresaId?: number; dataInicio?: string; dataFim?: string } & Pageable): Observable<Page<any>> {
    let params = new HttpParams()
      .set('page', String(query.page ?? 0))
      .set('size', String(query.size ?? 10));
    const empresa = query.empresaId ?? this.getTenantId();
    if (empresa != null) params = params.set('empresaId', String(empresa));
    if (query.dataInicio) params = params.set('dataInicio', query.dataInicio);
    if (query.dataFim) params = params.set('dataFim', query.dataFim);

    if (query.sort) {
      const sortValue = Array.isArray(query.sort) ? query.sort.join(',') : query.sort;
      params = params.set('sort', sortValue);
    }

    return this.http.get<Page<any>>(this.API_URL_FECHAMENTO, { params });
  }

  getFechamentoCaixaById(id: number, empresaId?: number): Observable<any> {
      const params = empresaId != null ? new HttpParams().set('empresaId', String(empresaId)) : undefined;
      return this.http.get<any>(`${this.API_URL_FECHAMENTO}/${id}`, { params });
  }

  createFechamentoCaixa(request: any, empresaId?: number): Observable<any> {
      const params = empresaId != null ? new HttpParams().set('empresaId', String(empresaId)) : undefined;
      return this.http.post<any>(this.API_URL_FECHAMENTO, request, { params });
  }

  listarBoletos(query: { termo?: string; numeroOs?: string; page?: number; size?: number } = {}): Observable<Page<any>> {
    let params = new HttpParams().set('page', String(query.page ?? 0)).set('size', String(query.size ?? 25)).set('sort', 'dataVencimento,desc');
    if (query.termo) params = params.set('termo', query.termo);
    if (query.numeroOs) params = params.set('numeroOs', query.numeroOs);
    return this.http.get<Page<any>>(this.API_URL_BOLETOS, { params });
  }

  titulosDisponiveisBoleto(termo = ''): Observable<Page<any>> {
    let params = new HttpParams().set('page', '0').set('size', '500');
    if (termo) params = params.set('termo', termo);
    return this.http.get<Page<any>>(`${this.API_URL_BOLETOS}/titulos-disponiveis`, { params });
  }

  gerarRemessaBoletos(contaBancariaId: number, titulosIds: number[]): Observable<Blob> {
    return this.http.post(`${this.API_URL_BOLETOS}/remessas`, { contaBancariaId, titulosIds }, { responseType: 'blob' });
  }

  lerArquivoRetornoBoletos(arquivo: File): Observable<any> {
    const form = new FormData(); form.append('arquivo', arquivo);
    return this.http.post(`${this.API_URL_BOLETOS}/arquivos-retorno`, form);
  }

  consultarArquivosRetornoBoletos(): Observable<any[]> {
    return this.http.get<any[]>(`${this.API_URL_BOLETOS}/arquivos-retorno`);
  }

  solicitarBaixaBoleto(id: number): Observable<any> {
    return this.http.post(`${this.API_URL_BOLETOS}/${id}/baixa`, {});
  }

  consultarBaixaBoleto(id: number): Observable<any> {
    return this.http.get(`${this.API_URL_BOLETOS}/${id}/baixa`);
  }
}
