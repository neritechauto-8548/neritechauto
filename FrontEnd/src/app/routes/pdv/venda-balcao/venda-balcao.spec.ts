import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { NgxPermissionsService } from 'ngx-permissions';
import { MessageService } from 'primeng/api';
import { of, Subject, throwError } from 'rxjs';
import { AuthService } from '@core/authentication';
import { ClientesService } from '../../cliente/cliente/cliente.service';
import { FinanceiroService } from '../../financeiro/financeiro.service';
import { FuncionarioService } from '../../configuracoes/colaboradores/funcionario.service';
import { OrdemServicoService } from '../../os/ordem-servico.service';
import { ProdutoService } from '../../produtos-servicos/produto.service';
import { VendaBalcaoPDV } from './venda-balcao';

describe('Formulário de venda direta — feedback e envio', () => {
  let fixture: ComponentFixture<VendaBalcaoPDV>;
  let os: jasmine.SpyObj<OrdemServicoService>;
  let mensagens: jasmine.SpyObj<MessageService>;
  let router: jasmine.SpyObj<Router>;

  beforeEach(async () => {
    os = jasmine.createSpyObj<OrdemServicoService>('OrdemServicoService', ['createVendaBalcao', 'atualizarVendaBalcao']);
    mensagens = jasmine.createSpyObj<MessageService>('MessageService', ['add']);
    router = jasmine.createSpyObj<Router>('Router', ['navigate']);

    await TestBed.configureTestingModule({
      imports: [VendaBalcaoPDV],
      providers: [
        { provide: Router, useValue: router },
        { provide: ActivatedRoute, useValue: { paramMap: of({ get: () => null }) } },
        { provide: OrdemServicoService, useValue: os },
        { provide: ClientesService, useValue: { list: () => of({ content: [] }) } },
        { provide: ProdutoService, useValue: { list: () => of({ content: [] }) } },
        { provide: FinanceiroService, useValue: {
          listFormasPagamento: () => of({ content: [] }),
        } },
        { provide: FuncionarioService, useValue: {
          list: () => of({ content: [{ id: 8, nomeCompleto: 'Vendedor QA' }] }),
          getByUsuarioId: () => of(null),
        } },
        { provide: AuthService, useValue: { user: () => of({ id: 1 }) } },
        { provide: MessageService, useValue: mensagens },
        { provide: NgxPermissionsService, useValue: { getPermission: () => ({ name: 'ADMIN' }) } },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(VendaBalcaoPDV);
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

  function prepararCarrinho(): void {
    fixture.componentInstance.caixaLivre = false;
    fixture.componentInstance.vendedorSelecionado = { id: 8, nome: 'Vendedor QA' };
    fixture.componentInstance.itens = [{
      produtoId: 1,
      codigo: 'QA-1',
      descricao: 'Produto QA',
      qtd: 1,
      valorUnitario: 10,
      descontoPercent: 0,
      total: 10,
    }];
    fixture.detectChanges();
  }

  it('bloqueia duplo clique durante o salvamento e confirma o rascunho persistido', () => {
    prepararCarrinho();
    const pendente = new Subject<any>();
    os.createVendaBalcao.and.returnValue(pendente as any);

    fixture.componentInstance.guardarVenda();
    fixture.componentInstance.guardarVenda();
    fixture.detectChanges();

    expect(os.createVendaBalcao).toHaveBeenCalledTimes(1);
    expect(fixture.componentInstance.salvando).toBeTrue();
    const salvar = Array.from(fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>)
      .find(button => button.textContent?.includes('Salvando venda'));
    expect(salvar?.disabled).toBeTrue();

    pendente.next({ id: 42, numeroOS: 'VD-QA-42' });
    pendente.complete();
    fixture.detectChanges();
    expect(mensagens.add).toHaveBeenCalledWith(jasmine.objectContaining({
      severity: 'success', detail: 'Rascunho VD-QA-42 salvo.',
    }));
    expect(router.navigate).toHaveBeenCalledWith(['/pdv/detalhe-venda', 42]);
  });

  it('remove o estado de processamento e apresenta erro se a API recusar o salvamento', () => {
    prepararCarrinho();
    os.createVendaBalcao.and.returnValue(throwError(() => ({ error: { message: 'Falha controlada de QA' } })) as any);

    fixture.componentInstance.guardarVenda();
    fixture.detectChanges();

    expect(fixture.componentInstance.salvando).toBeFalse();
    expect(mensagens.add).toHaveBeenCalledWith(jasmine.objectContaining({
      severity: 'error', detail: 'Falha controlada de QA',
    }));
  });
});
