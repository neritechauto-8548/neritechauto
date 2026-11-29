import { HttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { MessageService } from 'primeng/api';
import { Subject, of } from 'rxjs';
import { EnderecoCep, UtilService } from '@shared/services/util.service';
import { TransportadoraService } from './transportadora.service';
import { TransportadorasComponent } from './transportadoras';

describe('TransportadorasComponent — endereço', () => {
  let tela: TransportadorasComponent;
  let cep: Subject<EnderecoCep>;
  let cidades: jasmine.SpyObj<HttpClient>;

  beforeEach(() => {
    cep = new Subject<EnderecoCep>();
    cidades = jasmine.createSpyObj<HttpClient>('HttpClient', ['get']);
    cidades.get.and.returnValue(of([]));
    TestBed.configureTestingModule({
      imports: [TransportadorasComponent],
      providers: [
        { provide: MessageService, useValue: {} },
        { provide: TransportadoraService, useValue: {} },
        { provide: UtilService, useValue: { buscarCep: () => cep } },
        { provide: HttpClient, useValue: cidades },
      ],
    });
    tela = TestBed.createComponent(TransportadorasComponent).componentInstance;
    tela.drawer = 'cadastro';
  });

  it('mantém a digitação manual quando a resposta anterior do CEP chega', () => {
    tela.alterarCep('60060100');
    tela.buscarCep();
    tela.mudarEstado('CE');
    tela.digitarCidade();
    tela.form.cidade = 'Cidade informada';
    cep.next({ uf: 'CE', localidade: 'Fortaleza', logradouro: 'Rua retornada pelo CEP' });

    expect(tela.cidadeManual).toBeTrue();
    expect(tela.form.cidade).toBe('Cidade informada');
    expect(tela.form.logradouro).toBe('');
    expect(tela.avisoCep).toBe('');
  });

  it('limpa a cidade somente quando o estado realmente muda', () => {
    tela.mudarEstado('CE');
    tela.digitarCidade();
    tela.form.cidade = 'Fortaleza';
    tela.mudarEstado('CE');
    expect(tela.form.cidade).toBe('Fortaleza');
    expect(tela.cidadeManual).toBeTrue();

    tela.mudarEstado('PB');
    expect(tela.form.cidade).toBe('');
    expect(tela.cidadeManual).toBeFalse();
    expect(cidades.get).toHaveBeenCalledTimes(2);
  });

  it('informa indisponibilidade do CEP e preserva o endereço manual', () => {
    tela.form.logradouro = 'Endereço manual';
    tela.alterarCep('60060100');
    tela.buscarCep();
    cep.error(new Error('Serviço indisponível'));

    expect(tela.form.logradouro).toBe('Endereço manual');
    expect(tela.avisoCep).toContain('Preencha o endereço manualmente');
  });
});
