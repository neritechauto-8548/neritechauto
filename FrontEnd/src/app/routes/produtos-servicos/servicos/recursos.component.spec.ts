import { TestBed } from '@angular/core/testing';
import { ActivatedRoute } from '@angular/router';
import { MessageService } from 'primeng/api';
import { of } from 'rxjs';
import { RecursosApi } from './recursos-api.service';
import { RecursosComponent } from './recursos.component';

describe('Gestão de recursos — navegação de Cadastros', () => {
  function montar(path: 'recursos' | 'servicos') {
    const api = jasmine.createSpyObj<RecursosApi>('RecursosApi',
      ['areas', 'servicos', 'acessorios', 'empresasPreco', 'criarArea', 'criarAcessorio']);
    const notificacoes = jasmine.createSpyObj<MessageService>('MessageService', ['add']);
    api.areas.and.returnValue(of([]));
    api.servicos.and.returnValue(of([]));
    api.acessorios.and.returnValue(of([]));
    api.empresasPreco.and.returnValue(of([]));
    api.criarArea.and.returnValue(of({ id: 1, descricao: 'Pintura', ativo: true, versao: 0, subareas: [] }));
    api.criarAcessorio.and.returnValue(of({ id: 1, descricao: 'Estepe', checklist: true, padrao: false, ativo: true, comentario: null, versao: 0 }));
    TestBed.configureTestingModule({
      imports: [RecursosComponent],
      providers: [
        { provide: RecursosApi, useValue: api },
        { provide: MessageService, useValue: notificacoes },
        { provide: ActivatedRoute, useValue: { snapshot: { routeConfig: { path } } } },
      ]
    });
    const fixture = TestBed.createComponent(RecursosComponent);
    fixture.detectChanges();
    return { fixture, api, notificacoes };
  }

  it('abre Áreas e mostra as três abas quando o usuário entra em Gestão de recursos > Cadastros', () => {
    const { fixture, api } = montar('recursos');
    const abas = Array.from(fixture.nativeElement.querySelectorAll('.recursos-tabs button')) as HTMLButtonElement[];
    expect(abas.length).toBe(3);
    expect(abas[0].textContent).toContain('Áreas');
    expect(abas[0].classList.contains('active')).toBeTrue();
    expect(abas[1].textContent).toContain('Serviços');
    expect(abas[2].textContent).toContain('Acessórios');
    expect(api.areas).toHaveBeenCalled();
    expect(api.servicos).not.toHaveBeenCalled();
  });

  it('preserva Serviços como entrada padrão na URL antiga de serviços', () => {
    const { fixture, api } = montar('servicos');
    const abas = Array.from(fixture.nativeElement.querySelectorAll('.recursos-tabs button')) as HTMLButtonElement[];
    expect(abas[1].classList.contains('active')).toBeTrue();
    expect(api.servicos).toHaveBeenCalled();
  });

  it('consulta somente áreas ativadas ao abrir Cadastros', () => {
    const { fixture, api } = montar('recursos');
    const componente = fixture.componentInstance;
    expect(componente.filtroSituacao).toBe('true');
    expect(api.areas).toHaveBeenCalledWith({ busca: '', ativo: 'true' });
  });

  it('notifica sucesso pelo toast global ao salvar área', () => {
    const { fixture, api, notificacoes } = montar('recursos');
    fixture.componentInstance.areaDraft.descricao = 'Pintura';

    fixture.componentInstance.salvarArea();

    expect(api.criarArea).toHaveBeenCalled();
    expect(notificacoes.add).toHaveBeenCalledWith({
      severity: 'success',
      summary: 'Sucesso',
      detail: 'Área salva com sucesso.',
    });
    expect(fixture.nativeElement.querySelector('.notice.success')).toBeNull();
  });

  it('carrega a listagem real ao abrir a aba de acessórios', () => {
    const { fixture, api } = montar('recursos');

    fixture.componentInstance.trocarAba('acessorios');

    expect(api.acessorios).toHaveBeenCalledWith({ busca: '', ativo: null, checklist: null });
    expect(fixture.componentInstance.aba).toBe('acessorios');
  });

  it('inicia acessório como padrão e inativo e envia comentário ao salvar', () => {
    const { fixture, api } = montar('recursos');
    const componente = fixture.componentInstance;

    componente.abrirNovoAcessorio();
    expect(componente.acessorioDraft.padrao).toBeTrue();
    expect(componente.acessorioDraft.ativo).toBeFalse();
    expect(componente.acessorioDraft.checklist).toBeFalse();

    componente.acessorioDraft.descricao = 'Estepe';
    componente.acessorioDraft.checklist = true;
    componente.acessorioDraft.comentario = 'Conferir estado do pneu';
    componente.salvarAcessorio();

    expect(api.criarAcessorio).toHaveBeenCalledWith(jasmine.objectContaining({
      descricao: 'Estepe', checklist: true, padrao: true, ativo: false,
      comentario: 'Conferir estado do pneu',
    }));
  });
});
