import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { NgxPermissionsService } from 'ngx-permissions';
import { MessageService } from 'primeng/api';
import { of, Subject, throwError } from 'rxjs';
import { ConfirmationService } from '@shared/services/confirmation.service';
import { FinanceiroService } from '../financeiro/financeiro.service';
import { OrdemServicoService } from '../os/ordem-servico.service';
import { DetalheVenda } from './detalhe-venda';

describe('Detalhe da venda direta', () => {
  let fixture: ComponentFixture<DetalheVenda>;
  let os: jasmine.SpyObj<OrdemServicoService>;
  let financeiro: jasmine.SpyObj<FinanceiroService>;
  let confirmacoes: jasmine.SpyObj<ConfirmationService>;

  const venda = (situacaoVenda = 'AUTORIZADA') => ({
    id: 42,
    empresaId: 7,
    numeroOS: 'VD-QA-DETALHE-42',
    situacaoVenda,
    valorTotal: 15,
    dataAbertura: '2026-12-03T10:15:00',
    produtos: [{ id: 1, nomeProduto: 'Produto QA', quantidade: 1, valorUnitario: 15, valorFinal: 15 }],
  });

  async function preparar(situacao = 'AUTORIZADA'): Promise<void> {
    os = jasmine.createSpyObj<OrdemServicoService>('OrdemServicoService', [
      'getVendaDireta', 'imprimirVendaDireta', 'autorizarVendaBalcao', 'cancelarVendaBalcao',
    ]);
    financeiro = jasmine.createSpyObj<FinanceiroService>('FinanceiroService', ['listReceber']);
    confirmacoes = jasmine.createSpyObj<ConfirmationService>('ConfirmationService', ['confirm']);
    os.getVendaDireta.and.returnValue(of(venda(situacao)) as any);
    financeiro.listReceber.and.returnValue(of({ content: [{
      id: 3,
      numeroTitulo: 'VD-QA-DETALHE-42',
      descricao: 'Venda direta VD-QA-DETALHE-42',
      formaPagamentoNome: 'Dinheiro',
      status: 'ABERTO',
      dataVencimento: '2026-12-03',
      valorOriginal: 15,
      saldoDevedor: 15,
    }] }) as any);
    confirmacoes.confirm.and.returnValue(of(true));

    await TestBed.configureTestingModule({
      imports: [DetalheVenda],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: { get: () => '42' } } } },
        { provide: OrdemServicoService, useValue: os },
        { provide: FinanceiroService, useValue: financeiro },
        { provide: ConfirmationService, useValue: confirmacoes },
        { provide: MessageService, useValue: { add: jasmine.createSpy('add') } },
        { provide: NgxPermissionsService, useValue: { getPermission: () => ({ name: 'ADMIN' }) } },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(DetalheVenda);
  }

  function abrirAbaFinanceiro(): void {
    const button = Array.from(fixture.nativeElement.querySelectorAll('nav[aria-label="Seções da venda"] button') as NodeListOf<HTMLButtonElement>)
      .find(element => element.textContent?.includes('Financeiro')) as HTMLButtonElement;
    button.click();
    fixture.detectChanges();
  }

  afterEach(() => fixture?.destroy());

  it('exibe valores calculados do título persistido na aba financeira', async () => {
    await preparar();
    fixture.detectChanges();
    abrirAbaFinanceiro();

    const tela = fixture.nativeElement as HTMLElement;
    expect(tela.textContent).toContain('Resumo financeiro');
    expect(tela.textContent).toContain('Valor financeiro gerado');
    expect(tela.textContent).toContain('Valor pendente');
    expect(tela.textContent).toContain('ABERTO');
    expect(fixture.componentInstance.valorFinanceiro).toBe(15);
    expect(fixture.componentInstance.valorPendente).toBe(15);
  });

  it('explica falta de permissão para consultar contas a receber sem inventar título', async () => {
    await preparar();
    financeiro.listReceber.and.returnValue(throwError(() => ({ status: 403 })) as any);
    fixture.detectChanges();
    abrirAbaFinanceiro();

    expect(fixture.nativeElement.querySelector('[role="alert"]')?.textContent)
      .toContain('Seu perfil não tem acesso à consulta de contas a receber.');
    expect(fixture.nativeElement.textContent).not.toContain('ABERTO');
  });

  it('impede envio duplicado e anuncia processamento ao autorizar e cancelar', async () => {
    await preparar('ABERTA');
    const autorizacao = new Subject<any>();
    const cancelamento = new Subject<any>();
    os.autorizarVendaBalcao.and.returnValue(autorizacao as any);
    os.cancelarVendaBalcao.and.returnValue(cancelamento as any);
    fixture.detectChanges();

    fixture.componentInstance.autorizar();
    fixture.componentInstance.autorizar();
    fixture.detectChanges();
    expect(os.autorizarVendaBalcao).toHaveBeenCalledTimes(1);
    expect(fixture.componentInstance.processando).toBeTrue();
    expect(fixture.nativeElement.querySelector('button[aria-busy="true"]')?.textContent).toContain('Processando');

    autorizacao.next(venda('AUTORIZADA'));
    autorizacao.complete();
    fixture.detectChanges();
    expect(fixture.componentInstance.processando).toBeFalse();

    fixture.componentInstance.cancelar();
    fixture.componentInstance.cancelar();
    fixture.detectChanges();
    expect(os.cancelarVendaBalcao).toHaveBeenCalledTimes(1);
    expect(fixture.componentInstance.processando).toBeTrue();
    const cancelar = Array.from(fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>)
      .find(element => element.textContent?.includes('Cancelando')) as HTMLButtonElement;
    expect(cancelar.disabled).toBeTrue();
    expect(cancelar.getAttribute('aria-busy')).toBe('true');

    cancelamento.next(venda('CANCELADA'));
    cancelamento.complete();
    fixture.detectChanges();
    expect(fixture.componentInstance.processando).toBeFalse();
  });

  it('encerra o processamento e anuncia falhas de autorização e cancelamento', async () => {
    await preparar('ABERTA');
    fixture.detectChanges();
    os.autorizarVendaBalcao.and.returnValue(throwError(() => ({ error: { message: 'Estoque insuficiente.' } })) as any);

    fixture.componentInstance.autorizar();
    fixture.detectChanges();
    expect(fixture.componentInstance.processando).toBeFalse();
    expect(fixture.nativeElement.querySelector('[role="alert"]')?.textContent).toContain('Estoque insuficiente.');

    os.cancelarVendaBalcao.and.returnValue(throwError(() => ({ error: { message: 'Título já liquidado.' } })) as any);
    fixture.componentInstance.cancelar();
    fixture.detectChanges();
    expect(fixture.componentInstance.processando).toBeFalse();
    expect(fixture.nativeElement.querySelector('[role="alert"]')?.textContent).toContain('Título já liquidado.');
  });
});
