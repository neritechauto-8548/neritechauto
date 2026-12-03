import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { MessageService } from 'primeng/api';
import { NgxPermissionsService } from 'ngx-permissions';
import { of } from 'rxjs';
import { ConfirmationService } from '@shared/services/confirmation.service';
import { ProdutoService } from '../produto.service';
import { Cotacao, CotacaoService } from './cotacao.service';
import { Cotacoes } from './cotacoes';

describe('Cotações — controles de interface por permissão', () => {
  const somenteLeitura = new Set(['perm_cotacao_visualizar_cotacoes']);
  const cotacao: Cotacao = {
    id: 91,
    codigo: 'Cotação: 91',
    empresaId: 1,
    empresa: 'QA DEV',
    funcionarioId: 7,
    funcionario: 'Operador QA',
    dataCriacao: '2026-12-03',
    situacao: 'CONFIGURANDO',
    totalItens: 1,
    itens: [{ id: 92, produtoId: 93, tipo: 'PECA', descricao: 'Peça QA', quantidade: 1, fornecedores: [] }],
  };

  function montar(id?: number) {
    const api = jasmine.createSpyObj<CotacaoService>('CotacaoService', [
      'listar', 'obter', 'funcionarios', 'empresa', 'fornecedores', 'opcoesOrdemServico',
    ]);
    const produtos = jasmine.createSpyObj<ProdutoService>('ProdutoService', ['list']);
    const permissoes = jasmine.createSpyObj<NgxPermissionsService>('NgxPermissionsService', ['getPermission']);
    api.listar.and.returnValue(of([cotacao]));
    api.obter.and.returnValue(of(cotacao));
    api.funcionarios.and.returnValue(of([{ id: 7, nome: 'Operador QA' }]));
    api.empresa.and.returnValue(of({ id: 1, nome: 'QA DEV' }));
    api.fornecedores.and.returnValue(of([]));
    api.opcoesOrdemServico.and.returnValue(of([]));
    produtos.list.and.returnValue(of({ content: [] } as any));
    permissoes.getPermission.and.callFake(nome => somenteLeitura.has(nome) ? ({ name: nome } as any) : undefined);

    TestBed.configureTestingModule({
      imports: [Cotacoes],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap(id ? { id: String(id) } : {})) } },
        { provide: CotacaoService, useValue: api },
        { provide: ProdutoService, useValue: produtos },
        { provide: NgxPermissionsService, useValue: permissoes },
        { provide: MessageService, useValue: jasmine.createSpyObj<MessageService>('MessageService', ['add']) },
        { provide: ConfirmationService, useValue: { confirm: () => of(false) } },
      ],
    });
    const fixture = TestBed.createComponent(Cotacoes);
    fixture.detectChanges();
    return fixture;
  }

  it('oculta a criação e a exclusão na listagem de usuário somente leitura', () => {
    const fixture = montar();
    expect(fixture.nativeElement.querySelector('header.titulo .botao-verde')).toBeNull();
    expect(fixture.nativeElement.querySelector('.cartao-lista .icone-excluir')).toBeNull();
  });

  it('mantém detalhes consultáveis e bloqueia edição, vínculo e remoção', () => {
    const fixture = montar(cotacao.id);
    const elemento: HTMLElement = fixture.nativeElement;
    expect(elemento.querySelector('.detalhe-pagina .erro-form[role="status"]')?.textContent).toContain('acesso de consulta');
    expect(fixture.componentInstance.podeAlterarCotacao).withContext('o usuário de consulta não deve ter permissão de edição').toBeFalse();
    expect(elemento.querySelector('.dados-cotacao input[type="date"]')).toBeNull();
    expect(elemento.querySelector('.dados-cotacao select')).toBeNull();
    expect(elemento.querySelector('.campo-quantidade')).toBeNull();
    expect(elemento.querySelector('.dados-cotacao')?.textContent).toContain('Operador QA');
    expect(elemento.querySelector('.tabela-itens tbody tr td:nth-child(7)')?.textContent).toContain('1');
    expect((elemento.querySelector('.acoes-itens .botao-azul') as HTMLButtonElement)?.disabled).toBeTrue();
    expect(elemento.querySelector('.acoes-rodape .botao-verde')).toBeNull();
    expect(elemento.querySelector('.acoes-titulo .botao-vermelho')).toBeNull();
  });
});
