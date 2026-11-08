import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { LocalStorageService } from '@shared/services/storage.service';
import { environment } from '../../../../environments/environment';
import { RecursosApi } from './recursos-api.service';

describe('RecursosApi — corpos compatíveis com os DTOs', () => {
  let servico: RecursosApi;
  let http: HttpTestingController;
  const armazenamento = jasmine.createSpyObj<LocalStorageService>('LocalStorageService', ['has', 'get']);
  const raiz = `${environment.baseUrl}/v1/recursos`;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [RecursosApi, { provide: LocalStorageService, useValue: armazenamento }],
    });
    servico = TestBed.inject(RecursosApi);
    http = TestBed.inject(HttpTestingController);
    armazenamento.has.and.returnValue(true);
    armazenamento.get.and.returnValue('42');
  });

  afterEach(() => http.verify());

  it('omite o id da área ao criar, mantendo somente os campos aceitos pelo endpoint', () => {
    servico.criarArea({
      id: 0,
      descricao: 'dfdsfsdsd',
      ativo: true,
      versao: 0,
      subareas: [{ descricao: 'subárea', ativo: true }],
    }).subscribe();

    const requisicao = http.expectOne(`${raiz}/areas`);
    expect(requisicao.request.method).toBe('POST');
    expect(requisicao.request.headers.get('X-Tenant-Id')).toBe('42');
    expect(requisicao.request.body).toEqual({
      descricao: 'dfdsfsdsd',
      ativo: true,
      versao: 0,
      subareas: [{ descricao: 'subárea', ativo: true }],
    });
    requisicao.flush({ id: 9, descricao: 'dfdsfsdsd', ativo: true, versao: 0, subareas: [] });
  });

  it('não envia campos de resposta da área durante edição', () => {
    servico.atualizarArea(9, {
      id: 9,
      descricao: 'Área atualizada',
      ativo: true,
      versao: 2,
      subareas: [{ id: 4, descricao: 'Subárea existente', ativo: true }],
    }).subscribe();

    const requisicao = http.expectOne(`${raiz}/areas/9`);
    expect(requisicao.request.method).toBe('PUT');
    expect(requisicao.request.body).toEqual({
      descricao: 'Área atualizada',
      ativo: true,
      versao: 2,
      subareas: [{ id: 4, descricao: 'Subárea existente', ativo: true }],
    });
    requisicao.flush({ id: 9, descricao: 'Área atualizada', ativo: true, versao: 3, subareas: [] });
  });
});
