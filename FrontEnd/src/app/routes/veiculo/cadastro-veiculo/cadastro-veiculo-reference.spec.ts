import { of, throwError } from 'rxjs';
import { CadastroVeiculo } from './cadastro-veiculo';

describe('Criação de veículo — fluxo do drawer', () => {
  let subject: CadastroVeiculo;
  let lookup: jasmine.Spy;

  beforeEach(() => {
    subject = Object.create(CadastroVeiculo.prototype) as CadastroVeiculo;
    subject.modalMode = true;
    subject.form = { clienteId: 4, placa:'ABC1D23', marcaId:1, modeloId:2, anoModeloId:3, combustivelId:4, corExterna:'Branco' };
    subject.selectedCliente = {id:4,nome:'Oficina de Exemplo'};
    subject.existingVehicleId = null;
    subject.saving = false;
    subject.searchMode = 'placa';
    subject.lookupState = 'idle';
    subject.lookupMessage = '';
    (subject as any).isUxPreview = false;
    lookup = jasmine.createSpy('getByPlacaInterna').and.returnValue(throwError(() => ({status:404})));
    (subject as any).veiculoService = { getByPlacaInterna: lookup };
  });

  it('exige cliente e todos os campos antes de permitir salvar', () => {
    expect(subject.canSaveModal).toBeTrue();
    subject.selectedCliente = null;
    expect(subject.canSaveModal).toBeFalse();
  });

  it('consulta apenas a base interna e permite cadastro quando não localizado', () => {
    subject.consultarCadastroInterno();
    expect(lookup).toHaveBeenCalledWith('ABC1D23');
    expect(subject.lookupState).toBe('none');
    expect(subject.canSaveModal).toBeTrue();
  });

  it('bloqueia duplicidade após encontrar veículo cadastrado', () => {
    lookup.and.returnValue(of({id:33, placa:'ABC1D23',clienteId:4}));
    subject.consultarCadastroInterno();
    expect(subject.lookupState).toBe('found');
    expect(subject.canSaveModal).toBeFalse();
  });

  it('consulta chassi somente na base interna', () => {
    const chassi = jasmine.createSpy('getByChassiInterno').and.returnValue(throwError(() => ({status:404})));
    (subject as any).veiculoService.getByChassiInterno = chassi;
    subject.searchMode = 'chassi';
    subject.form.chassi = '9BWZZZ377VT004251';
    subject.consultarCadastroInterno();
    expect(chassi).toHaveBeenCalledOnceWith('9BWZZZ377VT004251');
    expect(subject.lookupState).toBe('none');
    expect(lookup).not.toHaveBeenCalled();
  });

  it('normaliza placa válida e rejeita placa fora do padrão Mercosul', () => {
    subject.form.placa = 'abc-1d23';
    expect(subject.canSaveModal).toBeTrue();
    subject.form.placa = 'ABC1D2?';
    expect(subject.canSaveModal).toBeFalse();
  });

  it('exige justificativa ao reduzir quilometragem e rejeita valor negativo', () => {
    subject.kmOriginal = 120_000;
    subject.form.quilometragemAtual = 119_999;
    expect(subject.quilometragemReduzida).toBeTrue();
    expect(subject.canSaveModal).toBeFalse();
    subject.form.justificativaQuilometragem = '   ';
    expect(subject.canSaveModal).toBeFalse();
    subject.form.justificativaQuilometragem = 'Troca de hodômetro';
    expect(subject.canSaveModal).toBeTrue();
    subject.form.quilometragemAtual = -1;
    expect(subject.canSaveModal).toBeFalse();
  });

  it('bloqueia números fora dos limites aplicáveis ao cadastro', () => {
    const invalidos: Array<[keyof typeof subject.form, number]> = [
      ['quilometragemAtual', -1],
      ['quilometragemCadastro', -1],
      ['cilindrada', -0.01],
      ['cilindrada', 100],
      ['quantidadeValvulas', -1],
      ['quantidadeValvulas', 100],
      ['quantidadeCilindros', -1],
      ['quantidadeCilindros', 100],
    ];
    for (const [campo, valor] of invalidos) {
      subject.form[campo] = valor as never;
      expect(subject.canSaveModal).withContext(`${String(campo)}=${valor} deve ser inválido`).toBeFalse();
      subject.form[campo] = undefined as never;
    }
    subject.form.quilometragemAtual = 0;
    subject.form.quilometragemCadastro = 0;
    subject.form.cilindrada = 99.99;
    subject.form.quantidadeValvulas = 99;
    subject.form.quantidadeCilindros = 99;
    expect(subject.canSaveModal).withContext('os limites inclusivos são válidos').toBeTrue();
  });

  it('aplica checklist sem duplicar acessórios já registrados e bloqueia texto acima do limite', () => {
    subject.form.acessorios = 'Estepe';
    subject.itensConferencia = [
      { id: 1, descricao: 'Estepe', padrao: false, comentario: '', presente: true },
      { id: 2, descricao: 'Triângulo', padrao: false, comentario: 'íntegro', presente: true },
    ];
    subject.conferenciaAberta = true;
    subject.aplicarConferenciaAcessorios();
    expect(subject.form.acessorios).toBe('Estepe; Triângulo — íntegro');
    expect(subject.conferenciaAberta).toBeFalse();

    subject.form.acessorios = 'x'.repeat(1_999);
    subject.itensConferencia = [
      { id: 3, descricao: 'Novo', padrao: false, comentario: '', presente: true },
    ];
    subject.conferenciaAberta = true;
    subject.aplicarConferenciaAcessorios();
    expect(subject.form.acessorios).toBe('x'.repeat(1_999));
    expect(subject.erroAcessorios).toContain('2.000 caracteres');
    expect(subject.conferenciaAberta).toBeTrue();
  });

  it('libera o formulário e informa erro seguro quando a carga FIPE falha', () => {
    const carregarFipe = jasmine.createSpy('carregarFipe').and.returnValue(
      throwError(() => ({ status: 503, error: { mensagem: 'Catálogo temporariamente indisponível.' } })),
    );
    (subject as any).adminService = { carregarFipe };
    (subject as any).destroyRef = { onDestroy: () => () => undefined };
    subject.loadingMarcas = false;
    subject.solicitandoCargaFipe = false;
    subject.erroMarcas = '';

    subject.iniciarCargaFipe();

    expect(carregarFipe).toHaveBeenCalledOnceWith();
    expect(subject.loadingMarcas).toBeFalse();
    expect(subject.solicitandoCargaFipe).toBeFalse();
    expect(subject.erroMarcas).toBe('Catálogo temporariamente indisponível.');
  });

  it('permite tentar novamente a carga FIPE após uma resposta 503', () => {
    const carregarFipe = jasmine.createSpy('carregarFipe').and.returnValues(
      throwError(() => ({ status: 503, error: { mensagem: 'Catálogo temporariamente indisponível.' } })),
      of({ status: 'INICIADO', mensagem: 'Carga iniciada.' }),
    );
    const aguardarMarcasFipe = jasmine.createSpy('aguardarMarcasFipe');
    (subject as any).adminService = { carregarFipe };
    (subject as any).destroyRef = { onDestroy: () => () => undefined };
    (subject as any).aguardarMarcasFipe = aguardarMarcasFipe;

    subject.iniciarCargaFipe();
    expect(subject.solicitandoCargaFipe).toBeFalse();
    expect(subject.erroMarcas).toBe('Catálogo temporariamente indisponível.');

    subject.iniciarCargaFipe();

    expect(carregarFipe).toHaveBeenCalledTimes(2);
    expect(aguardarMarcasFipe).toHaveBeenCalledOnceWith();
    expect(subject.erroMarcas).toBe('');
    expect(subject.solicitandoCargaFipe).toBeTrue();
    expect(subject.loadingMarcas).toBeTrue();
  });
});
