
import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { NivelCombustivel } from '../os/models/os.models';
import { OrcamentoRequest, OrcamentoResponse, PropostaOrcamento, PropostaOrcamentoItem, CriarPropostaOrcamento, ItemPropostaRequest } from './models/orcamento.models';

@Injectable({ providedIn: 'root' })
export class OrcamentoService {
  private http = inject(HttpClient);
  // O context-path /api já faz parte de environment.baseUrl.
  private apiUrl = `${environment.baseUrl}/v1/orcamentos`;
  private propostaUrl = `${environment.baseUrl}/v1/propostas-orcamento`;

  listarPropostas(page = 0, size = 20, search = '', status = ''): Observable<{ content: PropostaOrcamento[]; totalElements: number; totalPages: number }> {
    return this.http.get<{ content: PropostaOrcamento[]; totalElements: number; totalPages: number }>(this.propostaUrl, { params: { page, size, sort: 'dataCadastro,desc', search, status } });
  }

  criarProposta(dto: CriarPropostaOrcamento): Observable<PropostaOrcamento> {
    return this.http.post<PropostaOrcamento>(this.propostaUrl, dto);
  }

  obterProposta(id: number): Observable<PropostaOrcamento> {
    return this.http.get<PropostaOrcamento>(`${this.propostaUrl}/${id}`);
  }

  atualizarProblema(id: number, problemaRelatado: string): Observable<PropostaOrcamento> {
    return this.http.patch<PropostaOrcamento>(`${this.propostaUrl}/${id}/diagnostico`, { problemaRelatado });
  }

  excluirProposta(id: number): Observable<void> {
    return this.http.delete<void>(`${this.propostaUrl}/${id}`);
  }

  adicionarItemProposta(id: number, item: ItemPropostaRequest): Observable<PropostaOrcamento> {
    return this.http.post<PropostaOrcamento>(`${this.propostaUrl}/${id}/itens`, item);
  }

  excluirItemProposta(id: number, itemId: number): Observable<PropostaOrcamento> {
    return this.http.delete<PropostaOrcamento>(`${this.propostaUrl}/${id}/itens/${itemId}`);
  }

  atualizarItemProposta(id: number, itemId: number, item: Pick<PropostaOrcamentoItem, 'quantidade'|'descontoPercentual'|'descontoValor'|'tempoPrevistoMinutos'|'itemPaiId'>): Observable<PropostaOrcamento> {
    return this.http.patch<PropostaOrcamento>(`${this.propostaUrl}/${id}/itens/${itemId}`, item);
  }

  enviarProposta(id: number): Observable<{ token: string }> {
    return this.http.post<{ token: string }>(`${this.propostaUrl}/${id}/enviar`, {});
  }

  iniciarRevisao(id: number): Observable<PropostaOrcamento> {
    return this.http.post<PropostaOrcamento>(`${this.propostaUrl}/${id}/revisar`, {});
  }

  finalizarProposta(id: number, dados: {
    dataEntrada: string;
    previsaoSaida: string;
    quilometragemEntrada: number;
    autorizacaoComplementar?: string;
    nivelCombustivelEntrada?: NivelCombustivel;
  }): Observable<PropostaOrcamento> {
    return this.http.post<PropostaOrcamento>(`${this.propostaUrl}/${id}/finalizar`, dados);
  }

  baixarPdf(id: number): Observable<Blob> {
    return this.http.get(`${this.propostaUrl}/${id}/pdf`, { responseType: 'blob' });
  }

  obterPropostaPublica(token: string): Observable<PropostaOrcamento> {
    return this.http.get<PropostaOrcamento>(`${this.propostaUrl}/publico/${encodeURIComponent(token)}`);
  }

  responderProposta(token: string, resposta: { nome: string; documento: string; itens: Array<{ itemId: number; aprovado: boolean; motivo?: string }> }): Observable<PropostaOrcamento> {
    return this.http.post<PropostaOrcamento>(`${this.propostaUrl}/publico/${encodeURIComponent(token)}/resposta`, resposta);
  }

  create(dto: OrcamentoRequest): Observable<OrcamentoResponse> {
    return this.http.post<OrcamentoResponse>(this.apiUrl, dto);
  }

  getById(id: number): Observable<OrcamentoResponse> {
    return this.http.get<OrcamentoResponse>(`${this.apiUrl}/${id}`);
  }

  getByOrdemServicoId(osId: number): Observable<OrcamentoResponse[]> {
    return this.http.get<OrcamentoResponse[]>(`${this.apiUrl}/ordem-servico/${osId}`);
  }

  update(id: number, dto: OrcamentoRequest): Observable<OrcamentoResponse> {
    return this.http.put<OrcamentoResponse>(`${this.apiUrl}/${id}`, dto);
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`);
  }
}
