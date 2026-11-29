import { TestBed } from '@angular/core/testing';
import { ChangeDetectorRef } from '@angular/core';
import { MessageService } from 'primeng/api';
import { of, throwError } from 'rxjs';
import { ConfiguracoesEmpresaComponent } from './configuracoes-empresa';
import { ConfiguracaoComplementarEmpresaService } from './services/configuracao-complementar-empresa.service';
import { ItensConfiguracaoService } from '../preferencias/itens-configuracao.service';
import { RecursosApi } from '../../produtos-servicos/servicos/recursos-api.service';
import { ConfirmationService } from '@shared/services/confirmation.service';

describe('Configurações da empresa — validações locais e proteção contra descarte', () => {
  let pagina: ConfiguracoesEmpresaComponent;
  let api: jasmine.SpyObj<ConfiguracaoComplementarEmpresaService>;
  let itens: jasmine.SpyObj<ItensConfiguracaoService>;
  let confirmacao: jasmine.SpyObj<ConfirmationService>;
  let mensagens: jasmine.SpyObj<MessageService>;

  beforeEach(() => {
    api = jasmine.createSpyObj<ConfiguracaoComplementarEmpresaService>('ConfiguracaoComplementarEmpresaService', ['listar', 'salvar']);
    itens = jasmine.createSpyObj<ItensConfiguracaoService>('ItensConfiguracaoService', ['listar', 'criar', 'excluir']);
    confirmacao = jasmine.createSpyObj<ConfirmationService>('ConfirmationService', ['confirm']);
    mensagens = jasmine.createSpyObj<MessageService>('MessageService', ['add']);
    api.listar.and.returnValue(of([]));
    api.salvar.and.returnValue(of({ id: 1, empresaId: 12, secao: 'ATENDIMENTO', dados: {}, versao: 1, atualizadoEm: '' }));
    itens.listar.and.returnValue(of([]));
    itens.criar.and.returnValue(of({ id: 1, grupo: 'ORDEM_SERVICO_TAG_ITEM', descricao: 'Tag', cor: '#899198', atualizadoEm: '' }));
    itens.excluir.and.returnValue(of(void 0));
    confirmacao.confirm.and.returnValue(of(false));

    TestBed.configureTestingModule({ providers: [
      { provide: ConfiguracaoComplementarEmpresaService, useValue: api },
      { provide: ItensConfiguracaoService, useValue: itens },
      { provide: RecursosApi, useValue: { areas: () => of([]) } },
      { provide: MessageService, useValue: mensagens },
      { provide: ChangeDetectorRef, useValue: { markForCheck: jasmine.createSpy('markForCheck') } },
      { provide: ConfirmationService, useValue: confirmacao }
    ] });
    pagina = TestBed.runInInjectionContext(() => new ConfiguracoesEmpresaComponent());
    pagina.ngOnInit();
  });

  it('expande grupos sem trocar a seção e indica a opção selecionada', () => {
    const fixture = TestBed.createComponent(ConfiguracoesEmpresaComponent);
    fixture.detectChanges();
    const painel: HTMLElement = fixture.nativeElement;
    const grupo = painel.querySelector<HTMLButtonElement>('button[aria-label="Ordem de serviço"]')!;
    const opcoes = painel.querySelector<HTMLUListElement>('#' + grupo.getAttribute('aria-controls'))!;
    const atendimento = opcoes.querySelector<HTMLButtonElement>('button[aria-label="Atendimento"]')!;
    const comercial = opcoes.querySelector<HTMLButtonElement>('button[aria-label="Comercial"]')!;
    expect(grupo.getAttribute('aria-expanded')).toBe('true');
    expect(atendimento.getAttribute('aria-current')).toBe('true');

    grupo.click();
    fixture.detectChanges();
    expect(opcoes.hidden).toBeTrue();
    expect(grupo.getAttribute('aria-expanded')).toBe('false');
    expect(fixture.componentInstance.secaoAtual).toBe('ATENDIMENTO');

    grupo.click();
    fixture.detectChanges();
    comercial.click();
    fixture.detectChanges();
    expect(opcoes.hidden).toBeFalse();
    expect(atendimento.hasAttribute('aria-current')).toBeFalse();
    expect(comercial.getAttribute('aria-current')).toBe('true');
  });

  it('expande os grupos com resultados durante a busca', () => {
    const fixture = TestBed.createComponent(ConfiguracoesEmpresaComponent);
    fixture.componentInstance.busca = 'Composição de preço';
    fixture.detectChanges();
    const painel: HTMLElement = fixture.nativeElement;
    const grupo = painel.querySelector<HTMLButtonElement>('button[aria-label="Produto"]')!;
    const opcoes = painel.querySelector<HTMLUListElement>('#' + grupo.getAttribute('aria-controls'))!;
    expect(grupo.getAttribute('aria-expanded')).toBe('true');
    expect(opcoes.hidden).toBeFalse();
    expect(opcoes.querySelector('button[aria-label="Composição de preço"]')).not.toBeNull();
    expect(opcoes.querySelector('button[aria-label="Custo e lucro"]')).toBeNull();
  });

  it('bloqueia edição e salvamento quando não consegue carregar a configuração', () => {
    api.listar.and.returnValue(throwError(() => new Error('offline')));
    pagina.recarregarConfiguracoes();
    pagina.alternar('campoKmObrigatorio');
    pagina.salvar();

    expect(pagina.erro).toContain('offline');
    expect(api.salvar).not.toHaveBeenCalled();
  });

  it('mantém a seção ao cancelar o descarte de alterações', () => {
    pagina.alternar('campoKmObrigatorio');
    pagina.selecionar('COMERCIAL');

    expect(pagina.secaoAtual).toBe('ATENDIMENTO');
    expect(confirmacao.confirm).toHaveBeenCalled();
  });

  it('descarta a seção somente depois da confirmação ao navegar', () => {
    pagina.alternar('campoKmObrigatorio');
    confirmacao.confirm.and.returnValue(of(true));
    pagina.selecionar('COMERCIAL');

    expect(pagina.secaoAtual).toBe('COMERCIAL');
    expect(pagina.dados['ATENDIMENTO']['campoKmObrigatorio']).toBeFalse();
  });

  it('não fecha o drawer quando o descarte é cancelado', () => {
    pagina.alternar('campoKmObrigatorio');
    let fechou = false;
    pagina.fechar.subscribe(() => fechou = true);
    pagina.fecharPainel();

    expect(fechou).toBeFalse();
  });

  it('rejeita datas de feriado inexistentes e aceita data bissexta válida', () => {
    pagina.feriadoEntrada = '31/02';
    pagina.adicionarFeriado();
    expect(pagina.dados['FERIADOS_LOCAIS']['feriados']).toEqual([]);

    pagina.feriadoEntrada = '29/02/2028';
    pagina.adicionarFeriado();
    expect(pagina.dados['FERIADOS_LOCAIS']['feriados']).toEqual(['29/02/2028']);
  });

  it('bloqueia indisponibilidade fora dos limites do backend', () => {
    pagina.novoPeriodo = { descricao: 'TESTE_MVP indisponibilidade', data: '2026-11-20', recursos: 0, todosRecursos: false, inicio: '09:00', fim: '10:00' };
    pagina.modalIndisponibilidade = true;
    pagina.adicionarIndisponibilidade();

    expect(pagina.dados['AGENDAMENTO']['indisponibilidades']).toEqual([]);
    expect(pagina.modalIndisponibilidade).toBeTrue();
  });

  it('não exclui tag sem confirmação', () => {
    pagina.excluirTag({ id: 5, grupo: 'ORDEM_SERVICO_TAG_ITEM', descricao: 'TESTE_MVP tag', cor: '#899198', atualizadoEm: '' });

    expect(confirmacao.confirm).toHaveBeenCalled();
    expect(itens.excluir).not.toHaveBeenCalled();
  });

  it('remove a tag da lista após DELETE 204, cujo corpo é null', () => {
    const tag = { id: 5, grupo: 'ORDEM_SERVICO_TAG_ITEM' as const, descricao: 'TESTE_MVP tag', cor: '#899198', atualizadoEm: '' };
    pagina.itens = [tag];
    confirmacao.confirm.and.returnValue(of(true));
    itens.excluir.and.returnValue(of(null as any));

    pagina.excluirTag(tag);

    expect(itens.excluir).toHaveBeenCalledWith(5, 'ORDEM_SERVICO_TAG_ITEM');
    expect(pagina.itens).toEqual([]);
  });

  it('não exibe erro de consulta de tags como se a lista estivesse vazia', () => {
    itens.listar.and.returnValue(throwError(() => new Error('offline')));
    pagina.selecionar('TAGS_ITENS');

    expect(pagina.erroTags).toContain('offline');
    expect(pagina.itens).toEqual([]);
  });
});
