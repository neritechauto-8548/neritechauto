import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { Page } from '../categoria/categoria-produto.service';

export interface ContaBancariaRequest {
  bancoCodigo: string;
  bancoNome: string;
  codigoBeneficiario?: string;
  cedenteId?: number | null;
  agencia: string;
  conta: string;
  digitoConta?: string;
  operacao?: string;
  descricao?: string;
  cep?: string;
  logradouro?: string;
  numero?: string;
  bairro?: string;
  estado?: string;
  cidade?: string;
  complemento?: string;
  tipoConta: string;
  titularConta: string;
  cpfCnpjTitular: string;
  saldoAtual?: number;
  limiteChequeEspecial?: number;
  dataUltimoSaldo?: string;
  ativo?: boolean;
}

export interface ContaBancariaResponse extends ContaBancariaRequest {
  id: number;
  empresaId: number;
  dataCadastro?: string;
  dataAtualizacao?: string;
}

export interface ContaBancariaContato {
  id: number;
  nome: string;
  email?: string | null;
  telefone?: string | null;
}

export interface ConfiguracaoBoletoContaBancaria {
  contaBancariaId: number;
  numeroConvenio?: string | null;
  descricaoConvenio?: string | null;
  carteira?: string | null;
  variacaoCarteira?: string | null;
  padraoCnab?: string | null;
  reiniciarNumeroRemessa?: string | null;
  numeroAtualRemessa?: string | null;
  numeroControladoBanco?: string | null;
  numeracaoAtualBoleto?: string | null;
  convenioConsultaWs?: boolean;
  documentoEspecies?: string | null;
  tituloAceite?: string | null;
  registroInstantaneo?: string | null;
  taxaBancariaAtiva?: boolean;
  taxaBancaria?: number | null;
  dataPagamentoLancamentos?: string | null;
  codigoDesconto1?: string | null;
  diasDesconto1?: number | null;
  percentualTaxaDesconto1?: number | null;
  valorDesconto1?: number | null;
  codigoDesconto2?: string | null;
  diasDesconto2?: number | null;
  percentualTaxaDesconto2?: number | null;
  codigoJuros?: string | null;
  diasJuros?: number | null;
  valorJuros?: number | null;
  codigoMulta?: string | null;
  diasMulta?: number | null;
  percentualTaxaMulta?: number | null;
  codigoProtesto?: string | null;
  codigoBaixaDevolucao?: string | null;
  prazoProtesto?: number | null;
  diasBaixaAutomatica?: number | null;
  mensagens: string[];
}

@Injectable({ providedIn: 'root' })
export class ContaBancariaService {
  private readonly http = inject(HttpClient);
  private readonly base = environment.baseUrl + '/v1/financeiro/contas-bancarias';

  private getEmpresaIdParam(params?: Record<string, any>): HttpParams {
    let httpParams = new HttpParams();
    Object.entries(params || {}).forEach(([k, v]) => {
      if (v !== null && v !== undefined && `${v}` !== '') {
        httpParams = httpParams.set(k, String(v));
      }
    });
    return httpParams;
  }

  list(params?: { page?: number; size?: number; sort?: string; empresaId?: number }): Observable<Page<ContaBancariaResponse>> {
    const httpParams = this.getEmpresaIdParam(params);
    return this.http.get<Page<ContaBancariaResponse>>(this.base, { params: httpParams });
  }

  get(id: number, empresaId?: number): Observable<ContaBancariaResponse> {
    let httpParams = new HttpParams();
    if (empresaId) {
      httpParams = httpParams.set('empresaId', String(empresaId));
    }
    return this.http.get<ContaBancariaResponse>(`${this.base}/${id}`, { params: httpParams });
  }

  create(dto: ContaBancariaRequest, empresaId?: number): Observable<ContaBancariaResponse> {
    let httpParams = new HttpParams();
    if (empresaId) {
      httpParams = httpParams.set('empresaId', String(empresaId));
    }
    return this.http.post<ContaBancariaResponse>(this.base, dto, { params: httpParams });
  }

  update(id: number, dto: ContaBancariaRequest, empresaId?: number): Observable<ContaBancariaResponse> {
    let httpParams = new HttpParams();
    if (empresaId) {
      httpParams = httpParams.set('empresaId', String(empresaId));
    }
    return this.http.put<ContaBancariaResponse>(`${this.base}/${id}`, dto, { params: httpParams });
  }

  delete(id: number, empresaId?: number): Observable<void> {
    let httpParams = new HttpParams();
    if (empresaId) {
      httpParams = httpParams.set('empresaId', String(empresaId));
    }
    return this.http.delete<void>(`${this.base}/${id}`, { params: httpParams });
  }

  listarContatos(id: number): Observable<ContaBancariaContato[]> {
    return this.http.get<ContaBancariaContato[]>(`${this.base}/${id}/contatos`);
  }

  criarContato(id: number, contato: Omit<ContaBancariaContato, 'id'>): Observable<ContaBancariaContato> {
    return this.http.post<ContaBancariaContato>(`${this.base}/${id}/contatos`, contato);
  }

  atualizarContato(id: number, contato: ContaBancariaContato): Observable<ContaBancariaContato> {
    return this.http.put<ContaBancariaContato>(`${this.base}/${id}/contatos/${contato.id}`, contato);
  }

  excluirContato(id: number, contatoId: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/${id}/contatos/${contatoId}`);
  }

  buscarConfiguracaoBoleto(id: number): Observable<ConfiguracaoBoletoContaBancaria> {
    return this.http.get<ConfiguracaoBoletoContaBancaria>(`${this.base}/${id}/configuracao-boleto`);
  }

  salvarConfiguracaoBoleto(id: number, config: ConfiguracaoBoletoContaBancaria): Observable<ConfiguracaoBoletoContaBancaria> {
    return this.http.put<ConfiguracaoBoletoContaBancaria>(`${this.base}/${id}/configuracao-boleto`, config);
  }
}
