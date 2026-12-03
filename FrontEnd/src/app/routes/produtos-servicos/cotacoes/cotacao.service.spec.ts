import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { LocalStorageService } from '@shared/services/storage.service';
import { CotacaoService } from './cotacao.service';

describe('CotacaoService', () => {
  let service: CotacaoService;
  let http: HttpTestingController;
  let storage: LocalStorageService;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(CotacaoService);
    http = TestBed.inject(HttpTestingController);
    storage = TestBed.inject(LocalStorageService);
  });

  afterEach(() => {
    http.verify();
    localStorage.clear();
  });

  it('fails closed when no authenticated tenant is available', () => {
    expect(service.empresaId()).toBe(0);

    service.listar().subscribe();
    const request = http.expectOne(req => req.url.endsWith('/v1/cotacoes'));
    expect(request.request.params.get('empresaId')).toBe('0');
    request.flush([]);
  });

  it('uses the current tenant instead of a hard-coded company id', () => {
    storage.set('tenantId', 27);
    expect(service.empresaId()).toBe(27);

    service.listar('motor').subscribe();
    const request = http.expectOne(req => req.url.endsWith('/v1/cotacoes'));
    expect(request.request.params.get('empresaId')).toBe('27');
    expect(request.request.params.get('search')).toBe('motor');
    request.flush([]);
  });
});
