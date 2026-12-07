import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { environment } from '@env/environment';
import { map } from 'rxjs';
import { ItemOSServicoResponse, NivelCombustivel } from '../os/models/os.models';

export interface PatioColumn {
  id: number;
  nome: string;
  codigo: string;
  cor: string | null;
}

export interface PatioCard {
  osId: number;
  numeroOS: string;
  versao: number;
  statusId: number | null;
  statusNome: string | null;
  statusCodigo: string | null;
  statusCor: string | null;
  placa: string | null;
  modelo: string | null;
  cliente: string | null;
  responsavel: string | null;
  responsavelId: number | null;
  boxId: number | null;
  boxNome: string | null;
  prioridade: string | null;
  previsaoEntrega: string | null;
  atrasado: boolean;
  servicosTotal: number;
  servicosConcluidos: number;
  minutosPrevistos: number;
  minutosTrabalhados: number;
}

export interface PatioActivity {
  id: number; empresaId: number; clienteId: number; veiculoId: number; orcamentistaId: number;
  statusOSId: number; situacaoId: number | null; diarioId: number | null; ordemServicoId: number | null;
  numeroOS: string | null; ordemStatusCodigo?: string | null; dataEntrada: string; saidaPrevista: string; saidaReal: string | null;
  observacaoInicial: string | null; estado: string; versao: number; cliente: string; placa: string;
  modelo: string | null; orcamentista: string; statusNome: string; statusCodigo: string;
  situacaoNome: string | null; situacaoCor: string | null; recepcaoRealEm: string | null; servicosTotal: number;
}
export interface PatioSituation { id: number; nome: string; cor: string; ordemExibicao: number; padrao: boolean; versao: number; }
export interface PatioDiary { id: number; data: string; estado: 'ABERTO' | 'FECHADO'; versao: number; }
export interface PatioActivityNote { id: number; texto: string; dataCadastro: string; autor: string; }
export interface PatioActivityService { id: number; servicoId: number; nome: string; funcionarioId: number | null; funcionario: string | null; situacao: string; minutosPrevistos: number; ordem: number; }
export interface PatioActivityMedia { id: number; atividadeId: number; nomeArquivo: string; tipoMime: string; tamanhoBytes: number; visibilidade: string; dataCadastro: string; }
export interface PatioActivityEvent { id: number; tipo: string; descricao: string; dataCadastro: string; autor: string | null; }
export interface PatioWorkspaceOptions { empresaId:number; empresa:string; clientes:{id:number;nome:string}[]; veiculos:{id:number;clienteId:number;placa:string;modelo:string}[]; status:{id:number;nome:string;cor:string;codigo:string}[]; equipe:{id:number;nome:string}[]; servicos:{id:number;nome:string;minutosPrevistos:number}[]; }

export interface PatioBoard {
  cards: PatioCard[];
  columns: PatioColumn[];
  count: number;
  page: number;
  size: number;
  updatedAt: string;
}

export interface PatioTvBoard {
  stages: { etapa: string; total: number; atrasadas: number }[];
  count: number;
  updatedAt: string;
}

export interface PatioResource {
  id: number;
  nome: string;
  tipo: string;
  capacidade: number;
  localizacao: string | null;
  habilitado: boolean;
}

export interface PatioReservation {
  id: number;
  recursoId: number;
  osId: number;
  numeroOS: string;
  inicio: string;
  fim: string;
  estado: 'RESERVADO' | 'OCUPADO' | 'LIBERADO' | 'CANCELADO';
  versao: number;
}

export interface PatioReservationBoard {
  reservas: PatioReservation[];
  legadoIndeterminado: boolean;
  data: string;
}

export interface PatioAdjustment {
  id: number;
  itemId: number;
  tempoId: number;
  deltaMinutos: number;
  motivo: string;
  usuarioId: number;
  criadoEm: string;
}

export interface PatioAlert {
  id: number;
  osId: number;
  numeroOS: string;
  responsavel: string | null;
  tipo: string;
  severidade: 'BAIXA' | 'MEDIA' | 'ALTA' | 'CRITICA';
  estado: 'OPEN' | 'ACKNOWLEDGED' | 'SNOOZED' | 'RESOLVED';
  motivo: string;
  detectadoEm: string;
  atualizadoEm: string;
  adiadoAte: string | null;
  versao: number;
}

export interface PatioAlertBoard {
  alertas: PatioAlert[];
  count: number;
  page: number;
  size: number;
  updatedAt: string;
}

export interface PatioAlertEvent {
  id: number;
  estadoAntes: string | null;
  estadoDepois: string;
  usuarioId: number | null;
  motivo: string;
  criadoEm: string;
}

export type PatioItem = ItemOSServicoResponse & { versao: number };
export interface PatioTeamMember { id: number; nome: string; }
export interface PatioTimer {
  id: number;
  itemId: number;
  funcionarioId: number;
  estado: 'EM_EXECUCAO' | 'PAUSADO' | 'FINALIZADO';
  segundosAtivos: number;
  inicio: string;
  fim: string | null;
  atualizadoEm: string;
}

export interface PatioFilters {
  search: string;
  statusId: number | null;
  responsavelId: number | null;
  prioridade: string;
  atrasado: boolean | null;
}

@Injectable({ providedIn: 'root' })
export class PatioService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.baseUrl}/v1/patio`;
  private payload<T>(response: T | { data: T }): T {
    if (response && typeof response === 'object' && Object.prototype.hasOwnProperty.call(response, 'data')) {
      return (response as { data: T }).data;
    }
    return response as T;
  }

  activities(filters: Record<string, string | number | boolean | null | undefined> = {}) {
    let params = new HttpParams();
    Object.entries(filters).forEach(([key,value]) => { if (value !== null && value !== undefined && value !== '') params = params.set(key,String(value)); });
    return this.http.get<PatioActivity[] | {data:PatioActivity[]}>(`${this.base}/atividades`,{params}).pipe(map(r=>this.payload(r)));
  }
  activityOptions() { return this.http.get<PatioWorkspaceOptions | {data:PatioWorkspaceOptions}>(`${this.base}/atividades/opcoes`).pipe(map(r=>this.payload(r))); }
  activity(id:number) { return this.http.get<PatioActivity | {data:PatioActivity}>(`${this.base}/atividades/${id}`).pipe(map(r=>this.payload(r))); }
  createActivity(body: Partial<PatioActivity> & {
    gerarOrdemServico?: boolean;
    quilometragemEntrada?: number | null;
    nivelCombustivelEntrada?: NivelCombustivel | null;
  }) { return this.http.post<PatioActivity | {data:PatioActivity}>(`${this.base}/atividades`,body).pipe(map(r=>this.payload(r))); }
  updateActivity(id:number,body:Partial<PatioActivity>) { return this.http.put<PatioActivity | {data:PatioActivity}>(`${this.base}/atividades/${id}`,body).pipe(map(r=>this.payload(r))); }
  registerReception(id:number) { return this.http.put<PatioActivity | {data:PatioActivity}>(`${this.base}/atividades/${id}/recepcao`,{}).pipe(map(r=>this.payload(r))); }
  registerDelivery(id:number) { return this.http.put<PatioActivity | {data:PatioActivity}>(`${this.base}/atividades/${id}/entrega`,{}).pipe(map(r=>this.payload(r))); }
  cancelActivity(id:number,versao:number) { return this.http.delete<void>(`${this.base}/atividades/${id}`,{params:{versao}}); }
  situations() { return this.http.get<PatioSituation[] | {data:PatioSituation[]}>(`${this.base}/situacoes`).pipe(map(r=>this.payload(r))); }
  createSituation(nome:string,cor:string) { return this.http.post<PatioSituation | {data:PatioSituation}>(`${this.base}/situacoes`,{nome,cor}).pipe(map(r=>this.payload(r))); }
  setDefaultSituation(id:number) { return this.http.put<PatioSituation | {data:PatioSituation}>(`${this.base}/situacoes/${id}/padrao`,{}).pipe(map(r=>this.payload(r))); }
  diaries(estado?:'ABERTO'|'FECHADO') { const params=estado?new HttpParams().set('estado',estado):undefined; return this.http.get<PatioDiary[] | {data:PatioDiary[]}>(`${this.base}/diarios`,{params}).pipe(map(r=>this.payload(r))); }
  createDiary(data:string) { return this.http.post<PatioDiary | {data:PatioDiary}>(`${this.base}/diarios`,{data}).pipe(map(r=>this.payload<PatioDiary>(r))); }
  closeDiary(id:number,versao:number) { return this.http.put<PatioDiary | {data:PatioDiary}>(`${this.base}/diarios/${id}/fechar`,{versao}).pipe(map(r=>this.payload<PatioDiary>(r))); }
  moveActivityToSituation(diarioId:number,atividadeId:number,situacaoId:number,versao:number) { return this.http.put<PatioActivity | {data:PatioActivity}>(`${this.base}/diarios/${diarioId}/atividades/${atividadeId}/situacao/${situacaoId}`,{versao}).pipe(map(r=>this.payload(r))); }
  activityNotes(id:number) { return this.http.get<PatioActivityNote[] | {data:PatioActivityNote[]}>(`${this.base}/atividades/${id}/observacoes`).pipe(map(r=>this.payload(r))); }
  addActivityNote(id:number,texto:string) { return this.http.post<PatioActivityNote[] | {data:PatioActivityNote[]}>(`${this.base}/atividades/${id}/observacoes`,{texto}).pipe(map(r=>this.payload(r))); }
  activityServices(id:number) { return this.http.get<PatioActivityService[] | {data:PatioActivityService[]}>(`${this.base}/atividades/${id}/servicos`).pipe(map(r=>this.payload(r))); }
  addActivityService(id:number,servicoId:number,funcionarioId:number|null,minutosPrevistos:number) { return this.http.post<PatioActivityService[] | {data:PatioActivityService[]}>(`${this.base}/atividades/${id}/servicos`,{servicoId,funcionarioId,minutosPrevistos}).pipe(map(r=>this.payload(r))); }
  activityMedia(id:number) { return this.http.get<PatioActivityMedia[] | {data:PatioActivityMedia[]}>(`${this.base}/atividades/${id}/midias`).pipe(map(r=>this.payload(r))); }
  downloadActivityMedia(id:number) { return this.http.get(`${this.base}/midias/${id}/arquivo`,{responseType:'blob'}); }
  uploadActivityMedia(id:number,file:File,visibilidade:'TODOS'|'INTERNO') { const body=new FormData();body.append('arquivo',file);return this.http.post<PatioActivityMedia | {data:PatioActivityMedia}>(`${this.base}/atividades/${id}/midias?visibilidade=${visibilidade}`,body).pipe(map(r=>this.payload(r))); }
  deleteActivityMedia(id:number) { return this.http.delete<void>(`${this.base}/midias/${id}`); }
  activityEvents(id:number) { return this.http.get<PatioActivityEvent[] | {data:PatioActivityEvent[]}>(`${this.base}/atividades/${id}/historico`).pipe(map(r=>this.payload(r))); }

  board(filters: PatioFilters, page: number, size: number) {
    let params = new HttpParams().set('page', page).set('size', size);
    if (filters.search.trim()) params = params.set('search', filters.search.trim());
    if (filters.statusId != null) params = params.set('statusId', filters.statusId);
    if (filters.responsavelId != null) params = params.set('responsavelId', filters.responsavelId);
    if (filters.prioridade) params = params.set('prioridade', filters.prioridade);
    if (filters.atrasado != null) params = params.set('atrasado', filters.atrasado);
    return this.http.get<{ data: PatioBoard } | PatioBoard>(this.base, { params }).pipe(map(response => this.payload(response)));
  }

  move(card: PatioCard, statusId: number) {
    return this.http.put<{ data: { osId: number; statusId: number; statusCodigo: string; versao: number } }>(
      `${this.base}/${card.osId}/etapa`, { statusId, versao: card.versao }
    ).pipe(map(response => this.payload(response)));
  }

  services(osId: number) {
    return this.http.get<{ data: PatioItem[] }>(`${environment.baseUrl}/v1/itens-os-servicos/ordem-servico/${osId}`)
      .pipe(map(response => this.payload(response)));
  }

  team() {
    return this.http.get<{ data: PatioTeamMember[] } | PatioTeamMember[]>(`${this.base}/equipe`).pipe(map(response => this.payload(response)));
  }

  assign(item: PatioItem, funcionarioId: number) {
    return this.http.put<{ data: { itemId: number; funcionarioId: number; versao: number } }>(
      `${this.base}/itens/${item.id}/responsavel`, { funcionarioId, versao: item.versao }
    ).pipe(map(response => this.payload(response)));
  }

  myEmployee() {
    return this.http.get<{ data: { id: number } }>(`${this.base}/me/funcionario`,
      { headers: new HttpHeaders({ 'X-Skip-Toast': 'true' }) })
      .pipe(map(response => this.payload<{id:number}>(response).id));
  }

  timers(itemId: number) {
    return this.http.get<{ data: PatioTimer[] }>(`${this.base}/itens/${itemId}/apontamentos`)
      .pipe(map(response => this.payload(response)));
  }

  timerCommand(itemId: number, action: 'start' | 'pause' | 'resume' | 'finish', idempotencyKey: string) {
    return this.http.post<{ data: PatioTimer }>(`${this.base}/itens/${itemId}/timer/${action}`, { idempotencyKey })
      .pipe(map(response => this.payload(response)));
  }

  tv() {
    return this.http.get<{ data: PatioTvBoard } | PatioTvBoard>(`${this.base}/tv`).pipe(map(response => this.payload(response)));
  }

  resources() {
    return this.http.get<{ data: PatioResource[] } | PatioResource[]>(`${this.base}/recursos`).pipe(map(response => this.payload(response)));
  }

  reservations(day: string) {
    return this.http.get<{ data: PatioReservationBoard }>(`${this.base}/recursos/reservas`,
      { params: new HttpParams().set('data', day) }).pipe(map(response => this.payload(response)));
  }

  reserve(resourceId: number, osId: number, inicio: string, fim: string, idempotencyKey: string) {
    return this.http.post<{ data: PatioReservation }>(`${this.base}/recursos/${resourceId}/reservas`,
      { osId, inicio, fim, idempotencyKey }).pipe(map(response => this.payload(response)));
  }

  reservationAction(reservation: PatioReservation, action: 'occupy' | 'release' | 'cancel') {
    return this.http.put<{ data: PatioReservation }>(`${this.base}/recursos/reservas/${reservation.id}/${action}`,
      { versao: reservation.versao }).pipe(map(response => this.payload(response)));
  }

  adjustments(itemId: number) {
    return this.http.get<{ data: PatioAdjustment[] }>(`${this.base}/itens/${itemId}/ajustes`)
      .pipe(map(response => this.payload(response)));
  }

  adjust(item: PatioItem, timeId: number, deltaMinutos: number, motivo: string, idempotencyKey: string) {
    return this.http.post<{ data: PatioAdjustment }>(
      `${this.base}/itens/${item.id}/apontamentos/${timeId}/ajustes`,
      { deltaMinutos, motivo, versao: item.versao, idempotencyKey }
    ).pipe(map(response => this.payload(response)));
  }

  alerts(page: number, size: number) {
    return this.http.get<{ data: PatioAlertBoard }>(`${this.base}/alertas`,
      { params: new HttpParams().set('page', page).set('size', size) }).pipe(map(response => this.payload(response)));
  }

  alertHistory(alertId: number) {
    return this.http.get<{ data: PatioAlertEvent[] }>(`${this.base}/alertas/${alertId}/historico`)
      .pipe(map(response => this.payload(response)));
  }

  alertAction(alert: PatioAlert, action: 'acknowledge' | 'snooze' | 'resolve',
              motivo?: string, adiadoAte?: string) {
    return this.http.put<{ data: PatioAlert }>(`${this.base}/alertas/${alert.id}/${action}`,
      { versao: alert.versao, motivo, adiadoAte }).pipe(map(response => this.payload(response)));
  }
}
