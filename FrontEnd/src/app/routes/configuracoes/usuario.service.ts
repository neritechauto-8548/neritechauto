import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { UsuarioRequest, UsuarioResponse, Permissao } from './permissoes/usuario.models';

export interface OpcoesCadastroUsuario {
  grupos: { id: number; nome: string }[];
  funcionarios: { id: number; nomeCompleto: string; cargoNome?: string }[];
}

@Injectable({
  providedIn: 'root'
})
export class UsuarioService {
  private http = inject(HttpClient);
  private readonly API_URL = `${environment.baseUrl}/usuarios`; // Note: Controller uses /usuarios, typically /api/v1/... check path
  // The controller code showed @RequestMapping("/usuarios") WITHOUT /v1. Need to be careful or update backend.
  // Assuming backend is consistent with others, it SHOULD be /v1. But file said /usuarios.
  // I will try /api/usuarios based on baseUrl.
  // Wait, other services use /v1/...
  // Let's assume the backend file I read was legacy or mixed. I will try /usuarios first as per code.

  // Correction: The viewed file UsuarioController.java has @RequestMapping("/usuarios").
  // So it is likely just /usuarios (or /api/usuarios if context path).
  // I will use `${environment.baseUrl}/usuarios` matching previous service which used `${environment.baseUrl}` as prefix.
  // Previous services used `${environment.baseUrl}/v1/...`.
  // If base url is /api, then this is /api/usuarios.

  list(): Observable<UsuarioResponse[]> {
    return this.http.get<UsuarioResponse[]>(this.API_URL);
  }

  search(query = '', ativo: boolean | null = null, page = 0, size = 20, sort?: string): Observable<{ content: UsuarioResponse[]; totalElements: number }> {
    const params: Record<string, string> = { page: String(page), size: String(size), q: query };
    if (ativo !== null) params['ativo'] = String(ativo);
    if (sort) params['sort'] = sort;
    return this.http.get<{ content: UsuarioResponse[]; totalElements: number }>(`${this.API_URL}/pagina`, { params });
  }

  get(id: number): Observable<UsuarioResponse> {
    return this.http.get<UsuarioResponse>(`${this.API_URL}/${id}`);
  }

  listarOpcoesCadastro(usuarioId?: number): Observable<OpcoesCadastroUsuario> {
    const recurso = usuarioId ? `${usuarioId}/opcoes-edicao` : 'opcoes-cadastro';
    return this.http.get<OpcoesCadastroUsuario>(`${this.API_URL}/${recurso}`);
  }

  create(user: UsuarioRequest, ignorarToastGlobal = false): Observable<UsuarioResponse> {
    const headers = ignorarToastGlobal ? { 'X-Skip-Toast': 'true' } : undefined;
    return this.http.post<UsuarioResponse>(this.API_URL, user, headers ? { headers } : {});
  }

  invite(user: UsuarioRequest): Observable<UsuarioResponse> {
    return this.http.post<UsuarioResponse>(`${this.API_URL}/convites`, user);
  }

  update(id: number, user: UsuarioRequest): Observable<UsuarioResponse> {
    return this.http.put<UsuarioResponse>(`${this.API_URL}/${id}`, user);
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.API_URL}/${id}`);
  }

  alterarSituacao(id: number, ativo: boolean): Observable<UsuarioResponse> {
    return this.http.patch<UsuarioResponse>(`${this.API_URL}/${id}/situacao`, { ativo });
  }

  enviarLink(id: number, convite: boolean): Observable<void> {
    return this.http.post<void>(`${this.API_URL}/${id}/${convite ? 'convite' : 'redefinicao-senha'}`, {});
  }

  revogarSessoes(id: number): Observable<void> {
    return this.http.delete<void>(`${this.API_URL}/${id}/sessoes`);
  }

  history(id: number, page = 0): Observable<{ content: Array<{ operacao: string; campos: string; valores: string; autor: number; data: string }>; totalPages: number }> {
    return this.http.get<{ content: Array<{ operacao: string; campos: string; valores: string; autor: number; data: string }>; totalPages: number }>(
      `${this.API_URL}/${id}/historico`, { params: { page: String(page), size: '20' } });
  }

  listPermissoes(): Observable<Permissao[]> {
      // Mocking Roles/Permissions for now or calling PermissaoController
      // Controller is /v1/permissoes
      return this.http.get<Permissao[]>(`${environment.baseUrl}/v1/permissoes`);
  }

  getRoles(): Observable<any[]> {
      return this.http.get<any[] | { content?: any[] }>(`${environment.baseUrl}/v1/grupos-usuarios`, { params: { page: '0', size: '100' } })
        .pipe(map(resposta => Array.isArray(resposta) ? resposta : resposta.content ?? []));
  }
}
