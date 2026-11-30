import { of, Subject, throwError } from 'rxjs';
import { Cliente } from './cliente';

describe('Gerenciar clientes — dados complementares da listagem', () => {
  let component: Cliente;
  let listarContatos: jasmine.Spy;
  let listarVeiculos: jasmine.Spy;
  let notificar: jasmine.Spy;

  beforeEach(() => {
    component = Object.create(Cliente.prototype) as Cliente;
    listarContatos = jasmine.createSpy('listarContatos').and.returnValue(of({ content: [] }));
    listarVeiculos = jasmine.createSpy('listarVeiculos').and.returnValue(of([]));
    notificar = jasmine.createSpy('notificar');

    Object.assign(component, {
      clients: [{
        uuid: 10,
        id: 10,
        nome: 'Cliente QA',
        cpfCnpj: '',
        tipo: 'PESSOA_FISICA',
        status: 'ATIVO',
        contato: '',
        quantidadeVeiculos: null,
        email: 'cliente@example.test',
        categoria: '',
        sexo: '',
      }],
      selectedColumns: ['cliente', 'cpf', 'categoria', 'tipo', 'criacao'],
      compactViewport: false,
      requestVersion: 1,
      lastComplementErrorToastRequest: -1,
      complementRequestVersion: 0,
      clientesService: { listarContatos },
      veiculosService: { list: listarVeiculos },
      messageService: { add: notificar },
    });
  });

  it('não consulta contatos ou veículos no desktop quando as colunas estão ocultas', () => {
    (component as any).loadContatosForRows(1);

    expect(listarContatos).not.toHaveBeenCalled();
    expect(listarVeiculos).not.toHaveBeenCalled();
    expect(component.clients[0].contato).toBe('cliente@example.test');
  });

  it('consulta somente os complementos das colunas selecionadas', () => {
    component.selectedColumns = ['cliente', 'contato'];

    (component as any).loadContatosForRows(1);

    expect(listarContatos).toHaveBeenCalledOnceWith(10);
    expect(listarVeiculos).not.toHaveBeenCalled();
    expect(component.clients[0].contatoFalhou).toBe(false);
  });

  it('diferencia falha de contato de uma lista vazia e notifica uma vez', () => {
    component.selectedColumns = ['cliente', 'contato'];
    listarContatos.and.returnValue(throwError(() => new Error('falha de rede')));

    (component as any).loadContatosForRows(1);
    (component as any).loadContatosForRows(1);

    expect(component.clients[0].contatoFalhou).toBe(true);
    expect(notificar).toHaveBeenCalledTimes(1);
  });

  it('ignora resposta antiga quando uma consulta mais recente já terminou', () => {
    const primeiraResposta = new Subject<{ content: any[] }>();
    const contato = (valor: string) => ({ tipoContato: 'OUTROS', contato: valor });
    component.selectedColumns = ['cliente', 'contato'];
    listarContatos.and.returnValues(
      primeiraResposta.asObservable(),
      of({ content: [contato('novo@example.test')] })
    );

    (component as any).loadContatosForRows(1);
    (component as any).loadContatosForRows(1);
    primeiraResposta.next({ content: [contato('antigo@example.test')] });
    primeiraResposta.complete();

    expect(component.clients[0].contato).toBe('novo@example.test');
  });
});
