import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { EnderecoCep, UtilService } from '@shared/services/util.service';
import { MessageService } from 'primeng/api';
import { Subject } from 'rxjs';
import { FornecedorReferenciaComponent } from './fornecedor-referencia';
import { FornecedorService } from '../fornecedor.service';

describe('FornecedorReferenciaComponent — consulta de CEP', () => {
  let fixture: ComponentFixture<FornecedorReferenciaComponent>;
  let fornecedor: FornecedorReferenciaComponent;
  let util: jasmine.SpyObj<UtilService>;
  let consulta: Subject<EnderecoCep>;

  beforeEach(() => {
    consulta = new Subject<EnderecoCep>();
    util = jasmine.createSpyObj<UtilService>('UtilService', ['buscarCep']);
    util.buscarCep.and.returnValue(consulta);
    TestBed.configureTestingModule({
      imports: [FornecedorReferenciaComponent],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: {} },
        { provide: MessageService, useValue: {} },
        { provide: FornecedorService, useValue: {} },
        { provide: UtilService, useValue: util },
      ],
    });
    fixture = TestBed.createComponent(FornecedorReferenciaComponent);
    fornecedor = fixture.componentInstance;
    fornecedor.detalhe = true;
  });

  it('formata o CEP e completa a localização preservando o campo editado durante a busca', () => {
    fornecedor.alterarCep('60060100');
    fornecedor.buscarCep();
    fornecedor.form.logradouro = 'Preenchido manualmente';

    consulta.next({ logradouro: 'Rua do teste', bairro: 'Centro', localidade: 'Fortaleza', uf: 'CE' });

    expect(util.buscarCep).toHaveBeenCalledOnceWith('60060-100');
    expect(fornecedor.form).toEqual(jasmine.objectContaining({
      logradouro: 'Preenchido manualmente', bairro: 'Centro', cidade: 'Fortaleza', estado: 'CE',
    }));
  });

  it('ignora a resposta se o usuário tiver trocado o CEP', () => {
    fornecedor.alterarCep('60060100');
    fornecedor.buscarCep();
    fornecedor.alterarCep('50010000');
    consulta.next({ localidade: 'Fortaleza', uf: 'CE' });

    expect(fornecedor.form.cep).toBe('50010-000');
    expect(fornecedor.form.cidade).toBe('');
    expect(fornecedor.mensagemCep).toBe('');
  });

  it('permite preenchimento manual se o serviço estiver indisponível', () => {
    fornecedor.alterarCep('60060100');
    fornecedor.buscarCep();
    consulta.error(new Error('Indisponível'));

    expect(fornecedor.mensagemCep).toContain('Preencha o endereço manualmente');
    fornecedor.form.razaoSocial = 'Fornecedor fictício';
    fornecedor.form.cidade = 'Fortaleza';
    fornecedor.form.estado = 'CE';
    expect(fornecedor.podeSalvar).toBeTrue();
  });

  it('não dispara outra consulta ao sair do mesmo campo nem para CEP incompleto', () => {
    fornecedor.alterarCep('60060');
    fornecedor.buscarCep();
    expect(util.buscarCep).not.toHaveBeenCalled();
    fornecedor.alterarCep('60060100');
    fornecedor.buscarCep();
    fornecedor.buscarCep();
    expect(util.buscarCep).toHaveBeenCalledTimes(1);
  });
});
