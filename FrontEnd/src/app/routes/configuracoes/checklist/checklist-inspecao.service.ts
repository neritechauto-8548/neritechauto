import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { NivelCombustivel } from '../../os/models/os.models';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';

export interface VeiculoInspecaoOpcao { id: number; placa: string; modelo: string; tipoVeiculo: string; cliente: string; }
export interface InspecaoResumo {
  id: number; veiculoId: number; veiculoPlaca: string; veiculoModelo: string; tipoVeiculo: string; cliente: string;
  checklistId: number; checklist: string; origem: string; status: string; prioridade: string;
  inspetor: string; revisor?: string; prazo?: string; visibilidade: string; observacoes?: string;
  ordemServicoId?: number; dataCadastro: string; dataAtualizacao: string;
  totalItens: number; achados: number; evidencias: number;
  totalServicos: number; totalPecas: number;
}
export interface InspecaoItem {
  id: number; descricao: string; prioridade: 'ALTA'|'MEDIA'|'BAIXA'; resultado: 'PENDENTE'|'OK'|'NAO_OK';
  observacao?: string; produtoId?: number; servicoId?: number; quantidadeProduto: number; valorProduto: number;
  quantidadeServico: number; valorServico: number; ordem: number; evidencias: number;
}
export interface InspecaoDetalhe { inspecao: InspecaoResumo; itens: InspecaoItem[]; }
export interface PaginaInspecoes { content: InspecaoResumo[]; page: number; size: number; totalElements: number; totalPages: number; }
export interface CriarInspecaoRequest {
  veiculoId: number; checklistId: number; origem: string; prioridade: string; inspetor: string;
  revisor?: string; prazo?: string; visibilidade: string; observacoes?: string;
}
export interface Compartilhamento { token: string; url: string; expiraEm: string; }
export interface Fechamento { inspecaoId: number; ordemServicoId?: number; numeroOrdemServico?: string; status: string; }
export interface Evidencia { id: number; nomeArquivo: string; tipoConteudo: string; tamanhoBytes: number; }
export interface InspecaoPublica { inspecao: InspecaoResumo; itens: InspecaoItem[]; exibirValores: boolean; }

@Injectable({ providedIn: 'root' })
export class ChecklistInspecaoService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.baseUrl}/v1/checklists/inspecoes`;
  private readonly errorHeaders = new HttpHeaders({ 'X-Skip-Toast': 'true' });

  veiculos(busca = ''): Observable<VeiculoInspecaoOpcao[]> {
    return this.http.get<VeiculoInspecaoOpcao[]>(`${this.base}/veiculos`, { params: { busca }, headers: this.errorHeaders });
  }

  listar(filters: { status?: string; busca?: string; tipoVeiculo?: string; origem?: string; prioridade?: string; somenteComEvidencia?: boolean; page?: number; size?: number }): Observable<PaginaInspecoes> {
    let params = new HttpParams();
    Object.entries(filters).forEach(([key, value]) => { if (value !== undefined && value !== null && value !== '') params = params.set(key, String(value)); });
    return this.http.get<PaginaInspecoes>(this.base, { params, headers: this.errorHeaders });
  }

  obter(id: number): Observable<InspecaoDetalhe> { return this.http.get<InspecaoDetalhe>(`${this.base}/${id}`, { headers: this.errorHeaders }); }
  criar(request: CriarInspecaoRequest): Observable<InspecaoDetalhe> { return this.http.post<InspecaoDetalhe>(this.base, request, { headers: this.errorHeaders }); }
  atualizarItem(id: number, itemId: number, request: { resultado: string; observacao?: string }): Observable<InspecaoItem> {
    return this.http.put<InspecaoItem>(`${this.base}/${id}/itens/${itemId}`, request, { headers: this.errorHeaders });
  }
  adicionarItem(id: number, request: { descricao: string; prioridade: string; produtoId?: number; servicoId?: number }): Observable<InspecaoItem> {
    return this.http.post<InspecaoItem>(`${this.base}/${id}/itens`, request, { headers: this.errorHeaders });
  }
  removerItem(id: number, itemId: number): Observable<void> { return this.http.delete<void>(`${this.base}/${id}/itens/${itemId}`, { headers: this.errorHeaders }); }
  adicionarEvidencia(id: number, itemId: number, file: File): Observable<Evidencia> {
    const body = new FormData(); body.append('arquivo', file, file.name);
    return this.http.post<Evidencia>(`${this.base}/${id}/itens/${itemId}/evidencias`, body, { headers: this.errorHeaders });
  }
  compartilhar(id: number): Observable<Compartilhamento> { return this.http.post<Compartilhamento>(`${this.base}/${id}/compartilhar`, {}, { headers: this.errorHeaders }); }
  fechar(id: number, modo: 'SEM_REGISTRO' | 'ORDEM_SERVICO', dadosOs?: {
    quilometragemEntrada: number | null;
    nivelCombustivelEntrada: NivelCombustivel | null;
  }): Observable<Fechamento> {
    return this.http.post<Fechamento>(`${this.base}/${id}/fechar`, { modo, ...dadosOs }, { headers: this.errorHeaders });
  }
  publico(token: string): Observable<InspecaoPublica> { return this.http.get<InspecaoPublica>(`${this.base}/publico/${encodeURIComponent(token)}`, { headers: this.errorHeaders }); }
  checklistEmBranco(): Observable<Blob> { return this.http.get(`${environment.baseUrl}/v1/relatorios/checklist-em-branco`, { responseType: 'blob', headers: this.errorHeaders }); }
  responder(token: string, resposta: 'APROVADO'|'RECUSADO', assinatura?: string): Observable<void> {
    return this.http.post<void>(`${this.base}/publico/${encodeURIComponent(token)}/resposta`, { resposta, assinatura }, { headers: this.errorHeaders });
  }
}
